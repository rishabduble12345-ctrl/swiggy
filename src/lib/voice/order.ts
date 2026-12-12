// Connects the voice conversation to the real cart and orders in the store. The total comes from the same
// `summarise` the cart and checkout use, so a voice order costs exactly what the screen would have said.
import { RULES, getRestaurant } from '../../data/repository';
import { useStore, type CartLine } from '../../store';
import { PILOT_CAMPUS_IDS } from '../pass';
import { passBenefit } from '../membership';
import { evaluateCoupon, summarise } from '../cart';
import { arrivalWindow } from '../logic';
import { clockIST } from '../gate';
import type { Action, CartSnap, Ctx, Quote } from './flow';

const lines = (): CartLine[] => Object.values(useStore.getState().cart);

export function cartSnap(): CartSnap {
  const ls = lines();
  return { restaurantId: ls.find((l) => l.restaurantId)?.restaurantId ?? null, lines: ls.map((l) => ({ dishId: l.dishId, name: l.name, qty: l.qty, price: l.price })) };
}

function bill() {
  const s = useStore.getState();
  const ls = Object.values(s.cart);
  const subtotal = ls.reduce((a, l) => a + l.price * l.qty, 0);
  const restaurant = getRestaurant(ls.find((l) => l.restaurantId)?.restaurantId ?? '');
  const coupon = evaluateCoupon(s.coupon, subtotal, [], restaurant);
  const pass = passBenefit(restaurant, ls, RULES.deliveryFee);
  const sum = summarise(subtotal, { coupon, tip: s.tip, passFreeDelivery: PILOT_CAMPUS_IDS.includes(s.campusId) || (s.passMember && pass.freeDelivery), passDiscount: s.passMember ? pass.itemDiscount : 0 });
  return { s, ls, restaurant, coupon, sum };
}

export function quote(): Quote {
  const { restaurant, sum } = bill();
  const w = arrivalWindow(Date.now(), restaurant?.etaMinutes ?? 30, RULES.windowMinutes);
  return { total: sum.total, arrives: `between ${clockIST(w.start)} and ${clockIST(w.end)}`, saved: sum.couponDiscount + sum.passDiscount };
}

export function makeCtx(): Ctx {
  const s = useStore.getState();
  const last = s.orders[0];
  return {
    campusId: s.campusId, cart: cartSnap(), quote,
    latestOrder: last ? { id: last.id, restaurantName: last.restaurantName, delivered: last.arrivedAt !== null, arrives: `around ${clockIST(arrivalWindow(last.placedAt, last.etaMinutes, last.windowMinutes).start)}` } : null,
  };
}

/** Places the order the same way checkout does, delivered as soon as it is ready. Returns the order id, or null if the cart is empty. */
export function placeVoiceOrder(): string | null {
  const { s, ls, restaurant, coupon, sum } = bill();
  if (ls.length === 0) return null;
  return s.placeOrder({
    etaMinutes: restaurant?.etaMinutes ?? 30, windowMinutes: RULES.windowMinutes, gateClose: s.gateClose, run: null,
    total: sum.total, discount: sum.couponDiscount + sum.groupDiscount + sum.passDiscount + sum.jhundDiscount, deliveryFee: sum.deliveryFee,
    restaurantName: restaurant?.name ?? 'Campus order', restaurantId: restaurant?.id,
    items: ls.map((l) => ({ dishId: l.dishId, name: l.optionText ? `${l.name} (${l.optionText})` : l.name, qty: l.qty, price: l.price })) as never,
    tip: sum.tip, couponCode: coupon?.ok ? coupon.coupon.code : null, notes: 'Ordered by voice.',
  });
}

/** Applies the actions a turn asked for. Returns the id of a placed order, if there was one. */
export function applyActions(actions: Action[], dishLookup: (id: string) => { id: string; name: string; price: number; restaurantId: string } | undefined): { orderId?: string; exit?: boolean; blocked?: string } {
  const out: { orderId?: string; exit?: boolean; blocked?: string } = {};
  const st = useStore.getState();
  for (const a of actions) {
    if (a.type === 'clear') st.clearCart();
    else if (a.type === 'add') {
      const d = dishLookup(a.dishId);
      if (!d) continue;
      for (let i = 0; i < a.qty; i++) if (!useStore.getState().addToCart({ id: d.id, dishId: d.id, name: d.name, price: d.price, restaurantId: d.restaurantId })) { out.blocked = 'Your cart holds one restaurant at a time.'; break; }
    } else if (a.type === 'removeLast') {
      const ls = Object.values(useStore.getState().cart);
      const last = ls[ls.length - 1];
      if (last) st.setQty(last.id, last.qty - 1);
    } else if (a.type === 'place') {
      const id = placeVoiceOrder();
      if (id) out.orderId = id;
    } else if (a.type === 'exit') out.exit = true;
  }
  return out;
}
