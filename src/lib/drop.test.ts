import { describe, expect, it } from 'vitest';
import { DISHES } from '../data/repository';
import { creditOwed, delayFor, dropPhase, dropTimes, lateMinutes, shareOf, batchSheets, DROP_FEE } from './drop';
import { runFromKey } from './gate';

const run = runFromKey('2026-03-10|dinner', 0)!;
const MIN = 60_000;
describe('drop timing', () => {
  it('walks through the phases', () => {
    const x = dropTimes(run, 5);
    expect(dropPhase(x.cutoffAt - 1, x)).toBe('open');
    expect(dropPhase(x.cutoffAt, x)).toBe('preparing');
    expect(dropPhase(x.prepBy, x)).toBe('onway');
    expect(dropPhase(x.arriveAt, x)).toBe('atgate');
    expect(dropPhase(x.collectUntil, x)).toBe('closed');
  });
  it('kitchen prep deadline is 20 minutes before the drop', () => { const x = dropTimes(run, 0); expect(x.dropStart - x.prepBy).toBe(20 * MIN); });
  it('credit only when more than 15 minutes past the end of the window', () => {
    expect(creditOwed(run.dropEnd + 60 * MIN, dropTimes(run, 30))).toBe(0);   // arrives 15 min after window end: not more than 15
    expect(creditOwed(run.dropEnd + 60 * MIN, dropTimes(run, 31))).toBe(50);
    expect(creditOwed(run.dropEnd + 14 * MIN, dropTimes(run, 36))).toBe(0);   // not yet past the line
    expect(creditOwed(run.dropEnd + 16 * MIN, dropTimes(run, 36))).toBe(50);  // owed even before the rider arrives
    expect(lateMinutes(dropTimes(run, 36))).toBe(21);
    expect(lateMinutes(dropTimes(run, 3))).toBe(0);
  });
  it('simulated delay is stable and in range', () => { for (const id of ['a', 'b', 'c1', 'zz']) { expect(delayFor(id)).toBe(delayFor(id)); expect(delayFor(id)).toBeLessThanOrEqual(40); } });
});
describe('shares and batch', () => {
  const d = DISHES[0];
  it('share is own dishes plus flat fee; empty cart is zero', () => { expect(shareOf({})).toBe(0); expect(shareOf({ [d.id]: 2 })).toBe(d.price * 2 + DROP_FEE); });
  it('merges carts into one sheet per kitchen', () => {
    const s = batchSheets([{ [d.id]: 1 }, { [d.id]: 2 }]);
    expect(s).toHaveLength(1); expect(s[0].units).toBe(3); expect(s[0].orders).toBe(2); expect(s[0].lines[0].qty).toBe(3);
  });
});
