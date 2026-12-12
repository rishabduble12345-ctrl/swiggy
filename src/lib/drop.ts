// Hostel Drops: a wing orders together for one Gate Run. One host opens the drop and shares the link,
// mates add items on their own phones, everyone pays their own share before the cut-off, the kitchens get one
// batch sheet, and the rider hands over at the gate table. All times are India time, in milliseconds.
import { DISHES, RESTAURANTS } from '../data/repository';
import { type RunInstance } from './gate';

const MIN = 60_000;
export const DROP_FEE = 10;            // per person, covers the shared rider trip
export const PREP_LEAD_MIN = 20;       // kitchens must have the batch ready this long before the drop starts
export const COLLECT_WINDOW_MIN = 10;  // students collect within this long of the rider arriving
export const LATE_AFTER_MIN = 15;      // later than this past the end of the drop window counts as late
export const LATE_CREDIT = 50;
export const MAX_MEMBERS = 12;
export const MAX_QTY = 15;

export type Phase = 'open' | 'preparing' | 'onway' | 'atgate' | 'closed';
export type DropTimes = { cutoffAt: number; prepBy: number; dropStart: number; dropEnd: number; arriveAt: number; collectUntil: number; creditFrom: number };

export function dropTimes(run: RunInstance, delayMin: number): DropTimes {
  const arriveAt = run.dropStart + delayMin * MIN;
  return {
    cutoffAt: run.cutoffAt, prepBy: run.dropStart - PREP_LEAD_MIN * MIN, dropStart: run.dropStart, dropEnd: run.dropEnd,
    arriveAt, collectUntil: arriveAt + COLLECT_WINDOW_MIN * MIN, creditFrom: run.dropEnd + LATE_AFTER_MIN * MIN,
  };
}

export function dropPhase(t: number, x: DropTimes): Phase {
  if (t < x.cutoffAt) return 'open';
  if (t < x.prepBy) return 'preparing';
  if (t < x.arriveAt) return 'onway';
  if (t < x.collectUntil) return 'atgate';
  return 'closed';
}

/** Minutes the rider reached the gate after the drop window ended (0 if on time). */
export const lateMinutes = (x: DropTimes) => Math.max(0, Math.round((x.arriveAt - x.dropEnd) / MIN));
/** The ₹50 credit is owed once the drop is more than 15 minutes past the end of its window, whether or not the rider has arrived. */
export const creditOwed = (t: number, x: DropTimes) => (x.arriveAt > x.creditFrom && t > x.creditFrom ? LATE_CREDIT : 0);

const hash = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const LATE_REASONS = [
  'Heavy rain on the service road slowed the rider.',
  'The kitchen batch ran over, so the rider left the pickup late.',
  'A long queue at the campus security check held the rider at the main gate.',
  'A road closure near the hostel gate forced a detour.',
];
/** How many minutes after the start of the drop window the rider reaches the gate. Mostly 0–12, about one drop in six runs very late. */
export function delayFor(id: string): number {
  const h = hash(id);
  return h % 6 === 0 ? 31 + ((h >>> 3) % 10) : (h >>> 3) % 13;
}
export const reasonFor = (id: string) => LATE_REASONS[hash(`why${id}`) % LATE_REASONS.length];

export type DropItems = Record<string, number>;
export const itemsSubtotal = (items: DropItems) => Object.entries(items).reduce((s, [d, q]) => s + (DISHES.find((x) => x.id === d)?.price ?? 0) * q, 0);
export const itemCount = (items: DropItems) => Object.values(items).reduce((s, q) => s + q, 0);
/** One person's share: their own dishes plus a flat drop fee. Nothing is split between friends. */
export const shareOf = (items: DropItems) => (itemCount(items) > 0 ? itemsSubtotal(items) + DROP_FEE : 0);

export type BatchSheet = { restaurantId: string; kitchen: string; orders: number; units: number; lines: { dish: string; qty: number }[] };
/** One sheet per kitchen from the paid carts only. */
export function batchSheets(carts: DropItems[]): BatchSheet[] {
  const by = new Map<string, { qty: Map<string, number>; orders: number }>();
  for (const items of carts) {
    const seen = new Set<string>();
    for (const [dishId, q] of Object.entries(items)) {
      const d = DISHES.find((x) => x.id === dishId);
      if (!d || q <= 0) continue;
      const e = by.get(d.restaurantId) ?? { qty: new Map(), orders: 0 };
      e.qty.set(dishId, (e.qty.get(dishId) ?? 0) + q);
      if (!seen.has(d.restaurantId)) { e.orders += 1; seen.add(d.restaurantId); }
      by.set(d.restaurantId, e);
    }
  }
  return [...by.entries()].map(([restaurantId, e]) => ({
    restaurantId, kitchen: RESTAURANTS.find((r) => r.id === restaurantId)?.name ?? restaurantId, orders: e.orders,
    units: [...e.qty.values()].reduce((s, q) => s + q, 0),
    lines: [...e.qty.entries()].map(([id, qty]) => ({ dish: DISHES.find((x) => x.id === id)?.name ?? id, qty })).sort((a, b) => b.qty - a.qty),
  })).sort((a, b) => a.kitchen.localeCompare(b.kitchen));
}
