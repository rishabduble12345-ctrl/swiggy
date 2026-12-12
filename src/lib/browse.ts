// Pure browse logic for /discover: filters, sort, windowed paging and URL state.
import type { Dish, Restaurant } from '../data/types';
import { modeById, modeRestaurants, type ModeId } from './modes';

export type SortId = 'top' | 'price' | 'priceDesc' | 'fastest' | 'popular' | 'deal';
export type CostFilter = 'any' | 'under300' | '300to600' | 'over600';
export type DeliveryLimit = 0 | 20 | 30 | 40; // 0 = any time
export type Filters = {
  query: string;
  cuisines: string[];       // OR within this list
  vegOnly: boolean;
  rating4: boolean;         // 4.0 and above
  cost: CostFilter;
  maxMinutes: DeliveryLimit;
  offersOnly: boolean;
  campusPicksOnly: boolean;
  /** A Vibe Switch mode: only restaurants with a dish that fits it. */
  mode: ModeId | null;
};

export const DEFAULT_FILTERS: Filters = {
  query: '', cuisines: [], vegOnly: false, rating4: false, cost: 'any', maxMinutes: 0, offersOnly: false, campusPicksOnly: false, mode: null,
};
export const SORTS: { id: SortId; label: string }[] = [
  { id: 'top', label: 'Top rated' },
  { id: 'price', label: 'Price: low to high' },
  { id: 'priceDesc', label: 'Price: high to low' },
  { id: 'fastest', label: 'Fastest delivery' },
  { id: 'popular', label: 'Most ordered' },
  { id: 'deal', label: 'Best deal' },
];
export const PAGE_SIZE = 12;

const costMatches = (cost: number, f: CostFilter) =>
  f === 'any' || (f === 'under300' ? cost < 300 : f === '300to600' ? cost >= 300 && cost <= 600 : cost > 600);

export function activeFilterCount(f: Filters): number {
  return [
    f.query.trim() !== '', f.cuisines.length > 0, f.vegOnly, f.rating4,
    f.cost !== 'any', f.maxMinutes !== 0, f.offersOnly, f.campusPicksOnly, f.mode !== null,
  ].filter(Boolean).length;
}

export function applyFilters(list: Restaurant[], f: Filters, dishes: Dish[]): Restaurant[] {
  const term = f.query.trim().toLowerCase();
  const dishNamesByRestaurant = new Map<string, string[]>();
  if (term) {
    for (const d of dishes) {
      const names = dishNamesByRestaurant.get(d.restaurantId) ?? [];
      names.push(d.name.toLowerCase());
      dishNamesByRestaurant.set(d.restaurantId, names);
    }
  }
  const mode = modeById(f.mode);
  const modeOk = mode ? new Set(modeRestaurants(mode, list, dishes).map((r) => r.id)) : null;
  return list.filter((r) => {
    if (modeOk && !modeOk.has(r.id)) return false;
    if (term) {
      const hit = r.name.toLowerCase().includes(term) || r.cuisine.toLowerCase().includes(term)
        || (dishNamesByRestaurant.get(r.id) ?? []).some((n) => n.includes(term));
      if (!hit) return false;
    }
    if (f.cuisines.length > 0 && !r.cuisines.some((c) => f.cuisines.includes(c))) return false;
    if (f.vegOnly && !r.veg) return false;
    if (f.rating4 && r.rating < 4) return false;
    if (!costMatches(r.costForTwo, f.cost)) return false;
    if (f.maxMinutes && r.etaMinutes > f.maxMinutes) return false;
    if (f.offersOnly && !r.offer) return false;
    if (f.campusPicksOnly && !r.campusPick) return false;
    return true;
  });
}

const byRating = (a: Restaurant, b: Restaurant) =>
  b.rating - a.rating || b.ratingCount - a.ratingCount || a.id.localeCompare(b.id);

export function sortRestaurants(list: Restaurant[], sort: SortId): Restaurant[] {
  const cmp: Record<SortId, (a: Restaurant, b: Restaurant) => number> = {
    top: byRating,
    price: (a, b) => a.costForTwo - b.costForTwo || byRating(a, b),
    priceDesc: (a, b) => b.costForTwo - a.costForTwo || byRating(a, b),
    // 'deal' is ranked by lib/deals when the deal settings are on; without them it falls back to rating.
    deal: byRating,
    fastest: (a, b) => a.etaMinutes - b.etaMinutes || byRating(a, b),
    popular: (a, b) => b.orderCount - a.orderCount || byRating(a, b),
  };
  return [...list].sort(cmp[sort]);
}

/** The first `count` items, for "Load more". */
export function windowPage<T>(items: T[], count: number) {
  return { items: items.slice(0, count), total: items.length, hasMore: count < items.length };
}

export function suggest(restaurants: Restaurant[], dishes: Dish[], query: string, limit = 6) {
  const term = query.trim().toLowerCase();
  if (!term) return { restaurants: [] as Restaurant[], dishes: [] as Dish[] };
  return {
    restaurants: restaurants.filter((r) => r.name.toLowerCase().includes(term)).slice(0, limit),
    dishes: dishes.filter((d) => d.name.toLowerCase().includes(term)).slice(0, 4),
  };
}

export function filtersToParams(f: Filters, sort: SortId): URLSearchParams {
  const p = new URLSearchParams();
  if (f.query.trim()) p.set('q', f.query.trim());
  if (f.cuisines.length) p.set('cuisine', f.cuisines.join('|'));
  if (f.vegOnly) p.set('veg', '1');
  if (f.rating4) p.set('rating', '4');
  if (f.cost !== 'any') p.set('cost', f.cost);
  if (f.maxMinutes) p.set('minutes', String(f.maxMinutes));
  if (f.offersOnly) p.set('offers', '1');
  if (f.campusPicksOnly) p.set('picks', '1');
  if (f.mode) p.set('mode', f.mode);
  if (sort !== 'top') p.set('sort', sort);
  return p;
}

export function paramsToFilters(p: URLSearchParams): { filters: Filters; sort: SortId } {
  const sortRaw = p.get('sort');
  const sort: SortId = SORTS.some((s) => s.id === sortRaw) ? (sortRaw as SortId) : 'top';
  const costRaw = p.get('cost');
  const cost: CostFilter = costRaw === 'under300' || costRaw === '300to600' || costRaw === 'over600' ? costRaw : 'any';
  const minutes = Number(p.get('minutes'));
  const maxMinutes: DeliveryLimit = minutes === 20 || minutes === 30 || minutes === 40 ? minutes : 0;
  const cuisine = p.get('cuisine');
  return {
    sort,
    filters: {
      query: p.get('q') ?? '',
      cuisines: cuisine ? cuisine.split('|').filter(Boolean) : [],
      vegOnly: p.get('veg') === '1',
      rating4: p.get('rating') === '4',
      cost,
      maxMinutes,
      offersOnly: p.get('offers') === '1',
      campusPicksOnly: p.get('picks') === '1',
      mode: modeById(p.get('mode'))?.id ?? null,
    },
  };
}
