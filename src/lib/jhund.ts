// Jhund Bonus: a reward for ordering inside a Gate Run window. One rider trip carries many orders, so it costs
// less per order the fuller it is. The students on a run share that saving: the more orders on the run, the bigger
// the discount for everyone on it. The tiers and the minimum are our own illustrative numbers.
export const JHUND_TIERS = [
  { orders: 10, off: 10 },
  { orders: 20, off: 20 },
  { orders: 30, off: 30 },
] as const;
export const JHUND_MIN_SUBTOTAL = 150;
export const JHUND_MAX = JHUND_TIERS[JHUND_TIERS.length - 1].off;

export type JhundState = {
  /** Rupees off for an order on a run this full, 0 if the basket is under the minimum. */
  off: number;
  /** Discount the run's size has unlocked, whatever the basket. */
  unlocked: number;
  /** Index of the highest unlocked tier, -1 if none. */
  tier: number;
  /** The next tier up, or null at the top. */
  next: { orders: number; off: number; need: number } | null;
  /** Under the basket minimum, so nothing applies yet. */
  short: number;
};

export function jhundBonus(runOrders: number, subtotal: number): JhundState {
  let tier = -1;
  JHUND_TIERS.forEach((t, i) => { if (runOrders >= t.orders) tier = i; });
  const unlocked = tier >= 0 ? JHUND_TIERS[tier].off : 0;
  const nx = JHUND_TIERS[tier + 1];
  const short = Math.max(0, JHUND_MIN_SUBTOTAL - subtotal);
  return {
    off: short > 0 ? 0 : Math.min(unlocked, Math.max(0, subtotal)),
    unlocked, tier,
    next: nx ? { orders: nx.orders, off: nx.off, need: nx.orders - runOrders } : null,
    short,
  };
}

/** One plain sentence for a run: what is unlocked, and what the next step needs. */
export function jhundLine(runOrders: number): string {
  const s = jhundBonus(runOrders, JHUND_MIN_SUBTOTAL);
  if (s.unlocked === 0 && s.next) return `${s.next.need} more ${s.next.need === 1 ? 'order' : 'orders'} unlock ₹${s.next.off} off for everyone on this run.`;
  if (s.next) return `₹${s.unlocked} off unlocked. ${s.next.need} more ${s.next.need === 1 ? 'order' : 'orders'} make it ₹${s.next.off}.`;
  return `Top reward unlocked: ₹${s.unlocked} off for everyone on this run.`;
}
