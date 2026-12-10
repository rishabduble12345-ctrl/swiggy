import { describe, expect, it } from 'vitest';
import type { Order } from '../store';
import { resolveHelp } from './help';

const base: Order = {
  id: 'CG123456', placedAt: 0, etaMinutes: 30, windowMinutes: 30, total: 400, discount: 0, deliveryFee: 25,
  restaurantName: 'Test', items: [], arrivedAt: null, credited: 0, creditFiled: false,
};
const MIN = 60_000;

describe('resolveHelp', () => {
  it('gives a credit when a missed window is confirmed', () => {
    // Window runs from placedAt+eta to +30 min. At 90 min, still not arrived: missed.
    const out = resolveHelp('late', base, 90 * MIN);
    expect(out.kind).toBe('credit');
    if (out.kind === 'credit') expect(out.amount).toBe(50);
  });
  it('gives no credit when the order arrived inside its window', () => {
    const out = resolveHelp('late', { ...base, arrivedAt: 35 * MIN }, 90 * MIN);
    expect(out.kind).toBe('none');
  });
  it('does not repeat a credit already on the order', () => {
    const out = resolveHelp('late', { ...base, creditFiled: true, credited: 50 }, 90 * MIN);
    expect(out.kind).toBe('none');
  });
  it('records a claim for wrong items and payment problems, and says it stays on this device', () => {
    const wrong = resolveHelp('wrong', base, 0);
    expect(wrong.kind).toBe('claim');
    if (wrong.kind === 'claim') expect(wrong.text).toContain('on this device');
    expect(resolveHelp('payment', base, 0).kind).toBe('claim');
  });
  it('asks for an order when none is picked', () => {
    expect(resolveHelp('late', null, 0).kind).toBe('none');
    expect(resolveHelp('wrong', null, 0).kind).toBe('none');
  });
  it('shows refund status for refund questions', () => {
    const out = resolveHelp('refund', base, 90 * MIN);
    expect(out.kind).toBe('info');
  });
});
