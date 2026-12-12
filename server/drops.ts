// Hostel Drops: shared orders for one Gate Run. Held in server memory for 24 hours (cleared on restart).
// Members are shown by the nickname they typed. Each person pays only their own share; nothing moves between friends.
import { randomBytes } from 'node:crypto';
import { DISHES, getCampus, listRestaurantsFor } from '../src/data/repository';
import { runFromKey } from '../src/lib/gate';
import {
  MAX_MEMBERS, MAX_QTY, batchSheets, creditOwed, delayFor, dropPhase, dropTimes, itemCount, lateMinutes, reasonFor, shareOf,
  type BatchSheet, type DropItems, type Phase,
} from '../src/lib/drop';

type Member = { id: string; name: string; items: DropItems; paid: boolean; code: string; collectedAt: number | null };
type Drop = { id: string; campus: string; wing: string; runKey: string; host: string; createdAt: number; skew: number; delayMin: number; members: Member[] };

const drops = new Map<string, Drop>();
export const resetForTests = () => drops.clear();
const DAY = 86_400_000;
const clean = (v: unknown, max: number) => String(v ?? '').replace(/[<>]/g, '').trim().slice(0, max);

function prune(now: number) { for (const [id, d] of drops) if (now - d.createdAt > DAY) drops.delete(id); }
const effective = (d: Drop, now: number) => now + d.skew;
const timesOf = (d: Drop) => { const run = runFromKey(d.runKey, d.createdAt); if (!run) throw new Error('That Gate Run is not valid.'); return { run, x: dropTimes(run, d.delayMin) }; };
const find = (id: string, now: number) => { prune(now); const d = drops.get(id); if (!d) throw new Error('Drop not found or expired. Drops last 24 hours.'); return d; };
const memberOf = (d: Drop, memberId: unknown) => { const m = d.members.find((x) => x.id === String(memberId)); if (!m) throw new Error('You are not in this drop.'); return m; };
const newMember = (name: string): Member => ({ id: randomBytes(4).toString('hex'), name, items: {}, paid: false, code: randomBytes(3).toString('hex').toUpperCase(), collectedAt: null });

export function createDrop(input: { nickname: unknown; wing: unknown; campus: unknown; runKey: unknown }, now = Date.now()) {
  prune(now);
  if (drops.size >= 3000) throw new Error('Drops are very busy. Try again in a bit.');
  const nickname = clean(input.nickname, 24); const wing = clean(input.wing, 30);
  if (!nickname) throw new Error('Add a nickname so your mates know who you are.');
  if (!wing) throw new Error('Add your hostel wing.');
  if (!getCampus(String(input.campus ?? ''))) throw new Error('Pick a campus first.');
  const run = runFromKey(String(input.runKey ?? ''), now);
  if (!run || run.cutoffAt <= now) throw new Error('That Gate Run has already closed. Pick the next one.');
  const id = randomBytes(4).toString('hex');
  const host = newMember(nickname);
  drops.set(id, { id, campus: String(input.campus), wing, runKey: run.key, host: nickname, createdAt: now, skew: 0, delayMin: delayFor(id), members: [host] });
  return { id, memberId: host.id };
}

export function joinDrop(id: string, nickname: unknown, now = Date.now()) {
  const d = find(id, now);
  const name = clean(nickname, 24);
  if (!name) throw new Error('Add a nickname so your mates know who you are.');
  if (dropPhase(effective(d, now), timesOf(d).x) !== 'open') throw new Error('This drop closed at the cut-off.');
  if (d.members.length >= MAX_MEMBERS) throw new Error(`This drop is full (${MAX_MEMBERS} people).`);
  if (d.members.some((m) => m.name.toLowerCase() === name.toLowerCase())) throw new Error('Someone already uses that nickname here. Pick another.');
  const m = newMember(name); d.members.push(m);
  return { memberId: m.id };
}

export function setItem(id: string, memberId: unknown, dishId: unknown, delta: unknown, now = Date.now()) {
  const d = find(id, now); const m = memberOf(d, memberId);
  if (dropPhase(effective(d, now), timesOf(d).x) !== 'open') throw new Error('The cart is locked. This drop passed its cut-off.');
  if (m.paid) throw new Error('You already paid your share, so your items are locked.');
  const dish = DISHES.find((x) => x.id === String(dishId));
  if (!dish || !listRestaurantsFor(d.campus).some((r) => r.id === dish.restaurantId)) throw new Error('That dish is not available for this campus.');
  const next = (m.items[dish.id] ?? 0) + Math.trunc(Number(delta) || 0);
  if (next <= 0) delete m.items[dish.id]; else m.items[dish.id] = Math.min(next, MAX_QTY);
}

export function pay(id: string, memberId: unknown, now = Date.now()) {
  const d = find(id, now); const m = memberOf(d, memberId);
  if (dropPhase(effective(d, now), timesOf(d).x) !== 'open') throw new Error('Payments closed at the cut-off.');
  if (itemCount(m.items) === 0) throw new Error('Add something to your cart first.');
  m.paid = true; // Payment is simulated in this build.
}

export function collect(id: string, memberId: unknown, code: unknown, now = Date.now()) {
  const d = find(id, now); const m = memberOf(d, memberId);
  const phase = dropPhase(effective(d, now), timesOf(d).x);
  if (!m.paid) throw new Error('This cart was not paid before the cut-off, so there is nothing to collect.');
  if (m.collectedAt) throw new Error('Already collected.');
  if (String(code ?? '').toUpperCase() !== m.code) throw new Error('That code does not match.');
  if (phase === 'closed') throw new Error('The 10-minute collection window has closed. Ask Help and we will sort it.');
  if (phase !== 'atgate') throw new Error('The rider has not reached the gate table yet.');
  m.collectedAt = now;
}

/** Skip-ahead controls so the whole journey can be tried without waiting for 7:30 PM. They only move this drop's clock. */
export function sim(id: string, memberId: unknown, action: unknown, now = Date.now()) {
  const d = find(id, now); memberOf(d, memberId);
  const { run } = timesOf(d);
  if (action === 'late') d.delayMin = 36;
  else if (action === 'ontime') d.delayMin = 5;
  else if (action !== 'cutoff' && action !== 'arrive' && action !== 'reset') throw new Error('Unknown action.');
  const x = dropTimes(run, d.delayMin);
  if (action === 'cutoff') d.skew = x.cutoffAt + 60_000 - now;
  if (action === 'arrive') d.skew = x.arriveAt + 60_000 - now;
  if (action === 'reset') { d.skew = 0; d.delayMin = delayFor(d.id); for (const m of d.members) m.collectedAt = null; }
}

export type DropView = ReturnType<typeof view>;
export function view(id: string, memberId: unknown, now = Date.now()) {
  const d = find(id, now);
  const { run, x } = timesOf(d);
  const t = effective(d, now);
  const phase: Phase = dropPhase(t, x);
  const you = d.members.find((m) => m.id === String(memberId));
  const locked = phase !== 'open';
  const inBatch = d.members.filter((m) => m.paid);
  const sheets: BatchSheet[] = locked ? batchSheets(inBatch.map((m) => m.items)) : [];
  return {
    id: d.id, campus: d.campus, wing: d.wing, host: d.host, runKey: d.runKey, slot: { id: run.id, label: run.label, emoji: run.emoji },
    skew: d.skew, phase, times: x, lateMin: lateMinutes(x), reason: reasonFor(d.id),
    credit: you?.paid ? creditOwed(t, x) : 0,
    members: d.members.map((m) => ({
      id: m.id, name: m.name, items: m.items, paid: m.paid, share: shareOf(m.items), collected: Boolean(m.collectedAt),
      dropped: locked && !m.paid && itemCount(m.items) > 0, // had items but never paid
    })),
    you: you ? { id: you.id, paid: you.paid, code: you.paid ? you.code : null, collected: Boolean(you.collectedAt) } : null,
    batch: sheets, paidCount: inBatch.length, collectedCount: inBatch.filter((m) => m.collectedAt).length,
  };
}
