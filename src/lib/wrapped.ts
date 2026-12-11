// Swaad Wrap: a personal recap of what a student ordered, worked out on their own device from their order history.
import type { Order } from '../store';
import { FOODS, emojiFor, termsFromText } from './foodfinder';
import { DISHES, RESTAURANTS } from '../data/repository';

export const WRAP_NAME = 'Swaad Wrap';

export type Period = 'month' | 'all';
export type Wrap = {
  empty: boolean;
  label: string;
  orders: number;
  spend: number;
  saved: number;
  credits: number;
  avgOrder: number;
  biggest: number;
  restaurants: number;
  topRestaurant: { name: string; orders: number } | null;
  topDish: { name: string; qty: number } | null;
  topFood: { id: string; label: string; emoji: string } | null;
  peak: { label: string; emoji: string; hour: number } | null;
  favDay: string | null;
  lateNight: number;
  daysBetween: number | null;
  persona: { title: string; emoji: string; line: string };
};

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Dates are shown in India time, whatever the device clock says.
const IST = 5.5 * 3600_000;
const ist = (t: number) => new Date(t + IST);

export function peakOf(hour: number): { label: string; emoji: string } {
  if (hour >= 23 || hour < 4) return { label: 'Night owl', emoji: '🦉' };
  if (hour < 10) return { label: 'Early bird', emoji: '🌅' };
  if (hour < 15) return { label: 'Lunch-rush regular', emoji: '☀️' };
  if (hour < 19) return { label: 'Chai-time snacker', emoji: '☕' };
  return { label: 'Dinner devotee', emoji: '🌙' };
}

const PERSONA: Record<string, { title: string; emoji: string; line: string }> = {
  biryani: { title: 'Biryani Baron', emoji: '👑', line: 'Rice is your love language.' },
  'coffee-chai': { title: 'Chai Philosopher', emoji: '☕', line: 'Big thoughts, small cups.' },
  pizza: { title: 'Pizza Prophet', emoji: '🍕', line: 'You saw the cheese pull coming.' },
  momos: { title: 'Momo Monarch', emoji: '🥟', line: 'Steamed, fried, whatever. You rule.' },
  'cake-dessert': { title: 'Sugar Rush Royale', emoji: '🍰', line: 'Dessert first, no regrets.' },
  dosa: { title: 'South Side Soul', emoji: '🫓', line: 'Crispy edges, happy heart.' },
  'idli-vada': { title: 'South Side Soul', emoji: '🍘', line: 'Soft idlis and strong opinions.' },
  rolls: { title: 'Roll Rebel', emoji: '🌯', line: 'Anything is better wrapped.' },
  burger: { title: 'Burger Boss', emoji: '🍔', line: 'Stacked high, no apologies.' },
  chaat: { title: 'Chaat Champion', emoji: '🧆', line: 'Tangy, crunchy, always right.' },
  'tikka-kebab': { title: 'Kebab Commander', emoji: '🍢', line: 'You live for the smoky bit.' },
  noodles: { title: 'Noodle Ninja', emoji: '🍜', line: 'Slurp first, ask later.' },
  sandwich: { title: 'Sandwich Sage', emoji: '🥪', line: 'Two slices, endless wisdom.' },
};

function buildPersona(topFoodId: string | null, lateShare: number, loyalty: number, restaurants: number, orders: number) {
  if (orders >= 4 && lateShare >= 0.4) return { title: 'Midnight Munchkin', emoji: '🌙', line: 'Your best ideas arrive after 11 pm.' };
  if (topFoodId && PERSONA[topFoodId]) return PERSONA[topFoodId];
  if (orders >= 4 && loyalty >= 0.6) return { title: 'Loyal Legend', emoji: '💛', line: 'You found your spot and stuck with it.' };
  if (restaurants >= 5) return { title: 'Campus Explorer', emoji: '🧭', line: 'New menu, new adventure, every time.' };
  return { title: 'Rising Foodie', emoji: '🌱', line: 'Your food story is just getting started.' };
}

const titleCount = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];

export function computeWrap(all: Order[], period: Period, now = Date.now()): Wrap {
  const n = ist(now);
  const orders = all.filter((o) => {
    if (period === 'all') return true;
    const d = ist(o.placedAt);
    return d.getUTCFullYear() === n.getUTCFullYear() && d.getUTCMonth() === n.getUTCMonth();
  });
  const label = period === 'month' ? `${MONTHS[n.getUTCMonth()]} ${n.getUTCFullYear()}` : 'All time';
  const base = { label, orders: orders.length };
  if (!orders.length) {
    return { ...base, empty: true, spend: 0, saved: 0, credits: 0, avgOrder: 0, biggest: 0, restaurants: 0, topRestaurant: null, topDish: null, topFood: null, peak: null, favDay: null, lateNight: 0, daysBetween: null, persona: buildPersona(null, 0, 0, 0, 0) };
  }
  const spend = orders.reduce((s, o) => s + o.total, 0);
  const rest = new Map<string, number>(), dish = new Map<string, number>(), food = new Map<string, number>(), hours = new Map<string, number>(), days = new Map<string, number>();
  let late = 0;
  for (const o of orders) {
    rest.set(o.restaurantName, (rest.get(o.restaurantName) ?? 0) + 1);
    const d = ist(o.placedAt), h = d.getUTCHours();
    hours.set(String(h), (hours.get(String(h)) ?? 0) + 1);
    days.set(DAYS[d.getUTCDay()], (days.get(DAYS[d.getUTCDay()]) ?? 0) + 1);
    if (h >= 23 || h < 4) late += 1;
    for (const it of o.items) {
      dish.set(it.name, (dish.get(it.name) ?? 0) + it.qty);
      for (const t of termsFromText(it.name)) food.set(t, (food.get(t) ?? 0) + it.qty);
    }
  }
  const tr = titleCount(rest), td = titleCount(dish), tf = food.size ? titleCount(food) : null, th = titleCount(hours), tday = titleCount(days);
  const times = orders.map((o) => o.placedAt).sort((a, b) => a - b);
  const topFoodId = tf?.[0] ?? null;
  const peak = peakOf(Number(th[0]));
  return {
    ...base, empty: false, spend, saved: orders.reduce((s, o) => s + o.discount, 0), credits: orders.reduce((s, o) => s + o.credited, 0),
    avgOrder: Math.round(spend / orders.length), biggest: Math.max(...orders.map((o) => o.total)), restaurants: rest.size,
    topRestaurant: { name: tr[0], orders: tr[1] }, topDish: { name: td[0], qty: td[1] },
    topFood: topFoodId ? { id: topFoodId, label: FOODS.find((f) => f.id === topFoodId)?.label ?? topFoodId, emoji: emojiFor(topFoodId) } : null,
    peak: { ...peak, hour: Number(th[0]) }, favDay: tday[0], lateNight: late,
    daysBetween: orders.length > 1 ? Math.max(1, Math.round((times[times.length - 1] - times[0]) / 86400000 / (orders.length - 1))) : null,
    persona: buildPersona(topFoodId, late / orders.length, tr[1] / orders.length, rest.size, orders.length),
  };
}

/** A believable example, so a student with no orders yet can still see how the recap looks. Clearly labelled in the UI. */
export function sampleOrders(now = Date.now()): Order[] {
  const rs = RESTAURANTS.slice(0, 5);
  const out: Order[] = [];
  for (let i = 0; i < 12; i++) {
    const r = rs[i % 3 === 0 ? 0 : i % rs.length];
    const ds = DISHES.filter((d) => d.restaurantId === r.id).slice(0, 3);
    const items = ds.slice(0, 1 + (i % 2)).map((d) => ({ name: d.name, qty: 1 + (i % 2), price: d.price }));
    const total = items.reduce((s, x) => s + x.qty * x.price, 0) + 25;
    const t = new Date(now); t.setUTCDate(1 + i * 2 > 28 ? 28 : 1 + i * 2); t.setUTCHours(i % 4 === 0 ? 17 : 14 + (i % 6), 10, 0, 0); // 14:10 to 19:10 UTC is late evening in India
    out.push({ id: `S${i}`, placedAt: Math.min(t.getTime(), now), etaMinutes: 30, windowMinutes: 30, total, discount: i % 3 ? 40 : 0, deliveryFee: 25, restaurantName: r.name, items, arrivedAt: null, credited: i === 5 ? 50 : 0, creditFiled: false } as Order);
  }
  return out;
}
