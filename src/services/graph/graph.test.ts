import { describe, expect, it, vi } from 'vitest';
import { GraphClient, retryAfterMs } from './client';
import { AuthError, classifyAuthError, type AuthClient } from './auth';
import { safeGraphBase, defaultRedirectUri } from './config';
import { deleteDriveFiles, listDriveFiles, listRootFolders, mapDriveItem, type DriveItem } from '../graphSource';
import { classify } from '../../domain/classify';
import { ledger } from '../../domain/deletion';
import { explainError } from '../../state/live';
import type { CandidateFile } from '../../domain/types';

const BASE = 'https://graph.microsoft.com/v1.0';
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 10);
const iso = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString();

/** Nep-auth: telt verzoeken en kan een vernieuwd token geven. */
function fakeAuth() {
  const calls: { scopes: readonly string[]; forceRefresh?: boolean }[] = [];
  const auth: AuthClient = {
    signIn: async () => ({ name: 't', username: 't', kind: 'persoonlijk' }),
    account: () => ({ name: 't', username: 't', kind: 'persoonlijk' }),
    getToken: async (scopes, o = {}) => {
      calls.push({ scopes, forceRefresh: o.forceRefresh });
      return o.forceRefresh ? 'fresh' : scopes.includes('Files.ReadWrite') ? 'write' : 'read';
    },
    hasScopes: async () => true,
    disconnect: async () => {},
  };
  return { auth, calls };
}

type Handler = (url: string, init: RequestInit) => Response | Promise<Response>;
const json = (body: unknown, status = 200, headers: Record<string, string> = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const empty = (status: number, headers: Record<string, string> = {}) => new Response(null, { status, headers });

function setup(handler: Handler) {
  const { auth, calls } = fakeAuth();
  const log: { method: string; url: string; headers: Record<string, string> }[] = [];
  const fetcher = vi.fn(async (u: RequestInfo | URL, init: RequestInit = {}) => {
    const url = String(u);
    log.push({ method: init.method ?? 'GET', url, headers: (init.headers ?? {}) as Record<string, string> });
    return handler(url, init);
  }) as unknown as typeof fetch;
  const sleeps: number[] = [];
  const client = new GraphClient(auth, BASE, fetcher, async (ms) => void sleeps.push(ms));
  return { client, log, calls, sleeps };
}

const file = (id: string, name: string, size: number, extra: Partial<DriveItem> = {}): DriveItem => ({
  id, name, size, file: {}, eTag: `"${id}-1"`, lastModifiedDateTime: iso(400), parentReference: { id: 'P' }, ...extra,
});

/* Een kleine drive: testmap T met paginering, een submap S, een gedeelde map G, een remoteItem en een map buiten de test. */
function drive(): Handler {
  return (url) => {
    const u = new URL(url);
    const p = u.pathname.replace('/v1.0', '');
    if (p === '/me/drive/items/T') return json({ id: 'T' });
    if (p === '/me/drive/items/T2') return json({ id: 'T2', shared: { scope: 'users' } });
    if (p === '/me/drive/items/T2/children') return json({ value: [file('z', 'los.docx', 10)] });
    if (p === '/me/drive/root/children') return json({ value: [{ id: 'T', name: 'SHIFT-test', folder: { childCount: 6 } }, { id: 'D', name: 'Documenten', folder: { childCount: 1 } }, { id: 'X', name: 'Gedeeld met mij', remoteItem: {}, folder: {} }] });
    if (p === '/me/drive/items/T/children' && !u.searchParams.get('$skiptoken'))
      return json({ value: [file('a', 'Verslag_v1.docx', 1000), file('b', 'Verslag_v2.docx', 1200, { lastModifiedDateTime: iso(10) }), { id: 'S', name: 'Sub', folder: { childCount: 2 } }], '@odata.nextLink': `${BASE}/me/drive/items/T/children?$skiptoken=2` });
    if (p === '/me/drive/items/T/children') return json({ value: [file('c', 'Download (1).pdf', 5000), file('r', 'van een ander.docx', 10, { remoteItem: {} }), file('sh', 'Groepsplan.docx', 300, { shared: { scope: 'users' } }), { id: 'G', name: 'Projectgroep', folder: {}, shared: { scope: 'users' } }] });
    if (p === '/me/drive/items/S/children') return json({ value: [file('d1', 'foto.jpg', 777, { fileSystemInfo: { lastAccessedDateTime: iso(30) } }), file('d2', 'Download (1).pdf', 5000)] });
    if (p === '/me/drive/items/G/children') return json({ value: [file('g1', 'Notulen.docx', 50)] });
    if (p === '/me/drive/items/D/children') return json({ value: [file('never', 'Belangrijk.docx', 1)] });
    return empty(404);
  };
}

describe('listDriveFiles', () => {
  it('volgt @odata.nextLink, gaat recursief en slaat mappen en remoteItems over', async () => {
    const { client, log } = setup(drive());
    const progress: number[] = [];
    const r = await listDriveFiles(client, { rootId: 'T', rootPath: ['SHIFT-test'], limit: 300, onProgress: (p) => progress.push(p.files) });
    expect(r.files.map((f) => f.id).sort()).toEqual(['a', 'b', 'c', 'd1', 'd2', 'g1', 'sh']);
    expect(r.skippedRemote).toBe(1);
    expect(r.truncated).toBe(false);
    expect(log.some((l) => l.url.includes('$skiptoken=2'))).toBe(true);
    // Alleen binnen de testmap: de map Documenten wordt nooit gelezen.
    expect(log.some((l) => l.url.includes('/items/D/'))).toBe(false);
    expect(log.every((l) => l.url.includes('$select=') || l.url.includes('$skiptoken'))).toBe(true);
    expect(progress.at(-1)).toBe(7);
  });

  it('vraagt alleen de nodige velden', async () => {
    const { client, log } = setup(drive());
    await listDriveFiles(client, { rootId: 'T', rootPath: ['SHIFT-test'], limit: 300 });
    const sel = new URL(log.find((l) => l.url.includes('/children'))!.url).searchParams.get('$select')!;
    expect(sel.split(',').sort()).toEqual(['eTag', 'file', 'fileSystemInfo', 'folder', 'id', 'lastModifiedDateTime', 'name', 'parentReference', 'remoteItem', 'shared', 'size', 'webUrl'].sort());
  });

  it('erft "gedeeld" van een gedeelde map', async () => {
    const { client } = setup(drive());
    const r = await listDriveFiles(client, { rootId: 'T', rootPath: ['SHIFT-test'], limit: 300 });
    const g1 = r.files.find((f) => f.id === 'g1')!;
    expect(g1.sharedWith).toBe(1);
    expect(g1.location).toBe('OneDrive › SHIFT-test › Projectgroep');
  });

  it('stopt bij de limiet en meldt dat', async () => {
    const { client } = setup(drive());
    const r = await listDriveFiles(client, { rootId: 'T', rootPath: ['SHIFT-test'], limit: 2 });
    expect(r.files).toHaveLength(2);
    expect(r.truncated).toBe(true);
  });

  it('gedeelde testmap: alles erin geldt als gedeeld', async () => {
    const { client } = setup(drive());
    const r = await listDriveFiles(client, { rootId: 'T2', rootPath: ['Gedeelde test'], limit: 300 });
    expect(r.files.map((f) => [f.id, f.sharedWith])).toEqual([['z', 1]]);
  });

  it('weigert een vervolgpagina op een ander adres', async () => {
    const { client } = setup(() => json({ value: [], '@odata.nextLink': 'https://evil.example/v1.0/steal' }));
    await expect(listDriveFiles(client, { rootId: 'T', rootPath: [], limit: 10 })).rejects.toThrow(/Onverwacht adres/);
  });

  it('rootmappen: alleen eigen mappen, geen "gedeeld met mij"', async () => {
    const { client } = setup(drive());
    expect((await listRootFolders(client)).map((f) => f.name)).toEqual(['Documenten', 'SHIFT-test']);
  });
});

describe('mapDriveItem', () => {
  it('gebruikt lastAccessedDateTime als die er is, anders lastModified, en zegt welke', () => {
    const a = mapDriveItem(file('x', 'a.pdf', 1, { fileSystemInfo: { lastAccessedDateTime: iso(5) } }), ['M']);
    expect(a.lastUsedKind).toBe('opened');
    expect(a.lastUsed).toBe(iso(5));
    const b = mapDriveItem(file('y', 'b.pdf', 1), ['M']);
    expect(b.lastUsedKind).toBe('modified');
    expect(b.lastUsed).toBe(iso(400));
    expect(b.etag).toBe('"y-1"');
  });
});

describe('classificatie van echte bestanden', () => {
  it('herkent versies, kopieën, dubbel (naam + grootte) en gedeeld', async () => {
    const { client } = setup(drive());
    const { files } = await listDriveFiles(client, { rootId: 'T', rootPath: ['SHIFT-test'], limit: 300 });
    const c = classify(files, NOW);
    const by = (id: string) => c.find((f) => f.id === id)!;
    expect(by('a')).toMatchObject({ gear: 2, suggestion: 'opruimen' }); // oude versie
    expect(by('b')).toMatchObject({ gear: 2, suggestion: 'bewaren' }); // nieuwste versie
    expect([by('c').gear, by('d2').gear]).toEqual([2, 2]); // zelfde naam en grootte
    expect(by('c').reason + by('d2').reason).toMatch(/Mogelijk dubbel|Nieuwste versie/);
    expect(by('sh')).toMatchObject({ gear: 3 });
    expect(by('sh').reason).toMatch(/Gedeeld met anderen/);
    expect(by('sh').reason).toMatch(/niet gewijzigd/); // geen openingsdatum → eerlijk 'gewijzigd'
  });
});

describe('deleteDriveFiles', () => {
  const known = (fs: CandidateFile[]) => new Map(fs.map((f) => [f.id, f]));
  const cf = (id: string, extra: Partial<CandidateFile> = {}): CandidateFile => ({ ...mapDriveItem(file(id, `${id}.txt`, 100), ['SHIFT-test']), ...extra });

  /** Nep-server: DELETE → 204 en daarna GET → 404, met uitzonderingen per id. */
  function server(o: { gone?: string[]; changed?: string[]; stays?: string[]; throttleOnce?: string[]; offline?: string[] } = {}) {
    const deleted = new Set<string>();
    const throttled = new Set<string>();
    return (url: string, init: RequestInit): Response => {
      const id = decodeURIComponent(new URL(url).pathname.split('/').pop()!);
      if (o.offline?.includes(id)) throw new TypeError('Failed to fetch');
      if (init.method === 'DELETE') {
        if (o.throttleOnce?.includes(id) && !throttled.has(id)) {
          throttled.add(id);
          return empty(429, { 'Retry-After': '3' });
        }
        if (o.gone?.includes(id)) return empty(404);
        if (o.changed?.includes(id)) return empty(412);
        deleted.add(id);
        return empty(204);
      }
      return deleted.has(id) && !o.stays?.includes(id) ? empty(404) : json({ id });
    };
  }

  it('vereist een expliciete bevestiging', async () => {
    const { client, log } = setup(server());
    await expect(deleteDriveFiles(client, known([cf('a')]), ['a'], { confirmed: false as unknown as true, allowShared: new Set() })).rejects.toThrow(/bevestiging/);
    expect(log).toHaveLength(0);
  });

  it('204 + vervolg-GET 404 = technisch bevestigd; met If-Match en schrijf-token', async () => {
    const { client, log } = setup(server());
    const out = await deleteDriveFiles(client, known([cf('a')]), ['a'], { confirmed: true, allowShared: new Set() });
    expect(out).toEqual([{ id: 'a', status: 'confirmed', bytes: 100 }]);
    expect(log[0]).toMatchObject({ method: 'DELETE', url: `${BASE}/me/drive/items/a` });
    expect(log[0].headers['If-Match']).toBe('"a-1"');
    expect(log[0].headers.Authorization).toBe('Bearer write');
    expect(log[1]).toMatchObject({ method: 'GET' });
  });

  it('204 maar het item bestaat nog = niet bevestigd', async () => {
    const { client } = setup(server({ stays: ['a'] }));
    const [r] = await deleteDriveFiles(client, known([cf('a')]), ['a'], { confirmed: true, allowShared: new Set() });
    expect(r).toMatchObject({ status: 'failed', reason: 'unverified' });
  });

  it('404 en 412 worden gemeld als niet verwijderd', async () => {
    const { client } = setup(server({ gone: ['a'], changed: ['b'] }));
    const out = await deleteDriveFiles(client, known([cf('a'), cf('b')]), ['a', 'b'], { confirmed: true, allowShared: new Set() });
    expect(out.map((o) => (o.status === 'failed' ? o.reason : o.status))).toEqual(['not-found', 'changed']);
  });

  it('gedeelde bestanden alleen als ze apart zijn aangevinkt', async () => {
    const { client, log } = setup(server());
    const files = [cf('s', { sharedWith: 1, sharedCountKnown: false }), cf('t', { sharedWith: 1 })];
    const out = await deleteDriveFiles(client, known(files), ['s', 't'], { confirmed: true, allowShared: new Set(['t']) });
    expect(out.map((o) => o.status)).toEqual(['failed', 'confirmed']);
    expect(log.filter((l) => l.method === 'DELETE').map((l) => l.url)).toEqual([`${BASE}/me/drive/items/t`]);
  });

  it('nooit iets buiten de geladen lijst (testmap), nooit permanent', async () => {
    const { client, log } = setup(server());
    const out = await deleteDriveFiles(client, known([cf('a')]), ['a', 'never', 'T'], { confirmed: true, allowShared: new Set() });
    expect(out.map((o) => (o.status === 'failed' ? o.reason : o.status))).toEqual(['confirmed', 'not-in-scope', 'not-in-scope']);
    expect(log.every((l) => !/permanentDelete|recycle|restore/i.test(l.url))).toBe(true);
    expect(log.filter((l) => l.method === 'DELETE')).toHaveLength(1);
  });

  it('429 met Retry-After: wachten en opnieuw proberen', async () => {
    const { client, sleeps } = setup(server({ throttleOnce: ['a'] }));
    const [r] = await deleteDriveFiles(client, known([cf('a')]), ['a'], { confirmed: true, allowShared: new Set() });
    expect(r.status).toBe('confirmed');
    expect(sleeps).toEqual([3000]);
  });

  it('204 maar de controle mislukt (offline) = niet bevestigd, nooit "niet verwijderd"', async () => {
    const del = server();
    let deletes = 0;
    const { client } = setup((url, init) => {
      if (init.method === 'DELETE') deletes++;
      else if (deletes > 0) throw new TypeError('Failed to fetch');
      return del(url, init);
    });
    const out = await deleteDriveFiles(client, known([cf('a'), cf('b')]), ['a', 'b'], { confirmed: true, allowShared: new Set() });
    expect(out.map((o) => (o.status === 'failed' ? o.reason : o.status))).toEqual(['unverified', 'offline']);
    expect(deletes).toBe(1);
  });

  it('offline: dit en de volgende bestanden "niet verwijderd", geen valse telling', async () => {
    const { client } = setup(server({ offline: ['a'] }));
    const out = await deleteDriveFiles(client, known([cf('a'), cf('b')]), ['a', 'b'], { confirmed: true, allowShared: new Set() });
    expect(out.map((o) => (o.status === 'failed' ? o.reason : o.status))).toEqual(['offline', 'offline']);
  });
});

describe('GraphClient', () => {
  it('401: één keer stil vernieuwen', async () => {
    let n = 0;
    const { client, calls } = setup(() => (n++ === 0 ? empty(401) : json({ value: [] })));
    await client.json('/me/drive/root/children', { scopes: ['Files.Read'] });
    expect(calls.map((c) => Boolean(c.forceRefresh))).toEqual([false, true]);
  });

  it('Retry-After: seconden en datum, begrensd', () => {
    expect(retryAfterMs('5')).toBe(5000);
    expect(retryAfterMs('999')).toBe(30000);
    expect(retryAfterMs(null)).toBe(2000);
    expect(retryAfterMs(new Date(NOW + 4000).toUTCString(), NOW)).toBe(4000);
  });

  it('tokens gaan alleen naar Graph of naar localhost (test)', () => {
    expect(safeGraphBase('https://evil.example/v1.0')).toBe('https://graph.microsoft.com/v1.0');
    expect(safeGraphBase('http://localhost:4174/v1.0')).toBe('http://localhost:4174/v1.0');
    expect(safeGraphBase(undefined)).toBe('https://graph.microsoft.com/v1.0');
  });

  it('redirect-URI naast index.html', () => {
    expect(defaultRedirectUri({ origin: 'https://bramreuver.github.io', pathname: '/shift-opruimapp/' })).toBe('https://bramreuver.github.io/shift-opruimapp/auth-callback.html');
    expect(defaultRedirectUri({ origin: 'http://localhost:5173', pathname: '/index.html' })).toBe('http://localhost:5173/auth-callback.html');
  });
});

describe('fouten bij inloggen', () => {
  it('herkent beheerderstoestemming, weigering en annuleren', () => {
    expect(classifyAuthError({ errorCode: 'invalid_grant', errorMessage: 'AADSTS65001: The user or administrator has not consented' }).kind).toBe('admin-consent');
    expect(classifyAuthError({ errorCode: 'access_denied' }).kind).toBe('consent-denied');
    expect(classifyAuthError({ errorCode: 'user_cancelled' }).kind).toBe('cancelled');
    expect(classifyAuthError({ errorCode: 'popup_window_error' }).kind).toBe('popup-blocked');
    expect(classifyAuthError({ errorCode: 'interaction_required' }).kind).toBe('interaction-required');
  });
  it('geeft een Nederlandse uitleg met een uitweg', () => {
    expect(explainError(new AuthError('admin-consent')).text).toMatch(/beheerder.*persoonlijk Microsoft-account.*demo/s);
  });
});

describe('drie soorten verwijdering', () => {
  const f = (id: string, size: number) => ({ ...mapDriveItem(file(id, `${id}.txt`, size), ['M']) });
  const files = [f('a', 100), f('b', 200), f('c', 300), f('d', 400)];
  const decisions = { a: 'opruimen', b: 'opruimen', c: 'opruimen', d: 'bewaren' } as const;

  it('eigen OneDrive: bevestigd, zelf gemeld en mislukt los van elkaar', () => {
    const L = ledger('graph', files, decisions, { b: true }, [
      { id: 'a', status: 'confirmed', bytes: 100 },
      { id: 'c', status: 'failed', reason: 'changed', bytes: 300 },
    ]);
    expect(L).toEqual({ simulated: { n: 0, bytes: 0 }, selfReported: { n: 1, bytes: 200 }, confirmed: { n: 1, bytes: 100 }, failed: 1, planned: 3 });
  });

  it('bevestigd blijft geteld als het bestand na herladen niet meer in de lijst staat', () => {
    const L = ledger('graph', files.slice(1), decisions, {}, [{ id: 'a', status: 'confirmed', bytes: 100 }]);
    expect(L.confirmed).toEqual({ n: 1, bytes: 100 });
    expect(L.planned).toBe(3);
  });

  it('demo: afvinken is gesimuleerd, nooit bevestigd', () => {
    const L = ledger('demo', files, decisions, { a: true }, [{ id: 'b', status: 'confirmed', bytes: 200 }]);
    expect(L.simulated).toEqual({ n: 1, bytes: 100 });
    expect(L.confirmed.n).toBe(0);
    expect(L.selfReported.n).toBe(0);
  });
});
