import { describe, expect, it } from 'vitest';
import { bubbleLine, cheese } from './cheese';

describe('cheese lines', () => {
  it('is stable for a seed and rotates', () => {
    expect(cheese('general', 3)).toBe(cheese('general', 3));
    expect(new Set([0, 1, 2, 3, 4].map((i) => cheese('general', i))).size).toBe(5);
  });
  it('bubble line is non-empty and varies with ticks', () => {
    const base = { hourIST: 12, cartCount: 1, member: false, path: '/discover' };
    const seen = new Set(Array.from({ length: 12 }, (_, i) => bubbleLine({ ...base, tick: i })));
    expect(seen.size).toBeGreaterThan(5);
    for (const s of seen) expect(s.length).toBeGreaterThan(5);
  });
  it('members hear about the pass, non-members get an invite', () => {
    const lines = (member: boolean) => Array.from({ length: 12 }, (_, i) => bubbleLine({ tick: i, hourIST: 12, cartCount: 0, member, path: '/' })).join('|');
    expect(lines(false)).toMatch(/join|Member ban/i);
    expect(lines(true)).toMatch(/Member ho|aapka pass|Campus Pass/i);
  });
});
