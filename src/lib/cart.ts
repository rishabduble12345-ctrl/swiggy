// Cart rules: menu options, line keys, campus coupons and the order summary.
// Used by the restaurant page, the cart page and checkout, so the three always agree.
import type { Dish } from '../data/types';
import { RULES } from '../data/repository';
import { deliveryFee, inr } from './logic';

export type MenuSize = { id: string; label: string; extra: number };
export type MenuAddon = { id: string; label: string; price: number };
export type MenuOptions = { sizes: MenuSize[]; addons: MenuAddon[] };
export type Choice = { size: string; addons: string[] };

export const DEFAULT_CHOICE: Choice = { size: 'regular', addons: [] };
export const TIP_OPTIONS = [0, 10, 20, 30];

const round5 = (n: number) => Math.round(n / 5) * 5;
const SIZED = /\b(pizza|biryani|burger|shake|juice|soda|iced tea|coffee)\b/i;
const DRINK = /\b(shake|juice|soda|iced tea|coffee|chai|tea)\b/i;

/** Sizes and add-ons, derived from the dish name. Deterministic, no data file needed. */
export function optionsFor(dish: Pick<Dish, 'name' | 'price'>): MenuOptions {
  const sizes: MenuSize[] = [{ id: 'regular', label: 'Regular', extra: 0 }];
  if (SIZED.test(dish.name)) sizes.push({ id: 'large', label: 'Large', extra: round5(dish.price * 0.4) });
  const addons: MenuAddon[] = DRINK.test(dish.name)
    ? [{ id: 'extra-ice', label: 'Extra ice', price: 0 }, { id: 'less-sugar', label: 'Less sugar', price: 0 }]
    : [
        { id: 'extra-portion', label: 'Extra portion', price: round5(dish.price * 0.6) },
        { id: 'extra-spicy', label: 'Extra spicy', price: 0 },
        { id: 'less-spicy', label: 'Less spicy', price: 0 },
      ];
  return { sizes, addons };
}

export function priceFor(base: number, menu: MenuOptions, c: Choice): number {
  const size = menu.sizes.find((s) => s.id === c.size);
  const addons = menu.addons.filter((a) => c.addons.includes(a.id)).reduce((s, a) => s + a.price, 0);
  return base + (size?.extra ?? 0) + addons;
}

/** Same dish with the same choices always gives the same line, whatever order add-ons were picked in. */
export function lineKey(dishId: string, c: Choice): string {
  if (c.size === 'regular' && c.addons.length === 0) return dishId;
  return `${dishId}~${c.size}~${[...c.addons].sort().join('+')}`;
}

export function describeChoice(menu: MenuOptions, c: Choice): string {
  const parts: string[] = [];
  const size = menu.sizes.find((s) => s.id === c.size);
  if (size && size.id !== 'regular') parts.push(size.label);
  for (const a of menu.addons) if (c.addons.includes(a.id)) parts.push(a.label);
  return parts.join(' · ');
}

// ---- Campus coupons (fictional codes, one at a time) ----
export type Coupon = { code: string; label: string; minSubtotal: number; kind: 'percent' | 'flat' | 'delivery'; value: number; cap: number };
export const COUPONS: Coupon[] = [
  { code: 'CAMPUS10', label: '10% off, up to ₹100, on orders of ₹300+', minSubtotal: 300, kind: 'percent', value: 10, cap: 100 },
  { code: 'HOSTEL50', label: '₹50 off orders of ₹400+', minSubtotal: 400, kind: 'flat', value: 50, cap: 50 },
  { code: 'FREEDELIVERY', label: 'Free delivery on any order', minSubtotal: 0, kind: 'delivery', value: 0, cap: 0 },
];

export type CouponResult =
  | { ok: true; coupon: Coupon; discount: number; deliveryWaived: boolean }
  | { ok: false; code: string; reason: string };

export function evaluateCoupon(code: string | null, subtotal: number, personal: Coupon[] = []): CouponResult | null {
  if (!code) return null;
  const coupon = [...COUPONS, ...personal].find((c) => c.code === code.toUpperCase());
  if (!coupon) return { ok: false, code, reason: `"${code}" is not a campus code.` };
  if (subtotal < coupon.minSubtotal) {
    return { ok: false, code, reason: `Add ${inr(coupon.minSubtotal - subtotal)} more to use ${coupon.code}.` };
  }
  if (coupon.kind === 'percent') return { ok: true, coupon, discount: Math.min(coupon.cap, Math.round((subtotal * coupon.value) / 100)), deliveryWaived: false };
  if (coupon.kind === 'flat') return { ok: true, coupon, discount: Math.min(coupon.cap, subtotal), deliveryWaived: false };
  return { ok: true, coupon, discount: 0, deliveryWaived: true };
}

export type Summary = {
  subtotal: number;
  couponDiscount: number;
  groupDiscount: number;
  deliveryFee: number;
  tip: number;
  total: number;
};

/** The one place the order total is worked out: items, discounts, delivery fee, tip. */
export function summarise(subtotal: number, opts: { coupon?: CouponResult | null; groupDiscount?: number; tip?: number; passFreeDelivery?: boolean } = {}): Summary {
  const couponDiscount = opts.coupon?.ok ? opts.coupon.discount : 0;
  const waived = opts.coupon?.ok ? opts.coupon.deliveryWaived : false;
  const groupDiscount = opts.groupDiscount ?? 0;
  const tip = opts.tip ?? 0;
  const afterDiscounts = Math.max(0, subtotal - couponDiscount - groupDiscount);
  const fee = waived || opts.passFreeDelivery ? 0 : deliveryFee(afterDiscounts);
  return { subtotal, couponDiscount, groupDiscount, deliveryFee: fee, tip, total: afterDiscounts + fee + tip };
}

export const freeDeliveryNote = (afterDiscounts: number) =>
  afterDiscounts >= RULES.freeDeliveryAbove ? 'Free delivery unlocked.' : `${inr(RULES.freeDeliveryAbove - afterDiscounts)} more for free delivery.`;
