import { describe, expect, it } from 'vitest';
import { addVote, lovePct, openingTally, sortBy, trustScore } from './charts';

describe('junta charts', () => {
  it('opening tallies are stable', () => {
    expect(openingTally('d1')).toEqual(openingTally('d1'));
    expect(openingTally('d1', true).up).toBeGreaterThan(openingTally('d1').up);
  });
  it('more evidence beats a tiny perfect record', () => {
    expect(trustScore({ up: 90, down: 10 })).toBeGreaterThan(trustScore({ up: 3, down: 0 }));
    expect(trustScore({ up: 0, down: 0 })).toBe(0);
  });
  it('percentages and sorting', () => {
    expect(lovePct({ up: 3, down: 1 })).toBe(75);
    const rows = [{ id: 'a', tally: { up: 3, down: 0 } }, { id: 'b', tally: { up: 90, down: 10 } }];
    expect(sortBy(rows, 'top')[0].id).toBe('b');
    expect(sortBy(rows, 'spicy')[0].id).toBe('b');
  });
  it('adds weighted votes', () => {
    expect(addVote({ up: 1, down: 1 }, 1, 2)).toEqual({ up: 3, down: 1 });
    expect(addVote({ up: 1, down: 1 }, 0)).toEqual({ up: 1, down: 1 });
  });
});
