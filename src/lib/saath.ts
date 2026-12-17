// Saath Saath: when one cart holds dishes from kitchens that are different distances away, the faster kitchen starts later
// so every order reaches the student at the same time. The student still checks out once.
export type KitchenEta = { id: string; name: string; eta: number };
export type TogetherPlan = {
  /** Minutes until the slowest kitchen's order arrives. With Saath Saath on, everything arrives then. */
  arriveIn: number;
  /** The gap between the fastest and the slowest kitchen. */
  gap: number;
  /** Worth offering: there is more than one kitchen and they differ by at least this many minutes. */
  offer: boolean;
  items: { id: string; name: string; eta: number; arriveIn: number; holdMin: number }[];
};
export const TOGETHER_MIN_GAP = 5;

export function togetherPlan(kitchens: KitchenEta[], together: boolean): TogetherPlan {
  const slowest = kitchens.reduce((m, k) => Math.max(m, k.eta), 0);
  const fastest = kitchens.length ? Math.min(...kitchens.map((k) => k.eta)) : 0;
  const gap = slowest - fastest;
  const sync = together && kitchens.length > 1;
  return {
    arriveIn: sync ? slowest : fastest,
    gap,
    offer: kitchens.length > 1 && gap >= TOGETHER_MIN_GAP,
    items: kitchens.map((k) => ({ id: k.id, name: k.name, eta: k.eta, arriveIn: sync ? slowest : k.eta, holdMin: sync ? slowest - k.eta : 0 })),
  };
}

/** "Ready in 20 min" for a dish, plus the wait when Saath Saath holds it back. */
export function itemTimeLabel(eta: number, plan: TogetherPlan | null, id: string): string {
  const it = plan?.items.find((x) => x.id === id);
  if (it && it.holdMin > 0) return `Arrives in ~${it.arriveIn} min with the rest (kitchen starts in ${it.holdMin} min)`;
  return `Arrives in ~${eta} min`;
}
