// Shared group orders. Held in server memory: they survive page reloads and devices,
// but are cleared when the server restarts. A database would be the next step.
import { randomBytes } from 'node:crypto';
import { DISHES, RESTAURANTS, RULES } from '../src/data/repository';

export type Member = { id: string; name: string; items: Record<string, number> };
export type Group = { id: string; restaurantId: string; host: string; cutoffAt: number; createdAt: number; members: Member[] };

const groups = new Map<string, Group>();
const DAY = 24 * 60 * 60 * 1000;
const IST_OFFSET = 5.5 * 60 * 60 * 1000; // India has no daylight saving time

/** Next cut-off (default 20:30 IST) from now. */
export function nextCutoff(now = Date.now()): number {
  const ist = new Date(now + IST_OFFSET);
  const cut = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate(), RULES.cutoffHour, RULES.cutoffMinute) - IST_OFFSET;
  return cut > now ? cut : cut + DAY;
}

function prune(now = Date.now()) {
  for (const [id, g] of groups) if (now - g.createdAt > DAY) groups.delete(id);
}

export function createGroup(host: string, restaurantId: string) {
  prune();
  if (!RESTAURANTS.some((r) => r.id === restaurantId)) throw new Error('Unknown restaurant');
  const id = randomBytes(4).toString('hex');
  const memberId = randomBytes(4).toString('hex');
  const group: Group = {
    id, restaurantId, host: host.trim().slice(0, 40) || 'Host', cutoffAt: nextCutoff(), createdAt: Date.now(),
    members: [{ id: memberId, name: host.trim().slice(0, 40) || 'Host', items: {} }],
  };
  groups.set(id, group);
  return { group, memberId };
}

export function getGroup(id: string) {
  prune();
  return groups.get(id) ?? null;
}

export function joinGroup(id: string, name: string) {
  const g = groups.get(id);
  if (!g) throw new Error('Group not found or expired');
  if (g.members.length >= 10) throw new Error('This group is full (10 members)');
  if (Date.now() > g.cutoffAt) throw new Error('This group closed at the cut-off time');
  const memberId = randomBytes(4).toString('hex');
  g.members.push({ id: memberId, name: name.trim().slice(0, 40) || 'Friend', items: {} });
  return { group: g, memberId };
}

export function setItem(id: string, memberId: string, dishId: string, delta: number) {
  const g = groups.get(id);
  if (!g) throw new Error('Group not found or expired');
  if (Date.now() > g.cutoffAt) throw new Error('This group closed at the cut-off time');
  const m = g.members.find((x) => x.id === memberId);
  if (!m) throw new Error('Member not in this group');
  const dish = DISHES.find((d) => d.id === dishId);
  if (!dish || dish.restaurantId !== g.restaurantId) throw new Error('That dish is not on this restaurant\'s menu');
  const next = (m.items[dishId] ?? 0) + delta;
  if (next <= 0) delete m.items[dishId];
  else m.items[dishId] = Math.min(next, 20);
  return g;
}

/** Totals for a group: subtotal across members, member count. */
export function groupTotals(g: Group) {
  const lines = Object.entries(
    g.members.reduce<Record<string, number>>((acc, m) => {
      for (const [d, q] of Object.entries(m.items)) acc[d] = (acc[d] ?? 0) + q;
      return acc;
    }, {}),
  );
  const subtotal = lines.reduce((s, [d, q]) => s + (DISHES.find((x) => x.id === d)?.price ?? 0) * q, 0);
  return { subtotal, members: g.members.length };
}
