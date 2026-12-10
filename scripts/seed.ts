// Generates src/data/seed.generated.ts: 64 fictional restaurants and their dishes.
// Deterministic: the same seed always produces the same file. Run with `npm run seed`.
// Names are invented from generic word lists. They are not real businesses.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Dish, PriceBand, Restaurant, Veg } from '../src/data/types';
import { RESTAURANTS as CAMPUS_RESTAURANTS } from '../src/data/campus';
import { CAMPUSES } from '../src/data/content';

const SEED = 20261205;
const RESTAURANT_COUNT = 64;
const COST_BY_BAND: Record<PriceBand, number> = { 1: 200, 2: 400, 3: 700 };
const PRICE_MULT: Record<PriceBand, number> = { 1: 0.8, 2: 1, 3: 1.35 };

type Template = [name: string, price: number, veg: Veg];
const FAMILIES: { cuisine: string; dishes: Template[] }[] = [
  { cuisine: 'North Indian', dishes: [['Paneer Butter Masala', 240, 'veg'], ['Dal Makhani', 200, 'veg'], ['Chole Bhature', 160, 'veg'], ['Butter Chicken', 280, 'nonveg'], ['Kadai Paneer', 230, 'veg'], ['Chicken Tikka Masala', 280, 'nonveg'], ['Garlic Naan', 60, 'veg'], ['Jeera Rice', 120, 'veg']] },
  { cuisine: 'South Indian', dishes: [['Masala Dosa', 110, 'veg'], ['Idli Sambar', 90, 'veg'], ['Medu Vada', 80, 'veg'], ['Uttapam', 120, 'veg'], ['Chicken Chettinad', 260, 'nonveg'], ['Filter Coffee', 40, 'veg'], ['Pongal', 100, 'veg']] },
  { cuisine: 'Biryani, Mughlai', dishes: [['Veg Biryani', 199, 'veg'], ['Chicken Dum Biryani', 249, 'nonveg'], ['Mutton Biryani', 329, 'nonveg'], ['Egg Biryani', 199, 'nonveg'], ['Mughlai Paneer', 240, 'veg'], ['Chicken Korma', 260, 'nonveg'], ['Raita', 50, 'veg']] },
  { cuisine: 'Chinese, Asian', dishes: [['Veg Fried Rice', 150, 'veg'], ['Chilli Chicken', 220, 'nonveg'], ['Hakka Noodles', 140, 'veg'], ['Manchurian', 170, 'veg'], ['Schezwan Noodles', 160, 'veg'], ['Chicken Momos', 140, 'nonveg'], ['Veg Spring Rolls', 130, 'veg']] },
  { cuisine: 'Pizza, Italian', dishes: [['Margherita', 249, 'veg'], ['Farmhouse Pizza', 329, 'veg'], ['Pepperoni Pizza', 349, 'nonveg'], ['Pasta Alfredo', 260, 'veg'], ['Garlic Bread', 120, 'veg'], ['Chicken Arrabbiata', 300, 'nonveg'], ['Tiramisu', 180, 'veg']] },
  { cuisine: 'Burgers, Fast food', dishes: [['Veg Burger', 99, 'veg'], ['Chicken Burger', 149, 'nonveg'], ['Peri Peri Fries', 110, 'veg'], ['Cheese Wrap', 139, 'veg'], ['Chicken Nuggets', 169, 'nonveg'], ['Cold Coffee', 120, 'veg'], ['Double Patty Burger', 229, 'nonveg']] },
  { cuisine: 'Sandwiches, Cafe', dishes: [['Grilled Veg Sandwich', 120, 'veg'], ['Club Sandwich', 180, 'nonveg'], ['Cheese Toast', 80, 'veg'], ['Caesar Salad', 190, 'nonveg'], ['Veg Wrap', 140, 'veg'], ['Cappuccino', 130, 'veg'], ['Blueberry Muffin', 110, 'veg']] },
  { cuisine: 'Desserts, Bakery', dishes: [['Chocolate Brownie', 120, 'veg'], ['Gulab Jamun', 80, 'veg'], ['Rasmalai', 110, 'veg'], ['Black Forest Pastry', 130, 'veg'], ['Cheesecake Slice', 190, 'veg'], ['Ice Cream Sundae', 150, 'veg'], ['Ice Cream Cup', 60, 'veg']] },
  { cuisine: 'Momos, Tibetan', dishes: [['Veg Momos', 100, 'veg'], ['Chicken Momos', 130, 'nonveg'], ['Paneer Momos', 120, 'veg'], ['Thukpa', 150, 'nonveg'], ['Veg Thukpa', 130, 'veg'], ['Fried Momos', 140, 'nonveg'], ['Chilli Momos', 150, 'veg']] },
  { cuisine: 'Rolls, Kathi', dishes: [['Paneer Kathi Roll', 120, 'veg'], ['Chicken Kathi Roll', 150, 'nonveg'], ['Egg Roll', 90, 'nonveg'], ['Veg Roll', 100, 'veg'], ['Mutton Roll', 190, 'nonveg'], ['Aloo Roll', 80, 'veg']] },
  { cuisine: 'Salads, Healthy', dishes: [['Quinoa Bowl', 240, 'veg'], ['Grilled Chicken Salad', 260, 'nonveg'], ['Sprout Salad', 120, 'veg'], ['Fruit Bowl', 110, 'veg'], ['Paneer Tikka Bowl', 230, 'veg'], ['Avocado Toast', 200, 'veg']] },
  { cuisine: 'Thali, Gujarati', dishes: [['Gujarati Thali', 180, 'veg'], ['Mini Thali', 120, 'veg'], ['Dhokla', 80, 'veg'], ['Khandvi', 90, 'veg'], ['Undhiyu', 160, 'veg'], ['Kadhi Rice', 110, 'veg']] },
  { cuisine: 'Continental', dishes: [['Grilled Chicken Steak', 340, 'nonveg'], ['Veg Lasagna', 280, 'veg'], ['Mushroom Soup', 140, 'veg'], ['Fish and Chips', 320, 'nonveg'], ['Garlic Mushroom', 220, 'veg'], ['Chicken Sizzler', 330, 'nonveg']] },
  { cuisine: 'Beverages, Juice', dishes: [['Mango Shake', 120, 'veg'], ['Fresh Lime Soda', 80, 'veg'], ['Masala Chai', 30, 'veg'], ['Watermelon Juice', 90, 'veg'], ['Cold Coffee Shake', 140, 'veg'], ['Iced Tea', 90, 'veg']] },
  { cuisine: 'BBQ, Kebabs', dishes: [['Chicken Tikka', 260, 'nonveg'], ['Seekh Kebab', 240, 'nonveg'], ['Paneer Tikka', 230, 'veg'], ['Tandoori Chicken Half', 280, 'nonveg'], ['Malai Kebab', 270, 'nonveg'], ['Veg Shashlik', 220, 'veg'], ['Mutton Seekh', 320, 'nonveg']] },
  { cuisine: 'Snacks, Chaat', dishes: [['Pani Puri', 60, 'veg'], ['Samosa Chaat', 80, 'veg'], ['Bhel Puri', 70, 'veg'], ['Aloo Tikki', 90, 'veg'], ['Vada Pav', 40, 'veg'], ['Pav Bhaji', 140, 'veg'], ['Chicken Frankie', 130, 'nonveg']] },
];
const OFFERS = ['Group of 3+ saves 10%', 'Flat ₹50 off over ₹400', 'Free delivery over ₹500', 'Buy 1 get 1 on drinks', '10% off on 5+ items', 'Free dessert on group orders', 'Chai at ₹20', 'Free garlic bread on group orders'];
const PALETTE: [string, string][] = [['#F59F00', '#E8590C'], ['#94D82D', '#2B8A3E'], ['#FCC419', '#A0522D'], ['#F76707', '#862E9C'], ['#A97C50', '#5D4037'], ['#E03131', '#862E2E'], ['#15AABF', '#1864AB'], ['#FF8787', '#C2255C'], ['#63E6BE', '#087F5B'], ['#B197FC', '#5F3DC4'], ['#FFD43B', '#E67700'], ['#74C0FC', '#1971C2']];
const PREFIXES = ['Spice Route', 'Ember Lane', 'Blue Door', 'Maple Hill', 'Sunrise Corner', 'Old Town', 'Urban Tadka', 'Pepper Street', 'Golden Fork', 'Little Harbor', 'Rooftop', 'Clay Oven', 'Stone Hearth', 'Night Market', 'Canal Side', 'Green Plate', 'Smoky Pit', 'Lotus', 'Hilltop', 'Crispy Corner', 'Tiffin Ride', 'Bistro Nine', 'Wok Theory', 'Dough Dune', 'Cinnamon Lane', 'Frost Cup', 'Paper Lantern', 'Coastal Crate', 'Kettle Co', 'Monsoon Table', 'Saffron Hub', 'Basil Street', 'Mango Grove', 'Chutney Club', 'Tandoor Tales', 'Samosa Stand', 'Velvet Cup', 'Brick Lane', 'Foothill', 'Sweet Canteen', 'Harvest Bowl', 'Ginger Street', 'Rustic Oak', 'Lantern Bay'];
const SUFFIXES = ['Kitchen', 'Express', 'Junction', 'House', 'Co.'];

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(SEED);
const pick = <T,>(xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const shuffle = <T,>(xs: T[]): T[] => {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
};
const slug = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const round5 = (n: number) => Math.max(20, Math.round(n / 5) * 5);

const taken = new Set(CAMPUS_RESTAURANTS.map((r) => r.name));
const names = shuffle(PREFIXES.flatMap((p) => SUFFIXES.map((s) => `${p} ${s}`))).filter((n) => !taken.has(n)).slice(0, RESTAURANT_COUNT);
if (names.length < RESTAURANT_COUNT) throw new Error('Not enough unique names');

const restaurants: Restaurant[] = [];
const dishes: Dish[] = [];

names.forEach((name, i) => {
  const family = FAMILIES[i % FAMILIES.length];
  const id = slug(name);
  const priceBand = pick<PriceBand>([1, 2, 2, 3]);
  const hasVeg = rand() < 0.85;
  const rating = Math.min(4.8, Math.max(3.2, Math.round((3.4 + rand() * 1.4) * 10) / 10));
  const restaurant: Restaurant = {
    id, name,
    cuisine: family.cuisine,
    cuisines: family.cuisine.split(',').map((c) => c.trim()),
    rating,
    ratingCount: 40 + Math.floor(rand() * 2400),
    etaMinutes: 12 + Math.floor(rand() * 38),
    priceBand,
    costForTwo: COST_BY_BAND[priceBand],
    orderCount: 100 + Math.floor(rand() * 5000),
    veg: hasVeg,
    campusPick: rand() < 0.25,
    colors: PALETTE[i % PALETTE.length],
    offer: pick(OFFERS),
    campusIds: CAMPUSES.map((c) => c.id).filter((c) => c !== (rand() < 0.3 ? pick(CAMPUSES.slice(1)).id : '')),
  };
  restaurants.push(restaurant);

  // Dishes: 6 or 7 from the family. Restaurants without veg options use non-veg items when there are enough.
  let pool = hasVeg ? family.dishes : family.dishes.filter(([, , v]) => v === 'nonveg');
  if (pool.length < 4) pool = family.dishes;
  const chosen = shuffle(pool).slice(0, 6 + (rand() < 0.5 ? 1 : 0));
  chosen.forEach(([dishName, base, veg], k) => {
    dishes.push({
      id: `${id}-${slug(dishName)}`,
      name: dishName,
      price: round5(base * PRICE_MULT[priceBand] * (0.95 + rand() * 0.1)),
      veg,
      restaurantId: id,
      ...(k === 0 ? { bestseller: true } : {}),
    });
  });
});

const header = '// GENERATED by scripts/seed.ts. Do not edit by hand. Run `npm run seed` to regenerate.\n// Fictional restaurants and dishes for illustration only.\nimport type { Dish, Restaurant } from \'./types\';\n';
const body =
  `\nexport const SEED_RESTAURANTS: Restaurant[] = [\n${restaurants.map((r) => `  ${JSON.stringify(r)},`).join('\n')}\n];\n` +
  `\nexport const SEED_DISHES: Dish[] = [\n${dishes.map((d) => `  ${JSON.stringify(d)},`).join('\n')}\n];\n`;

const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'seed.generated.ts');
writeFileSync(out, header + body);
console.log(`seed: ${restaurants.length} restaurants, ${dishes.length} dishes written to src/data/seed.generated.ts`);
