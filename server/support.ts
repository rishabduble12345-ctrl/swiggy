// Live support: a student chats with a real customer executive who works from the /executive desk.
// Held in server memory (cleared on restart). Nothing here replies on a person's behalf:
// if no executive is online, the status says so and the student can leave a message.
import { randomBytes, timingSafeEqual } from 'node:crypto';

export type Topic = 'order' | 'payment' | 'refund' | 'group' | 'account' | 'other';
export const TOPICS: Topic[] = ['order', 'payment', 'refund', 'group', 'account', 'other'];
export type Status = 'waiting' | 'active' | 'resolved';
export type Msg = { id: number; from: 'student' | 'executive' | 'system'; text: string; at: number };
export type Thread = {
  id: string; token: string; name: string; topic: Topic; orderId: string; status: Status;
  createdAt: number; updatedAt: number; executive: string; messages: Msg[]; rating: number | null;
};

export const LIMITS = { name: 40, text: 500, threads: 200, messages: 200, expiryMs: 48 * 3600_000, onlineMs: 30_000, loginTries: 5, lockMs: 30_000 };

const threads = new Map<string, Thread>();
const sessions = new Map<string, { name: string; seen: number }>(); // desk token -> executive
let failures = 0;
let lockedUntil = 0;

const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export function prune(now = Date.now()) {
  for (const [id, t] of threads) if (now - t.updatedAt > LIMITS.expiryMs) threads.delete(id);
  for (const [k, s] of sessions) if (now - s.seen > 8 * 3600_000) sessions.delete(k);
}

export function resetForTests() { threads.clear(); sessions.clear(); failures = 0; lockedUntil = 0; }

const add = (t: Thread, from: Msg['from'], text: string, now: number) => {
  if (from !== 'system' && t.messages.length >= LIMITS.messages) throw new Error('This chat is full. Please start a new one.');
  t.messages.push({ id: t.messages.length + 1, from, text, at: now });
  t.updatedAt = now;
};

/** What the student sees: everything except the secret token. */
export const studentView = (t: Thread) => ({
  id: t.id, name: t.name, topic: t.topic, orderId: t.orderId, status: t.status, executive: t.executive,
  messages: t.messages, rating: t.rating, updatedAt: t.updatedAt,
});

export function createThread(input: { name?: unknown; topic?: unknown; orderId?: unknown; message?: unknown; context?: unknown }, now = Date.now()) {
  prune(now);
  if (threads.size >= LIMITS.threads) throw new Error('Support is very busy right now. Please try again in a few minutes.');
  const text = clean(input.message, LIMITS.text);
  if (!text) throw new Error('Tell us what you need help with.');
  const topic = TOPICS.includes(input.topic as Topic) ? (input.topic as Topic) : 'other';
  const t: Thread = {
    id: randomBytes(4).toString('hex'), token: randomBytes(16).toString('hex'),
    name: clean(input.name, LIMITS.name) || 'Student', topic, orderId: clean(input.orderId, 20),
    status: 'waiting', createdAt: now, updatedAt: now, executive: '', messages: [], rating: null,
  };
  const ctx = clean(input.context, LIMITS.text);
  if (ctx) add(t, 'system', `Shared from the assistant chat: ${ctx}`, now);
  add(t, 'student', text, now);
  threads.set(t.id, t);
  return t;
}

/** Looks up a thread for the student who owns it. */
export function threadFor(id: string, token: string): Thread {
  const t = threads.get(id);
  if (!t || !safeEq(t.token, String(token))) throw new Error('Chat not found. It may have expired.');
  return t;
}

export function studentSend(id: string, token: string, text: unknown, now = Date.now()) {
  const t = threadFor(id, token);
  if (t.status === 'resolved') throw new Error('This chat has ended. Start a new one if you still need help.');
  const m = clean(text, LIMITS.text);
  if (!m) throw new Error('Type a message first.');
  add(t, 'student', m, now);
  return t;
}

export function studentEnd(id: string, token: string, rating: unknown, now = Date.now()) {
  const t = threadFor(id, token);
  const n = Math.trunc(Number(rating));
  if (n >= 1 && n <= 5) t.rating = n;
  if (t.status !== 'resolved') { t.status = 'resolved'; add(t, 'system', 'The student ended this chat.', now); }
  return t;
}

// ---- Desk (customer executives) ----
export function deskLogin(pin: unknown, name: unknown, expected: string, now = Date.now()): string {
  if (now < lockedUntil) throw new Error('Too many wrong PINs. Wait a little and try again.');
  if (!expected || !safeEq(String(pin ?? ''), expected)) {
    if (++failures >= LIMITS.loginTries) { lockedUntil = now + LIMITS.lockMs; failures = 0; }
    throw new Error('That PIN is not right.');
  }
  failures = 0;
  const token = randomBytes(16).toString('hex');
  sessions.set(token, { name: clean(name, LIMITS.name) || 'Executive', seen: now });
  return token;
}

export function deskSession(token: unknown, now = Date.now()) {
  const s = sessions.get(String(token ?? ''));
  if (!s) throw new Error('Please sign in to the desk again.');
  s.seen = now;
  return s;
}

export const deskLogout = (token: string) => { sessions.delete(token); };

export function status(now = Date.now()) {
  prune(now);
  const online = [...sessions.values()].filter((s) => now - s.seen < LIMITS.onlineMs).length;
  const waiting = [...threads.values()].filter((t) => t.status === 'waiting').length;
  return { executivesOnline: online, waiting };
}

export function deskList(now = Date.now()) {
  prune(now);
  return [...threads.values()].filter((t) => t.status !== 'resolved' || now - t.updatedAt < 3600_000)
    .sort((a, b) => a.createdAt - b.createdAt)
    .map((t) => ({ ...studentView(t), createdAt: t.createdAt }));
}

export function deskThread(id: string): Thread {
  const t = threads.get(id);
  if (!t) throw new Error('Chat not found.');
  return t;
}

export function deskClaim(id: string, execName: string, now = Date.now()) {
  const t = deskThread(id);
  if (t.status === 'resolved') throw new Error('This chat is already resolved.');
  if (t.status === 'active' && t.executive !== execName) throw new Error(`${t.executive} already has this chat.`);
  if (t.status === 'waiting') { t.status = 'active'; t.executive = execName; add(t, 'system', `${execName} from the customer team joined the chat.`, now); }
  return t;
}

export function deskReply(id: string, execName: string, text: unknown, now = Date.now()) {
  const t = deskThread(id);
  if (t.status !== 'active' || t.executive !== execName) throw new Error('Claim this chat before replying.');
  const m = clean(text, LIMITS.text);
  if (!m) throw new Error('Type a reply first.');
  add(t, 'executive', m, now);
  return t;
}

export function deskResolve(id: string, execName: string, now = Date.now()) {
  const t = deskThread(id);
  if (t.status === 'active' && t.executive !== execName) throw new Error(`${t.executive} has this chat.`);
  if (t.status !== 'resolved') { t.status = 'resolved'; add(t, 'system', 'The customer team marked this chat as resolved.', now); }
  return t;
}
