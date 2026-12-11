// Rare Take: one daily question for the whole campus. The rarer your answer, the more Aura you earn.
// Votes are counted in server memory, one per device per day. Shares start from an opening estimate
// (see src/lib/games.ts) and real votes mix in as they arrive. No names or accounts are involved.
import { rarityPoints, takeFor, type Take } from '../src/lib/games';
import { addDays, todayIST } from '../src/lib/tiffin';

type Slot = { counts: number[]; voters: Map<string, { choice: number; points: number }> };
const slots = new Map<string, Slot>();
export const resetForTests = () => slots.clear();

function prune(now: number) {
  const keep = new Set([addDays(todayIST(now), -1), todayIST(now), addDays(todayIST(now), 1)]);
  for (const k of slots.keys()) if (!keep.has(k.split('|')[0])) slots.delete(k);
}
const slotFor = (day: string, take: Take): Slot => {
  const k = `${day}|${take.id}`;
  let s = slots.get(k);
  if (!s) { s = { counts: [...take.start], voters: new Map() }; slots.set(k, s); }
  return s;
};

export type PickResult = { questionId: string; choice: number; share: number; points: number; shares: number[]; votes: number; already: boolean };

function result(take: Take, s: Slot, choice: number, already: boolean, points?: number): PickResult {
  const total = s.counts.reduce((a, b) => a + b, 0);
  const shares = s.counts.map((c) => c / total);
  return { questionId: take.id, choice, share: shares[choice], points: points ?? rarityPoints(shares[choice]), shares, votes: s.voters.size, already };
}

/** Looks up a player's earlier answer for today without voting. */
export function peek(device: unknown, now = Date.now()): PickResult | null {
  const day = todayIST(now), take = takeFor(day), s = slots.get(`${day}|${take.id}`);
  const mine = s?.voters.get(String(device ?? ''));
  return s && mine ? result(take, s, mine.choice, true, mine.points) : null;
}

export function vote(device: unknown, option: unknown, now = Date.now()): PickResult {
  prune(now);
  const id = String(device ?? '');
  if (!/^[A-Za-z0-9]{8,40}$/.test(id)) throw new Error('Something is off with this device. Refresh and try again.');
  const day = todayIST(now), take = takeFor(day);
  const choice = Number(option);
  if (!Number.isInteger(choice) || choice < 0 || choice >= take.options.length) throw new Error('Pick one of the options.');
  const s = slotFor(day, take);
  const earlier = s.voters.get(id);
  if (earlier) return result(take, s, earlier.choice, true, earlier.points);
  if (s.voters.size >= 50_000) throw new Error('Voting is very busy. Try again in a bit.');
  // Points are worked out from the shares as they stood before this vote, so your own vote does not make your answer more common.
  const before = result(take, s, choice, false);
  s.counts[choice] += 1; s.voters.set(id, { choice, points: before.points });
  return result(take, s, choice, false, before.points);
}
