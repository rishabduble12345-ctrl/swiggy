import { listDishes, listRestaurantsFor } from '../../data/repository';
import type { AgentContext } from './types';

export const NOW = new Date(2026, 11, 10, 20, 0).getTime(); // 10 Dec 2026, 8 pm local

export function baseContext(over: Partial<AgentContext> = {}): AgentContext {
  return {
    now: NOW,
    campusId: 'lakeview',
    memberName: 'Asha',
    cart: { restaurantId: null, lines: [], subtotal: 0 },
    orders: [],
    memory: { diet: 'any', budget: null },
    examWeek: false,
    groupId: null,
    memberId: null,
    ...over,
  };
}

/** A real campus restaurant and one of its dishes, so tests follow the data. */
export function sampleRestaurantAndDish() {
  const r = listRestaurantsFor('lakeview')[0];
  const d = listDishes(r.id)[0];
  return { r, d };
}
