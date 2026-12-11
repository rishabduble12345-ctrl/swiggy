import { beforeEach, describe, expect, it } from 'vitest';
import { peek, resetForTests, vote } from './picks';
import { takeFor } from '../src/lib/games';
import { todayIST } from '../src/lib/tiffin';

const NOW = Date.parse('2026-12-11T10:00:00Z');
beforeEach(resetForTests);

describe('Rare Take votes', () => {
  it('pays more for the rarer option', () => {
    const t = takeFor(todayIST(NOW));
    const common = t.start.indexOf(Math.max(...t.start)), rare = t.start.indexOf(Math.min(...t.start));
    const a = vote('deviceaaaa1', common, NOW), b = vote('devicebbbb2', rare, NOW);
    expect(b.points).toBeGreaterThan(a.points);
    expect(a.shares.reduce((x, y) => x + y, 0)).toBeCloseTo(1, 5);
  });
  it('counts one vote per device per day', () => {
    const first = vote('deviceaaaa1', 0, NOW);
    const again = vote('deviceaaaa1', 1, NOW);
    expect(again).toMatchObject({ already: true, choice: 0, points: first.points });
    expect(peek('deviceaaaa1', NOW)).toMatchObject({ already: true, choice: 0 });
    expect(peek('someoneelse1', NOW)).toBeNull();
  });
  it('rejects bad input', () => {
    expect(() => vote('x', 0, NOW)).toThrow();
    expect(() => vote('deviceaaaa1', 9, NOW)).toThrow();
    expect(() => vote('deviceaaaa1', 'a', NOW)).toThrow();
  });
  it('lets real votes move the shares', () => {
    const before = vote('deviceaaaa1', 2, NOW).shares[2];
    for (let i = 0; i < 40; i++) vote(`dev0000${String(i).padStart(3, '0')}`, 2, NOW);
    expect(peek('deviceaaaa1', NOW)!.shares[2]).toBeGreaterThan(before);
  });
});
