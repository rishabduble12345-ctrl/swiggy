// Head-to-head challenges: two students, one invite code, the higher number wins.
// Each sees only the other's made-up nickname. Results are self-reported; the loser can confirm or dispute.
// Held in server memory. No name, hostel, phone or account is shared, and no photo is uploaded.
import { randomBytes, randomInt } from 'node:crypto';
import { KINDS, TIERS, closesAt, tierInfo, type GoalKind, type Tier } from '../src/lib/goals';
import { addDays, todayIST } from '../src/lib/tiffin';
import { makeAlias } from './saath';

export const MAX_DUELS = 300;
export const MAX_DAYS = 14;
export const DISPUTE_WINDOW_MIN = 60;      // the winner can claim after this long if the loser said nothing
export const DUEL_KINDS: GoalKind[] = ['run', 'exam', 'study', 'streak'];

type Player = { token: string; alias: string; result: number | null; submittedAt: number; confirmed: boolean };
type Duel = { code: string; kind: GoalKind; title: string; deadline: string; tier: Tier; createdAt: number; players: Player[]; disputed: boolean; cancelled: boolean };
const duels = new Map<string, Duel>();

export const resetForTests = () => duels.clear();
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
const clean = (v: unknown, n: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const normCode = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

function prune(now: number) {
  for (const [c, d] of duels) if (now - d.createdAt > 30 * 86400_000) duels.delete(c);
}

export type DuelStatus = 'open' | 'live' | 'ended' | 'disputed' | 'expired' | 'cancelled';
const lastSubmit = (d: Duel) => Math.max(...d.players.map((p) => p.submittedAt));

export function statusOf(d: Duel, now: number): DuelStatus {
  if (d.cancelled) return 'cancelled';
  const both = d.players.length === 2 && d.players.every((p) => p.result !== null);
  if (both) return d.disputed ? 'disputed' : 'ended';
  return now > closesAt(d.deadline) ? 'expired' : d.players.length < 2 ? 'open' : 'live';
}

const mePlayer = (d: Duel, token: unknown) => d.players.find((p) => p.token === String(token ?? ''));

function outcome(d: Duel): { winner: Player | null; loser: Player | null; tie: boolean } {
  const [a, b] = d.players;
  if (!a || !b || a.result === null || b.result === null) return { winner: null, loser: null, tie: false };
  if (a.result === b.result) return { winner: null, loser: null, tie: true };
  return a.result > b.result ? { winner: a, loser: b, tie: false } : { winner: b, loser: a, tie: false };
}

/** What one participant may see. The other player's number stays hidden until both have submitted. */
export function viewFor(d: Duel, token: unknown, now = Date.now()) {
  const me = mePlayer(d, token);
  if (!me) throw new Error('This challenge belongs to someone else.');
  const them = d.players.find((p) => p !== me) ?? null;
  const status = statusOf(d, now);
  const { winner, loser, tie } = outcome(d);
  const decided = status === 'ended';
  const claimable = decided && !!winner && (!!loser?.confirmed || now - lastSubmit(d) >= DISPUTE_WINDOW_MIN * 60_000);
  const info = KINDS.find((k) => k.id === d.kind)!;
  return {
    code: d.code, kind: d.kind, title: d.title, unit: info.unit, deadline: d.deadline, tier: d.tier, rewardValue: tierInfo(d.tier).value, status,
    me: { alias: me.alias, result: me.result, confirmed: me.confirmed },
    them: them ? { alias: them.alias, submitted: them.result !== null, result: me.result !== null && them.result !== null ? them.result : null, confirmed: them.confirmed } : null,
    winner: decided ? (tie ? 'tie' : winner === me ? 'me' : 'them') : null,
    claimable: claimable && winner === me,
    canDispute: decided && !!winner && loser === me && !me.confirmed && now - lastSubmit(d) < DISPUTE_WINDOW_MIN * 60_000,
    canConfirm: decided && !!winner && loser === me && !me.confirmed,
    secondsToClaim: decided && winner && !loser?.confirmed ? Math.max(0, Math.round((lastSubmit(d) + DISPUTE_WINDOW_MIN * 60_000 - now) / 1000)) : 0,
  };
}

export function preview(codeIn: unknown, now = Date.now()) {
  prune(now);
  const d = duels.get(normCode(codeIn));
  if (!d) throw new Error('We could not find that challenge. Check the code.');
  const info = KINDS.find((k) => k.id === d.kind)!;
  const status = statusOf(d, now);
  return { code: d.code, kind: d.kind, title: d.title, unit: info.unit, deadline: d.deadline, tier: d.tier, rewardValue: tierInfo(d.tier).value, status, creatorAlias: d.players[0].alias, joinable: status === 'open' };
}

export function createDuel(input: { kind?: unknown; title?: unknown; deadline?: unknown; tier?: unknown }, now = Date.now()) {
  prune(now);
  const kind = String(input.kind ?? '') as GoalKind;
  if (!DUEL_KINDS.includes(kind)) throw new Error('Pick a run, exam score, study hours or daily habit.');
  const info = KINDS.find((k) => k.id === kind)!;
  const title = clean(input.title, 60) || `${info.label} showdown`;
  if (title.length < 3) throw new Error('Give the challenge a short name.');
  const tier = String(input.tier ?? '') as Tier;
  if (!TIERS.some((t) => t.id === tier)) throw new Error('Pick the prize.');
  const deadline = String(input.deadline ?? '');
  const today = todayIST(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline) || deadline < today) throw new Error('The deadline cannot be in the past.');
  if (deadline > addDays(today, MAX_DAYS)) throw new Error(`Pick a deadline within ${MAX_DAYS} days.`);
  if (duels.size >= MAX_DUELS) throw new Error('Lots of challenges right now. Try again in a few minutes.');
  let code = newCode(); while (duels.has(code)) code = newCode();
  const token = randomBytes(16).toString('hex');
  const d: Duel = { code, kind, title, deadline, tier, createdAt: now, players: [{ token, alias: makeAlias(), result: null, submittedAt: 0, confirmed: false }], disputed: false, cancelled: false };
  duels.set(code, d);
  return { token, duel: viewFor(d, token, now) };
}

export function joinDuel(codeIn: unknown, now = Date.now()) {
  const d = duels.get(normCode(codeIn));
  if (!d) throw new Error('We could not find that challenge. Check the code.');
  if (statusOf(d, now) !== 'open') throw new Error('This challenge is not open any more.');
  const token = randomBytes(16).toString('hex');
  let alias = makeAlias(); while (alias === d.players[0].alias) alias = makeAlias();
  d.players.push({ token, alias, result: null, submittedAt: 0, confirmed: false });
  return { token, duel: viewFor(d, token, now) };
}

const need = (codeIn: unknown, token: unknown) => {
  const d = duels.get(normCode(codeIn));
  if (!d || !mePlayer(d, token)) throw new Error('We could not find that challenge for you.');
  return d;
};

export const getDuel = (codeIn: unknown, token: unknown, now = Date.now()) => viewFor(need(codeIn, token), token, now);

export function submitResult(codeIn: unknown, token: unknown, value: unknown, now = Date.now()) {
  const d = need(codeIn, token);
  const me = mePlayer(d, token)!;
  const status = statusOf(d, now);
  if (status !== 'live') throw new Error(status === 'open' ? 'Wait for your opponent to join first.' : 'This challenge is closed.');
  if (me.result !== null) throw new Error('You already submitted your result.');
  const v = Number(value);
  const info = KINDS.find((k) => k.id === d.kind)!;
  if (!Number.isFinite(v) || v < 0 || v > info.max) throw new Error(`Enter a number between 0 and ${info.max}.`);
  me.result = Math.round(v * 100) / 100; me.submittedAt = now;
  return viewFor(d, token, now);
}

export function respond(codeIn: unknown, token: unknown, action: 'confirm' | 'dispute', now = Date.now()) {
  const d = need(codeIn, token);
  const me = mePlayer(d, token)!;
  const v = viewFor(d, token, now);
  if (action === 'confirm') {
    if (!v.canConfirm) throw new Error('Nothing to confirm right now.');
    me.confirmed = true;
  } else {
    if (!v.canDispute) throw new Error('The dispute window has closed.');
    d.disputed = true;
  }
  return viewFor(d, token, now);
}

export function cancelDuel(codeIn: unknown, token: unknown, now = Date.now()) {
  const d = need(codeIn, token);
  if (d.players[0].token !== String(token) || d.players.length > 1) throw new Error('Only the creator can cancel, before anyone joins.');
  d.cancelled = true;
  return viewFor(d, token, now);
}
