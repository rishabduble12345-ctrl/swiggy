import { describe, expect, it } from 'vitest';
import { FOODLE_WORDS, MIX_PUZZLES, TAKES, checkMix, foodleAnswer, foodlePoints, mixBoard, mixPoints, mixPuzzle, rarityPoints, scoreGuess, takeFor, validGuess } from './games';
import { SHOP, balance, dayStreak, streakBoost, withBoost } from './aura';

describe('Foodle', () => {
  it('has only 5-letter uppercase words and a stable daily answer', () => {
    expect(FOODLE_WORDS.length).toBeGreaterThan(40);
    expect(FOODLE_WORDS.every((w) => /^[A-Z]{5}$/.test(w))).toBe(true);
    expect(new Set(FOODLE_WORDS).size).toBe(FOODLE_WORDS.length);
    expect(foodleAnswer('2026-12-11')).toBe(foodleAnswer('2026-12-11'));
  });
  it('scores hits, near and misses', () => {
    expect(scoreGuess('PIZZA', 'PIZZA')).toEqual(['hit', 'hit', 'hit', 'hit', 'hit']);
    expect(scoreGuess('PASTA', 'PIZZA')).toEqual(['hit', 'miss', 'miss', 'miss', 'hit']);
    expect(scoreGuess('SALAD', 'LASSI')).toEqual(['near', 'hit', 'near', 'miss', 'miss']);
    // repeated letters are only marked as many times as they appear in the answer
    expect(scoreGuess('LLAMA', 'LASSI')).toEqual(['hit', 'miss', 'near', 'miss', 'miss']);
  });
  it('validates guesses and pays early solves more', () => {
    expect(validGuess('Pizza')).toBe(true); expect(validGuess('Pizz')).toBe(false); expect(validGuess('Piz2a')).toBe(false);
    expect(foodlePoints(true, 1)).toBeGreaterThan(foodlePoints(true, 6));
    expect(foodlePoints(false, 6)).toBe(10);
  });
});

describe('Mix & Match', () => {
  it('has 4 groups of 4 distinct items in every puzzle', () => {
    for (const p of MIX_PUZZLES) {
      expect(p).toHaveLength(4);
      const all = p.flatMap((g) => g.items);
      expect(all).toHaveLength(16);
      expect(new Set(all).size).toBe(16);
    }
  });
  it('shuffles the board without losing items and checks picks', () => {
    const key = '2026-12-11';
    const board = mixBoard(key);
    expect([...board].sort()).toEqual(mixPuzzle(key).flatMap((g) => g.items).sort());
    const g0 = mixPuzzle(key)[0].items;
    expect(checkMix(g0, key)).toEqual({ kind: 'group', index: 0 });
    expect(checkMix([...g0.slice(0, 3), mixPuzzle(key)[1].items[0]], key)).toEqual({ kind: 'close' });
    expect(checkMix([g0[0], mixPuzzle(key)[1].items[0], mixPuzzle(key)[2].items[0], mixPuzzle(key)[3].items[0]], key)).toEqual({ kind: 'wrong' });
  });
  it('rewards a clean sweep', () => { expect(mixPoints(4, 0)).toBeGreaterThan(mixPoints(4, 2)); expect(mixPoints(0, 4)).toBe(10); });
});

describe('Rare Take', () => {
  it('has 4 options and openings that add to 100', () => { for (const t of TAKES) { expect(t.options).toHaveLength(4); expect(t.start.reduce((a, b) => a + b, 0)).toBe(100); } expect(takeFor('2026-12-11').id).toBe(takeFor('2026-12-11').id); });
  it('pays more for rarer answers', () => { expect(rarityPoints(0.05)).toBeGreaterThan(rarityPoints(0.5)); expect(rarityPoints(0.5)).toBeGreaterThan(rarityPoints(0.9)); expect(rarityPoints(0)).toBe(rarityPoints(0.02)); });
});

describe('Aura points', () => {
  it('counts the streak across days and survives until the day ends', () => {
    expect(dayStreak(['2026-12-09', '2026-12-10', '2026-12-11'], '2026-12-11')).toBe(3);
    expect(dayStreak(['2026-12-09', '2026-12-10'], '2026-12-11')).toBe(2);
    expect(dayStreak(['2026-12-08'], '2026-12-11')).toBe(0);
    expect(dayStreak(['2026-12-11', '2026-12-09'], '2026-12-11')).toBe(1);
  });
  it('boosts points with the streak up to 50%', () => { expect(streakBoost(0)).toBe(1); expect(withBoost(100, 4)).toBe(120); expect(withBoost(100, 99)).toBe(150); });
  it('sums the ledger and has rising shop prices', () => { expect(balance([{ id: 'a', at: 1, pts: 50, why: '' }, { id: 'b', at: 2, pts: -20, why: '' }])).toBe(30); expect(SHOP[0].cost).toBeLessThan(SHOP[2].cost); });
});
