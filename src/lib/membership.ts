// Campus Pass membership: what it gives, what it does not cover, and why. Every rule is shown to the student before
// they order, so nothing is a surprise at checkout. Joining is free during the pilot and no payment is taken.
import type { Restaurant } from '../data/types';
import { inr } from './logic';

export const PASS_NAME = 'Campus Pass';
export const PASS_RULES = {
  /** Free delivery from this basket value, at partners the pass covers. */
  freeDeliveryMin: 199,
  /** Percent off covered dishes, with a cap per order. */
  itemPct: 5,
  itemCap: 30,
  /** Dishes cheaper than this are add-ons and are left out of the item discount. */
  minDishPrice: 60,
  /** Partners that sell only these are not covered. */
  excludedCuisines: ['Beverages', 'Juice', 'Desserts', 'Bakery'],
  /** The pass item discount is for solo carts. Group orders have their own discount. */
  soloOnly: true,
} as const;

type R = Pick<Restaurant, 'name' | 'cuisines'>;
export type PassLine = { name: string; price: number; qty: number };

/** Whether the pass covers this partner at all. */
export function passCoversRestaurant(r: R | null | undefined): { covered: boolean; reason: string } {
  if (!r) return { covered: true, reason: 'Covered at most partners.' };
  if (r.cuisines.length > 0 && r.cuisines.every((c) => (PASS_RULES.excludedCuisines as readonly string[]).includes(c))) {
    return { covered: false, reason: `${PASS_NAME} does not cover ${r.cuisines.join(' or ').toLowerCase()} partners like ${r.name}.` };
  }
  return { covered: true, reason: `${PASS_NAME} is covered at ${r.name}.` };
}

export type PassBenefit = {
  covered: boolean;
  coverReason: string;
  freeDelivery: boolean;
  deliveryNote: string;
  itemDiscount: number;
  counted: PassLine[];
  left: { line: PassLine; reason: string }[];
  /** What a member saves on this basket in total, delivery fee included. */
  worth: number;
};

/** What the pass does for this basket at this partner. Works whether or not the student is a member, to show what joining would save. */
export function passBenefit(r: R | null | undefined, lines: PassLine[], deliveryFeeNow: number, soloCart = true): PassBenefit {
  const cover = passCoversRestaurant(r);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const counted: PassLine[] = [];
  const left: PassBenefit['left'] = [];
  for (const l of lines) {
    if (!cover.covered) left.push({ line: l, reason: 'This partner is not covered.' });
    else if (l.price < PASS_RULES.minDishPrice) left.push({ line: l, reason: `Dishes under ${inr(PASS_RULES.minDishPrice)} are add-ons and are left out.` });
    else counted.push(l);
  }
  const eligibleSubtotal = counted.reduce((s, l) => s + l.price * l.qty, 0);
  const itemDiscount = soloCart && cover.covered ? Math.min(PASS_RULES.itemCap, Math.round((eligibleSubtotal * PASS_RULES.itemPct) / 100)) : 0;
  const freeDelivery = cover.covered && subtotal >= PASS_RULES.freeDeliveryMin;
  const deliveryNote = !cover.covered ? 'Delivery is not free here with the pass.' : freeDelivery ? `Free delivery, because your basket is ${inr(PASS_RULES.freeDeliveryMin)} or more.` : `Add ${inr(PASS_RULES.freeDeliveryMin - subtotal)} more for free delivery with the pass.`;
  return { covered: cover.covered, coverReason: cover.reason, freeDelivery, deliveryNote, itemDiscount, counted, left, worth: itemDiscount + (freeDelivery ? deliveryFeeNow : 0) };
}

export const PASS_TERMS: string[] = [
  `Free delivery on baskets of ${inr(PASS_RULES.freeDeliveryMin)} or more.`,
  `${PASS_RULES.itemPct}% off covered dishes, up to ${inr(PASS_RULES.itemCap)} an order.`,
  `Dishes under ${inr(PASS_RULES.minDishPrice)} are left out of the item discount. They are add-ons such as raita and sides.`,
  `Partners that sell only ${PASS_RULES.excludedCuisines.join(', ').toLowerCase()} are not covered.`,
  'The item discount is for your own cart. Group orders use the group discount instead.',
  'It stacks with a campus code when the code is valid at that restaurant.',
  'Joining is free during the pilot. No payment is taken.',
];
