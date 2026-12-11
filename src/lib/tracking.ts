// Live tracking. Every number on the tracking page is worked out from the order record and the clock, so it
// counts down on its own and can never sit still at "12 min". When something slows the order down, the reason is
// announced at a set moment, the estimate moves by that many minutes, and the update shows in the feed.
// Delays are generated from the order id so they are the same on every reload. There is no live courier feed here.
import type { Order } from '../store';

const MIN = 60_000;

export type Delay = { key: string; minutes: number; atMin: number; reason: string };
export type StageKey = 'placed' | 'accepted' | 'preparing' | 'picked' | 'arriving' | 'delivered';
export type TrackStage = { key: StageKey; label: string; at: number; done: boolean; active: boolean };
export type Update = { at: number; text: string; tone: 'ok' | 'warn' };
export type LiveState = 'on_track' | 'delayed' | 'late' | 'delivered';

export type Live = {
  state: LiveState;
  baseArrive: number;
  arriveAt: number;
  delayMin: number;
  minutesLeft: number;
  secondsLeft: number;
  lateByMin: number;
  headline: string;
  now: string;
  stages: TrackStage[];
  updates: Update[];
  delays: Delay[];
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const KITCHEN = ['The kitchen is busy, so your food needs a few extra minutes.', 'A big order ahead of yours is still in the kitchen.', 'The restaurant is short of one ingredient and is sorting it out.'];
const ROUTE = ['Your rider is waiting at the campus gate for the security check.', 'Heavy traffic near campus, so the rider is going slower.', 'The rider is waiting for another order on the same Gate Run.'];

/** Zero to two delays for an order, picked from its id. Each one says when it is announced and why. */
export function delaysFor(o: Pick<Order, 'id' | 'etaMinutes'>): Delay[] {
  const h = hash(o.id);
  const far = o.etaMinutes > 60;       // a Gate Run booked hours ahead: delays can only happen close to the drop
  const roll = h % 10;                 // 0-3: on time, 4-7: one delay, 8-9: two delays
  const out: Delay[] = [];
  if (roll >= 4) out.push({ key: 'kitchen', minutes: 3 + ((h >>> 4) % 5), atMin: far ? o.etaMinutes - 40 : 3, reason: KITCHEN[(h >>> 8) % KITCHEN.length] });
  if (roll >= 7 || (roll >= 4 && (h >>> 12) % 2 === 0 && roll < 6)) out.push({ key: 'route', minutes: 3 + ((h >>> 16) % 5), atMin: far ? o.etaMinutes - 14 : Math.max(8, Math.round(o.etaMinutes * 0.55)), reason: ROUTE[(h >>> 20) % ROUTE.length] });
  return out.filter((d) => d.atMin < o.etaMinutes);
}

/** When the order is due, counting only delays already announced at `now`. */
export function dueAt(o: Pick<Order, 'id' | 'placedAt' | 'etaMinutes'>, now: number) {
  const base = o.placedAt + o.etaMinutes * MIN;
  const delays = delaysFor(o).filter((d) => o.placedAt + d.atMin * MIN <= now);
  return { base, due: base + delays.reduce((s, d) => s + d.minutes, 0), delays };
}

export function trackOrder(o: Order, now: number, runLabel?: string): Live {
  const t = (m: number) => o.placedAt + m * MIN;
  const all = delaysFor(o);
  const { base, due, delays } = dueAt(o, now);
  const delayMin = delays.reduce((s, d) => s + d.minutes, 0);
  const kitchen = delays.find((d) => d.key === 'kitchen')?.minutes ?? 0;
  const delivered = o.arrivedAt !== null;
  const far = o.etaMinutes > 60;
  const pickup = Math.max(6, o.etaMinutes - 10) + kitchen;
  const arriving = Math.max(pickup + 1, o.etaMinutes - 5 + delayMin);
  const times: [StageKey, string, number][] = [
    ['placed', 'Order placed', 0],
    ['accepted', 'Restaurant accepted', 2],
    ['preparing', 'Preparing your food', far ? o.etaMinutes - 45 : 4],
    ['picked', runLabel ? `Picked up for the ${runLabel} Gate Run` : 'Picked up by your rider', pickup],
    ['arriving', 'On the way to your gate', arriving],
  ];
  const stages: TrackStage[] = times.map(([key, label, m]) => ({ key, label, at: t(m), done: delivered || now >= t(m), active: false }));
  stages.push({ key: 'delivered', label: delivered ? 'Delivered' : 'Arrives at your gate', at: o.arrivedAt ?? due, done: delivered, active: false });
  const firstOpen = stages.findIndex((s) => !s.done);
  if (firstOpen > 0) stages[firstOpen - 1].active = true;
  else if (firstOpen === -1) stages[stages.length - 1].active = true;

  const updates: Update[] = [{ at: o.placedAt, text: 'Order placed. The restaurant has it.', tone: 'ok' }];
  for (const s of stages.slice(1, 5)) if (s.done) updates.push({ at: s.at, text: s.label === 'Restaurant accepted' ? 'The restaurant accepted your order.' : s.key === 'preparing' ? 'Your food is being prepared.' : s.key === 'picked' ? `${s.label}.` : 'Your rider is on the way to the gate.', tone: 'ok' });
  for (const d of all) if (t(d.atMin) <= now) updates.push({ at: t(d.atMin), text: `+${d.minutes} min. ${d.reason}`, tone: 'warn' });
  if (delivered) updates.push({ at: o.arrivedAt as number, text: 'Delivered at your gate.', tone: 'ok' });
  updates.sort((a, b) => b.at - a.at);

  const msLeft = due - now;
  const minutesLeft = delivered ? 0 : Math.max(0, Math.ceil(msLeft / MIN));
  const secondsLeft = delivered ? 0 : Math.max(0, Math.ceil(msLeft / 1000));
  const lateByMin = !delivered && msLeft < 0 ? Math.max(1, Math.floor(-msLeft / MIN)) : 0;
  const state: LiveState = delivered ? 'delivered' : lateByMin > 0 ? 'late' : delayMin > 0 ? 'delayed' : 'on_track';
  const nowText = stages.find((s) => s.active)?.key;
  const headline = delivered ? 'Delivered' : state === 'late' ? `Running ${lateByMin} min late` : minutesLeft <= 1 ? 'Arriving now' : `Arriving in ${minutesLeft} min`;
  const nowLine: Record<string, string> = {
    placed: 'Waiting for the restaurant to accept.',
    accepted: 'The restaurant accepted. Cooking starts next.',
    preparing: 'Your food is being prepared.',
    picked: 'Your rider has the food and is heading to campus.',
    arriving: 'Your rider is close. Be at the gate.',
    delivered: 'Delivered.',
  };
  return { state, baseArrive: base, arriveAt: due, delayMin, minutesLeft, secondsLeft, lateByMin, headline, now: delivered ? 'Delivered.' : state === 'late' ? 'We are checking with your rider. Your credit is added automatically if the window is missed.' : nowLine[nowText ?? 'placed'], stages, updates, delays };
}

/** Share of the trip done, 0 to 1, for the progress bar. */
export const progress = (o: Pick<Order, 'placedAt'>, live: Live, now: number) =>
  live.state === 'delivered' ? 1 : Math.min(0.98, Math.max(0.03, (now - o.placedAt) / Math.max(1, live.arriveAt - o.placedAt)));
