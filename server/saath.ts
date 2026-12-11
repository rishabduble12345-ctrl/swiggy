// Saath Mein: a student tells their campus "I'm ordering from X, want to club?". Neighbours see only a
// made-up nickname, the restaurant and the dishes. No name, hostel, phone or account is ever shared.
// Held in server memory and gone in 15 minutes. Joining uses the same group order as Group order.
import { randomInt } from 'node:crypto';
import { CAMPUSES, DISHES, listRestaurantsFor } from '../src/data/repository';
import { createGroup, getGroup, joinGroup } from './groups';

export const TTL_MS = 15 * 60_000;
export const MAX_ACTIVE = 100;

const ADJ = ['Spicy', 'Crispy', 'Sleepy', 'Zesty', 'Cheesy', 'Saucy', 'Masala', 'Tangy', 'Chill', 'Hungry', 'Sunny', 'Crunchy'];
const ANIMAL = ['Otter', 'Panda', 'Parrot', 'Tiger', 'Koala', 'Falcon', 'Llama', 'Gecko', 'Mynah', 'Yak', 'Peacock', 'Dolphin'];
export const makeAlias = () => `${ADJ[randomInt(ADJ.length)]} ${ANIMAL[randomInt(ANIMAL.length)]} ${randomInt(10, 100)}`;

type Signal = { id: string; campusId: string; restaurantId: string; alias: string; groupId: string; hostMemberId: string; dishIds: string[]; createdAt: number };
const signals = new Map<string, Signal>();

const dishName = new Map(DISHES.map((d) => [d.id, d.name]));

function prune(now: number) {
  for (const [id, s] of signals) if (now - s.createdAt > TTL_MS) signals.delete(id);
}
export const resetForTests = () => signals.clear();

export const publicView = (s: Signal, now: number) => ({
  id: s.id, campusId: s.campusId, restaurantId: s.restaurantId, alias: s.alias, groupId: s.groupId,
  dishes: s.dishIds.map((id) => ({ id, name: dishName.get(id) ?? '' })),
  joined: Math.max(0, (getGroup(s.groupId)?.members.length ?? 1) - 1),
  secondsLeft: Math.max(0, Math.round((s.createdAt + TTL_MS - now) / 1000)),
});

export function createSignal(input: { campusId?: unknown; restaurantId?: unknown; dishIds?: unknown }, now = Date.now()) {
  prune(now);
  const campusId = String(input.campusId ?? '');
  const restaurantId = String(input.restaurantId ?? '');
  if (!CAMPUSES.some((c) => c.id === campusId)) throw new Error('Unknown campus');
  if (!listRestaurantsFor(campusId).some((r) => r.id === restaurantId)) throw new Error('That restaurant does not deliver to this campus');
  if (signals.size >= MAX_ACTIVE) throw new Error('Lots of pings right now. Try again in a few minutes.');
  const ok = new Set(DISHES.filter((d) => d.restaurantId === restaurantId).map((d) => d.id));
  const dishIds = (Array.isArray(input.dishIds) ? input.dishIds : []).map(String).filter((d) => ok.has(d)).slice(0, 6);
  const alias = makeAlias();
  const { group, memberId } = createGroup(alias, restaurantId);
  const s: Signal = { id: group.id, campusId, restaurantId, alias, groupId: group.id, hostMemberId: memberId, dishIds: [...new Set(dishIds)], createdAt: now };
  signals.set(s.id, s);
  return { signal: publicView(s, now), memberId, alias };
}

export function listSignals(campusId: unknown, restaurantId?: unknown, now = Date.now()) {
  prune(now);
  return [...signals.values()]
    .filter((s) => s.campusId === String(campusId) && (!restaurantId || s.restaurantId === String(restaurantId)))
    .sort((a, b) => b.createdAt - a.createdAt)
    .map((s) => publicView(s, now));
}

export function joinSignal(id: string, now = Date.now()) {
  prune(now);
  const s = signals.get(id);
  if (!s) throw new Error('That ping has expired.');
  const alias = makeAlias();
  const { memberId } = joinGroup(s.groupId, alias);
  return { groupId: s.groupId, memberId, alias };
}

export function cancelSignal(id: string, memberId: unknown) {
  const s = signals.get(id);
  if (!s || s.hostMemberId !== String(memberId)) throw new Error('Not your ping.');
  signals.delete(id);
}
