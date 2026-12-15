import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { CandidateFile, DeleteOutcome } from '../domain/types';
import { LIVE, WRITE_SCOPES, liveConfigured } from '../services/graph/config';
import { AuthError, getAuth, restoreAccount, type Account } from '../services/graph/auth';
import { GraphClient, GraphError } from '../services/graph/client';
import { GraphFileSource, listRootFolders, type FolderInfo } from '../services/graphSource';
import { sclear, sload, ssave, wipeStudentData } from '../services/storage';
import { canDeleteHere, deleteLocalFiles, requestLocalWrite, type LocalLoad } from '../services/localSource';

/**
 * Staat van de modus "Gebruik mijn eigen OneDrive".
 * - Bestandsnamen, paden en inhoud staan alleen in het geheugen van dit tabblad.
 * - In sessionStorage staan alleen: modus, gekozen map (id + naam), limiet en verwijderuitkomsten (id, status, bytes).
 * - Demo blijft de standaard: zonder client-id bestaat deze modus niet.
 *
 * Daarnaast de modus "Kies een map op je computer" ('local'): werkt zonder Microsoft en zonder instellingen.
 * Die staat helemaal in het geheugen van het tabblad; na herladen ben je terug in de demo.
 */
export type Mode = 'demo' | 'graph' | 'local';
export type Scope = { kind: 'folder'; id: string; name: string } | { kind: 'all' };

interface Persist {
  mode: 'demo' | 'graph';
  scope: Scope | null;
  limit: number;
  outcomes: DeleteOutcome[];
  writeDenied: boolean;
}

const INITIAL: Persist = { mode: 'demo', scope: null, limit: LIVE.defaultLimit, outcomes: [], writeDenied: false };

export type LivePhase = 'idle' | 'restoring' | 'signing-in' | 'loading' | 'ready' | 'error';

export interface LiveCtx {
  configured: boolean;
  mode: Mode;
  /** Naam van de gekozen map op de computer (modus 'local'). */
  localName: string | null;
  /** true als de app in deze browser zelf bestanden van de computer kan verwijderen. */
  localCanDelete: boolean;
  account: Account | null;
  scope: Scope | null;
  limit: number;
  phase: LivePhase;
  error: string | null;
  errorKind: string | null;
  files: CandidateFile[];
  truncated: boolean;
  skippedRemote: number;
  progress: { files: number; folders: number; skipped: number } | null;
  outcomes: DeleteOutcome[];
  writeDenied: boolean;
  signIn(): Promise<boolean>;
  folders(): Promise<FolderInfo[]>;
  setScope(s: Scope): void;
  setLimit(n: number): void;
  load(): Promise<boolean>;
  abort(): void;
  /** Vraagt (incrementeel) Files.ReadWrite. Alleen aanroepen na een klik van de student. */
  requestWrite(): Promise<'granted' | 'denied' | 'error'>;
  remove(ids: string[], allowShared: ReadonlySet<string>, onProgress?: (d: number, t: number) => void): Promise<DeleteOutcome[]>;
  useDemo(): void;
  /** Start de modus 'local' met een geladen map. */
  openLocal(l: LocalLoad): void;
  disconnect(): Promise<void>;
  wipe(): Promise<void>;
}

/** Begrijpelijke Nederlandse uitleg bij een fout. Puur, zodat het getest kan worden. */
export function explainError(e: unknown): { kind: string; text: string } {
  if (e instanceof AuthError) {
    const t: Record<string, string> = {
      'admin-consent':
        'Je organisatie staat deze app nog niet toe: een beheerder moet eerst toestemming geven. Dat is normaal bij een studentenprototype. Je kunt verder met een persoonlijk Microsoft-account of met de demo.',
      'consent-denied': 'Je hebt geen toestemming gegeven. Er is niets gelezen of veranderd. Je kunt het opnieuw proberen of de demo gebruiken.',
      cancelled: 'Het inlogvenster is gesloten. Er is niets veranderd.',
      'popup-blocked': 'Je browser blokkeerde het inlogvenster. Sta pop-ups voor deze site toe en probeer het opnieuw.',
      'interaction-required': 'Je sessie is verlopen. Log opnieuw in.',
      'not-configured': 'Eigen OneDrive is in deze versie niet ingesteld.',
      other: 'Inloggen lukte niet. Probeer het opnieuw of gebruik de demo.',
    };
    return { kind: e.kind, text: t[e.kind] ?? t.other };
  }
  if (e instanceof GraphError) {
    const t: Record<string, string> = {
      offline: 'Geen internetverbinding. Controleer je verbinding en probeer het opnieuw.',
      throttled: 'OneDrive vraagt ons even te wachten (te veel verzoeken). Probeer het over een minuut opnieuw.',
      aborted: 'Gestopt. Er is niets veranderd.',
      unauthorized: 'Je sessie is verlopen. Log opnieuw in.',
      forbidden: 'Je hebt geen toegang tot deze map.',
      'not-found': 'Deze map bestaat niet (meer).',
    };
    return { kind: e.kind, text: t[e.kind] ?? 'OneDrive gaf een fout. Probeer het opnieuw.' };
  }
  return { kind: 'other', text: 'Er ging iets mis. Probeer het opnieuw of gebruik de demo.' };
}

const Ctx = createContext<LiveCtx | null>(null);

export function LiveProvider({ children }: { children: ReactNode }) {
  const configured = liveConfigured();
  const [p, setP] = useState<Persist>(() => (configured ? sload('live', INITIAL) : INITIAL));
  const [account, setAccount] = useState<Account | null>(null);
  const [phase, setPhase] = useState<LivePhase>(configured && p.mode === 'graph' ? 'restoring' : 'idle');
  const [err, setErr] = useState<{ kind: string; text: string } | null>(null);
  const [files, setFiles] = useState<CandidateFile[]>([]);
  const [info, setInfo] = useState({ truncated: false, skippedRemote: 0 });
  const [progress, setProgress] = useState<LiveCtx['progress']>(null);
  const source = useRef<GraphFileSource | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const [local, setLocal] = useState<LocalLoad | null>(null);
  const [localOutcomes, setLocalOutcomes] = useState<DeleteOutcome[]>([]);
  const [localDenied, setLocalDenied] = useState(false);

  useEffect(() => {
    if (!configured) return;
    // Lege standaardstaat niet opslaan: na "Wis mijn gegevens" blijft er dan echt niets staan.
    if (p.mode === 'demo' && !p.scope && !p.outcomes.length && !p.writeDenied) sclear('live');
    else ssave('live', p);
  }, [p, configured]);

  const client = useCallback(() => new GraphClient(getAuth(), LIVE.graphBase), []);
  const fail = useCallback((e: unknown) => {
    setErr(explainError(e));
    setPhase('error');
  }, []);

  const load = useCallback(async () => {
    if (!p.scope) return false;
    ctrl.current?.abort();
    const c = new AbortController();
    ctrl.current = c;
    setErr(null);
    setPhase('loading');
    setProgress({ files: 0, folders: 0, skipped: 0 });
    const scope = p.scope.kind === 'folder' ? { rootId: p.scope.id, rootPath: [p.scope.name] } : { rootId: 'root', rootPath: [] };
    const src = new GraphFileSource(client(), scope);
    try {
      const f = await src.listCandidates({ limit: p.limit, signal: c.signal, onProgress: setProgress });
      source.current = src;
      setFiles(f);
      setInfo({ truncated: src.lastList?.truncated ?? false, skippedRemote: src.lastList?.skippedRemote ?? 0 });
      setP((x) => ({ ...x, mode: 'graph' }));
      setPhase('ready');
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
  }, [p.scope, p.limit, client, fail]);

  // Na herladen in dit tabblad: stil opnieuw verbinden en de lijst opnieuw ophalen.
  const restored = useRef(false);
  useEffect(() => {
    if (!configured || p.mode !== 'graph' || restored.current) return;
    restored.current = true;
    restoreAccount()
      .then((a) => {
        setAccount(a);
        if (a && p.scope) return load();
        setPhase('idle');
        setP((x) => ({ ...x, mode: 'demo' }));
        return false;
      })
      .catch(fail);
  }, [configured, p.mode, p.scope, load, fail]);

  // MSAL alvast laden, zodat de inlogpopup direct na de klik kan openen.
  useEffect(() => {
    if (configured) restoreAccount().then((a) => a && setAccount(a)).catch(() => {});
  }, [configured]);

  const value = useMemo<LiveCtx>(() => {
    if (local) return localValue();
    return {
      configured,
      mode: configured ? p.mode : 'demo',
      localName: null,
      localCanDelete: false,
      account,
      scope: p.scope,
      limit: p.limit,
      phase,
      error: err?.text ?? null,
      errorKind: err?.kind ?? null,
      files,
      truncated: info.truncated,
      skippedRemote: info.skippedRemote,
      progress,
      outcomes: p.outcomes,
      writeDenied: p.writeDenied,
      async signIn() {
        setErr(null);
        setPhase('signing-in');
        try {
          setAccount(await getAuth().signIn());
          setPhase('idle');
          return true;
        } catch (e) {
          fail(e);
          return false;
        }
      },
      async folders() {
        return listRootFolders(client());
      },
      setScope(s) {
        // Andere map = nieuwe ronde: oude verwijderuitkomsten horen daar niet bij.
        setP((x) => ({ ...x, scope: s, outcomes: JSON.stringify(x.scope) === JSON.stringify(s) ? x.outcomes : [] }));
      },
      setLimit(n) {
        setP((x) => ({ ...x, limit: Math.max(1, Math.min(LIVE.maxLimit, Math.round(n) || LIVE.defaultLimit)) }));
      },
      load,
      abort() {
        ctrl.current?.abort();
      },
      async requestWrite() {
        try {
          await getAuth().getToken(WRITE_SCOPES, { interactive: true });
          setP((x) => ({ ...x, writeDenied: false }));
          return 'granted';
        } catch (e) {
          const k = e instanceof AuthError ? e.kind : 'other';
          setErr(explainError(e));
          if (k === 'consent-denied' || k === 'cancelled' || k === 'admin-consent') {
            setP((x) => ({ ...x, writeDenied: true }));
            return 'denied';
          }
          return 'error';
        }
      },
      async remove(ids, allowShared, onProgress) {
        if (!source.current) throw new Error('Geen geladen OneDrive');
        const c = new AbortController();
        ctrl.current = c;
        const out = await source.current.remove(ids, { confirmed: true, allowShared, signal: c.signal, onProgress });
        setP((x) => {
          const prev = new Map(x.outcomes.map((o) => [o.id, o]));
          // Een eerder bevestigde verwijdering wordt nooit overschreven door een latere poging.
          for (const o of out) if (prev.get(o.id)?.status !== 'confirmed') prev.set(o.id, o);
          return { ...x, outcomes: [...prev.values()] };
        });
        return out;
      },
      useDemo() {
        ctrl.current?.abort();
        setLocal(null);
        setFiles([]);
        setErr(null);
        setPhase('idle');
        setP((x) => ({ ...x, mode: 'demo' }));
      },
      openLocal,
      async disconnect() {
        ctrl.current?.abort();
        try {
          await getAuth().disconnect();
        } catch {
          /* al weg */
        }
        setAccount(null);
        setFiles([]);
        source.current = null;
        sclear('flow-live');
        setPhase('idle');
        setP({ ...INITIAL });
      },
      async wipe() {
        ctrl.current?.abort();
        if (configured) {
          try {
            await getAuth().disconnect();
          } catch {
            /* niets */
          }
        }
        wipeStudentData();
        setAccount(null);
        setFiles([]);
        source.current = null;
        setPhase('idle');
        setP({ ...INITIAL });
      },
    };

    function openLocal(l: LocalLoad) {
      ctrl.current?.abort();
      setErr(null);
      setLocalOutcomes([]);
      setLocalDenied(false);
      setP((x) => ({ ...x, mode: 'demo' }));
      setLocal(l);
    }

    /** De modus 'local': zelfde vorm, andere bron. Inloggen en OneDrive-mappen bestaan hier niet. */
    function localValue(): LiveCtx {
      const l = local!;
      const leave = () => {
        ctrl.current?.abort();
        setLocal(null);
        setLocalOutcomes([]);
        setErr(null);
      };
      return {
        configured,
        mode: 'local',
        localName: l.name,
        localCanDelete: Boolean(l.root) && canDeleteHere(),
        account: null,
        scope: null,
        limit: l.files.length,
        phase: 'ready',
        error: err?.text ?? null,
        errorKind: err?.kind ?? null,
        files: l.files,
        truncated: l.truncated,
        skippedRemote: 0,
        progress: null,
        outcomes: localOutcomes,
        writeDenied: localDenied,
        signIn: async () => false,
        folders: async () => [],
        setScope() {},
        setLimit() {},
        load: async () => true,
        abort() {
          ctrl.current?.abort();
        },
        async requestWrite() {
          setErr(null);
          if (await requestLocalWrite(l.root)) {
            setLocalDenied(false);
            return 'granted';
          }
          setLocalDenied(true);
          setErr({ kind: 'consent-denied', text: 'Je browser kreeg geen toestemming om in deze map te verwijderen.' });
          return 'denied';
        },
        async remove(ids, _allowShared, onProgress) {
          const c = new AbortController();
          ctrl.current = c;
          const out = await deleteLocalFiles(l.known, ids, { confirmed: true, signal: c.signal, onProgress });
          setLocalOutcomes((prev) => {
            const m = new Map(prev.map((o) => [o.id, o]));
            for (const o of out) if (m.get(o.id)?.status !== 'confirmed') m.set(o.id, o);
            return [...m.values()];
          });
          return out;
        },
        useDemo: leave,
        openLocal,
        async disconnect() {
          leave();
        },
        async wipe() {
          leave();
          wipeStudentData();
        },
      };
    }
  }, [configured, p, account, phase, err, files, info, progress, load, fail, client, local, localOutcomes, localDenied]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLive() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useLive buiten LiveProvider');
  return c;
}

/** Labels voor de bovenbalk: nooit 'voorbeeldgegevens' bij echte bestanden en andersom. */
export function sourceBadge(mode: Mode, scope: Scope | null, localName?: string | null): string {
  if (mode === 'demo') return 'Voorbeeldgegevens';
  if (mode === 'local') return localName ? `Eigen map: ${localName}` : 'Eigen bestanden';
  if (!scope) return 'Echte OneDrive';
  return scope.kind === 'all' ? 'Echte OneDrive, hele OneDrive' : `Echte OneDrive, testmap ${scope.name}`;
}
