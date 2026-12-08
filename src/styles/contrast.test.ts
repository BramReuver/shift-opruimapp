import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Controleert de WCAG-contrastclaims uit tokens.css. */
const css = readFileSync(fileURLToPath(new URL('./tokens.css', import.meta.url)), 'utf8');
const token = (name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  if (!m) throw new Error(`token ${name} ontbreekt`);
  return m[1];
};
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe('WCAG AA contrast of Saxion tokens', () => {
  it('Saxion green is the brand colour from the marketing kit', () => expect(token('brand').toLowerCase()).toBe('#009c82'));
  it('body text on white and on the page background ≥ 4.5', () => {
    for (const t of ['ink', 'ink-2', 'ink-3']) {
      expect(ratio(token(t), '#ffffff')).toBeGreaterThanOrEqual(4.5);
      expect(ratio(token(t), token('bg'))).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('white text on buttons and swipe colours ≥ 4.5', () => {
    for (const t of ['brand-strong', 'weg', 'bewaar', 'later']) expect(ratio('#ffffff', token(t))).toBeGreaterThanOrEqual(4.5);
  });
  it('coloured text on its own tint ≥ 4.5', () => {
    expect(ratio(token('weg-strong'), token('weg-tint'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token('bewaar'), token('bewaar-tint'))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(token('later-strong'), token('later-tint'))).toBeGreaterThanOrEqual(4.5);
  });
  it('Saxion green and focus ring meet 3:1 for large/non-text use', () => {
    expect(ratio(token('brand'), '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(ratio(token('focus'), '#ffffff')).toBeGreaterThanOrEqual(3);
  });
});
