import { beforeEach, describe, expect, it } from 'vitest';
import { DISHES, listRestaurantsFor } from '../src/data/repository';
import { openRuns } from '../src/lib/gate';
import { DROP_FEE, LATE_CREDIT } from '../src/lib/drop';
import { collect, createDrop, joinDrop, pay, resetForTests, setItem, sim, view } from './drops';

beforeEach(resetForTests);
const NOW = Date.UTC(2026, 2, 10, 6, 0); // 11:30 AM IST
const dish = DISHES.find((d) => listRestaurantsFor('lakeview').some((r) => r.id === d.restaurantId))!;
const mk = () => {
  const run = openRuns(NOW).find((r) => r.id === 'dinner')!;
  return createDrop({ nickname: 'Asha', wing: 'Wing B', campus: 'lakeview', runKey: run.key }, NOW);
};

describe('hostel drops', () => {
  it('host creates, mates join, each person gets their own share', () => {
    const { id, memberId } = mk();
    const m2 = joinDrop(id, 'Ravi', NOW).memberId;
    setItem(id, memberId, dish.id, 2, NOW); setItem(id, m2, dish.id, 1, NOW);
    const v = view(id, memberId, NOW);
    expect(v.phase).toBe('open');
    expect(v.members.find((m) => m.id === memberId)!.share).toBe(dish.price * 2 + DROP_FEE);
    expect(v.members.find((m) => m.id === m2)!.share).toBe(dish.price + DROP_FEE);
    expect(v.batch).toEqual([]); // sheets go out at the cut-off
  });
  it('rejects duplicate nicknames, empty pay and bad runs', () => {
    const { id, memberId } = mk();
    expect(() => joinDrop(id, 'asha', NOW)).toThrow(/nickname/);
    expect(() => pay(id, memberId, NOW)).toThrow(/Add something/);
    expect(() => createDrop({ nickname: 'A', wing: 'W', campus: 'lakeview', runKey: '2026-03-10|breakfast' }, NOW)).toThrow(/closed/);
  });
  it('paid carts lock; at cut-off unpaid carts drop out and the kitchen gets one batch sheet', () => {
    const { id, memberId } = mk();
    const m2 = joinDrop(id, 'Ravi', NOW).memberId;
    setItem(id, memberId, dish.id, 2, NOW); setItem(id, m2, dish.id, 1, NOW);
    pay(id, memberId, NOW);
    expect(() => setItem(id, memberId, dish.id, 1, NOW)).toThrow(/locked/);
    sim(id, memberId, 'cutoff', NOW);
    const v = view(id, memberId, NOW);
    expect(v.phase).toBe('preparing');
    expect(v.members.find((m) => m.id === m2)!.dropped).toBe(true);
    expect(v.batch).toHaveLength(1);
    expect(v.batch[0].units).toBe(2);
    expect(() => joinDrop(id, 'Late', NOW)).toThrow(/closed/);
    expect(() => setItem(id, m2, dish.id, 1, NOW)).toThrow(/locked/);
  });
  it('collects by code at the gate, only inside the window', () => {
    const { id, memberId } = mk();
    setItem(id, memberId, dish.id, 1, NOW); pay(id, memberId, NOW);
    sim(id, memberId, 'ontime', NOW); sim(id, memberId, 'cutoff', NOW);
    expect(() => collect(id, memberId, 'x', NOW)).toThrow(/not reached|match/);
    sim(id, memberId, 'arrive', NOW);
    const code = view(id, memberId, NOW).you!.code!;
    expect(() => collect(id, memberId, 'WRONG', NOW)).toThrow(/match/);
    collect(id, memberId, code, NOW);
    expect(view(id, memberId, NOW).you!.collected).toBe(true);
    expect(view(id, memberId, NOW).credit).toBe(0);
  });
  it('a drop more than 15 minutes late credits ₹50 automatically, with a reason', () => {
    const { id, memberId } = mk();
    setItem(id, memberId, dish.id, 1, NOW); pay(id, memberId, NOW);
    sim(id, memberId, 'late', NOW); sim(id, memberId, 'arrive', NOW);
    const v = view(id, memberId, NOW);
    expect(v.credit).toBe(LATE_CREDIT);
    expect(v.lateMin).toBeGreaterThan(15);
    expect(v.reason.length).toBeGreaterThan(10);
  });
  it('unpaid members never get a credit', () => {
    const { id, memberId } = mk();
    const m2 = joinDrop(id, 'Ravi', NOW).memberId;
    setItem(id, memberId, dish.id, 1, NOW); pay(id, memberId, NOW);
    sim(id, memberId, 'late', NOW); sim(id, memberId, 'arrive', NOW);
    expect(view(id, m2, NOW).credit).toBe(0);
  });
});
