// Campus Pass: pilot status, cook-or-order streak and badges. Pure functions, so they are easy to test.

/** Fictional pilot campuses where the pass gives free delivery. Illustrative only. */
export const PILOT_CAMPUS_IDS = ['lakeview', 'maple-hill'];

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

/**
 * Consecutive days with a recorded choice, counting back from today.
 * A streak that ended yesterday still counts until today passes without a choice.
 */
export function streakDays(choiceDays: string[], today: string): number {
  const days = new Set(choiceDays);
  let cursor = days.has(today) ? today : shiftDay(today, -1);
  let n = 0;
  while (days.has(cursor)) {
    n += 1;
    cursor = shiftDay(cursor, -1);
  }
  return n;
}

export const BADGES = [
  { min: 3, label: 'Bronze streak' },
  { min: 7, label: 'Silver streak' },
  { min: 14, label: 'Gold streak' },
] as const;

/** Highest badge earned for a streak, or null below 3 days. */
export function badgeFor(streak: number): (typeof BADGES)[number] | null {
  let earned: (typeof BADGES)[number] | null = null;
  for (const b of BADGES) if (streak >= b.min) earned = b;
  return earned;
}

export function passStatus(campusId: string, choiceDays: string[], today: string) {
  const streak = streakDays(choiceDays, today);
  return {
    pilot: PILOT_CAMPUS_IDS.includes(campusId),
    streak,
    badge: badgeFor(streak),
    nextBadge: BADGES.find((b) => b.min > streak) ?? null,
  };
}
