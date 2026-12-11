// Green Flag: a healthy-eating streak. A day counts as healthy when 3 of 4 habits are ticked.
// Habits are self-reported, except that an order from a Healthy or Salads restaurant ticks the first one for you.
import { addDays } from './tiffin';
import type { Tier } from './goals';

export type Habit = { id: string; emoji: string; label: string };
export const HABITS: Habit[] = [
  { id: 'veg', emoji: '🥦', label: 'A veggie- or fruit-heavy meal' },
  { id: 'protein', emoji: '🍳', label: 'A protein-rich meal (dal, paneer, eggs, sprouts)' },
  { id: 'water', emoji: '💧', label: '2 litres of water or more' },
  { id: 'nofry', emoji: '🚫', label: 'No deep-fried food or sugary drinks' },
];
export const HEALTHY_MIN = 3;
export const isHealthyDay = (habits: string[]) => new Set(habits.filter((h) => HABITS.some((x) => x.id === h))).size >= HEALTHY_MIN;

export type FlagDay = { habits: string[]; healthy: boolean };
export type FlagGoal = { id: string; target: 3 | 5 | 7; startedOn: string; createdAt: number; status: 'active' | 'done' | 'failed'; reward?: boolean };
export const TARGETS: { days: 3 | 5 | 7; tier: Tier; aura: number }[] = [
  { days: 3, tier: 'chill', aura: 60 },
  { days: 5, tier: 'solid', aura: 120 },
  { days: 7, tier: 'beast', aura: 200 },
];
export const targetInfo = (d: number) => TARGETS.find((t) => t.days === d)!;

/** Where a streak goal stands: how many healthy days in a row since it started, and whether it broke. */
export function flagProgress(goal: FlagGoal, days: Record<string, FlagDay>, today: string): { streak: number; broken: boolean; done: boolean; nextDay: string } {
  let streak = 0, d = goal.startedOn;
  while (d < today || (d === today && days[d])) {
    if (!days[d]?.healthy) return { streak, broken: true, done: false, nextDay: d };
    streak++; d = addDays(d, 1);
    if (streak >= goal.target) return { streak, broken: false, done: true, nextDay: d };
  }
  return { streak, broken: false, done: streak >= goal.target, nextDay: d };
}

const HEALTHY_CUISINES = ['healthy', 'salads', 'salad'];
export const isHealthyRestaurant = (cuisines: string[]) => cuisines.some((c) => HEALTHY_CUISINES.includes(c.toLowerCase()));
