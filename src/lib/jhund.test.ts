import { describe, expect, it } from 'vitest';
import { jhundBonus, jhundLine } from './jhund';
import { summarise } from './cart';

describe('Jhund Bonus', () => {
  it('unlocks by run size', () => {
    expect(jhundBonus(9, 300).off).toBe(0);
    expect(jhundBonus(10, 300).off).toBe(10);
    expect(jhundBonus(25, 300).off).toBe(20);
    expect(jhundBonus(99, 300).off).toBe(30);
  });
  it('needs a basket of at least ₹150, and says how much is missing', () => {
    const s = jhundBonus(30, 120);
    expect(s.off).toBe(0); expect(s.unlocked).toBe(30); expect(s.short).toBe(30);
    expect(jhundBonus(30, 150).off).toBe(30);
  });
  it('tells the next step', () => {
    expect(jhundBonus(12, 300).next).toEqual({ orders: 20, off: 20, need: 8 });
    expect(jhundBonus(31, 300).next).toBeNull();
    expect(jhundLine(4)).toMatch(/6 more orders unlock ₹10/);
    expect(jhundLine(31)).toMatch(/Top reward/);
  });
  it('comes off the bill and never makes the total negative', () => {
    expect(summarise(300, { jhundDiscount: 20 }).total).toBe(300 - 20 + 25);
    expect(summarise(300, { jhundDiscount: 20 }).jhundDiscount).toBe(20);
    expect(summarise(300).jhundDiscount).toBe(0);
  });
});
