// Picks a real food photo for each restaurant, dish, category, café, banner and occasion.
// Photos are local files in public/images/photos/, fetched once by scripts/fetch-photos.mjs from
// freely licensed Wikimedia Commons pictures. docs/photo-credits.json records the author and licence
// of each one, and the Photo credits page shows them. Anything without a matching photo keeps its
// drawn illustration.
import credits from '../../docs/photo-credits.json';

export type PhotoCredit = { title: string; author: string; license: string; licenseUrl: string; source: string };
export const PHOTO_CREDITS = credits as Record<string, PhotoCredit>;
const AVAILABLE = new Set(Object.keys(PHOTO_CREDITS));

export const photoPath = (key: string) => `/images/photos/${key}.jpg`;

/** First rule that matches the dish name wins, so specific words come before general ones. */
const DISH_RULES: Array<[RegExp, string]> = [
  [/biryani/, 'biryani'],
  [/pizza|margherita|pepperoni|farmhouse/, 'pizza'],
  [/burger|patty/, 'burger'],
  [/dosa/, 'dosa'],
  [/idli|pongal/, 'idli'],
  [/vada/, 'vada'],
  [/uttapam/, 'uttapam'],
  [/pani|puri|chaat|bhel/, 'pani-puri'],
  [/pav|bhaji/, 'pav-bhaji'],
  [/chole|bhature/, 'chole-bhature'],
  [/samosa/, 'samosa'],
  [/paneer/, 'paneer'],
  [/butter chicken|makhani/, 'butter-chicken'],
  [/tikka/, 'chicken-tikka'],
  [/seekh|kebab|kabab/, 'kebab'],
  [/mutton|korma|chettinad/, 'mutton-curry'],
  [/egg/, 'egg-curry'],
  [/dal|kadhi|jeera/, 'dal'],
  [/momo/, 'momos'],
  [/thukpa/, 'thukpa'],
  [/soup/, 'soup'],
  [/manchurian|chilli/, 'manchurian'],
  [/noodle|hakka|schezwan/, 'noodles'],
  [/rice/, 'fried-rice'],
  [/roll|kathi/, 'roll'],
  [/wrap/, 'wrap'],
  [/sandwich|club/, 'sandwich'],
  [/garlic|toast|bread/, 'garlic-bread'],
  [/fries|chips/, 'fries'],
  [/nugget/, 'nuggets'],
  [/salad|sprout|avocado/, 'salad'],
  [/bowl|quinoa/, 'bowl'],
  [/thali|undhiyu/, 'thali'],
  [/dhokla|khandvi/, 'dhokla'],
  [/lasagna/, 'lasagna'],
  [/pasta|alfredo|arrabbiata/, 'pasta'],
  [/steak|sizzler|fish/, 'steak'],
  [/grilled|peri/, 'grilled-chicken'],
  [/coffee|cappuccino/, 'coffee'],
  [/chai|tea/, 'chai'],
  [/shake/, 'milkshake'],
  [/ice cream|sundae/, 'ice-cream'],
  [/brownie/, 'brownie'],
  [/tiramisu/, 'tiramisu'],
  [/cheesecake/, 'cheesecake'],
  [/cake|pastry|forest|chocolate/, 'cake'],
  [/muffin/, 'muffin'],
  [/gulab|jamun/, 'gulab-jamun'],
  [/juice|mango|watermelon|fruit/, 'juice'],
  [/lime|soda/, 'lemonade'],
];

const CUISINE_RULES: Array<[RegExp, string]> = [
  [/biryani/, 'biryani'],
  [/pizza/, 'pizza'],
  [/burger/, 'burger'],
  [/south indian/, 'dosa'],
  [/chinese/, 'noodles'],
  [/bbq|kebab/, 'kebab'],
  [/north indian/, 'butter-chicken'],
  [/sandwich/, 'sandwich'],
  [/dessert|bakery/, 'cake'],
  [/momo/, 'momos'],
  [/roll/, 'roll'],
  [/salad/, 'salad'],
  [/thali/, 'thali'],
  [/continental/, 'pasta'],
  [/chaat/, 'pani-puri'],
  [/juice/, 'juice'],
  [/tea/, 'chai'],
  [/caf/, 'coffee'],
  [/snack|beverage/, 'chai'],
];

const first = (rules: Array<[RegExp, string]>, text: string): string | null => {
  const t = text.toLowerCase();
  for (const [re, key] of rules) if (re.test(t) && AVAILABLE.has(key)) return key;
  return null;
};

export const photoKeyForCuisine = (cuisine: string) => first(CUISINE_RULES, cuisine);

export const photoKeyForDish = (name: string, cuisine: string) => first(DISH_RULES, name) ?? photoKeyForCuisine(cuisine);

const CATEGORY_KEYS: Record<string, string> = {
  'north-indian': 'butter-chicken', 'south-indian': 'dosa', biryani: 'biryani', chinese: 'noodles',
  pizza: 'pizza', burgers: 'burger', desserts: 'cake', 'campus-essentials': 'chai',
};
const OCCASION_KEYS: Record<string, string> = { 'exam-week': 'coffee', birthday: 'cake', 'fest-night': 'pizza', 'group-dinner': 'biryani' };
const BANNER_KEYS: Record<string, string> = { 'group-dinner': 'biryani', 'exam-week': 'coffee', dineout: 'salad' };

export const photoKeyForCategory = (id: string) => (AVAILABLE.has(CATEGORY_KEYS[id]) ? CATEGORY_KEYS[id] : null);
export const photoKeyForOccasion = (id: string) => (AVAILABLE.has(OCCASION_KEYS[id]) ? OCCASION_KEYS[id] : null);
export const photoKeyForBanner = (id: string) => (AVAILABLE.has(BANNER_KEYS[id]) ? BANNER_KEYS[id] : null);
