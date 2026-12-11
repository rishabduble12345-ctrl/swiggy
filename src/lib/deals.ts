// Jugaad Mode: the built-in deal ranking on Discover. Pure functions, no network.
// It works out, for a reference basket, the best campus coupon, the restaurant's own offer
// and the rating, then ranks restaurants by what the student cares about most.
import type { Restaurant } from '../data/types';
import { RULES } from '../data/repository';
import { COUPONS, evaluateCoupon } from './cart';

/** The feature's name lives here only, so renaming it is a one-line change. */
export const DEAL_FEATURE_NAME = 'Jugaad Mode';
export const DEAL_FEATURE_TAGLINE = 'Best deal, sorted for you. Built in.';

export type DealSettings = {
  on: boolean;
  preset: PresetId | 'custom';
  /** 0–100 weights for what matters. */
  wPrice: number;
  wRating: number;
  wSaving: number;
  ratingMin: number;
  ratingMax: number;
  /** Rupees saved by the best coupon. */
  couponMin: number;
  couponMax: number;
  /** Total saving as % of the basket (coupon plus the restaurant's own offer). */
  discountMin: number;
  discountMax: number;
  /** 0 = use each restaurant's typical basket (cost for two). */
  basket: number;
  friends: number;
};

export type PresetId = 'balanced' | 'sasta' | 'rated' | 'bachat';
export const PRESETS: { id: PresetId; label: string; hint: string; w: Pick<DealSettings, 'wPrice' | 'wRating' | 'wSaving'> }[] = [
  { id: 'balanced', label: 'Balanced', hint: 'A bit of everything', w: { wPrice: 40, wRating: 30, wSaving: 30 } },
  { id: 'sasta', label: 'Sasta sundar', hint: 'Lowest bill wins', w: { wPrice: 70, wRating: 10, wSaving: 20 } },
  { id: 'rated', label: 'Top rated', hint: 'Best reviews first', w: { wPrice: 15, wRating: 70, wSaving: 15 } },
  { id: 'bachat', label: 'Max bachat', hint: 'Biggest savings first', w: { wPrice: 15, wRating: 15, wSaving: 70 } },
];

export const DEFAULT_DEALS: DealSettings = {
  on: false, preset: 'balanced', wPrice: 40, wRating: 30, wSaving: 30,
  ratingMin: 0, ratingMax: 5, couponMin: 0, couponMax: 300, discountMin: 0, discountMax: 60,
  basket: 0, friends: 1,
};

export type OfferParse = { rupees: number; freeDelivery: boolean; perk: string | null; note: string };

/** Turns the restaurant's offer line into rupees saved (where it has a clear value) for a basket. */
export function parseOffer(offer: string, basket: number, friends: number, items = Math.max(1, Math.round(basket / 150))): OfferParse {
  const none: OfferParse = { rupees: 0, freeDelivery: false, perk: null, note: '' };
  const text = offer.trim();
  if (!text) return none;
  let m = text.match(/flat\s*₹\s*(\d+)\s*off\s*over\s*₹\s*(\d+)/i);
  if (m) return Number(m[2]) <= basket ? { ...none, rupees: Number(m[1]), note: text } : { ...none, note: `${text} (basket too small)` };
  m = text.match(/free delivery over\s*₹\s*(\d+)/i);
  if (m) return Number(m[1]) <= basket ? { ...none, freeDelivery: true, note: text } : { ...none, note: `${text} (basket too small)` };
  m = text.match(/(\d+)%\s*off on\s*(\d+)\+\s*items/i);
  if (m) return items >= Number(m[2]) ? { ...none, rupees: Math.round((basket * Number(m[1])) / 100), note: text } : { ...none, note: `${text} (needs ${m[2]}+ items)` };
  m = text.match(/group of\s*(\d+)\+\s*saves\s*(\d+)%/i);
  if (m) return friends >= Number(m[1]) ? { ...none, rupees: Math.round((basket * Number(m[2])) / 100), note: text } : { ...none, note: `${text} (needs ${m[1]}+ friends)` };
  return { ...none, perk: text, note: text };
}

export type Deal = {
  restaurantId: string;
  basket: number;
  couponCode: string | null;
  couponSaving: number;
  offerSaving: number;
  deliverySaving: number;
  perk: string | null;
  totalSaving: number;
  savingPct: number;
  payable: number;
  score: number;
  reasons: string[];
};

const fee = (basket: number) => (basket >= RULES.freeDeliveryAbove ? 0 : RULES.deliveryFee);

export function dealFor(r: Restaurant, s: DealSettings): Omit<Deal, 'score' | 'reasons'> {
  const basket = s.basket > 0 ? s.basket : r.costForTwo;
  const offer = parseOffer(r.offer, basket, s.friends);
  const baseFee = fee(basket);
  // Best coupon: most rupees saved, counting the delivery fee a coupon waives.
  let best: { code: string | null; value: number; saving: number; delivery: number } = { code: null, value: 0, saving: 0, delivery: 0 };
  for (const c of COUPONS) {
    const res = evaluateCoupon(c.code, basket, [], r);
    if (!res || !res.ok) continue;
    const delivery = res.deliveryWaived && !offer.freeDelivery ? baseFee : 0;
    const value = res.discount + delivery;
    if (value > best.value) best = { code: c.code, value, saving: res.discount, delivery };
  }
  const offerDelivery = offer.freeDelivery ? baseFee : 0;
  const deliverySaving = Math.max(best.delivery, offerDelivery);
  const totalSaving = best.saving + offer.rupees + deliverySaving;
  const payable = Math.max(0, basket + (baseFee - deliverySaving) - best.saving - offer.rupees);
  return {
    restaurantId: r.id, basket, couponCode: best.code,
    couponSaving: best.saving + best.delivery, offerSaving: offer.rupees + offerDelivery, deliverySaving,
    perk: offer.perk, totalSaving, savingPct: basket > 0 ? (totalSaving / basket) * 100 : 0, payable,
  };
}

/** Does the deal sit inside the student's chosen rating, coupon and discount ranges? */
export function inRanges(r: Restaurant, d: Pick<Deal, 'couponSaving' | 'savingPct'>, s: DealSettings): boolean {
  return r.rating >= s.ratingMin && r.rating <= s.ratingMax
    && d.couponSaving >= s.couponMin && d.couponSaving <= s.couponMax
    && d.savingPct >= s.discountMin && d.savingPct <= s.discountMax;
}

const norm = (v: number, lo: number, hi: number) => (hi - lo < 1e-9 ? 0.5 : (v - lo) / (hi - lo));

/** Scores restaurants 0–100 by weighted price, rating and saving, best first. Ties go to rating, then id. */
export function rankDeals(list: Restaurant[], s: DealSettings): { r: Restaurant; deal: Deal }[] {
  const base = list.map((r) => ({ r, d: dealFor(r, s) })).filter(({ r, d }) => inRanges(r, d, s));
  if (!base.length) return [];
  const pay = base.map((x) => x.d.payable), rate = base.map((x) => x.r.rating), pct = base.map((x) => x.d.savingPct);
  const [pLo, pHi] = [Math.min(...pay), Math.max(...pay)];
  const [rLo, rHi] = [Math.min(...rate), Math.max(...rate)];
  const [cLo, cHi] = [Math.min(...pct), Math.max(...pct)];
  const wsum = Math.max(1, s.wPrice + s.wRating + s.wSaving);
  const out = base.map(({ r, d }) => {
    const sc = (s.wPrice * (1 - norm(d.payable, pLo, pHi)) + s.wRating * norm(r.rating, rLo, rHi) + s.wSaving * norm(d.savingPct, cLo, cHi)) / wsum;
    const score = Math.round((sc * 100 + (d.perk ? 2 : 0) + (r.campusPick ? 1 : 0)) * 10) / 10;
    return { r, deal: { ...d, score, reasons: reasonsFor(r, d) } };
  });
  return out.sort((a, b) => b.deal.score - a.deal.score || b.r.rating - a.r.rating || a.r.id.localeCompare(b.r.id));
}

export function reasonsFor(r: Restaurant, d: Omit<Deal, 'score' | 'reasons'>): string[] {
  const out: string[] = [];
  if (d.couponCode && d.couponSaving > 0) out.push(`${d.couponCode} saves ₹${d.couponSaving}`);
  if (r.offer && (d.offerSaving > 0)) out.push(`Today: ${r.offer}`);
  else if (d.perk) out.push(`Perk: ${d.perk}`);
  out.push(`★ ${r.rating.toFixed(1)} from ${r.ratingCount.toLocaleString('en-IN')} ratings`);
  return out;
}

/** The single best pick for these settings, or null if the ranges leave nothing. */
export function topPick(list: Restaurant[], s: DealSettings) {
  return rankDeals(list, s)[0] ?? null;
}

export function applyPreset(s: DealSettings, id: PresetId): DealSettings {
  const p = PRESETS.find((x) => x.id === id)!;
  return { ...s, ...p.w, preset: id };
}
