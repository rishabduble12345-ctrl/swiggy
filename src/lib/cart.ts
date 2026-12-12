// Cart rules: menu options, line keys, campus coupons and the order summary.
// Used by the restaurant page, the cart page and checkout, so the three always agree.
import type { Dish, Restaurant } from '../data/types';
import { RULES } from '../data/repository';
import { deliveryFee, inr } from './logic';
import { martDeliveryFee } from './bag';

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
/** Where a code works. Every rule here is shown to the student before they try the code. */
export type CouponScope = {
  /** Plain-words rule, e.g. "Campus Picks only". */
  rule: string;
  campusPickOnly?: boolean;
  maxEtaMinutes?: number;
  excludeCuisines?: string[];
};
export type Coupon = { code: string; label: string; minSubtotal: number; kind: 'percent' | 'flat' | 'delivery'; value: number; cap: number; scope?: CouponScope };
export const COUPONS: Coupon[] = [
  { code: 'CAMPUS10', label: '10% off, up to ₹100, on orders of ₹300+', minSubtotal: 300, kind: 'percent', value: 10, cap: 100, scope: { rule: 'Every restaurant except beverage and juice partners.', excludeCuisines: ['Beverages', 'Juice'] } },
  { code: 'HOSTEL50', label: '₹50 off orders of ₹400+', minSubtotal: 400, kind: 'flat', value: 50, cap: 50, scope: { rule: 'Campus Picks only.', campusPickOnly: true } },
  { code: 'FREEDELIVERY', label: 'Free delivery on any order', minSubtotal: 0, kind: 'delivery', value: 0, cap: 0, scope: { rule: 'Restaurants that deliver within 40 minutes.', maxEtaMinutes: 40 } },
];

export type Eligibility = { eligible: boolean; reason: string };
/** Whether a code can be used at a restaurant, with the reason in plain words either way. */
export function couponEligibility(c: Coupon, r: Pick<Restaurant, 'name' | 'campusPick' | 'etaMinutes' | 'cuisines'> | null | undefined): Eligibility {
  const sc = c.scope;
  if (!sc) return { eligible: true, reason: 'Works at every restaurant.' };
  if (!r) return { eligible: true, reason: sc.rule };
  if (sc.campusPickOnly && !r.campusPick) return { eligible: false, reason: `${c.code} works only at Campus Picks. ${r.name} is not one.` };
  if (sc.maxEtaMinutes !== undefined && r.etaMinutes > sc.maxEtaMinutes) return { eligible: false, reason: `${c.code} needs delivery within ${sc.maxEtaMinutes} min. ${r.name} takes about ${r.etaMinutes} min.` };
  if (sc.excludeCuisines && r.cuisines.length > 0 && r.cuisines.every((x) => sc.excludeCuisines!.includes(x))) return { eligible: false, reason: `${c.code} does not work at ${r.cuisines.join(' or ').toLowerCase()} partners like ${r.name}.` };
  return { eligible: true, reason: `Works at ${r.name}.` };
}

export type CouponResult =
  | { ok: true; coupon: Coupon; discount: number; deliveryWaived: boolean }
  | { ok: false; code: string; reason: string };

export function evaluateCoupon(code: string | null, subtotal: number, personal: Coupon[] = [], restaurant?: Pick<Restaurant, 'name' | 'campusPick' | 'etaMinutes' | 'cuisines'> | null): CouponResult | null {
  if (!code) return null;
  const coupon = [...COUPONS, ...personal].find((c) => c.code === code.toUpperCase());
  if (!coupon) return { ok: false, code, reason: `"${code}" is not a campus code.` };
  const fit = couponEligibility(coupon, restaurant);
  if (!fit.eligible) return { ok: false, code, reason: fit.reason };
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
  /** Campus Pass item discount, 0 for non-members. */
  passDiscount: number;
  /** Jhund Bonus for riding a Gate Run, 0 otherwise. */
  jhundDiscount: number;
  deliveryFee: number;
  tip: number;
  /** Instamart items clubbed into this order with Ek Bag, 0 when none. */
  martSubtotal: number;
  /** Delivery fees saved by sending food and Instamart in one trip, 0 when none. */
  martFeeSaved: number;
  total: number;
};

/** The one place the order total is worked out: items, discounts, delivery fee, tip. */
export function summarise(subtotal: number, opts: { coupon?: CouponResult | null; groupDiscount?: number; passDiscount?: number; jhundDiscount?: number; tip?: number; passFreeDelivery?: boolean; martSubtotal?: number } = {}): Summary {
  const couponDiscount = opts.coupon?.ok ? opts.coupon.discount : 0;
  const waived = opts.coupon?.ok ? opts.coupon.deliveryWaived : false;
  const groupDiscount = opts.groupDiscount ?? 0;
  const tip = opts.tip ?? 0;
  const passDiscount = opts.passDiscount ?? 0;
  const jhundDiscount = opts.jhundDiscount ?? 0;
  const afterDiscounts = Math.max(0, subtotal - couponDiscount - groupDiscount - passDiscount - jhundDiscount);
  const mart = Math.max(0, opts.martSubtotal ?? 0);
  const foodFree = waived || opts.passFreeDelivery;
  // One trip, one fee, worked out on food and Instamart together.
  const fee = foodFree ? 0 : deliveryFee(afterDiscounts + mart);
  // What the two would have paid as separate orders, to show the saving honestly.
  const separate = mart > 0 ? (foodFree ? 0 : deliveryFee(afterDiscounts)) + martDeliveryFee(mart) : fee;
  return { subtotal, couponDiscount, groupDiscount, passDiscount, jhundDiscount, deliveryFee: fee, tip, martSubtotal: mart, martFeeSaved: mart > 0 ? Math.max(0, separate - fee) : 0, total: afterDiscounts + mart + fee + tip };
}

export const freeDeliveryNote = (afterDiscounts: number) =>
  afterDiscounts >= RULES.freeDeliveryAbove ? 'Free delivery unlocked.' : `${inr(RULES.freeDeliveryAbove - afterDiscounts)} more for free delivery.`;
