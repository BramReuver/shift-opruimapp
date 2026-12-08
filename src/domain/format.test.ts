import { describe, expect, it } from 'vitest';
import { formatBytes, relativeAgo } from './format';

const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();

describe('relativeAgo', () => {
  it('reads naturally in Dutch', () => {
    expect(relativeAgo(null)).toBe('Onbekend');
    expect(relativeAgo(ago(3))).toBe('3 dagen geleden');
    expect(relativeAgo(ago(35))).toBe('5 weken geleden');
    expect(relativeAgo(ago(426))).toBe('14 maanden geleden');
    expect(relativeAgo(ago(760))).toBe('2 jaar geleden');
    expect(relativeAgo(ago(900))).toBe('ruim 2 jaar geleden');
  });
});

describe('formatBytes', () => {
  it('uses Dutch decimals', () => {
    expect(formatBytes(1.8 * 1024 * 1024)).toBe('1,8 MB');
    expect(formatBytes(0)).toBe('0 MB');
    expect(formatBytes(212 * 1024 * 1024)).toBe('212 MB');
    expect(formatBytes(1.42 * 1024 ** 3)).toBe('1,4 GB');
  });
});
