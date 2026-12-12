// Ek Bag: club Instamart items into a food order so there is one rider, one delivery fee and one payment.
import { martItem } from '../data/mart';

/** Instamart on its own: a flat fee under this basket value, free above it. */
export const MART_FEE = 25;
export const MART_FREE_ABOVE = 199;
export const MART_MAX_QTY = 10;

export type Basket = Record<string, number>;
export type MartLine = { id: string; name: string; unit: string; emoji: string; qty: number; price: number; gst: number };

export const martLines = (basket: Basket | undefined): MartLine[] =>
  Object.entries(basket ?? {}).flatMap(([id, qty]) => {
    const it = martItem(id);
    return it && qty > 0 ? [{ id, name: it.name, unit: it.unit, emoji: it.emoji, qty: Math.min(qty, MART_MAX_QTY), price: it.price, gst: it.gst }] : [];
  });
export const martSubtotal = (lines: MartLine[]) => lines.reduce((s, l) => s + l.price * l.qty, 0);
export const martUnits = (lines: MartLine[]) => lines.reduce((s, l) => s + l.qty, 0);
/** Delivery fee Instamart would charge if this basket were its own order. */
export const martDeliveryFee = (subtotal: number) => (subtotal <= 0 ? 0 : subtotal >= MART_FREE_ABOVE ? 0 : MART_FEE);

// ---- The student's Instamart orders, ready to club ----
// No Instamart account is connected in this build, so these are sample orders on the bundled catalogue, the same
// for a given device. An order can be clubbed until it is out for delivery.
export type ImStatus = 'placed' | 'packing' | 'out';
export type ImOrder = { id: string; title: string; minsAgo: number; status: ImStatus; items: Basket };
const TEMPLATES: { title: string; status: ImStatus; items: Basket }[] = [
  { title: 'Late-night restock', status: 'packing', items: { 'instant-noodles': 2, 'salted-chips': 1, 'lemon-soda': 2 } },
  { title: 'Hostel essentials', status: 'placed', items: { 'bathing-soap': 1, tissues: 1, 'detergent-sachet': 1 } },
  { title: 'Study kit', status: 'placed', items: { 'notebook-pack': 1, 'gel-pens': 1, highlighters: 1 } },
  { title: 'Water and drinks', status: 'out', items: { 'mineral-water': 2, 'energy-drink': 1 } },
];
const h32 = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export function instamartOrders(device: string): ImOrder[] {
  return TEMPLATES.map((t, i) => {
    const h = h32(`${device}|${i}`);
    return { id: `IM${String(10000 + (h % 90000))}`, title: t.title, minsAgo: 4 + (h >>> 5) % 25, status: t.status, items: t.items };
  });
}
export const canClub = (o: ImOrder) => o.status !== 'out';
export const statusLabel = (s: ImStatus) => (s === 'placed' ? 'Placed' : s === 'packing' ? 'Being packed' : 'Out for delivery');
/** Lines of the chosen orders, merged by item. */
export function clubbedLines(orders: ImOrder[]): MartLine[] {
  const merged: Basket = {};
  for (const o of orders) for (const [id, q] of Object.entries(o.items)) merged[id] = (merged[id] ?? 0) + q;
  return martLines(merged);
}
export const orderValue = (o: ImOrder) => martSubtotal(martLines(o.items));
