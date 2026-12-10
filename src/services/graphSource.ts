/**
 * Echte OneDrive via Microsoft Graph — de modus "Gebruik mijn eigen OneDrive".
 *
 * Veiligheidsregels die deze module afdwingt (ook als de UI een fout zou maken):
 *  1. Verwijderen alleen via remove() met { confirmed: true } vanuit het bevestigingsscherm.
 *  2. Alleen DELETE /me/drive/items/{id}: dat verplaatst naar de OneDrive-prullenbak.
 *     Nooit permanentDelete, nooit de prullenbak legen.
 *  3. Alleen bestanden uit de laatst geladen lijst (dus binnen de gekozen testmap), geen mappen.
 *     Gedeelde bestanden alleen als de student die rij apart heeft aangevinkt.
 *     "Gedeeld met mij"-items (remoteItem) worden niet eens geladen.
 *  4. 'confirmed' alleen als DELETE 204 gaf én een vervolg-GET 404 geeft.
 *  5. If-Match met de eTag: is het bestand sinds het laden gewijzigd, dan 412 en blijft het staan.
 */
import type { CandidateFile, DeleteFailReason, DeleteOutcome } from '../domain/types';
import { GraphClient, GraphError } from './graph/client';
import { READ_SCOPES, WRITE_SCOPES } from './graph/config';
import type { FileSource, ListOptions, RemoveOptions } from './fileSource';

/** Alleen de velden die de app nodig heeft. eTag is extra nodig om "gewijzigd sinds laden" te herkennen. */
export const SELECT = 'id,name,size,file,folder,parentReference,fileSystemInfo,lastModifiedDateTime,shared,remoteItem,webUrl,eTag';
export const PAGE_SIZE = 200;

export interface DriveItem {
  id: string;
  name: string;
  size?: number;
  eTag?: string;
  webUrl?: string;
  lastModifiedDateTime?: string;
  fileSystemInfo?: { lastAccessedDateTime?: string; lastModifiedDateTime?: string };
  parentReference?: { id?: string; path?: string };
  shared?: { scope?: string; owner?: unknown };
  file?: { mimeType?: string; hashes?: { quickXorHash?: string } };
  folder?: { childCount?: number };
  remoteItem?: unknown;
}

interface Page {
  value: DriveItem[];
  '@odata.nextLink'?: string;
}

export const childrenPath = (folderId: string) =>
  `${folderId === 'root' ? '/me/drive/root/children' : `/me/drive/items/${encodeURIComponent(folderId)}/children`}?$select=${SELECT}&$top=${PAGE_SIZE}`;

/** Zet een Graph driveItem om naar het interne model. Puur en getest. */
export function mapDriveItem(item: DriveItem, folderPath: string[], parentShared = false): CandidateFile {
  const lower = folderPath.join('/').toLowerCase();
  const shared = Boolean(item.shared) || parentShared;
  const origin: CandidateFile['origin'] = lower.includes('download')
    ? 'downloads'
    : lower.includes('schermafbeelding') || lower.includes('screenshot')
      ? 'screenshots'
      : lower.includes('bureaublad') || lower.includes('desktop')
        ? 'desktop'
        : shared
          ? 'shared-project'
          : lower.includes('afbeelding') || lower.includes('picture')
            ? 'pictures'
            : 'documents';
  const accessed = item.fileSystemInfo?.lastAccessedDateTime;
  const modified = item.lastModifiedDateTime ?? item.fileSystemInfo?.lastModifiedDateTime ?? null;
  const name = item.name;
  return {
    id: item.id,
    name,
    ext: name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '',
    sizeBytes: item.size ?? 0,
    location: ['OneDrive', ...folderPath].join(' › '),
    lastUsed: accessed ?? modified,
    lastUsedKind: accessed ? 'opened' : 'modified',
    sharedWith: shared ? 1 : 0,
    sharedCountKnown: shared ? false : undefined,
    origin,
    contentHash: item.file?.hashes?.quickXorHash,
    etag: item.eTag,
    webUrl: item.webUrl,
    lastModified: modified,
  };
}

export interface ListProgress {
  files: number;
  folders: number;
  skipped: number;
}

export interface ListResult {
  files: CandidateFile[];
  truncated: boolean;
  skippedRemote: number;
}

/**
 * Loopt de gekozen map (of de hele OneDrive) recursief door, breedte-eerst,
 * met paginering via @odata.nextLink. Stopt bij de limiet. Mappen en remoteItems
 * worden nooit kandidaat.
 */
export async function listDriveFiles(client: GraphClient, opts: { rootId: string; rootPath: string[]; limit: number; signal?: AbortSignal; onProgress?: (p: ListProgress) => void }): Promise<ListResult> {
  // Is de gekozen map zelf gedeeld? Dan geldt alles erin als gedeeld (bestanden erin hebben dat vaak niet zelf).
  let rootShared = false;
  if (opts.rootId !== 'root') {
    const root = await client.json<DriveItem>(`/me/drive/items/${encodeURIComponent(opts.rootId)}?$select=id,shared,remoteItem`, { scopes: READ_SCOPES, signal: opts.signal });
    rootShared = Boolean(root.shared || root.remoteItem);
  }
  const queue: { id: string; path: string[]; shared: boolean }[] = [{ id: opts.rootId, path: opts.rootPath, shared: rootShared }];
  const files: CandidateFile[] = [];
  let folders = 0;
  let skippedRemote = 0;
  let truncated = false;
  while (queue.length && !truncated) {
    const folder = queue.shift()!;
    folders++;
    let next: string | undefined = childrenPath(folder.id);
    while (next) {
      const page: Page = await client.json<Page>(next, { scopes: READ_SCOPES, signal: opts.signal });
      for (const item of page.value) {
        if (item.remoteItem) {
          skippedRemote++;
          continue;
        }
        if (item.folder) {
          queue.push({ id: item.id, path: [...folder.path, item.name], shared: folder.shared || Boolean(item.shared) });
          continue;
        }
        if (!item.file) continue;
        if (files.length >= opts.limit) {
          truncated = true;
          break;
        }
        files.push(mapDriveItem(item, folder.path, folder.shared));
      }
      opts.onProgress?.({ files: files.length, folders, skipped: skippedRemote });
      next = truncated ? undefined : page['@odata.nextLink'];
    }
  }
  return { files, truncated, skippedRemote };
}

export interface FolderInfo {
  id: string;
  name: string;
  childCount: number;
}

/** Mappen direct onder de hoofdmap (eigen mappen; "gedeeld met mij" niet). */
export async function listRootFolders(client: GraphClient, signal?: AbortSignal): Promise<FolderInfo[]> {
  const out: FolderInfo[] = [];
  let next: string | undefined = childrenPath('root');
  while (next) {
    const page: Page = await client.json<Page>(next, { scopes: READ_SCOPES, signal });
    for (const i of page.value) if (i.folder && !i.remoteItem) out.push({ id: i.id, name: i.name, childCount: i.folder.childCount ?? 0 });
    next = page['@odata.nextLink'];
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'nl'));
}

const reasonFor = (e: unknown): DeleteFailReason => {
  if (e instanceof GraphError) {
    if (e.kind === 'offline') return 'offline';
    if (e.kind === 'aborted') return 'aborted';
    if (e.kind === 'throttled') return 'throttled';
    if (e.kind === 'forbidden' || e.kind === 'unauthorized') return 'forbidden';
  }
  return 'error';
};

/**
 * Verplaatst bestanden één voor één naar de prullenbak en controleert elk resultaat.
 * Puur op de client: makkelijk te testen met een nep-fetch.
 */
export async function deleteDriveFiles(client: GraphClient, known: ReadonlyMap<string, CandidateFile>, ids: readonly string[], o: RemoveOptions): Promise<DeleteOutcome[]> {
  if (o.confirmed !== true) throw new Error('Verwijderen vereist een expliciete bevestiging');
  const out: DeleteOutcome[] = [];
  let stop: DeleteFailReason | null = null;
  for (const id of ids) {
    const f = known.get(id);
    const bytes = f?.sizeBytes ?? 0;
    const fail = (reason: DeleteFailReason) => out.push({ id, status: 'failed', reason, bytes });
    if (stop) {
      fail(stop);
    } else if (!f) {
      fail('not-in-scope');
    } else if (f.sharedWith > 0 && !o.allowShared.has(id)) {
      fail('shared-not-allowed');
    } else {
      const path = `/me/drive/items/${encodeURIComponent(id)}`;
      const stopOn = (r: DeleteFailReason) => {
        if (r === 'offline' || r === 'aborted' || r === 'forbidden') stop = r;
      };
      let del: Response | null = null;
      try {
        del = await client.request(path, { method: 'DELETE', scopes: WRITE_SCOPES, headers: f.etag ? { 'If-Match': f.etag } : {}, signal: o.signal, raw: true });
      } catch (e) {
        const r = reasonFor(e);
        fail(r);
        stopOn(r);
      }
      if (del?.status === 204) {
        // Controle: bestaat het item nog? Alleen 404 telt als technisch bevestigd.
        // Mislukt de controle zelf, dan is het bestand wél verwijderd maar niet bevestigd: nooit "niet verwijderd" melden.
        try {
          const check = await client.request(`${path}?$select=id`, { scopes: READ_SCOPES, signal: o.signal, raw: true });
          if (check.status === 404) out.push({ id, status: 'confirmed', bytes });
          else fail('unverified');
        } catch (e) {
          fail('unverified');
          stopOn(reasonFor(e));
        }
      } else if (del) {
        if (del.status === 404) fail('not-found');
        else if (del.status === 412) fail('changed');
        else if (del.status === 403) fail('forbidden');
        else fail('error');
      }
    }
    o.onProgress?.(out.length, ids.length);
  }
  return out;
}

export class GraphFileSource implements FileSource {
  readonly kind = 'graph' as const;
  readonly label = 'Jouw OneDrive';
  readonly isLive = true;
  private known = new Map<string, CandidateFile>();
  lastList: ListResult | null = null;

  constructor(private client: GraphClient, private scope: { rootId: string; rootPath: string[] }) {}

  async listCandidates(o: ListOptions = {}): Promise<CandidateFile[]> {
    const r = await listDriveFiles(this.client, { ...this.scope, limit: o.limit ?? 300, signal: o.signal, onProgress: o.onProgress });
    this.known = new Map(r.files.map((f) => [f.id, f]));
    this.lastList = r;
    return r.files;
  }

  remove(ids: string[], o: RemoveOptions): Promise<DeleteOutcome[]> {
    return deleteDriveFiles(this.client, this.known, ids, o);
  }
}
