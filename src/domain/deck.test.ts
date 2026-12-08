import { describe, expect, it } from 'vitest';
import { clear, decide, emptyDeck, leading, remaining, rotationFor, swipeIntent, swipeStrength, tally, undo } from './deck';
import { SAMPLE_FILES } from '../data/sampleFiles';

describe('swipeIntent', () => {
  it('maps directions to choices', () => {
    expect(swipeIntent(-120, 0)).toBe('opruimen');
    expect(swipeIntent(130, -20)).toBe('bewaren');
    expect(swipeIntent(10, -120)).toBe('later');
  });
  it('springs back below the threshold', () => {
    expect(swipeIntent(-60, 0)).toBeNull();
    expect(swipeIntent(40, -50)).toBeNull();
    expect(swipeIntent(0, 0)).toBeNull();
  });
  it('prefers horizontal over vertical when both pass', () => {
    expect(swipeIntent(-150, -150)).toBe('opruimen');
  });
});

describe('swipeStrength / leading / rotation', () => {
  it('grows towards 1 and clamps', () => {
    expect(swipeStrength(-50, 0).opruimen).toBeCloseTo(0.5);
    expect(swipeStrength(-500, 0).opruimen).toBe(1);
    expect(swipeStrength(50, 0).opruimen).toBe(0);
  });
  it('picks the leading label only after a small dead zone', () => {
    expect(leading(5, 0)).toBeNull();
    expect(leading(60, 0)).toBe('bewaren');
    expect(leading(0, -60)).toBe('later');
  });
  it('limits rotation', () => {
    expect(rotationFor(1000)).toBe(14);
    expect(rotationFor(-1000)).toBe(-14);
    expect(rotationFor(0)).toBe(0);
  });
});

describe('deck state', () => {
  it('decides, undoes and tallies', () => {
    let s = emptyDeck();
    s = decide(s, 'f01', 'opruimen');
    s = decide(s, 'f02', 'bewaren');
    s = decide(s, 'f03', 'later');
    let t = tally(SAMPLE_FILES, s.decisions);
    expect(t).toMatchObject({ weg: 1, bewaar: 1, later: 1, reviewed: 3, total: 15 });
    expect(t.wegBytes).toBe(SAMPLE_FILES.find((f) => f.id === 'f01')!.sizeBytes);
    s = undo(s);
    expect(s.decisions.f03).toBeUndefined();
    expect(remaining(SAMPLE_FILES, s.decisions)).toHaveLength(13);
    t = tally(SAMPLE_FILES, s.decisions);
    expect(t.later).toBe(0);
  });
  it('re-deciding moves the file to the end of the history', () => {
    let s = decide(emptyDeck(), ['f01', 'f02'], 'opruimen');
    s = decide(s, 'f01', 'bewaren');
    expect(s.history).toEqual(['f02', 'f01']);
    expect(undo(s).decisions.f01).toBeUndefined();
  });
  it('undo on empty deck is a no-op and clear removes choices', () => {
    expect(undo(emptyDeck())).toEqual(emptyDeck());
    const s = clear(decide(emptyDeck(), ['f01', 'f02'], 'later'), ['f01']);
    expect(Object.keys(s.decisions)).toEqual(['f02']);
  });
});
