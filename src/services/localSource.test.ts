import { describe, expect, it } from 'vitest';
import { deleteLocalFiles, isJunk, loadFromFileList, mapLocalFile, toLoad, type DirHandle, type FileHandle, type RawLocal } from './localSource';
import { ledger } from '../domain/deletion';

const T = Date.UTC(2024, 0, 15);

describe('eigen map: inlezen', () => {
  it('zet een lokaal bestand om naar het interne model', () => {
    const f = mapLocalFile({ dirPath: ['oud'], name: 'Verslag_v2.DOCX', size: 1200, lastModified: T }, 'Downloads');
    expect(f).toMatchObject({ id: 'oud/Verslag_v2.DOCX', ext: 'docx', location: 'Downloads › oud', sharedWith: 0, origin: 'downloads', lastUsedKind: 'modified' });
    expect(f.lastUsed).toBe(new Date(T).toISOString());
  });

  it('slaat systeem- en tijdelijke bestanden over', () => {
    for (const n of ['.DS_Store', '~$verslag.docx', 'desktop.ini', 'Thumbs.db', 'x.tmp']) expect(isJunk(n)).toBe(true);
    expect(isJunk('verslag.docx')).toBe(false);
  });

  it('houdt de oudste bestanden over en meldt dat er meer was', () => {
    const raw: RawLocal[] = [3, 1, 2, 4].map((d) => ({ dirPath: [], name: `f${d}.txt`, size: d, lastModified: T + d }));
    raw.push({ dirPath: ['.git'], name: 'HEAD', size: 1, lastModified: 0 });
    const l = toLoad(raw, 'Map', null, 2);
    expect(l.files.map((f) => f.name)).toEqual(['f1.txt', 'f2.txt']);
    expect(l.truncated).toBe(true);
    expect(l.total).toBe(4);
  });

  it('leest de mapnaam en submappen uit webkitRelativePath', () => {
    const mk = (rel: string) => Object.assign(new File(['abc'], rel.split('/').pop()!, { lastModified: T }), { webkitRelativePath: rel });
    const l = loadFromFileList([mk('School/a.pdf'), mk('School/oud/b.pdf'), mk('School/.DS_Store')]);
    expect(l.name).toBe('School');
    expect(l.files.map((f) => f.id).sort()).toEqual(['a.pdf', 'oud/b.pdf']);
    expect(l.root).toBeNull();
  });

  it('losse bestanden zonder map werken ook', () => {
    const l = loadFromFileList([new File(['x'], 'foto.jpg', { lastModified: T })]);
    expect(l.name).toBe('');
    expect(l.files[0].location).toBe('Gekozen bestanden');
  });
});

/** Nep-map in het geheugen, met dezelfde vorm als de File System Access API. */
function fakeDir(files: Record<string, { size: number; lastModified: number }>, opts: { denyRemove?: boolean; keepAfterRemove?: boolean } = {}) {
  const notFound = () => Object.assign(new Error('weg'), { name: 'NotFoundError' });
  const dir: DirHandle = {
    kind: 'directory',
    name: 'Test',
    async *values() {},
    async getFileHandle(name) {
      const f = files[name];
      if (!f) throw notFound();
      const h: FileHandle = { kind: 'file', name, getFile: async () => ({ size: f.size, lastModified: f.lastModified }) as File };
      return h;
    },
    async removeEntry(name) {
      if (opts.denyRemove) throw Object.assign(new Error('nee'), { name: 'NotAllowedError' });
      if (!files[name]) throw notFound();
      if (!opts.keepAfterRemove) delete files[name];
    },
  };
  return dir;
}

describe('eigen map: verwijderen', () => {
  it('verwijdert, controleert en slaat gewijzigde of onbekende bestanden over', async () => {
    const files = { 'a.txt': { size: 10, lastModified: T }, 'b.txt': { size: 20, lastModified: T + 5 } };
    const dir = fakeDir(files);
    const known = new Map<string, RawLocal>([
      ['a.txt', { dirPath: [], name: 'a.txt', size: 10, lastModified: T, dir }],
      ['b.txt', { dirPath: [], name: 'b.txt', size: 20, lastModified: T, dir }], // gewijzigd sinds het laden
      ['c.txt', { dirPath: [], name: 'c.txt', size: 5, lastModified: T }], // geen map-handle: alleen-lezen
    ]);
    const out = await deleteLocalFiles(known, ['a.txt', 'b.txt', 'c.txt', 'x.txt'], { confirmed: true });
    expect(out).toEqual([
      { id: 'a.txt', status: 'confirmed', bytes: 10 },
      { id: 'b.txt', status: 'failed', reason: 'changed', bytes: 20 },
      { id: 'c.txt', status: 'failed', reason: 'not-in-scope', bytes: 5 },
      { id: 'x.txt', status: 'failed', reason: 'not-in-scope', bytes: 0 },
    ]);
    expect(Object.keys(files)).toEqual(['b.txt']);
  });

  it('niet bevestigd als het bestand er na verwijderen nog staat', async () => {
    const dir = fakeDir({ 'a.txt': { size: 1, lastModified: T } }, { keepAfterRemove: true });
    const out = await deleteLocalFiles(new Map([['a.txt', { dirPath: [], name: 'a.txt', size: 1, lastModified: T, dir }]]), ['a.txt'], { confirmed: true });
    expect(out[0]).toMatchObject({ status: 'failed', reason: 'unverified' });
  });

  it('stopt na een geweigerde toestemming', async () => {
    const files = { 'a.txt': { size: 1, lastModified: T }, 'b.txt': { size: 1, lastModified: T } };
    const dir = fakeDir(files, { denyRemove: true });
    const known = new Map(Object.keys(files).map((n) => [n, { dirPath: [], name: n, size: 1, lastModified: T, dir } as RawLocal]));
    const out = await deleteLocalFiles(known, ['a.txt', 'b.txt'], { confirmed: true });
    expect(out.map((o) => o.status === 'failed' && o.reason)).toEqual(['forbidden', 'forbidden']);
    expect(Object.keys(files)).toHaveLength(2);
  });

  it('weigert zonder expliciete bevestiging', async () => {
    await expect(deleteLocalFiles(new Map(), ['a'], { confirmed: false as unknown as true })).rejects.toThrow();
  });

  it('telt bevestigd in de eigen-map-modus, niet in de demo', () => {
    const f = mapLocalFile({ dirPath: [], name: 'a.txt', size: 10, lastModified: T }, 'M');
    const out = [{ id: f.id, status: 'confirmed' as const, bytes: 10 }];
    expect(ledger('local', [f], { [f.id]: 'opruimen' }, {}, out).confirmed.n).toBe(1);
    expect(ledger('demo', [f], { [f.id]: 'opruimen' }, {}, out).confirmed.n).toBe(0);
  });
});
