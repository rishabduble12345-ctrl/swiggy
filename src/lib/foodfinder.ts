// Snap & Eat: from a food name or photo to the restaurants on campus serving it, best deal first.
import { DISHES, listRestaurantsFor } from '../data/repository';
import type { Dish, Restaurant } from '../data/types';
import { DEFAULT_DEALS, rankDeals, type Deal, type DealSettings } from './deals';

export type FoodTerm = { id: string; label: string; re: RegExp };

export const FOODS: FoodTerm[] = [
  { id: 'biryani', label: 'Biryani', re: /biryani|dum/ },
  { id: 'pizza', label: 'Pizza', re: /pizza|margherita|pepperoni|farmhouse/ },
  { id: 'burger', label: 'Burger', re: /burger|patty/ },
  { id: 'dosa', label: 'Dosa', re: /dosa|uttapam/ },
  { id: 'idli-vada', label: 'Idli & vada', re: /idli|vada|pongal/ },
  { id: 'paneer', label: 'Paneer', re: /paneer/ },
  { id: 'butter-chicken', label: 'Butter chicken', re: /butter chicken|korma|chettinad|masala/ },
  { id: 'tikka-kebab', label: 'Tikka & kebab', re: /tikka|kebab|seekh/ },
  { id: 'momos', label: 'Momos', re: /momo|thukpa/ },
  { id: 'noodles', label: 'Noodles & fried rice', re: /noodle|hakka|fried rice|manchurian|schezwan|chilli/ },
  { id: 'rolls', label: 'Rolls & wraps', re: /\brolls?\b|wrap|kathi/ },
  { id: 'sandwich', label: 'Sandwich & toast', re: /sandwich|toast/ },
  { id: 'pasta', label: 'Pasta', re: /pasta|alfredo|arrabbiata|lasagna/ },
  { id: 'salad-bowl', label: 'Salad & bowls', re: /salad|bowl|quinoa|sprout/ },
  { id: 'thali', label: 'Thali', re: /thali|kadhi|undhiyu|dhokla|khandvi/ },
  { id: 'chaat', label: 'Chaat & street food', re: /pani|puri|pav|chole|bhature|samosa/ },
  { id: 'fries-snacks', label: 'Fries & snacks', re: /fries|nuggets|chips/ },
  { id: 'cake-dessert', label: 'Cake & desserts', re: /cake|pastry|brownie|muffin|gulab|jamun|tiramisu|sundae|ice cream/ },
  { id: 'shake-juice', label: 'Shakes & juices', re: /shake|juice|soda|lime|mango|watermelon/ },
  { id: 'coffee-chai', label: 'Coffee & chai', re: /coffee|cappuccino|chai|tea/ },
  { id: 'egg-mutton', label: 'Egg & mutton', re: /egg|mutton/ },
  { id: 'chicken', label: 'Chicken', re: /chicken/ },
  { id: 'soup-steak', label: 'Soup, steak & sizzlers', re: /soup|steak|sizzler|fish/ },
];
export const FOOD_EMOJI: Record<string, string> = {
  biryani: '🍛', pizza: '🍕', burger: '🍔', dosa: '🫓', 'idli-vada': '🍘', paneer: '🧀', 'butter-chicken': '🍗', 'tikka-kebab': '🍢',
  momos: '🥟', noodles: '🍜', rolls: '🌯', sandwich: '🥪', pasta: '🍝', 'salad-bowl': '🥗', thali: '🍱', chaat: '🧆',
  'fries-snacks': '🍟', 'cake-dessert': '🍰', 'shake-juice': '🥤', 'coffee-chai': '☕', 'egg-mutton': '🍳', chicken: '🍗', 'soup-steak': '🥩',
};
export const emojiFor = (id: string) => FOOD_EMOJI[id] ?? '🍽️';
export const FOOD_IDS = FOODS.map((f) => f.id);

const byId = new Map(FOODS.map((f) => [f.id, f]));

/** Food ids named in free text, such as a file name or a model's description. */
export function termsFromText(text: string): string[] {
  const t = text.toLowerCase().replace(/[_\-.]+/g, ' ');
  return FOODS.filter((f) => f.id !== 'chicken' && f.re.test(t)).map((f) => f.id);
}

/** Keeps only ids we know, once each, at most three. */
export function sanitizeFoodIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  return Array.from(new Set(input.filter((x): x is string => typeof x === 'string' && byId.has(x)))).slice(0, 3);
}

export type FoodMatch = { r: Restaurant; dishes: Dish[]; deal: Deal };

export function findFood(ids: string[], campusId: string, settings: DealSettings = DEFAULT_DEALS): FoodMatch[] {
  const terms = ids.map((i) => byId.get(i)).filter((x): x is FoodTerm => !!x);
  if (!terms.length) return [];
  const scope = new Map(listRestaurantsFor(campusId).map((r) => [r.id, r]));
  const dishesBy = new Map<string, Dish[]>();
  for (const d of DISHES) {
    if (!scope.has(d.restaurantId)) continue;
    if (terms.some((t) => t.re.test(d.name.toLowerCase()))) dishesBy.set(d.restaurantId, [...(dishesBy.get(d.restaurantId) ?? []), d]);
  }
  const rs = [...dishesBy.keys()].map((id) => scope.get(id)!);
  return rankDeals(rs, { ...settings, on: true, ratingMin: 0, ratingMax: 5, couponMin: 0, couponMax: 10_000, discountMin: 0, discountMax: 100 })
    .map(({ r, deal }) => ({
      r, deal,
      dishes: [...dishesBy.get(r.id)!].sort((a, b) => Number(!!b.bestseller) - Number(!!a.bestseller) || a.price - b.price).slice(0, 3),
    }));
}
