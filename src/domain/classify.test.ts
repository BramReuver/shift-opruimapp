import { describe, expect, it } from 'vitest';
import { baseName, classify } from './classify';
import { SAMPLE_FILES } from '../data/sampleFiles';

describe('baseName', () => {
  it('strips version markers', () => {
    expect(baseName('Onderzoeksplan_v2.docx')).toBe('onderzoeksplan');
    expect(baseName('Onderzoeksplan_v3_feedback.docx')).toBe('onderzoeksplan');
    expect(baseName('Onderzoeksplan_definitief.docx')).toBe('onderzoeksplan');
    expect(baseName('Logboek stage - kopie.xlsx')).toBe('logboek stage');
    expect(baseName('Pitch SHIFT (1).pptx')).toBe('pitch shift');
  });
});

describe('classify sample data', () => {
  const c = classify(SAMPLE_FILES);
  const by = (id: string) => c.find((f) => f.id === id)!;
  it('assigns every file a gear', () => expect(c).toHaveLength(SAMPLE_FILES.length));
  it('keeps the definitive version', () => {
    expect(by('f12').suggestion).toBe('bewaren');
    expect(by('f09').suggestion).toBe('opruimen');
    expect(by('f09').keeps).toBe('Onderzoeksplan_definitief.docx');
  });
  it('detects exact duplicates by hash', () => {
    expect(by('f13').gear).toBe(2);
    expect(by('f13').suggestion).toBe('opruimen');
    expect(by('f14').suggestion).toBe('bewaren');
  });
  it('puts shared files in gear 3 and loose clutter in gear 1', () => {
    expect(by('f17').gear).toBe(3);
    expect(by('f04').gear).toBe(1);
    expect(by('f22').gear).toBe(4);
    expect(by('f22').suggestion).toBe('nadenken');
  });
  it('fills all four gears', () => {
    expect(new Set(c.map((f) => f.gear))).toEqual(new Set([1, 2, 3, 4]));
  });
});
