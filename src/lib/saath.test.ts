import { describe, expect, it } from 'vitest';
import { itemTimeLabel, togetherPlan } from './saath';

const ks = [{ id: 'a', name: 'A', eta: 20 }, { id: 'b', name: 'B', eta: 40 }];
describe('Saath Saath', () => {
  it('off: each order keeps its own time', () => {
    const p = togetherPlan(ks, false);
    expect(p.items.map((i) => i.arriveIn)).toEqual([20, 40]); expect(p.items.every((i) => i.holdMin === 0)).toBe(true); expect(p.gap).toBe(20); expect(p.offer).toBe(true);
  });
  it('on: the faster kitchen waits so both arrive together', () => {
    const p = togetherPlan(ks, true);
    expect(p.items.map((i) => i.arriveIn)).toEqual([40, 40]); expect(p.items[0].holdMin).toBe(20); expect(p.items[1].holdMin).toBe(0); expect(p.arriveIn).toBe(40);
  });
  it('one kitchen, or a tiny gap, is not offered', () => {
    expect(togetherPlan([ks[0]], true).offer).toBe(false); expect(togetherPlan([ks[0], { id: 'c', name: 'C', eta: 23 }], true).offer).toBe(false);
  });
  it('labels', () => {
    expect(itemTimeLabel(20, togetherPlan(ks, false), 'a')).toBe('Arrives in ~20 min');
    expect(itemTimeLabel(20, togetherPlan(ks, true), 'a')).toMatch(/~40 min with the rest \(kitchen starts in 20 min\)/);
  });
});
