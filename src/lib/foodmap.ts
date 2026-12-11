// Food map: an illustrative map of campus-side neighbourhoods. Tap anywhere and see what is famous
// and trending around the nearest spot. Built only from the bundled dataset; no map service is used.
import { DISHES, listRestaurantsFor } from '../data/repository';
import type { Dish, Restaurant } from '../data/types';
import { FOODS } from './foodfinder';

export type Spot = { id: string; name: string; vibe: string; x: number; y: number };
export const MAP_W = 100;
export const MAP_H = 62;

export const SPOTS: Spot[] = [
  { id: 'gate', name: 'Main Gate Chowk', vibe: 'Quick bites on the way in', x: 14, y: 46 },
  { id: 'hostel', name: 'Hostel Lane', vibe: 'Midnight cravings', x: 30, y: 14 },
  { id: 'library', name: 'Library Square', vibe: 'Study-break snacks', x: 46, y: 32 },
  { id: 'lake', name: 'Lakeside Strip', vibe: 'Sunset chai and chaat', x: 70, y: 12 },
  { id: 'market', name: 'Night Market', vibe: 'Street food after dark', x: 82, y: 38 },
  { id: 'tech', name: 'Tech Park Court', vibe: 'Lunch-hour rush', x: 58, y: 54 },
  { id: 'temple', name: 'Temple Road', vibe: 'Old favourites', x: 22, y: 30 },
  { id: 'stadium', name: 'Stadium Corner', vibe: 'Match-day munchies', x: 86, y: 8 },
];

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Which spot a restaurant belongs to on a given campus. Stable between visits. */
export const spotOf = (r: Restaurant, campusId: string) => SPOTS[hash(`${campusId}:${r.id}`) % SPOTS.length];

export type SpotInfo = {
  spot: Spot;
  restaurants: Restaurant[];
  famous: { r: Restaurant; dish: Dish | null } | null;
  trending: { id: string; label: string }[];
  offers: Restaurant[];
};

export function spotInfo(spotId: string, campusId: string, dayKey: string): SpotInfo | null {
  const spot = SPOTS.find((s) => s.id === spotId);
  if (!spot) return null;
  const restaurants = listRestaurantsFor(campusId).filter((r) => spotOf(r, campusId).id === spot.id)
    .sort((a, b) => b.orderCount - a.orderCount || a.id.localeCompare(b.id));
  const famousR = restaurants[0] ?? null;
  const dish = famousR ? DISHES.filter((d) => d.restaurantId === famousR.id).sort((a, b) => Number(!!b.bestseller) - Number(!!a.bestseller) || a.price - b.price)[0] ?? null : null;
  const weight = new Map<string, number>();
  for (const r of restaurants) {
    for (const d of DISHES) {
      if (d.restaurantId !== r.id) continue;
      for (const f of FOODS) {
        if (f.id !== 'chicken' && f.re.test(d.name.toLowerCase())) weight.set(f.id, (weight.get(f.id) ?? 0) + r.orderCount / 1000);
      }
    }
  }
  // A small daily shuffle so "trending" moves from day to day.
  const trending = FOODS.filter((f) => weight.has(f.id))
    .map((f) => ({ id: f.id, label: f.label, score: (weight.get(f.id) ?? 0) * (1 + (hash(`${dayKey}:${spot.id}:${f.id}`) % 40) / 100) }))
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id)).slice(0, 3).map(({ id, label }) => ({ id, label }));
  return {
    spot, restaurants, famous: famousR ? { r: famousR, dish } : null, trending,
    offers: restaurants.filter((r) => r.offer).slice(0, 3),
  };
}

/** Nearest spot to a tap, with how far away it was in map units. */
export function nearestSpot(x: number, y: number): { spot: Spot; distance: number } {
  let best = SPOTS[0], d = Infinity;
  for (const s of SPOTS) { const k = Math.hypot(s.x - x, s.y - y); if (k < d) { d = k; best = s; } }
  return { spot: best, distance: d };
}
