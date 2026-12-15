/**
 * Bestanden uit een map op de eigen computer — de modus "Kies een map op je computer".
 *
 * - Map kiezen en swipen werkt in elke browser (<input webkitdirectory> of losse bestanden).
 * - Echt verwijderen kan alleen waar de browser de File System Access API heeft
 *   (Chrome en Edge op een laptop/desktop): showDirectoryPicker + removeEntry.
 * - De app leest alleen naam, grootte, map en datum. Er wordt niets geüpload of opgeslagen.
 *
 * Veiligheidsregels die deze module afdwingt (ook als de UI een fout zou maken):
 *  1. Verwijderen alleen via deleteLocalFiles() met { confirmed: true } vanuit het bevestigingsscherm.
 *  2. Alleen bestanden uit de laatst geladen lijst, nooit mappen.
 *  3. Is het bestand sinds het laden gewijzigd (andere grootte of datum), dan blijft het staan.
 *  4. 'confirmed' alleen als het bestand daarna echt niet meer in de map staat.
 * Let op: de browser verwijdert direct, niet via de prullenbak van de computer.
 */
import type { CandidateFile, DeleteFailReason, DeleteOutcome } from '../domain/types';
import { originFor } from '../domain/origin';

/** Minimale typen: de File System Access API staat (nog) niet volledig in lib.dom. */
export interface DirHandle {
  kind: 'directory';
  name: string;
  values(): AsyncIterable<DirHandle | FileHandle>;
  getFileHandle(name: string): Promise<FileHandle>;
  removeEntry(name: string): Promise<void>;
  requestPermission?(d: { mode: 'read' | 'readwrite' }): Promise<'granted' | 'denied' | 'prompt'>;
}
export interface FileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
}

type PickerWindow = Window & { showDirectoryPicker?: (o?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<DirHandle> };

/** Kan deze browser zelf verwijderen? Alleen Chrome/Edge op desktop, via https of localhost. */
export function canDeleteHere(w: PickerWindow = window): boolean {
  return typeof w.showDirectoryPicker === 'function' && w.isSecureContext;
}

export const LOCAL_LIMIT = 300;

/** Systeem- en tijdelijke bestanden die nooit op de kaartstapel horen. */
export function isJunk(name: string): boolean {
  const n = name.toLowerCase();
  return n.startsWith('.') || n.startsWith('~$') || n === 'desktop.ini' || n === 'thumbs.db' || n.endsWith('.tmp');
}
const SKIP_DIR = (name: string) => name.startsWith('.') || name === 'node_modules' || name === '$RECYCLE.BIN';

export interface RawLocal {
  /** Pad vanaf de gekozen map, zonder de bestandsnaam: ['Opdrachten', 'oud']. */
  dirPath: string[];
  name: string;
  size: number;
  lastModified: number;
  /** Alleen bij showDirectoryPicker: de map waar het bestand in staat, om het te kunnen verwijderen. */
  dir?: DirHandle;
}

/** Zet een lokaal bestand om naar het interne model. Puur en getest. */
export function mapLocalFile(r: RawLocal, rootName: string): CandidateFile {
  const path = [rootName, ...r.dirPath].filter(Boolean);
  const modified = r.lastModified ? new Date(r.lastModified).toISOString() : null;
  return {
    id: [...r.dirPath, r.name].join('/'),
    name: r.name,
    ext: r.name.includes('.') ? (r.name.split('.').pop() ?? '').toLowerCase() : '',
    sizeBytes: r.size,
    location: path.join(' › ') || 'Gekozen bestanden',
    // Browsers geven geen "laatst geopend", alleen "laatst gewijzigd".
    lastUsed: modified,
    lastUsedKind: 'modified',
    sharedWith: 0,
    origin: originFor(path),
    lastModified: modified,
  };
}

export interface LocalLoad {
  name: string;
  files: CandidateFile[];
  /** id → gegevens om te kunnen verwijderen (alleen bij showDirectoryPicker). */
  known: Map<string, RawLocal>;
  root: DirHandle | null;
  truncated: boolean;
  total: number;
}

/** Filtert rommel weg en houdt de oudste bestanden over (die zijn het interessantst om op te ruimen). */
export function toLoad(raw: RawLocal[], rootName: string, root: DirHandle | null, limit = LOCAL_LIMIT): LocalLoad {
  const useful = raw.filter((r) => !isJunk(r.name) && !r.dirPath.some(SKIP_DIR));
  const picked = [...useful].sort((a, b) => a.lastModified - b.lastModified).slice(0, limit);
  const files = picked.map((r) => mapLocalFile(r, rootName));
  return {
    name: rootName,
    files,
    known: new Map(picked.map((r, i) => [files[i].id, r])),
    root,
    truncated: useful.length > picked.length,
    total: useful.length,
  };
}

/** Elke browser: bestanden uit <input type="file" webkitdirectory> of <input multiple>. */
export function loadFromFileList(list: ArrayLike<File>): LocalLoad {
  const raw: RawLocal[] = [];
  let rootName = '';
  for (const f of Array.from(list)) {
    const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || '';
    const parts = rel ? rel.split('/') : [f.name];
    if (parts.length > 1) rootName ||= parts[0];
    raw.push({ dirPath: parts.slice(1, -1), name: f.name, size: f.size, lastModified: f.lastModified });
  }
  return toLoad(raw, rootName, null);
}

/** Chrome/Edge: de gekozen map recursief doorlopen. Leest alleen metadata, niet de inhoud. */
export async function loadFromHandle(root: DirHandle, onProgress?: (files: number) => void): Promise<LocalLoad> {
  const raw: RawLocal[] = [];
  const walk = async (dir: DirHandle, path: string[]) => {
    for await (const entry of dir.values()) {
      if (entry.kind === 'directory') {
        if (!SKIP_DIR(entry.name)) await walk(entry, [...path, entry.name]);
      } else if (!isJunk(entry.name)) {
        const f = await entry.getFile();
        raw.push({ dirPath: path, name: entry.name, size: f.size, lastModified: f.lastModified, dir });
        if (raw.length % 25 === 0) onProgress?.(raw.length);
      }
      // Grote mappen: stop ruim na de limiet, we tonen toch alleen de oudste.
      if (raw.length >= LOCAL_LIMIT * 10) return;
    }
  };
  await walk(root, []);
  onProgress?.(raw.length);
  return toLoad(raw, root.name, root);
}

/** Opent de mapkiezer van Chrome/Edge. null = de student sloot het venster. */
export async function pickDirectory(): Promise<DirHandle | null> {
  try {
    return (await (window as PickerWindow).showDirectoryPicker!({ mode: 'read', id: 'shift-opruimen' })) ?? null;
  } catch (e) {
    if ((e as DOMException)?.name === 'AbortError') return null;
    throw e;
  }
}

/** Vraagt schrijfrechten op de gekozen map. Alleen aanroepen na een klik van de student. */
export async function requestLocalWrite(root: DirHandle | null): Promise<boolean> {
  if (!root) return false;
  if (typeof root.requestPermission !== 'function') return true; // bijv. de testmap in browseropslag
  try {
    return (await root.requestPermission({ mode: 'readwrite' })) === 'granted';
  } catch {
    return false;
  }
}

const reasonFor = (e: unknown): DeleteFailReason => {
  const n = (e as DOMException)?.name;
  if (n === 'NotFoundError') return 'not-found';
  if (n === 'NotAllowedError' || n === 'SecurityError') return 'forbidden';
  if (n === 'NoModificationAllowedError' || n === 'InvalidModificationError') return 'forbidden';
  return 'error';
};

/** Verwijdert bestanden één voor één en controleert daarna of ze echt weg zijn. */
export async function deleteLocalFiles(
  known: ReadonlyMap<string, RawLocal>,
  ids: readonly string[],
  o: { confirmed: true; signal?: AbortSignal; onProgress?: (done: number, total: number) => void },
): Promise<DeleteOutcome[]> {
  if (o.confirmed !== true) throw new Error('Verwijderen vereist een expliciete bevestiging');
  const out: DeleteOutcome[] = [];
  let stop: DeleteFailReason | null = null;
  for (const id of ids) {
    const r = known.get(id);
    const bytes = r?.size ?? 0;
    const fail = (reason: DeleteFailReason) => out.push({ id, status: 'failed', reason, bytes });
    if (!stop && o.signal?.aborted) stop = 'aborted';
    if (stop) fail(stop);
    else if (!r?.dir) fail('not-in-scope');
    else {
      try {
        const now = await (await r.dir.getFileHandle(r.name)).getFile();
        if (now.size !== r.size || now.lastModified !== r.lastModified) {
          fail('changed');
        } else {
          await r.dir.removeEntry(r.name);
          // Controle: staat het bestand er nog? Alleen "niet gevonden" telt als bevestigd.
          try {
            await r.dir.getFileHandle(r.name);
            fail('unverified');
          } catch (e) {
            if ((e as DOMException)?.name === 'NotFoundError') out.push({ id, status: 'confirmed', bytes });
            else fail('unverified');
          }
        }
      } catch (e) {
        const reason = reasonFor(e);
        fail(reason);
        if (reason === 'forbidden') stop = reason;
      }
    }
    o.onProgress?.(out.length, ids.length);
  }
  return out;
}
