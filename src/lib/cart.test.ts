import { describe, expect, it } from 'vitest';
import { DEFAULT_CHOICE, describeChoice, evaluateCoupon, lineKey, optionsFor, priceFor, summarise } from './cart';

const pizza = { name: 'Farmhouse Pizza', price: 329 };
const drink = { name: 'Mango Shake', price: 120 };

describe('menu options', () => {
  it('sized items get a large option priced above regular', () => {
    const o = optionsFor(pizza);
    expect(o.sizes.map((s) => s.id)).toEqual(['regular', 'large']);
    expect(o.sizes[1].extra).toBeGreaterThan(0);
  });
  it('plain items have only regular size', () => {
    expect(optionsFor({ name: 'Dal Makhani', price: 200 }).sizes).toHaveLength(1);
  });
  it('drinks get drink add-ons, mains get portion add-ons', () => {
    expect(optionsFor(drink).addons.map((a) => a.id)).toContain('extra-ice');
    expect(optionsFor(drink).addons.map((a) => a.id)).not.toContain('extra-portion');
    expect(optionsFor({ name: 'Chicken Tikka', price: 260 }).addons.map((a) => a.id)).toContain('extra-portion');
  });
  it('does not treat "Steak" as a drink', () => {
    expect(optionsFor({ name: 'Grilled Chicken Steak', price: 340 }).addons.map((a) => a.id)).toContain('extra-portion');
  });
  it('price adds size and add-ons to the base price', () => {
    const o = optionsFor(pizza);
    const extra = o.addons.find((a) => a.id === 'extra-portion')!.price;
    expect(priceFor(329, o, { size: 'large', addons: ['extra-portion'] })).toBe(329 + o.sizes[1].extra + extra);
    expect(priceFor(329, o, DEFAULT_CHOICE)).toBe(329);
  });
});

describe('line keys', () => {
  it('default choice is the dish id, so plain adds merge', () => {
    expect(lineKey('d-x', DEFAULT_CHOICE)).toBe('d-x');
  });
  it('different choices give different lines; add-on order does not matter', () => {
    expect(lineKey('d-x', { size: 'large', addons: [] })).not.toBe('d-x');
    expect(lineKey('d-x', { size: 'regular', addons: ['b', 'a'] })).toBe(lineKey('d-x', { size: 'regular', addons: ['a', 'b'] }));
  });
  it('describes choices for the cart', () => {
    const o = optionsFor(pizza);
    expect(describeChoice(o, DEFAULT_CHOICE)).toBe('');
    expect(describeChoice(o, { size: 'large', addons: ['extra-portion'] })).toBe('Large · Extra portion');
  });
});

describe('coupons', () => {
  it('no code gives no result', () => {
    expect(evaluateCoupon(null, 500)).toBeNull();
  });
  it('unknown code is rejected with a reason', () => {
    const r = evaluateCoupon('NOPE', 500);
    expect(r && !r.ok && r.reason).toMatch(/not a campus code/);
  });
  it('minimum order is enforced, with the amount still needed', () => {
    const r = evaluateCoupon('CAMPUS10', 250);
    expect(r && !r.ok && r.reason).toBe('Add ₹50 more to use CAMPUS10.');
  });
  it('percent coupon is capped', () => {
    const r = evaluateCoupon('CAMPUS10', 2000);
    expect(r && r.ok && r.discount).toBe(100);
    const small = evaluateCoupon('CAMPUS10', 400);
    expect(small && small.ok && small.discount).toBe(40);
  });
  it('flat coupon cannot exceed the subtotal', () => {
    const r = evaluateCoupon('HOSTEL50', 400);
    expect(r && r.ok && r.discount).toBe(50);
  });
  it('free delivery coupon waives the fee without a discount', () => {
    const r = evaluateCoupon('FREEDELIVERY', 100);
    expect(r && r.ok && r.deliveryWaived).toBe(true);
    expect(r && r.ok && r.discount).toBe(0);
  });
  it('codes are case-insensitive', () => {
    expect(evaluateCoupon('campus10', 400)).toMatchObject({ ok: true });
  });
});

describe('summary', () => {
  it('charges delivery below ₹500 and waives it at ₹500', () => {
    expect(summarise(300).deliveryFee).toBe(25);
    expect(summarise(500).deliveryFee).toBe(0);
  });
  it('total = items - discounts + delivery + tip', () => {
    const s = summarise(400, { coupon: evaluateCoupon('CAMPUS10', 400), tip: 20 });
    expect(s.couponDiscount).toBe(40);
    expect(s.total).toBe(400 - 40 + 25 + 20);
  });
  it('a free delivery coupon removes the delivery fee', () => {
    const s = summarise(200, { coupon: evaluateCoupon('FREEDELIVERY', 200) });
    expect(s.deliveryFee).toBe(0);
    expect(s.total).toBe(200);
  });
  it('an unmet coupon is ignored in the total', () => {
    const s = summarise(200, { coupon: evaluateCoupon('CAMPUS10', 200) });
    expect(s.couponDiscount).toBe(0);
  });
  it('group discount is taken off before delivery is worked out', () => {
    const s = summarise(560, { groupDiscount: 52 });
    expect(s.deliveryFee).toBe(0);
  });
});
