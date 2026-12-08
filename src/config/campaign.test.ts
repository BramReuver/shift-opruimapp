import { describe, expect, it } from 'vitest';
import { momentDate } from './campaign';

describe('momentDate', () => {
  const tue = new Date(2026, 11, 8, 10, 0); // dinsdag 8 december 2026
  it('next Friday 16:00', () => {
    const d = momentDate('vrijdag', tue)!;
    expect([d.getDay(), d.getDate(), d.getHours()]).toEqual([5, 11, 16]);
  });
  it('next Sunday evening', () => {
    const d = momentDate('zondag', tue)!;
    expect([d.getDay(), d.getDate(), d.getHours()]).toEqual([0, 13, 20]);
  });
  it('end of next block is a Friday about 10 weeks ahead', () => {
    const d = momentDate('blok', tue)!;
    expect(d.getDay()).toBe(5);
    const weeks = (d.getTime() - tue.getTime()) / (7 * 86_400_000);
    expect(weeks).toBeGreaterThanOrEqual(10);
    expect(weeks).toBeLessThan(11);
  });
  it('a Friday after 16:00 rolls to next week', () => {
    const fri = new Date(2026, 11, 11, 17, 0);
    expect(momentDate('vrijdag', fri)!.getDate()).toBe(18);
  });
  it('no moment → null', () => expect(momentDate('geen', tue)).toBeNull());
});
