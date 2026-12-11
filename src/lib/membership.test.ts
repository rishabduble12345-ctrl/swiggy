import { describe, expect, it } from 'vitest';
import { COUPONS, couponEligibility, evaluateCoupon, summarise } from './cart';
import { passBenefit, passCoversRestaurant } from './membership';

const food = { name: 'Masala Lane', cuisines: ['Biryani'], campusPick: true, etaMinutes: 30 };
const drinks = { name: 'Juice Bar', cuisines: ['Beverages', 'Juice'], campusPick: false, etaMinutes: 50 };

describe('campus pass', () => {
  it('discounts covered dishes and leaves add-ons out', () => {
    const b = passBenefit(food, [{ name: 'Biryani', price: 249, qty: 1 }, { name: 'Raita', price: 49, qty: 1 }], 25);
    expect(b.itemDiscount).toBe(12);
    expect(b.left.map((x) => x.line.name)).toEqual(['Raita']);
    expect(b.freeDelivery).toBe(true);
    expect(b.worth).toBe(12 + 25);
  });
  it('caps the discount and skips uncovered partners', () => {
    expect(passBenefit(food, [{ name: 'Feast', price: 900, qty: 1 }], 25).itemDiscount).toBe(30);
    const d = passBenefit(drinks, [{ name: 'Mango', price: 120, qty: 2 }], 25);
    expect(d.itemDiscount).toBe(0);
    expect(d.freeDelivery).toBe(false);
    expect(passCoversRestaurant(drinks).covered).toBe(false);
  });
  it('group orders get no pass item discount', () => {
    expect(passBenefit(food, [{ name: 'Biryani', price: 249, qty: 4 }], 25, false).itemDiscount).toBe(0);
  });
  it('shows what is short for free delivery', () => {
    expect(passBenefit(food, [{ name: 'Tea', price: 100, qty: 1 }], 25).deliveryNote).toMatch(/Add ₹99 more/);
  });
});

describe('coupon eligibility', () => {
  const byCode = (c: string) => COUPONS.find((x) => x.code === c)!;
  it('explains where each code works', () => {
    expect(couponEligibility(byCode('HOSTEL50'), food).eligible).toBe(true);
    const no = couponEligibility(byCode('HOSTEL50'), drinks);
    expect(no.eligible).toBe(false);
    expect(no.reason).toMatch(/Campus Picks/);
    expect(couponEligibility(byCode('FREEDELIVERY'), drinks).eligible).toBe(false);
    expect(couponEligibility(byCode('CAMPUS10'), drinks).eligible).toBe(false);
    expect(couponEligibility(byCode('CAMPUS10'), food).eligible).toBe(true);
  });
  it('evaluateCoupon rejects ineligible restaurants with the reason', () => {
    const r = evaluateCoupon('HOSTEL50', 500, [], drinks);
    expect(r && !r.ok && r.reason).toMatch(/Campus Picks/);
    expect(evaluateCoupon('HOSTEL50', 500, [], food)?.ok).toBe(true);
    expect(evaluateCoupon('HOSTEL50', 500)?.ok).toBe(true);
  });
  it('summary subtracts the pass discount', () => {
    expect(summarise(300, { passDiscount: 15 }).total).toBe(285 + 25);
    expect(summarise(300).passDiscount).toBe(0);
  });
});
