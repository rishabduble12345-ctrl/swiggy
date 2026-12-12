// Vibe Switch: one tap on Discover sets a whole way of eating (Gourmet, Eat healthy, Jain, Vegan and more). Each mode is a
// plain rule over the bundled catalogue, so it filters restaurants and picks the matching dishes with no model and no network.
// Dishes carry only a name, price and veg flag, so the diet modes read the dish name. They are guides, not allergen
// or religious certification, and the screen says to confirm with the kitchen.
import type { Dish, Restaurant } from '../data/types';

export type ModeId = 'gourmet' | 'healthy' | 'jain' | 'vegan' | 'protein' | 'budget' | 'sweet' | 'comfort';
export type Mode = {
  id: ModeId;
  name: string;
  emoji: string;
  blurb: string;
  /** Said on the banner once the mode is on. */
  note: string;
  /** Whether a dish belongs to this mode at this restaurant. */
  dish: (d: Dish, r: Restaurant) => boolean;
  /** Restaurants this mode never shows, whatever dishes they have. */
  restaurant?: (r: Restaurant) => boolean;
};

export const VIBE_NAME = 'Vibe Switch';
export const VIBE_TAGLINE = 'Pick your mood of eating. We set the filters.';

const has = (name: string, re: RegExp) => re.test(name.toLowerCase());
const veg = (d: Dish) => d.veg === 'veg';
const MILK = /paneer|cheese|butter|raita|ghee|malai|makhani|cream|sundae|gulab|rasmalai|tiramisu|cheesecake|pastry|muffin|brownie|shake|chai|coffee|cappuccino|naan|kadhi|margherita|pizza|lasagna|alfredo|mughlai|korma|mayo|club|bhature|lassi|dahi/;
const ROOT = /aloo|onion|garlic|mushroom|potato|pav bhaji|vada pav|masala dosa|bhel|pani puri|samosa|undhiyu|manchurian|noodles|fried rice|momos|spring roll|schezwan|hakka|chilli/;

export const MODES: Mode[] = [
  {
    id: 'gourmet', name: 'Gourmet', emoji: '🍷', blurb: 'The fancy end of campus',
    note: 'Higher-end kitchens (₹500+ for two, rated 4.0 or more) and their signature dishes.',
    restaurant: (r) => r.costForTwo >= 500 && r.rating >= 4,
    dish: (d) => d.price >= 220 || Boolean(d.bestseller),
  },
  {
    id: 'healthy', name: 'Eat healthy', emoji: '🥗', blurb: 'Light, grilled, steamed',
    note: 'Salads, bowls, grilled and steamed dishes. Fried, creamy and sugary food is left out.',
    dish: (d, r) => !has(d.name, /fried|fries|cheese|butter|makhani|mayo|sundae|cream|brownie|cake|pizza|burger|bhature|nuggets|kathi|frankie|roll|pastry|muffin|shake|cola|biryani|naan|bread|sizzler|korma/)
      && (has(d.name, /salad|quinoa|sprout|bowl|grilled|tandoori|tikka|shashlik|idli|sambar|dhokla|khandvi|soup|thukpa|juice|fruit|avocado|uttapam|kadhi|mini thali|dal(?! makhani)|pongal|wrap|lime|iced tea/) || r.cuisines.some((c) => c === 'Healthy' || c === 'Salads')),
  },
  {
    id: 'jain', name: 'Jain', emoji: '🙏', blurb: 'No onion, garlic or roots',
    note: 'Vegetarian dishes with no onion, garlic or root vegetables in the name or make. Always ask the kitchen to confirm.',
    dish: (d) => veg(d) && !has(d.name, ROOT) && has(d.name, /dhokla|khandvi|gujarati|thali|kadhi|dosa|idli|medu vada|pongal|uttapam|fruit|juice|sprout|soda|shake|ice cream|gulab|rasmalai|cheese toast|chai|coffee|raita|jeera rice|iced tea|sundae|salad|quinoa/),
  },
  {
    id: 'vegan', name: 'Vegan', emoji: '🌱', blurb: 'Plant-based picks',
    note: 'Vegetarian dishes with no paneer, cheese, butter, cream or milk in the name. Ask the kitchen about ghee and butter.',
    dish: (d) => veg(d) && !has(d.name, MILK),
  },
  {
    id: 'protein', name: 'High protein', emoji: '💪', blurb: 'Gym-bag friendly',
    note: 'Eggs, chicken, paneer, kebabs, sprouts and dal. Deep-fried and bready dishes are left out.',
    dish: (d) => has(d.name, /egg|chicken|mutton|paneer|kebab|tikka|sprout|quinoa|dal|fish|seekh|tandoori|steak|shashlik/) && !has(d.name, /nuggets|burger|pizza|roll|frankie|momos|manchurian|chilli|sizzler|noodles|fries|chips|bhature/),
  },
  {
    id: 'budget', name: 'Budget bite', emoji: '🪙', blurb: 'Full tummy, light pocket',
    note: 'Dishes at ₹120 or less, cheapest first.',
    dish: (d) => d.price <= 120,
  },
  {
    id: 'sweet', name: 'Sweet tooth', emoji: '🍰', blurb: 'Dessert, shakes and more',
    note: 'Desserts, shakes and bakery treats.',
    dish: (d, r) => has(d.name, /gulab|rasmalai|ice cream|sundae|brownie|cheesecake|pastry|tiramisu|muffin|shake|fruit|waffle|cake/) || (r.cuisines.some((c) => c === 'Desserts' || c === 'Bakery') && d.price <= 250),
  },
  {
    id: 'comfort', name: 'Comfort food', emoji: '🍲', blurb: 'Ghar jaisa, hug in a bowl',
    note: 'Biryani, dal, thali, khichdi-style plates and chai. The food that feels like home.',
    dish: (d) => has(d.name, /biryani|dal|kadhi|thali|pav bhaji|chole|butter chicken|paneer butter|idli|pongal|jeera rice|korma|chai|raita|curd|uttapam|khichdi/),
  },
];

export const modeById = (id: string | null | undefined): Mode | null => MODES.find((m) => m.id === id) ?? null;

/** The dishes of these restaurants that fit a mode, best restaurant first, then the dish people order most. */
export function modeDishes(mode: Mode, restaurants: Restaurant[], dishes: Dish[]): { dish: Dish; r: Restaurant }[] {
  const byId = new Map(restaurants.map((r) => [r.id, r]));
  const out: { dish: Dish; r: Restaurant }[] = [];
  for (const d of dishes) {
    const r = byId.get(d.restaurantId);
    if (!r || (mode.restaurant && !mode.restaurant(r)) || !mode.dish(d, r)) continue;
    out.push({ dish: d, r });
  }
  return out.sort((a, b) => (mode.id === 'budget' ? a.dish.price - b.dish.price : b.r.rating - a.r.rating || Number(!!b.dish.bestseller) - Number(!!a.dish.bestseller) || a.dish.price - b.dish.price));
}

/** Restaurants that can serve at least one dish for the mode. */
export function modeRestaurants(mode: Mode, restaurants: Restaurant[], dishes: Dish[]): Restaurant[] {
  const ok = new Set(modeDishes(mode, restaurants, dishes).map((x) => x.r.id));
  return restaurants.filter((r) => ok.has(r.id));
}
