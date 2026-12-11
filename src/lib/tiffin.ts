// Monthly tiffin plans: price, delivery calendar, skips and seats. Pure functions; dates are India time.
import type { TiffinPlan, DaysSpec } from '../data/tiffin';

export const CYCLE_DAYS = 30;
export const MONTHLY_DISCOUNT_PCT = 10;   // off the per-meal price for a full-month plan
export const SKIP_NOTICE_HOURS = 8;       // skip at least this long before the slot starts
const IST = 5.5 * 3600_000;
const DAY = 86400_000;

export const todayIST = (now = Date.now()) => new Date(now + IST).toISOString().slice(0, 10);
export const addDays = (key: string, n: number) => new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export const weekdayOf = (key: string) => new Date(`${key}T00:00:00Z`).getUTCDay(); // 0 = Sunday

export const deliversOn = (days: DaysSpec, key: string) => days === 'mon-sun' || weekdayOf(key) !== 0;

/** Epoch milliseconds when a slot such as "12:30-13:00" starts on a given India date. */
export function slotStart(key: string, slot: string): number {
  const [h, m] = slot.split('-')[0].split(':').map(Number);
  const [y, mo, d] = key.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, h, m) - IST;
}

export type SubLike = { startDate: string; days: DaysSpec; slot: string; skips: string[]; pausedUntil: string | null; status: 'active' | 'cancelled'; cancelledOn?: string | null };

/** Dates (inside the 30-day cycle starting on startDate) on which food is delivered, ignoring skips and pauses. */
export function cycleDates(startDate: string, days: DaysSpec): string[] {
  return Array.from({ length: CYCLE_DAYS }, (_, i) => addDays(startDate, i)).filter((d) => deliversOn(days, d));
}

export type Quote = { meals: number; gross: number; discount: number; total: number; perMeal: number };
export function quote(plan: Pick<TiffinPlan, 'pricePerMeal'>, startDate: string, days: DaysSpec): Quote {
  const meals = cycleDates(startDate, days).length;
  const gross = meals * plan.pricePerMeal;
  const discount = Math.round((gross * MONTHLY_DISCOUNT_PCT) / 100);
  return { meals, gross, discount, total: gross - discount, perMeal: meals ? Math.round((gross - discount) / meals) : 0 };
}

export const canSkip = (key: string, slot: string, now = Date.now()) => slotStart(key, slot) - now >= SKIP_NOTICE_HOURS * 3600_000;

export type Upcoming = { date: string; skipped: boolean; paused: boolean; skippable: boolean; startsAt: number };
/** The next deliveries for a subscription, with whether each is skipped, paused or can still be skipped. */
export function upcoming(sub: SubLike, now = Date.now(), count = 7): Upcoming[] {
  if (sub.status !== 'active') return [];
  const today = todayIST(now);
  return cycleDates(sub.startDate, sub.days)
    .filter((d) => slotStart(d, sub.slot) > now && d >= today)
    .slice(0, count)
    .map((d) => ({ date: d, skipped: sub.skips.includes(d), paused: !!sub.pausedUntil && d <= sub.pausedUntil, skippable: canSkip(d, sub.slot, now), startsAt: slotStart(d, sub.slot) }));
}

/** Credit earned by skips, applied to the next month. Paused and skipped meals each refund the meal price. */
export function skipCredit(sub: SubLike, plan: Pick<TiffinPlan, 'pricePerMeal'>): number {
  const perMeal = plan.pricePerMeal * (1 - MONTHLY_DISCOUNT_PCT / 100);
  const set = new Set(sub.skips);
  for (const d of cycleDates(sub.startDate, sub.days)) if (sub.pausedUntil && d <= sub.pausedUntil && d >= sub.startDate) set.add(d);
  return Math.round([...set].filter((d) => cycleDates(sub.startDate, sub.days).includes(d)).length * perMeal);
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Seats left in a slot. Other students already hold a share of the seats (illustrative), plus this device's own plans. */
export function seatsLeft(plan: Pick<TiffinPlan, 'id' | 'seatsPerSlot'>, slot: string, ownActiveInSlot = 0): number {
  const taken = Math.round(plan.seatsPerSlot * (0.35 + (hash(`${plan.id}:${slot}`) % 55) / 100));
  return Math.max(0, plan.seatsPerSlot - Math.min(plan.seatsPerSlot, taken) - ownActiveInSlot);
}

export const slotLabel = (slot: string) => {
  const f = (t: string) => { const [h, m] = t.split(':').map(Number); return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
  const [a, b] = slot.split('-');
  return `${f(a)} to ${f(b)}`;
};
