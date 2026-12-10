import { describe, expect, it } from 'vitest';
import { assertNoFileData, buildLiveLog } from './liveLog';
import { mapDriveItem } from '../services/graphSource';

const files = [
  mapDriveItem({ id: 'ITEM-123ABC', name: 'Cijferlijst Jan de Vries.xlsx', size: 4000, file: {}, lastModifiedDateTime: '2025-01-01T00:00:00Z' }, ['SHIFT-test', 'Privé map']),
  mapDriveItem({ id: 'ITEM-456DEF', name: 'scriptie.docx', size: 9000, file: {}, lastModifiedDateTime: '2025-01-01T00:00:00Z' }, ['SHIFT-test']),
];

const rec = () =>
  buildLiveLog({
    now: Date.UTC(2026, 11, 10, 14),
    scope: 'folder',
    loaded: 2,
    truncated: false,
    counts: { weg: 1, bewaar: 1, later: 0, wegBytes: 4000 },
    ledger: { simulated: { n: 0, bytes: 0 }, selfReported: { n: 0, bytes: 0 }, confirmed: { n: 1, bytes: 4000 }, failed: 0, planned: 1 },
    startedAt: Date.UTC(2026, 11, 10, 13, 57),
    swipeDoneAt: Date.UTC(2026, 11, 10, 13, 59),
  });

describe('onderzoekslog voor echte OneDrive', () => {
  it('bevat alleen aantallen, groottes en tijden', () => {
    const r = rec();
    expect(() => assertNoFileData(r, files)).not.toThrow();
    const text = JSON.stringify(r);
    for (const f of files) {
      expect(text).not.toContain(f.name);
      expect(text).not.toContain(f.id);
    }
    expect(text).not.toMatch(/SHIFT-test|Privé|scriptie|Cijferlijst/);
    expect(r).toMatchObject({ scope: 'testmap', confirmedN: 1, confirmedBytes: 4000, swipeSec: 120, totalSec: 180, day: '2026-12-10' });
    for (const [k, v] of Object.entries(r)) if (k !== 'day' && k !== 'scope') expect(['number', 'boolean'].includes(typeof v) || v === null).toBe(true);
  });

  it('weigert een record met een bestandsnaam, map of id', () => {
    expect(() => assertNoFileData({ ...rec(), day: 'scriptie.docx' }, files)).toThrow();
    expect(() => assertNoFileData({ ...rec(), name: 'x' }, files)).toThrow(/Niet toegestaan veld/);
    expect(() => assertNoFileData({ ...rec(), scope: 'Privé map' }, files)).toThrow();
    expect(() => assertNoFileData({ ...rec(), loaded: 'ITEM-123ABC' }, files)).toThrow();
  });

  it('vangt ook een naam die als getal-veld vermomd is', () => {
    const bad = { ...rec(), weg: 'Cijferlijst Jan de Vries' } as unknown;
    expect(() => assertNoFileData(bad, files)).toThrow();
  });
});
