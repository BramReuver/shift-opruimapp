/**
 * Onderzoekslogging voor sessies met een echte OneDrive.
 * Regel: alleen aantallen, groottes en tijden. Nooit bestandsnamen, paden, mappen of id's.
 * buildLiveLog() maakt het record; assertNoFileData() controleert het vóór elke opslag.
 */
import type { CandidateFile } from '../domain/types';
import type { DeletionLedger } from '../domain/deletion';
import { load, save } from '../services/storage';

export interface LiveRunLog {
  v: 1;
  /** Dag (YYYY-MM-DD), geen tijdstip: minder herleidbaar. */
  day: string;
  scope: 'testmap' | 'hele-onedrive';
  loaded: number;
  truncated: boolean;
  weg: number;
  bewaar: number;
  later: number;
  bytesWeg: number;
  simulatedN: number;
  selfReportedN: number;
  selfReportedBytes: number;
  confirmedN: number;
  confirmedBytes: number;
  failedN: number;
  /** Seconden van start tot klaar met swipen, en tot het einde. */
  swipeSec: number | null;
  totalSec: number | null;
}

/** De enige toegestane sleutels; alle waarden zijn getallen of booleans, behalve 'day' en 'scope' (vaste waarden). */
const NUMERIC_KEYS = new Set<keyof LiveRunLog>(['v', 'loaded', 'weg', 'bewaar', 'later', 'bytesWeg', 'simulatedN', 'selfReportedN', 'selfReportedBytes', 'confirmedN', 'confirmedBytes', 'failedN', 'swipeSec', 'totalSec']);

export function buildLiveLog(i: {
  now: number;
  scope: 'folder' | 'all';
  loaded: number;
  truncated: boolean;
  counts: { weg: number; bewaar: number; later: number; wegBytes: number };
  ledger: DeletionLedger;
  startedAt: number | null;
  swipeDoneAt: number | null;
}): LiveRunLog {
  const sec = (a: number | null, b: number | null) => (a && b ? Math.max(0, Math.round((b - a) / 1000)) : null);
  return {
    v: 1,
    day: new Date(i.now).toISOString().slice(0, 10),
    scope: i.scope === 'folder' ? 'testmap' : 'hele-onedrive',
    loaded: i.loaded,
    truncated: i.truncated,
    weg: i.counts.weg,
    bewaar: i.counts.bewaar,
    later: i.counts.later,
    bytesWeg: i.counts.wegBytes,
    simulatedN: i.ledger.simulated.n,
    selfReportedN: i.ledger.selfReported.n,
    selfReportedBytes: i.ledger.selfReported.bytes,
    confirmedN: i.ledger.confirmed.n,
    confirmedBytes: i.ledger.confirmed.bytes,
    failedN: i.ledger.failed,
    swipeSec: sec(i.startedAt, i.swipeDoneAt),
    totalSec: sec(i.startedAt, i.now),
  };
}

/**
 * Gooit een fout als het record iets anders bevat dan getallen, booleans en de vaste waarden,
 * of als er (deel van) een bestandsnaam, map of id in staat.
 */
export function assertNoFileData(rec: unknown, files: readonly CandidateFile[] = []): asserts rec is LiveRunLog {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('Ongeldig logrecord');
  for (const [k, v] of Object.entries(rec)) {
    if (k === 'day') {
      if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw new Error('Ongeldige dag');
    } else if (k === 'scope') {
      if (v !== 'testmap' && v !== 'hele-onedrive') throw new Error('Ongeldige scope');
    } else if (k === 'truncated') {
      if (typeof v !== 'boolean') throw new Error('Ongeldig veld');
    } else if (NUMERIC_KEYS.has(k as keyof LiveRunLog)) {
      if (v !== null && typeof v !== 'number') throw new Error(`Veld ${k} moet een getal zijn`);
    } else {
      throw new Error(`Niet toegestaan veld in onderzoekslog: ${k}`);
    }
  }
  const text = JSON.stringify(rec).toLowerCase();
  for (const f of files) {
    const parts = [f.id, f.name, f.name.replace(/\.[^.]+$/, ''), ...f.location.split(' › ').filter((p) => p !== 'OneDrive')];
    for (const p of parts) if (p && p.length >= 3 && text.includes(p.toLowerCase())) throw new Error('Bestandsgegevens in onderzoekslog');
  }
}

/** Slaat een run op (lokaal, apart van de demo-onderzoeksdata). */
export function appendLiveLog(rec: LiveRunLog, files: readonly CandidateFile[]) {
  assertNoFileData(rec, files);
  const store = load<{ runs: LiveRunLog[] }>('research-live', { runs: [] });
  save('research-live', { runs: [...store.runs, rec] });
}

export function loadLiveLogs(): LiveRunLog[] {
  return load<{ runs: LiveRunLog[] }>('research-live', { runs: [] }).runs;
}
