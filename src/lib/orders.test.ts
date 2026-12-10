import { describe, expect, it } from 'vitest';
import type { Order } from '../store';
import { DISHES, RESTAURANTS } from '../data/repository';
import { orderStages, orderStatus, partnerFor, planReorder, refundState } from './orders';

const T0 = Date.UTC(2026, 11, 10, 18, 0, 0);
const base = (over: Partial<Order> = {}): Order => ({
  id: 'CG123456', placedAt: T0, etaMinutes: 30, windowMinutes: 30, total: 400, discount: 0, deliveryFee: 25,
  restaurantName: 'Dosa Junction', restaurantId: 'dosa-junction', items: [{ name: 'Masala Dosa', qty: 2, price: 110 }],
  arrivedAt: null, credited: 0, creditFiled: false, ...over,
});
const MIN = 60_000;

describe('timeline', () => {
  it('stages are in time order and the first one is always done', () => {
    const stages = orderStages(base(), T0);
    expect(stages[0].done).toBe(true);
    for (let i = 1; i < stages.length; i++) expect(stages[i].at).toBeGreaterThanOrEqual(stages[i - 1].at);
  });
  it('stages complete as time passes', () => {
    const early = orderStages(base(), T0 + 3 * MIN);
    expect(early.find((s) => s.key === 'accepted')!.done).toBe(true);
    expect(early.find((s) => s.key === 'arriving')!.done).toBe(false);
    const later = orderStages(base(), T0 + 26 * MIN);
    expect(later.find((s) => s.key === 'arriving')!.done).toBe(true);
  });
  it('a missed window ends the timeline as "Window missed"', () => {
    const stages = orderStages(base(), T0 + 70 * MIN);
    expect(stages[stages.length - 1].label).toBe('Window missed');
    expect(stages[stages.length - 1].done).toBe(true);
  });
  it('delivery completes the timeline', () => {
    const o = base({ arrivedAt: T0 + 40 * MIN });
    expect(orderStages(o, T0 + 41 * MIN).every((s) => s.done)).toBe(true);
  });
});

describe('status and refunds', () => {
  it('status follows the window', () => {
    expect(orderStatus(base(), T0 + 10 * MIN)).toBe('pending');
    expect(orderStatus(base(), T0 + 70 * MIN)).toBe('missed');
    expect(orderStatus(base({ arrivedAt: T0 + 40 * MIN }), T0 + 41 * MIN)).toBe('on_time');
    expect(orderStatus(base({ arrivedAt: T0 + 80 * MIN }), T0 + 81 * MIN)).toBe('late');
  });
  it('a missed window shows a credit on its way, then the credit once filed', () => {
    expect(refundState(base(), T0 + 70 * MIN).label).toBe('Credit on its way');
    const filed = base({ credited: 50, creditFiled: true });
    expect(refundState(filed, T0 + 70 * MIN).label).toBe('₹50 credit added');
  });
  it('on-time and pending orders have no credit', () => {
    expect(refundState(base({ arrivedAt: T0 + 40 * MIN }), T0 + 41 * MIN).label).toBe('No credit due');
    expect(refundState(base(), T0 + 5 * MIN).label).toBe('Nothing to refund yet');
  });
});

describe('partner', () => {
  it('is the same for the same order and fictional', () => {
    expect(partnerFor('CG123456')).toEqual(partnerFor('CG123456'));
    expect(['Asha', 'Ravi', 'Meera', 'Imran', 'Kabir', 'Divya']).toContain(partnerFor('CG999999').name);
  });
});

describe('reorder', () => {
  it('matches items by name on the same restaurant', () => {
    const plan = planReorder(base(), DISHES, RESTAURANTS);
    expect(plan.restaurantId).toBe('dosa-junction');
    expect(plan.adds[0].dish.name).toBe('Masala Dosa');
    expect(plan.adds[0].qty).toBe(2);
    expect(plan.missing).toEqual([]);
    expect(plan.conflict).toBe(false);
  });
  it('reports dishes that are no longer on the menu', () => {
    const plan = planReorder(base({ items: [{ name: 'Removed Dish', qty: 1, price: 1 }] }), DISHES, RESTAURANTS);
    expect(plan.adds).toHaveLength(0);
    expect(plan.missing).toEqual(['Removed Dish']);
  });
  it('flags a conflict with a cart from another restaurant', () => {
    expect(planReorder(base(), DISHES, RESTAURANTS, 'burger-yard').conflict).toBe(true);
    expect(planReorder(base(), DISHES, RESTAURANTS, 'dosa-junction').conflict).toBe(false);
  });
  it('finds the restaurant by name for older orders without an id', () => {
    const old = base({ restaurantId: undefined });
    expect(planReorder(old, DISHES, RESTAURANTS).restaurantId).toBe('dosa-junction');
  });
});
