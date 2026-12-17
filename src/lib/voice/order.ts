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
import { togetherPlan } from '../saath';
import type { Action, CartSnap, Ctx, Quote } from './flow';

const lines = (): CartLine[] => Object.values(useStore.getState().cart);

export function cartSnap(): CartSnap {
  const ls = lines();
  return { restaurantId: ls.find((l) => l.restaurantId)?.restaurantId ?? null, restaurantIds: [...new Set(ls.map((l) => l.restaurantId).filter((x): x is string => Boolean(x)))], lines: ls.map((l) => ({ dishId: l.dishId, name: l.name, qty: l.qty, price: l.price, restaurantId: l.restaurantId ?? null })) };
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

/** One cart can hold dishes from several restaurants. Each restaurant is its own delivery, so each gets its own bill. */
export type CartGroup = { restaurantId: string | null; restaurant: ReturnType<typeof getRestaurant>; lines: CartLine[]; subtotal: number };
export function cartGroups(ls: CartLine[] = lines()): CartGroup[] {
  const out: CartGroup[] = [];
  for (const l of ls) {
    const id = l.restaurantId ?? null;
    let g = out.find((x) => x.restaurantId === id);
    if (!g) { g = { restaurantId: id, restaurant: getRestaurant(id ?? ''), lines: [], subtotal: 0 }; out.push(g); }
    g.lines.push(l); g.subtotal += l.price * l.qty;
  }
  return out;
}

function bill() {
  const s = useStore.getState();
  const ls = Object.values(s.cart);
  const groups = cartGroups(ls);
  const subtotal = groups.reduce((a, g) => a + g.subtotal, 0);
  // The biggest restaurant carries the things that belong to the whole cart once: Instamart, tip, Jhund Bonus.
  const primary = [...groups].sort((x, y) => y.subtotal - x.subtotal)[0];
  const coupons = groups.map((g) => ({ g, c: evaluateCoupon(s.coupon, g.subtotal, [], g.restaurant) }));
  const couponGroup = coupons.filter((x) => x.c?.ok).sort((x, y) => (y.c as { discount: number }).discount - (x.c as { discount: number }).discount)[0];
  const run = runKey ? runFromKey(runKey, Date.now()) : null;
  const jh = run && primary ? jhundBonus(runCount(s.campusId, run.key), primary.subtotal) : null;
  const b = bag();
  const parts = groups.map((g) => {
    const pass = passBenefit(g.restaurant, g.lines, RULES.deliveryFee);
    const isPrimary = g === primary;
    const sum = summarise(g.subtotal, {
      coupon: couponGroup?.g === g ? couponGroup.c : null, jhundDiscount: isPrimary ? jh?.off ?? 0 : 0, martSubtotal: isPrimary ? b.sub : 0, tip: isPrimary ? s.tip : 0,
      passFreeDelivery: PILOT_CAMPUS_IDS.includes(s.campusId) || (s.passMember && pass.freeDelivery), passDiscount: s.passMember ? pass.itemDiscount : 0,
    });
    return { g, sum, primary: isPrimary };
  });
  const keys = ['subtotal', 'couponDiscount', 'groupDiscount', 'passDiscount', 'jhundDiscount', 'deliveryFee', 'tip', 'martSubtotal', 'martFeeSaved', 'total'] as const;
  const sum = Object.fromEntries(keys.map((k) => [k, parts.reduce((a, x) => a + x.sum[k], 0)])) as Record<(typeof keys)[number], number>;
  const restaurant = primary?.restaurant;
  const coupon = couponGroup?.c ?? coupons[0]?.c ?? null;
  // Saath Saath: kitchens at different distances are timed so the cart arrives together (unless the student turned it off).
  const together = s.together !== false;
  const plan = togetherPlan(groups.map((g) => ({ id: g.restaurantId ?? '', name: g.restaurant?.name ?? 'Campus order', eta: g.restaurant?.etaMinutes ?? 30 })), together);
  return { s, ls, groups, parts, restaurant, coupon, couponG: couponGroup?.g, sum, run, jh, b, subtotal, plan, together };
}

/** Per-restaurant bill of the whole cart, for the cart page when it holds more than one restaurant. */
export function mixedBreakdown() {
  const { parts, sum, plan, together } = bill();
  return { total: sum.total, saved: sum.couponDiscount + sum.passDiscount + sum.jhundDiscount, plan, together, parts: parts.map(({ g, sum: x }) => ({ eta: g.restaurant?.etaMinutes ?? 30, id: g.restaurantId, name: g.restaurant?.name ?? 'Campus order', lines: g.lines, subtotal: g.subtotal, deliveryFee: x.deliveryFee, discount: x.couponDiscount + x.passDiscount + x.jhundDiscount, tip: x.tip, total: x.total })) };
}

/** Delivery timing of the cart's kitchens, for showing a time on every dish. */
export const cartPlan = () => bill().plan;

export function quote(): Quote {
  const { groups, sum, run, jh, b, coupon, s, plan, together } = bill();
  const win = (eta: number) => (run ? { start: run.dropStart, end: run.dropEnd } : arrivalWindow(Date.now(), eta, RULES.windowMinutes));
  const wins = groups.map((g) => win(plan.items.find((i) => i.id === (g.restaurantId ?? ''))?.arriveIn ?? g.restaurant?.etaMinutes ?? 30));
  const w = { start: Math.min(...wins.map((x) => x.start)), end: Math.max(...wins.map((x) => x.end)) };
  const extras: string[] = [];
  if (groups.length > 1) extras.push(`${groups.length} restaurants, so ${groups.length} separate deliveries: ${groups.map((g) => `${g.restaurant?.name ?? 'Campus'} ${rsText(g.subtotal)}`).join(', ')}`);
  if (!run && plan.offer) {
    extras.push(together
      ? `Saath Saath is on: ${plan.items.filter((i) => i.holdMin > 0).map((i) => `${i.name} starts ${i.holdMin} minutes later`).join(', ')}, so everything arrives together in about ${plan.arriveIn} minutes`
      : `Saath Saath is off, so the orders arrive at different times: ${plan.items.map((i) => `${i.name} in about ${i.eta} minutes`).join(', ')}`);
  }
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
    together: s.together !== false,
    orders: s.orders.slice(0, 4).map((o) => ({ id: o.id, restaurantName: o.restaurantName, restaurantId: o.restaurantId ?? null, total: o.total, items: o.items.filter((i) => !i.name.startsWith('Instamart')).map((i) => ({ name: i.name, qty: i.qty })) })),
    memberName: s.memberName,
  };
}

/** Places the cart the way checkout does: one order per restaurant, with the Gate Run slot and clubbed Instamart orders on the main one. Returns the order ids, empty if the cart is empty. */
export function placeAllOrders(notes = 'Ordered by voice.'): string[] {
  const { s, ls, parts, coupon, couponG, run, b, plan } = bill();
  const groupId = `T${Date.now().toString(36)}`;
  if (ls.length === 0) return [];
  if (run) runApi.join(s.deviceId, s.campusId, run.key).catch(() => {});
  const ids: string[] = [];
  // Biggest first, so the order that carries Instamart and the tip is the one that opens in tracking.
  for (const { g, sum, primary } of [...parts].sort((x, y) => y.g.subtotal - x.g.subtotal)) {
    const slot = plan.items.find((i) => i.id === (g.restaurantId ?? ''));
    const eta = run ? Math.max(1, Math.ceil((run.dropStart - Date.now()) / 60_000)) : slot?.arriveIn ?? g.restaurant?.etaMinutes ?? 30;
    const together = !run && plan.offer && plan.items.some((i) => i.holdMin > 0);
    const mart = primary ? b.lines : [];
    ids.push(s.placeOrder({
      etaMinutes: eta, windowMinutes: run ? RUN_WINDOW_MIN : RULES.windowMinutes, gateClose: s.gateClose, run: run ? { key: run.key, label: run.label, emoji: run.emoji } : null,
      total: sum.total, discount: sum.couponDiscount + sum.groupDiscount + sum.passDiscount + sum.jhundDiscount, deliveryFee: sum.deliveryFee,
      restaurantName: g.restaurant?.name ?? 'Campus order', restaurantId: g.restaurant?.id,
      items: [...g.lines.map((l) => ({ dishId: l.dishId, name: l.optionText ? `${l.name} (${l.optionText})` : l.name, qty: l.qty, price: l.price })), ...mart.map((m) => ({ name: `Instamart: ${m.name} (${m.unit})`, qty: m.qty, price: m.price }))] as never,
      bag: mart.length ? { martTotal: sum.martSubtotal, units: mart.reduce((a, m) => a + m.qty, 0), feeSaved: sum.martFeeSaved, orders: b.picked.map((o) => o.id) } : null,
      saath: together ? { group: groupId, holdMin: slot?.holdMin ?? 0, arriveIn: eta, with: plan.items.filter((i) => i.id !== (g.restaurantId ?? '')).map((i) => i.name) } : null,
      tip: sum.tip, couponCode: couponG === g && coupon?.ok ? coupon.coupon.code : null, notes,
    }));
  }
  if (b.picked.length) s.finishClub(b.picked.map((o) => o.id));
  runKey = null;
  return ids;
}
export const placeVoiceOrder = (): string | null => placeAllOrders()[0] ?? null;

type DishRef = { id: string; name: string; price: number; restaurantId: string };
/** Applies the actions a turn asked for. Returns the id of a placed order, a page to open, or a reason something was blocked. */
export function applyActions(actions: Action[], dishLookup: (id: string) => DishRef | undefined): { orderId?: string; orderIds?: string[]; exit?: boolean; blocked?: string; go?: string; created?: string } {
  const out: { orderId?: string; orderIds?: string[]; exit?: boolean; blocked?: string; go?: string; created?: string } = {};
  const st = useStore.getState();
  for (const a of actions) {
    if (a.type === 'clear') { st.clearCart(); runKey = null; }
    else if (a.type === 'add') {
      const d = dishLookup(a.dishId);
      if (!d) continue;
      for (let i = 0; i < a.qty; i++) if (!useStore.getState().addToCart({ id: d.id, dishId: d.id, name: d.name, price: d.price, restaurantId: d.restaurantId }, true)) { out.blocked = 'I could not add that.'; break; }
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
    else if (a.type === 'together') st.setTogether(a.on);
    else if (a.type === 'place') {
      const ids = placeAllOrders();
      if (ids.length) { out.orderId = ids[0]; out.orderIds = ids; }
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
