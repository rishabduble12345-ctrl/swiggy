// Pure business logic. Shared by the UI and the server. Covered by unit tests.
import { RULES, type Restaurant } from '../data/repository';

export const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Math.round(n));

/** Group discount rate by number of members who joined the group order. */
export function groupDiscountRate(members: number): number {
  if (members >= 5) return 0.15;
  if (members >= 3) return 0.1;
  if (members >= 2) return 0.05;
  return 0;
}

/** Discount in ₹ on a group subtotal, capped at RULES.groupCap. */
export function groupDiscount(subtotal: number, members: number): number {
  if (subtotal <= 0) return 0;
  return Math.min(Math.round(subtotal * groupDiscountRate(members)), RULES.groupCap);
}

/** Share of the ₹100 target reached by the saving, from 0 to 1. */
export function savingsProgress(discount: number, target = RULES.groupTargetSaving): number {
  return Math.max(0, Math.min(1, discount / target));
}

/** Next tier to show the group: how many more members and the rate it unlocks. */
export function nextGroupTier(members: number): { moreMembers: number; rate: number } | null {
  if (members >= 5) return null;
  if (members >= 3) return { moreMembers: 5 - members, rate: 0.15 };
  if (members >= 2) return { moreMembers: 3 - members, rate: 0.1 };
  return { moreMembers: 2 - members, rate: 0.05 };
}

export function deliveryFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  return subtotal >= RULES.freeDeliveryAbove ? 0 : RULES.deliveryFee;
}

/** Amount still needed to reach free delivery; 0 once reached. */
export function amountToFreeDelivery(subtotal: number): number {
  return subtotal >= RULES.freeDeliveryAbove ? 0 : RULES.freeDeliveryAbove - subtotal;
}

export type ArrivalWindow = { start: number; end: number };

/** Window of `windowMinutes` starting at the estimated arrival time. Times are epoch ms. */
export function arrivalWindow(placedAt: number, etaMinutes: number, windowMinutes = RULES.windowMinutes): ArrivalWindow {
  const start = placedAt + etaMinutes * 60_000;
  return { start, end: start + windowMinutes * 60_000 };
}

export type ArrivalStatus = 'pending' | 'on_time' | 'late' | 'missed';

/**
 * on_time: delivered inside the window. late: delivered after the window end.
 * missed: no delivery yet and the window has closed. pending: window not closed yet.
 */
export function evaluateArrival(window: ArrivalWindow, arrivedAt: number | null, now: number): ArrivalStatus {
  if (arrivedAt !== null) {
    if (arrivedAt >= window.start && arrivedAt <= window.end) return 'on_time';
    return 'late';
  }
  return now > window.end ? 'missed' : 'pending';
}

/** Automatic credit: applied for late or missed windows, never more than the order total. */
export function autoCredit(status: ArrivalStatus, orderTotal: number, creditAmount = RULES.lateCreditAmount): number {
  if (status !== 'late' && status !== 'missed') return 0;
  return Math.max(0, Math.min(creditAmount, orderTotal));
}

export type RankSort = 'top' | 'eta' | 'price';

/** Quality-first by default. Pure: returns a new array. */
export function rankRestaurants<T extends Pick<Restaurant, 'rating' | 'ratingCount' | 'etaMinutes' | 'priceBand'>>(
  list: T[],
  sort: RankSort = 'top',
): T[] {
  const copy = [...list];
  if (sort === 'eta') return copy.sort((a, b) => a.etaMinutes - b.etaMinutes || b.rating - a.rating);
  if (sort === 'price') return copy.sort((a, b) => a.priceBand - b.priceBand || b.rating - a.rating);
  return copy.sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
}

/** Plain-language reason for the rank, shown on each card. */
export function whyThisRank(r: Pick<Restaurant, 'rating' | 'ratingCount'>): string {
  return `Rated ${r.rating.toFixed(1)} from ${r.ratingCount.toLocaleString('en-IN')} reviews`;
}

/** Pilot projections. Every output is a projection from the stated assumptions, not a measured result. */
export type PilotBaseline = {
  groupShare: number; onTimeRate: number; cookToOrder: number; avgOrder: number;
  refundRate: number; supportPer100: number; topRatedShare: number; priceGap: number;
};
export type PilotAssumptions = {
  discountPercent: number;  // 0–20
  cutoffHour: number;       // 18–22
  windowMinutes: number;    // 15–60
  creditAmount: number;     // 0–150
};
export const PILOT_BASELINE: PilotBaseline = {
  groupShare: 0.1, onTimeRate: 0.72, cookToOrder: 0.15, avgOrder: 340,
  refundRate: 0.08, supportPer100: 14, topRatedShare: 0.45, priceGap: 0.12,
};

export function projectPilot(b: PilotBaseline, a: PilotAssumptions): PilotBaseline {
  const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  const discount = a.discountPercent / 100;
  // Each 1 point of discount lifts group share by 1.2 points, capped at 60%.
  const groupShare = clamp(b.groupShare + discount * 1.2, 0, 0.6);
  // Narrower windows promise more; a 30-minute window is the baseline. Each 5 minutes tighter costs 1 point of on-time rate.
  const onTimeRate = clamp(b.onTimeRate + (30 - a.windowMinutes) * 0.002, 0, 0.98);
  // Each 1 point of discount moves 0.5 points of cooking decisions to ordering.
  const cookToOrder = clamp(b.cookToOrder + discount * 0.5, 0, 1);
  // An earlier cut-off pools fewer orders: each hour before 20:00 cuts group share by 2 points.
  const cutoffPenalty = Math.max(0, 20 - a.cutoffHour) * 0.02;
  const groupShareAdjusted = clamp(groupShare - cutoffPenalty, 0, 0.6);
  // Automatic credit at the baseline amount of ₹50 reduces refunds and support contacts by 40%.
  const creditFactor = a.creditAmount > 0 ? 0.6 : 1;
  return {
    ...b,
    groupShare: groupShareAdjusted,
    onTimeRate,
    cookToOrder,
    avgOrder: b.avgOrder + groupShareAdjusted * 120,
    refundRate: b.refundRate * creditFactor,
    supportPer100: b.supportPer100 * creditFactor,
    topRatedShare: b.topRatedShare,
    priceGap: b.priceGap,
  };
}

/** "8:30 pm" style label for the order cut-off. */
export function formatClock(hour: number, minute: number): string {
  const h12 = ((hour + 11) % 12) + 1;
  const suffix = hour >= 12 ? 'pm' : 'am';
  return `${h12}:${String(minute).padStart(2, '0')} ${suffix}`;
}
