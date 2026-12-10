// Order logic shared by the tracking page, the orders list and reorder.
// Times are epoch milliseconds. Everything is derived from the order record, so it survives reloads.
import type { Dish, Restaurant } from '../data/types';
import type { Order } from '../store';
import { arrivalWindow, autoCredit, evaluateArrival, inr, type ArrivalStatus } from './logic';

const MIN = 60_000;

export type Stage = { key: string; label: string; at: number; done: boolean };

export function orderStatus(o: Order, now: number): ArrivalStatus {
  return evaluateArrival(arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes), o.arrivedAt, now);
}

/** Timeline stages. Timings are fixed offsets from the order time, scaled to the estimated arrival. */
export function orderStages(o: Order, now: number): Stage[] {
  const at = (m: number) => o.placedAt + m * MIN;
  const delivered = o.arrivedAt !== null;
  const pickupMin = Math.max(6, o.etaMinutes - 10);
  const arrivingMin = Math.max(pickupMin + 1, o.etaMinutes - 5);
  const w = arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes);
  const missed = !delivered && now > w.end;
  return [
    { key: 'placed', label: 'Order placed', at: o.placedAt, done: true },
    { key: 'accepted', label: 'Restaurant accepted', at: at(2), done: delivered || now >= at(2) },
    { key: 'preparing', label: 'Preparing your food', at: at(4), done: delivered || now >= at(4) },
    { key: 'picked', label: 'Picked up', at: at(pickupMin), done: delivered || now >= at(pickupMin) },
    { key: 'arriving', label: 'On the way', at: at(arrivingMin), done: delivered || now >= at(arrivingMin) },
    { key: 'delivered', label: missed ? 'Window missed' : 'Delivered', at: o.arrivedAt ?? w.end, done: delivered || missed },
  ];
}

export type RefundState = { tone: 'ok' | 'brand' | 'neutral'; label: string; detail: string };

/** Refund and credit status for one order. Late or missed windows earn an automatic credit. */
export function refundState(o: Order, now: number): RefundState {
  const status = orderStatus(o, now);
  if (o.creditFiled && o.credited > 0) {
    return { tone: 'ok', label: `${inr(o.credited)} credit added`, detail: 'Automatic: the window was missed, so the credit went to your wallet.' };
  }
  if (status === 'late' || status === 'missed') {
    return { tone: 'brand', label: 'Credit on its way', detail: `${inr(autoCredit(status, o.total))} is added automatically.` };
  }
  if (status === 'pending') return { tone: 'neutral', label: 'Nothing to refund yet', detail: 'The window is still open.' };
  return { tone: 'neutral', label: 'No credit due', detail: 'Arrived inside the window.' };
}

// Fictional delivery partners. The name is chosen from the order id, so it is the same every time.
const PARTNER_NAMES = ['Asha', 'Ravi', 'Meera', 'Imran', 'Kabir', 'Divya'];
export function partnerFor(orderId: string) {
  let h = 0;
  for (const c of orderId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return { name: PARTNER_NAMES[h % PARTNER_NAMES.length], vehicle: 'Bike', rating: (4.5 + ((h >>> 3) % 5) / 10).toFixed(1) };
}

export type ReorderPlan = {
  restaurantId: string | null;
  adds: { dish: Dish; qty: number }[];
  missing: string[];      // dishes no longer on this restaurant's menu
  conflict: boolean;      // the cart already holds another restaurant
};

/** What reorder would add, at today's menu prices. Matches dishes by name on the same restaurant. */
export function planReorder(o: Order, dishes: Dish[], restaurants: Restaurant[], cartRestaurantId?: string): ReorderPlan {
  const restaurantId = o.restaurantId ?? restaurants.find((r) => r.name === o.restaurantName)?.id ?? null;
  const menu = restaurantId ? dishes.filter((d) => d.restaurantId === restaurantId) : [];
  const adds: ReorderPlan['adds'] = [];
  const missing: string[] = [];
  for (const it of o.items) {
    const dish = menu.find((d) => d.name === it.name);
    if (dish) adds.push({ dish, qty: it.qty });
    else missing.push(it.name);
  }
  return { restaurantId, adds, missing, conflict: Boolean(cartRestaurantId && restaurantId && cartRestaurantId !== restaurantId) };
}
