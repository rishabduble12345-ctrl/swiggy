// Aura points: earned by daily games, healthy days and goals, and spent on coupons. Pure rules.
import { addDays } from './tiffin';
import type { Tier } from './goals';

export type AuraEntry = { id: string; at: number; pts: number; why: string };
export const balance = (log: AuraEntry[]) => log.reduce((n, e) => n + e.pts, 0);
export const lifetime = (log: AuraEntry[]) => log.filter((e) => e.pts > 0).reduce((n, e) => n + e.pts, 0);

export const SHOP: { tier: Tier; cost: number }[] = [
  { tier: 'chill', cost: 300 },
  { tier: 'solid', cost: 700 },
  { tier: 'beast', cost: 1500 },
];

/** Consecutive days played, counting back from today (or yesterday, so the streak survives until the day ends). */
export function dayStreak(days: string[], todayKey: string): number {
  const set = new Set(days);
  let d = set.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let n = 0;
  while (set.has(d)) { n++; d = addDays(d, -1); }
  return n;
}
/** Longer streaks earn a few percent more Aura on each award, up to 50%. */
export const streakBoost = (streak: number) => 1 + Math.min(10, Math.max(0, streak)) * 0.05;
export const withBoost = (base: number, streak: number) => Math.round(base * streakBoost(streak));
