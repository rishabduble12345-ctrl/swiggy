import { FoodImage } from './FoodImage';
import { DISHES, RESTAURANTS } from '../data/repository';
import { imageUrl } from '../data/images';

const FALLBACK: [string, string] = ['#FC8019', '#E26B0A'];
const SIZE = { sm: 'h-12 w-12', md: 'h-16 w-16' };

/** Small picture of a dish. Decorative: the dish name is always printed next to it. */
export function DishThumb({ dishId, restaurantId, size = 'md' }: { dishId: string; restaurantId?: string; size?: keyof typeof SIZE }) {
  const rid = restaurantId ?? DISHES.find((d) => d.id === dishId)?.restaurantId;
  const colors = RESTAURANTS.find((r) => r.id === rid)?.colors ?? FALLBACK;
  return <FoodImage src={imageUrl('dishes', dishId)} alt="" colors={colors} className={`${SIZE[size]} shrink-0 rounded-xl`} />;
}

/** Small picture of a restaurant. */
export function RestaurantThumb({ restaurantId, size = 'md' }: { restaurantId: string; size?: keyof typeof SIZE }) {
  const colors = RESTAURANTS.find((r) => r.id === restaurantId)?.colors ?? FALLBACK;
  return <FoodImage src={imageUrl('restaurants', restaurantId)} alt="" colors={colors} className={`${SIZE[size]} shrink-0 rounded-xl`} />;
}

/**
 * Orders store item names, not dish ids. This finds the dish by name at the order's restaurant
 * (ignoring any "(Large)" option suffix) and falls back to the restaurant's picture.
 */
export function OrderItemThumb({ name, restaurantId, restaurantName, size = 'sm' }: { name: string; restaurantId?: string; restaurantName?: string; size?: keyof typeof SIZE }) {
  const rid = restaurantId ?? RESTAURANTS.find((r) => r.name === restaurantName)?.id;
  const base = name.replace(/\s*\(.*\)\s*$/, '').trim();
  const dish = DISHES.find((d) => d.restaurantId === rid && d.name === base);
  if (dish) return <DishThumb dishId={dish.id} restaurantId={rid} size={size} />;
  if (rid) return <RestaurantThumb restaurantId={rid} size={size} />;
  return null;
}
