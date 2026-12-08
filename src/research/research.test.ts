import { describe, expect, it } from 'vitest';
import { noticeOrderFor, balancedVariant } from './assign';
import { noticeStats, variantStats } from './metrics';
import { simulateSessions } from './simulate';
import { DEFAULT_WEIGHTS } from './config';

describe('Latin square', () => {
  it('every notice appears once in every position over 4 participants', () => {
    const rows = [0, 1, 2, 3].map((i) => noticeOrderFor(i));
    for (let pos = 0; pos < 4; pos++) expect(new Set(rows.map((r) => r[pos])).size).toBe(4);
    rows.forEach((r) => expect(new Set(r).size).toBe(4));
  });
});

describe('balanced assignment', () => {
  it('picks the least used variant', () => {
    const s = simulateSessions(3); // A1, A2, A3 used once
    expect(balancedVariant(s, ['A1', 'A2', 'A3', 'VERS'])).toBe('VERS');
  });
});

describe('weighted score', () => {
  it('uses 25/25/50 by default', () => {
    const s = simulateSessions(8).filter((x) => x.ratings.length);
    const st = noticeStats(s, DEFAULT_WEIGHTS)[0];
    expect(st.score).toBeCloseTo(0.25 * st.opv! + 0.25 * st.gel! + 0.5 * st.kli!, 6);
  });
  it('simulated sessions are marked simulated', () => {
    expect(simulateSessions(10).every((x) => x.origin === 'simulated')).toBe(true);
  });
  it('variant stats count dropouts', () => {
    const s = simulateSessions(40);
    const v = variantStats(s, 'A1');
    expect(v.n).toBe(10);
    expect(v.completed + v.dropout).toBe(10);
  });
});
