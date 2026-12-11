import { describe, expect, it } from 'vitest';
import type { Order } from '../store';
import { computeWrap, peakOf, sampleOrders } from './wrapped';

const NOW = Date.UTC(2026, 11, 20, 6, 0); // 20 Dec 2026, 11:30 IST
const mk = (id: string, placedAt: number, rest: string, items: { name: string; qty: number }[], total = 300, discount = 0): Order =>
  ({ id, placedAt, etaMinutes: 30, windowMinutes: 30, total, discount, deliveryFee: 25, restaurantName: rest, items: items.map((i) => ({ ...i, price: 100 })), arrivedAt: null, credited: 0, creditFiled: false } as Order);

describe('computeWrap', () => {
  it('is empty with no orders', () => {
    const w = computeWrap([], 'month', NOW);
    expect(w.empty).toBe(true);
    expect(w.persona.title).toBeTruthy();
  });
  it('counts only this month for the month view', () => {
    const o = [mk('a', Date.UTC(2026, 11, 3, 10), 'R1', [{ name: 'Chicken Biryani', qty: 1 }]), mk('b', Date.UTC(2026, 10, 3, 10), 'R1', [{ name: 'Chicken Biryani', qty: 1 }])];
    expect(computeWrap(o, 'month', NOW).orders).toBe(1);
    expect(computeWrap(o, 'all', NOW).orders).toBe(2);
    expect(computeWrap(o, 'month', NOW).label).toBe('December 2026');
  });
  it('finds favourites, totals and a persona', () => {
    const o = [
      mk('a', Date.UTC(2026, 11, 2, 12), 'Biryani House', [{ name: 'Chicken Biryani', qty: 2 }], 400, 40),
      mk('b', Date.UTC(2026, 11, 5, 12), 'Biryani House', [{ name: 'Veg Biryani', qty: 1 }], 200, 0),
      mk('c', Date.UTC(2026, 11, 9, 12), 'Pizza Pit', [{ name: 'Margherita', qty: 1 }], 250, 25),
    ];
    const w = computeWrap(o, 'month', NOW);
    expect(w.orders).toBe(3); expect(w.spend).toBe(850); expect(w.saved).toBe(65);
    expect(w.topRestaurant).toEqual({ name: 'Biryani House', orders: 2 });
    expect(w.topDish?.name).toBe('Chicken Biryani');
    expect(w.topFood?.id).toBe('biryani');
    expect(w.persona.title).toBe('Biryani Baron');
    expect(w.biggest).toBe(400); expect(w.avgOrder).toBe(283);
  });
  it('spots night owls using India time', () => {
    // 19:00 UTC is 00:30 IST
    const o = Array.from({ length: 5 }, (_, i) => mk(`n${i}`, Date.UTC(2026, 11, 2 + i, 19), 'R', [{ name: 'Thing', qty: 1 }]));
    const w = computeWrap(o, 'month', NOW);
    expect(w.lateNight).toBe(5);
    expect(w.persona.title).toBe('Midnight Munchkin');
    expect(w.peak?.label).toBe('Night owl');
  });
  it('labels times of day', () => {
    expect(peakOf(8).label).toBe('Early bird'); expect(peakOf(13).label).toBe('Lunch-rush regular'); expect(peakOf(17).label).toBe('Chai-time snacker'); expect(peakOf(21).label).toBe('Dinner devotee');
  });
  it('sample orders produce a full recap', () => {
    const w = computeWrap(sampleOrders(NOW), 'all', NOW);
    expect(w.empty).toBe(false); expect(w.orders).toBe(12); expect(w.topRestaurant).not.toBeNull();
  });
});
