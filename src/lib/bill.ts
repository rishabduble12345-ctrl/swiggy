// Wahi Bill: every price shown is the price paid. Item prices already include GST and packing, and there is no
// platform fee, small-order fee or surge. This works out how much of the bill is tax, for transparency only.
import type { MartLine } from './bag';

export const FOOD_GST = 0.05;      // restaurant food
export const FEE_GST = 0.18;       // delivery fee
/** Tax that is already inside a tax-inclusive amount. */
export const includedTax = (amount: number, rate: number) => (amount <= 0 ? 0 : amount - amount / (1 + rate));

export type TaxInside = { food: number; delivery: number; mart: number; total: number };
/** GST already inside the bill. Food is taxed on what the student pays for it, after discounts. */
export function taxInside(foodAfterDiscounts: number, delivery: number, mart: MartLine[] = []): TaxInside {
  const food = includedTax(foodAfterDiscounts, FOOD_GST);
  const del = includedTax(delivery, FEE_GST);
  const m = mart.reduce((s, l) => s + includedTax(l.price * l.qty, l.gst), 0);
  const r = (n: number) => Math.round(n * 100) / 100;
  return { food: r(food), delivery: r(del), mart: r(m), total: r(food + del + m) };
}
export const inrExact = (n: number) => `₹${n.toFixed(2)}`;

/** The charges some apps add at the last step. Here each one is zero, and the page says so. */
export const ZERO_CHARGES = ['Platform fee', 'Packing charge', 'Surge or rain fee', 'Small-order fee'] as const;
