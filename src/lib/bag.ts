// Ek Bag: club Instamart items into a food order so there is one rider, one delivery fee and one payment.
import { MART_ITEMS, martItem } from '../data/mart';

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
export const quickPicks = () => MART_ITEMS.filter((i) => ['instant-noodles', 'mineral-water', 'salted-chips', 'gel-pens', 'tissues', 'lemon-soda'].includes(i.id));
