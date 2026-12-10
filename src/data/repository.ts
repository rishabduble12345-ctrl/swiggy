// The only module pages and the server read catalogue data through.
// Today it returns the bundled campus dataset plus the generated seed (fictional, illustrative).
// A live source can later replace these functions without changing any page.
// No external API is called from here.
import { CAMPUS as CAMPUS_INFO, DISHES as CAMPUS_DISHES, RESTAURANTS as CAMPUS_RESTAURANTS, type RawRestaurant } from './campus';
import { SEED_DISHES, SEED_RESTAURANTS } from './seed.generated';
import type { Dish, PriceBand, Restaurant } from './types';

export * from './types';
export { PRODUCTS, PRICE_CHECK, HELP_ISSUES, RULES } from './campus';
export const CAMPUS = CAMPUS_INFO;

const COST_BY_BAND: Record<PriceBand, number> = { 1: 200, 2: 400, 3: 700 };
const fromCampus = (r: RawRestaurant): Restaurant => ({
  ...r,
  cuisines: r.cuisine.split(',').map((c) => c.trim()),
  costForTwo: COST_BY_BAND[r.priceBand],
  orderCount: Math.round(r.ratingCount * 2.2),
});

export const RESTAURANTS: Restaurant[] = [...CAMPUS_RESTAURANTS.map(fromCampus), ...SEED_RESTAURANTS];
export const DISHES: Dish[] = [...CAMPUS_DISHES, ...SEED_DISHES];

export function listRestaurants(): Restaurant[] {
  return RESTAURANTS;
}

export function getRestaurant(id: string): Restaurant | undefined {
  return RESTAURANTS.find((r) => r.id === id);
}

export function listDishes(restaurantId: string): Dish[] {
  return DISHES.filter((d) => d.restaurantId === restaurantId);
}
