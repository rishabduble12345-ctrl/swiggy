// Junta Charts: campus-wide upvotes and downvotes on dishes, ranked by how much the crowd trusts them.
// Every dish starts from an opening tally (illustrative, worked out from the dish id so it never changes).
// Real votes from students are added on top.
export type Tally = { up: number; down: number };
export type Vote = 1 | -1;

/** Weight of a vote from someone whose own order history on this device includes the dish. */
export const ORDERED_WEIGHT = 2;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function openingTally(dishId: string, bestseller = false): Tally {
  const a = hash(dishId), b = hash(dishId + 'x');
  return { up: 12 + (a % 120) + (bestseller ? 70 : 0), down: b % 34 };
}

export const total = (t: Tally) => t.up + t.down;
export const lovePct = (t: Tally) => (total(t) === 0 ? 0 : Math.round((t.up / total(t)) * 100));

/** Lower bound of the Wilson interval: a dish with 40 of 40 up beats one with 3 of 3, which a plain average would not do. */
export function trustScore(t: Tally, z = 1.96): number {
  const n = total(t);
  if (n === 0) return 0;
  const p = t.up / n;
  return (p + (z * z) / (2 * n) - z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / (1 + (z * z) / n);
}

export type SortId = 'top' | 'loud' | 'spicy';
export const SORTS: { id: SortId; label: string; hint: string }[] = [
  { id: 'top', label: '🔥 Most trusted', hint: 'Best mix of upvotes and number of votes' },
  { id: 'loud', label: '📣 Most voted', hint: 'The dishes everyone is talking about' },
  { id: 'spicy', label: '🌶️ Hot takes', hint: 'Dishes the campus is split on' },
];

/** How split the crowd is: highest when up and down are about equal and plentiful. */
export const divide = (t: Tally) => Math.min(t.up, t.down) * 2 + Math.min(1, total(t) / 100);

export function sortBy<T extends { tally: Tally }>(rows: T[], sort: SortId): T[] {
  const key = sort === 'top' ? (r: T) => trustScore(r.tally) : sort === 'loud' ? (r: T) => total(r.tally) : (r: T) => divide(r.tally);
  return [...rows].sort((x, y) => key(y) - key(x));
}

export const addVote = (t: Tally, v: Vote | 0, w = 1): Tally => (v === 1 ? { up: t.up + w, down: t.down } : v === -1 ? { up: t.up, down: t.down + w } : t);
