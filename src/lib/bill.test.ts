import { describe, expect, it } from 'vitest';
import { includedTax, taxInside } from './bill';
import { summarise } from './cart';
import { martDeliveryFee, martLines, martSubtotal } from './bag';

describe('Wahi Bill', () => {
  it('works out the GST already inside a price', () => { expect(includedTax(105, 0.05)).toBeCloseTo(5, 5); expect(includedTax(0, 0.05)).toBe(0); });
  it('tax is inside the total, never added on top', () => {
    const s = summarise(300);
    const t = taxInside(300, s.deliveryFee);
    expect(s.total).toBe(300 + 25);
    expect(t.total).toBeLessThan(s.total);
  });
  it('cart and checkout use the same summary, so the total never changes between them', () => {
    const a = summarise(240, { tip: 10 }); const b = summarise(240, { tip: 10 });
    expect(a).toEqual(b);
  });
});
describe('Ek Bag', () => {
  it('ignores unknown items and clamps quantity', () => {
    const l = martLines({ 'instant-noodles': 2, nope: 3, 'salted-chips': 0, 'tissues': 99 });
    expect(l.map((x) => x.id).sort()).toEqual(['instant-noodles', 'tissues']);
    expect(l.find((x) => x.id === 'tissues')!.qty).toBe(10);
  });
  it('one fee for food plus Instamart, and the saving is shown honestly', () => {
    const noodles = martSubtotal(martLines({ 'instant-noodles': 1 })); // 56
    expect(martDeliveryFee(noodles)).toBe(25);
    const s = summarise(300, { martSubtotal: noodles });
    expect(s.total).toBe(300 + 56 + 25);                 // one ₹25 fee for the pair
    expect(s.martFeeSaved).toBe(25);                      // food alone ₹25 + Instamart alone ₹25, now ₹25
  });
  it('free delivery for the combined bag when it crosses the threshold', () => {
    const s = summarise(450, { martSubtotal: 120 });
    expect(s.deliveryFee).toBe(0);
    expect(s.martFeeSaved).toBe(50);                      // two separate fees of ₹25 become none
  });
  it('no saving claimed when food already rides free', () => {
    const s = summarise(600, { martSubtotal: 250 });
    expect(s.martFeeSaved).toBe(0);
  });
  it('pass or coupon free delivery covers the Instamart items too', () => {
    const s = summarise(200, { martSubtotal: 56, passFreeDelivery: true });
    expect(s.deliveryFee).toBe(0); expect(s.martFeeSaved).toBe(25);
  });
});
import { canClub, clubbedLines, instamartOrders, orderValue } from './bag';
describe('Instamart orders to club', () => {
  it('are stable per device and have valid items', () => {
    const a = instamartOrders('devA'); const b = instamartOrders('devA'); const c = instamartOrders('devB');
    expect(a).toEqual(b); expect(a[0].id).not.toBe(c[0].id);
    for (const o of a) expect(orderValue(o)).toBeGreaterThan(0);
  });
  it('an order that is out for delivery cannot be clubbed', () => {
    const o = instamartOrders('devA');
    expect(o.filter(canClub).length).toBe(3); expect(o.find((x) => x.status === 'out')).toBeTruthy();
  });
  it('merges chosen orders and totals them', () => {
    const o = instamartOrders('devA').filter(canClub).slice(0, 2);
    expect(martSubtotal(clubbedLines(o))).toBe(orderValue(o[0]) + orderValue(o[1]));
  });
});
