// Builds and cleans the context the assistant sees. Nothing here is a secret; the key stays on the server.
import type { AgentContext, AgentOrder } from './types';

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);

/** Cleans a context sent by the page. Anything malformed becomes a safe default. */
export function sanitizeContext(raw: unknown, now: number): AgentContext {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, any>;
  const cart = r.cart ?? {};
  const lines = Array.isArray(cart.lines) ? cart.lines.slice(0, 30) : [];
  const orders: AgentOrder[] = Array.isArray(r.orders)
    ? r.orders.slice(0, 20).map((o: any) => ({
        id: str(o?.id, 20),
        placedAt: num(o?.placedAt),
        etaMinutes: num(o?.etaMinutes, 30),
        windowMinutes: num(o?.windowMinutes, 30),
        total: num(o?.total),
        discount: num(o?.discount),
        deliveryFee: num(o?.deliveryFee),
        restaurantName: str(o?.restaurantName, 80),
        items: Array.isArray(o?.items) ? o.items.slice(0, 30).map((i: any) => ({ name: str(i?.name, 80), qty: num(i?.qty, 1), price: num(i?.price) })) : [],
        arrivedAt: o?.arrivedAt == null ? null : num(o.arrivedAt),
        credited: num(o?.credited),
        creditFiled: Boolean(o?.creditFiled),
      }))
    : [];
  return {
    now,
    campusId: str(r.campusId, 40) || 'lakeview',
    memberName: str(r.memberName, 40),
    cart: {
      restaurantId: typeof cart.restaurantId === 'string' ? cart.restaurantId.slice(0, 80) : null,
      lines: lines.map((l: any) => ({ dishId: str(l?.dishId, 80), name: str(l?.name, 80), qty: num(l?.qty, 1), price: num(l?.price) })),
      subtotal: num(cart.subtotal),
    },
    orders,
    memory: {
      diet: r.memory?.diet === 'veg' ? 'veg' : 'any',
      budget: typeof r.memory?.budget === 'number' ? r.memory.budget : null,
    },
    examWeek: Boolean(r.examWeek),
    passMember: Boolean(r.passMember),
    groupId: typeof r.groupId === 'string' ? r.groupId.slice(0, 40) : null,
    memberId: typeof r.memberId === 'string' ? r.memberId.slice(0, 40) : null,
  };
}
