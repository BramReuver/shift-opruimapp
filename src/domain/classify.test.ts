import { describe, expect, it } from 'vitest';
import { baseName, classify, hasCopyMarker } from './classify';
import { SAMPLE_FILES } from '../data/sampleFiles';

describe('baseName', () => {
  it('strips version markers', () => {
    expect(baseName('Onderzoeksplan_v2.docx')).toBe('onderzoeksplan');
    expect(baseName('Onderzoeksplan_definitief.docx')).toBe('onderzoeksplan');
    expect(baseName('Scriptie_def_v7.docx')).toBe('scriptie_def');
    expect(baseName('Logboek stage - kopie.xlsx')).toBe('logboek stage');
    expect(baseName('Pitch SHIFT (1).pptx')).toBe('pitch shift');
  });
  it('recognises copy markers', () => {
    expect(hasCopyMarker('Kopie van kopie.xlsx')).toBe(true);
    expect(hasCopyMarker('Presentatie projectweek - kopie.pptx')).toBe(true);
    expect(hasCopyMarker('Download (3).pdf')).toBe(true);
    expect(hasCopyMarker('Portfolio jaar 1.pdf')).toBe(false);
  });
});

describe('classify sample data', () => {
  const c = classify(SAMPLE_FILES);
  const by = (id: string) => c.find((f) => f.id === id)!;
  it('has 15 example files, all classified', () => {
    expect(SAMPLE_FILES).toHaveLength(15);
    expect(c).toHaveLength(15);
  });
  it('keeps the newest definitive version', () => {
    expect(by('f07').suggestion).toBe('bewaren');
    expect(by('f06').suggestion).toBe('opruimen');
    expect(by('f06').keeps).toBe('Scriptie_def_v7.docx');
  });
  it('treats old downloads as loose clutter, even with a copy marker', () => {
    expect(by('f01').gear).toBe(1);
    expect(by('f03').gear).toBe(1);
  });
  it('puts lone copies in gear 2, shared in 3, doubtful in 4', () => {
    expect(by('f08').gear).toBe(2);
    expect(by('f09').gear).toBe(2);
    expect(by('f10').gear).toBe(3);
    expect(by('f14').gear).toBe(4);
    expect(by('f14').suggestion).toBe('nadenken');
  });
  it('fills all four gears', () => {
    expect(new Set(c.map((f) => f.gear))).toEqual(new Set([1, 2, 3, 4]));
  });
});
