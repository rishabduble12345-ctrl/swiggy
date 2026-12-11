import { beforeEach, describe, expect, it } from 'vitest';
import { DISHES } from '../src/data/repository';
import { resetForTests, summary, vote } from './dishvotes';

const id = DISHES[0].id;
beforeEach(resetForTests);
describe('dish votes', () => {
  it('counts, changes and withdraws a vote', () => {
    expect(vote('devicedevice1', id, 1, false)).toEqual([1, 0]);
    expect(vote('devicedevice1', id, -1, false)).toEqual([0, 1]);
    expect(vote('devicedevice2', id, 1, true)).toEqual([2, 1]);
    expect(summary('devicedevice1').mine[id]).toBe(-1);
    expect(vote('devicedevice1', id, 0, false)).toEqual([2, 0]);
  });
  it('rejects bad input', () => {
    expect(() => vote('x', id, 1, false)).toThrow();
    expect(() => vote('devicedevice1', 'nope', 1, false)).toThrow();
    expect(() => vote('devicedevice1', id, 5, false)).toThrow();
  });
});
