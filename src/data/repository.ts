// The only module pages and the server read catalogue data through.
// Today it returns the bundled campus dataset (fictional, illustrative).
// A live source can later replace the bodies of these functions without
// changing any page. No external API is called from here.
import { DISHES, RESTAURANTS, type Dish, type Restaurant } from './campus';

export * from './campus';

export function listRestaurants(): Restaurant[] {
  return RESTAURANTS;
}

export function getRestaurant(id: string): Restaurant | undefined {
  return RESTAURANTS.find((r) => r.id === id);
}

export function listDishes(restaurantId: string): Dish[] {
  return DISHES.filter((d) => d.restaurantId === restaurantId);
}
