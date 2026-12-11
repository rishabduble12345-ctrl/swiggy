import { describe, expect, it } from 'vitest';
import type { Order } from '../store';
import { delaysFor, dueAt, progress, trackOrder } from './tracking';

const base = (id: string, extra: Partial<Order> = {}): Order => ({
  id, placedAt: 0, etaMinutes: 30, windowMinutes: 30, total: 300, discount: 0, deliveryFee: 25, restaurantName: 'X', items: [], arrivedAt: null, credited: 0, creditFiled: false, ...extra,
});
const MIN = 60_000;

describe('live tracking', () => {
  it('counts down with the clock, never stuck', () => {
    const o = base('CG100001');
    const a = trackOrder(o, 7 * MIN).minutesLeft, b = trackOrder(o, 14 * MIN).minutesLeft;
    expect(b).toBeLessThan(a);
  });
  it('delays are stable per order and only count once announced', () => {
    let withDelay: Order | null = null;
    for (let i = 0; i < 200 && !withDelay; i++) { const o = base('CG' + (200000 + i)); if (delaysFor(o).length) withDelay = o; }
    expect(withDelay).not.toBeNull();
    const o = withDelay as Order;
    expect(delaysFor(o)).toEqual(delaysFor(o));
    const first = delaysFor(o)[0];
    expect(dueAt(o, (first.atMin - 1) * MIN).due).toBe(o.etaMinutes * MIN);
    expect(dueAt(o, (first.atMin + 1) * MIN).due).toBeGreaterThan(o.etaMinutes * MIN);
    const live = trackOrder(o, (first.atMin + 1) * MIN);
    expect(live.state).toBe('delayed');
    expect(live.updates.some((u) => u.tone === 'warn' && u.text.includes(first.reason))).toBe(true);
  });
  it('says late once past the due time and delivered after arrival', () => {
    const o = base('CG300002');
    const late = trackOrder(o, 200 * MIN);
    expect(late.state).toBe('late');
    expect(late.headline).toMatch(/late/);
    const done = trackOrder({ ...o, arrivedAt: 28 * MIN }, 29 * MIN);
    expect(done.state).toBe('delivered');
    expect(done.stages.every((s) => s.done)).toBe(true);
  });
  it('progress stays between 0 and 1', () => {
    const o = base('CG300003');
    expect(progress(o, trackOrder(o, 0), 0)).toBeGreaterThan(0);
    expect(progress(o, trackOrder(o, 500 * MIN), 500 * MIN)).toBeLessThan(1);
  });
});
