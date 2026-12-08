/**
 * VOORBEREIDING Microsoft Graph-koppeling — NIET ACTIEF.
 *
 * Deze klasse beschrijft hoe de opruimomgeving met een echt Saxion-account kan werken.
 * Activeren vereist (zie docs/INTEGRATIE.md):
 *  1. App-registratie in Saxion Entra ID (Azure AD) door Saxion IT, met redirect-URI.
 *  2. Gedelegeerde rechten: Files.Read (inzicht) en Files.ReadWrite (opruimen),
 *     met beheerdersgoedkeuring en een DPIA/privacytoets.
 *  3. MSAL (@azure/msal-browser) voor inloggen met PKCE; tokens alleen in geheugen/sessionStorage.
 *
 * Principes die in de code geborgd moeten blijven:
 *  - Nooit automatisch verwijderen: remove() wordt alleen aangeroepen na expliciete bevestiging.
 *  - DELETE /me/drive/items/{id} verplaatst naar de OneDrive-prullenbak (93 dagen herstelbaar).
 *  - Status 'confirmed' alleen bij HTTP 204 van Graph; anders blijft het bestand staan.
 */
import type { CandidateFile, DeletionStatus } from '../domain/types';
import type { FileSource } from './fileSource';

export const GRAPH = {
  base: 'https://graph.microsoft.com/v1.0',
  scopes: ['Files.Read', 'Files.ReadWrite'],
  endpoints: {
    quota: '/me/drive?$select=quota',
    // Kandidaten: alle items, gesorteerd op laatst gewijzigd (oud eerst), met delen-informatie.
    children: '/me/drive/root/search(q=\'\')?$select=id,name,size,file,parentReference,lastModifiedDateTime,shared&$top=200',
    item: (id: string) => `/me/drive/items/${id}`,
    permissions: (id: string) => `/me/drive/items/${id}/permissions`,
  },
  clientId: import.meta.env.VITE_GRAPH_CLIENT_ID as string | undefined,
  tenantId: import.meta.env.VITE_GRAPH_TENANT_ID as string | undefined,
};

export const graphConfigured = () => Boolean(GRAPH.clientId && GRAPH.tenantId);

interface DriveItem {
  id: string;
  name: string;
  size: number;
  lastModifiedDateTime: string;
  parentReference?: { path?: string };
  shared?: { scope?: string };
  file?: { hashes?: { quickXorHash?: string } };
}

/** Zet een Graph driveItem om naar het interne model. Puur en testbaar. */
export function mapDriveItem(item: DriveItem, sharedCount = 0): CandidateFile {
  const path = (item.parentReference?.path ?? '').replace(/^\/drive\/root:?/, '');
  const parts = path.split('/').filter(Boolean);
  const lower = path.toLowerCase();
  const origin: CandidateFile['origin'] = lower.includes('download')
    ? 'downloads'
    : lower.includes('schermafbeelding') || lower.includes('screenshot')
      ? 'screenshots'
      : lower.includes('bureaublad') || lower.includes('desktop')
        ? 'desktop'
        : sharedCount > 0
          ? 'shared-project'
          : lower.includes('afbeelding') || lower.includes('picture')
            ? 'pictures'
            : 'documents';
  return {
    id: item.id,
    name: item.name,
    ext: (item.name.split('.').pop() ?? '').toLowerCase(),
    sizeBytes: item.size,
    location: ['OneDrive', ...parts].join(' › '),
    lastUsed: item.lastModifiedDateTime,
    sharedWith: sharedCount,
    origin,
    contentHash: item.file?.hashes?.quickXorHash,
  };
}

export class GraphFileSource implements FileSource {
  readonly kind = 'graph' as const;
  readonly label = 'Jouw OneDrive';
  readonly isLive = true;
  constructor(private getToken: () => Promise<string>) {}

  private async call(path: string, init?: RequestInit) {
    const token = await this.getToken();
    return fetch(GRAPH.base + path, { ...init, headers: { Authorization: `Bearer ${token}`, ...(init?.headers ?? {}) } });
  }

  async listCandidates(): Promise<CandidateFile[]> {
    const res = await this.call(GRAPH.endpoints.children);
    if (!res.ok) throw new Error(`Graph ${res.status}`);
    const data = (await res.json()) as { value: DriveItem[] };
    return data.value.filter((i) => i.file).map((i) => mapDriveItem(i, i.shared ? 1 : 0));
  }

  async remove(ids: string[]): Promise<{ id: string; status: DeletionStatus }[]> {
    const out: { id: string; status: DeletionStatus }[] = [];
    for (const id of ids) {
      const res = await this.call(GRAPH.endpoints.item(id), { method: 'DELETE' });
      // Alleen een 204 telt als technisch bevestigd. Mislukt = niet in de lijst.
      if (res.status === 204) out.push({ id, status: 'confirmed' });
    }
    return out;
  }
}
