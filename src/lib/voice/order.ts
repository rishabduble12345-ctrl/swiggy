// Connects the voice conversation to the real cart and orders in the store. The total comes from the same
// `summarise` the cart and checkout use, so a voice order costs exactly what the screen would have said.
import { DISHES, RULES, getRestaurant } from '../../data/repository';
import { useStore, type CartLine } from '../../store';
import { PILOT_CAMPUS_IDS } from '../pass';
import { passBenefit } from '../membership';
import { evaluateCoupon, summarise } from '../cart';
import { arrivalWindow } from '../logic';
import { clockIST } from '../gate';
import { COUPONS, couponEligibility } from '../cart';
import { canClub, clubbedLines, instamartOrders, martLines, martSubtotal, martUnits, orderValue, statusLabel } from '../bag';
import { openRuns, runFromKey, RUN_WINDOW_MIN } from '../gate';
import { openingRunCount, runApi } from '../runApi';
import { jhundBonus } from '../jhund';
import { api } from '../api';
import type { Action, CartSnap, Ctx, Quote } from './flow';

const lines = (): CartLine[] => Object.values(useStore.getState().cart);

export function cartSnap(): CartSnap {
  const ls = lines();
  return { restaurantId: ls.find((l) => l.restaurantId)?.restaurantId ?? null, lines: ls.map((l) => ({ dishId: l.dishId, name: l.name, qty: l.qty, price: l.price })) };
}

// ---- What a voice order can carry besides food: a Gate Run slot, clubbed Instamart orders, a code, Campus Pass ----
let runKey: string | null = null;
let joined: Record<string, number> = {};
export const getRunKey = () => runKey;
export const setRunKey = (k: string | null) => { runKey = k; };
/** Order counts on the open Gate Runs, from our own server. Safe to call often; failures are ignored. */
export function refreshRunCounts() {
  const keys = openRuns(Date.now()).map((r) => r.key);
  runApi.counts(useStore.getState().campusId, keys).then((c) => { joined = c; }).catch(() => {});
}
const runCount = (campus: string, key: string) => openingRunCount(campus, key) + (joined[key] ?? 0);

function bag() {
  const s = useStore.getState();
  const done = s.clubDone ?? [];
  const all = instamartOrders(s.deviceId).filter((o) => !done.includes(o.id));
  const picked = all.filter((o) => (s.clubIds ?? []).includes(o.id) && canClub(o));
  const lines = clubbedLines(picked);
  return { all, picked, lines, sub: martSubtotal(lines) };
}

function bill() {
  const s = useStore.getState();
  const ls = Object.values(s.cart);
  const subtotal = ls.reduce((a, l) => a + l.price * l.qty, 0);
  const restaurant = getRestaurant(ls.find((l) => l.restaurantId)?.restaurantId ?? '');
  const coupon = evaluateCoupon(s.coupon, subtotal, [], restaurant);
  const pass = passBenefit(restaurant, ls, RULES.deliveryFee);
  const run = runKey ? runFromKey(runKey, Date.now()) : null;
  const jh = run ? jhundBonus(runCount(s.campusId, run.key), subtotal) : null;
  const b = bag();
  const sum = summarise(subtotal, { coupon, jhundDiscount: jh?.off ?? 0, martSubtotal: b.sub, tip: s.tip, passFreeDelivery: PILOT_CAMPUS_IDS.includes(s.campusId) || (s.passMember && pass.freeDelivery), passDiscount: s.passMember ? pass.itemDiscount : 0 });
  return { s, ls, restaurant, coupon, sum, run, jh, b, subtotal };
}

export function quote(): Quote {
  const { restaurant, sum, run, jh, b, coupon, s } = bill();
  const w = run ? { start: run.dropStart, end: run.dropEnd } : arrivalWindow(Date.now(), restaurant?.etaMinutes ?? 30, RULES.windowMinutes);
  const extras: string[] = [];
  if (run) extras.push(`${run.label} Gate Run, rider at your gate between ${clockIST(w.start)} and ${clockIST(w.end)}${jh && jh.off ? `, with ${rsText(jh.off)} off from the Jhund Bonus` : ''}`);
  if (b.picked.length) extras.push(`${b.picked.length} Instamart ${b.picked.length === 1 ? 'order' : 'orders'} clubbed in, ${rsText(sum.martSubtotal)}${sum.martFeeSaved > 0 ? `, saving ${rsText(sum.martFeeSaved)} on delivery` : ''}`);
  if (coupon?.ok) extras.push(`code ${coupon.coupon.code} saves ${rsText(coupon.discount)}${coupon.deliveryWaived ? ' and free delivery' : ''}`);
  if (s.passMember) extras.push('Campus Pass is applied');
  return { total: sum.total, arrives: `between ${clockIST(w.start)} and ${clockIST(w.end)}`, saved: sum.couponDiscount + sum.passDiscount + sum.jhundDiscount, extras };
}
const rsText = (n: number) => `${n} rupees`;

export function makeCtx(): Ctx {
  const s = useStore.getState();
  const last = s.orders[0];
  const { ls, restaurant, subtotal, coupon } = bill();
  const b = bag();
  const now = Date.now();
  return {
    campusId: s.campusId, cart: cartSnap(), quote,
    latestOrder: last ? { id: last.id, restaurantName: last.restaurantName, delivered: last.arrivedAt !== null, arrives: `around ${clockIST(arrivalWindow(last.placedAt, last.etaMinutes, last.windowMinutes).start)}` } : null,
    coupon: s.coupon,
    coupons: COUPONS.map((c) => {
      const fit = couponEligibility(c, restaurant);
      const short = subtotal < c.minSubtotal;
      return { code: c.code, label: c.label, ok: fit.eligible && !short && ls.length > 0, reason: ls.length === 0 ? 'Add food first.' : !fit.eligible ? fit.reason : short ? `Add ${c.minSubtotal - subtotal} rupees more.` : fit.reason };
    }),
    couponApplied: Boolean(coupon?.ok),
    bag: b.all.map((o) => ({ id: o.id, title: o.title, status: statusLabel(o.status), canClub: canClub(o), picked: (s.clubIds ?? []).includes(o.id), value: orderValue(o), units: martUnits(martLines(o.items)) })),
    runs: openRuns(now).map((r) => ({ key: r.key, label: r.label, emoji: r.emoji, cutoff: clockIST(r.cutoffAt), drop: `${clockIST(r.dropStart)} to ${clockIST(r.dropEnd)}`, today: r.today, count: runCount(s.campusId, r.key), off: jhundBonus(runCount(s.campusId, r.key), subtotal).unlocked })),
    runKey,
    passMember: s.passMember,
    orders: s.orders.slice(0, 4).map((o) => ({ id: o.id, restaurantName: o.restaurantName, restaurantId: o.restaurantId ?? null, total: o.total, items: o.items.filter((i) => !i.name.startsWith('Instamart')).map((i) => ({ name: i.name, qty: i.qty })) })),
    memberName: s.memberName,
  };
}

/** Places the order the same way checkout does, with the Gate Run slot and clubbed Instamart orders if they were chosen. Returns the order id, or null if the cart is empty. */
export function placeVoiceOrder(): string | null {
  const { s, ls, restaurant, coupon, sum, run, b } = bill();
  if (ls.length === 0) return null;
  const w = run ? { start: run.dropStart, end: run.dropEnd } : null;
  const eta = run ? Math.max(1, Math.ceil((run.dropStart - Date.now()) / 60_000)) : restaurant?.etaMinutes ?? 30;
  if (run) runApi.join(s.deviceId, s.campusId, run.key).catch(() => {});
  const id = s.placeOrder({
    etaMinutes: eta, windowMinutes: w ? RUN_WINDOW_MIN : RULES.windowMinutes, gateClose: s.gateClose, run: run ? { key: run.key, label: run.label, emoji: run.emoji } : null,
    total: sum.total, discount: sum.couponDiscount + sum.groupDiscount + sum.passDiscount + sum.jhundDiscount, deliveryFee: sum.deliveryFee,
    restaurantName: restaurant?.name ?? 'Campus order', restaurantId: restaurant?.id,
    items: [...ls.map((l) => ({ dishId: l.dishId, name: l.optionText ? `${l.name} (${l.optionText})` : l.name, qty: l.qty, price: l.price })), ...b.lines.map((m) => ({ name: `Instamart: ${m.name} (${m.unit})`, qty: m.qty, price: m.price }))] as never,
    bag: b.lines.length ? { martTotal: sum.martSubtotal, units: b.lines.reduce((a, m) => a + m.qty, 0), feeSaved: sum.martFeeSaved, orders: b.picked.map((o) => o.id) } : null,
    tip: sum.tip, couponCode: coupon?.ok ? coupon.coupon.code : null, notes: 'Ordered by voice.',
  });
  if (b.picked.length) s.finishClub(b.picked.map((o) => o.id));
  runKey = null;
  return id;
}

type DishRef = { id: string; name: string; price: number; restaurantId: string };
/** Applies the actions a turn asked for. Returns the id of a placed order, a page to open, or a reason something was blocked. */
export function applyActions(actions: Action[], dishLookup: (id: string) => DishRef | undefined): { orderId?: string; exit?: boolean; blocked?: string; go?: string; created?: string } {
  const out: { orderId?: string; exit?: boolean; blocked?: string; go?: string; created?: string } = {};
  const st = useStore.getState();
  for (const a of actions) {
    if (a.type === 'clear') { st.clearCart(); runKey = null; }
    else if (a.type === 'add') {
      const d = dishLookup(a.dishId);
      if (!d) continue;
      for (let i = 0; i < a.qty; i++) if (!useStore.getState().addToCart({ id: d.id, dishId: d.id, name: d.name, price: d.price, restaurantId: d.restaurantId })) { out.blocked = 'Your cart holds one restaurant at a time.'; break; }
    } else if (a.type === 'removeLast') {
      const ls = Object.values(useStore.getState().cart);
      const last = ls[ls.length - 1];
      if (last) st.setQty(last.id, last.qty - 1);
    } else if (a.type === 'setQty') {
      const l = Object.values(useStore.getState().cart).find((x) => x.dishId === a.dishId);
      if (l) st.setQty(l.id, a.qty);
    } else if (a.type === 'coupon') st.applyCoupon(a.code);
    else if (a.type === 'club') useStore.setState({ clubIds: a.ids });
    else if (a.type === 'run') runKey = a.key;
    else if (a.type === 'pass') st.setPassMember(a.on);
    else if (a.type === 'place') {
      const id = placeVoiceOrder();
      if (id) out.orderId = id;
    } else if (a.type === 'go') out.go = a.path;
    else if (a.type === 'exit') out.exit = true;
  }
  return out;
}

/** Starts a group order at a restaurant, the way the Group page does. Resolves with the new group's id. */
export async function createVoiceGroup(restaurantId: string, host: string): Promise<string> {
  const s = useStore.getState();
  const name = host.trim() || s.memberName || 'Me';
  const res = await api<{ memberId: string; group: { id: string } }>('/api/groups', { method: 'POST', body: JSON.stringify({ host: name, restaurantId }) });
  s.setMemberName(name);
  s.setGroup(res.group.id, res.memberId, name);
  return res.group.id;
}
