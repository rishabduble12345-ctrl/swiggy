import { describe, expect, it } from 'vitest';
import { RESTAURANTS, DISHES } from '../data/repository';
import type { Restaurant } from '../data/types';
import { DEFAULT_FILTERS, activeFilterCount, applyFilters, filtersToParams, paramsToFilters, sortRestaurants, suggest, windowPage, PAGE_SIZE, type Filters } from './browse';

const f = (over: Partial<Filters> = {}): Filters => ({ ...DEFAULT_FILTERS, ...over });
const names = (list: Restaurant[]) => list.map((r) => r.id);

describe('filters', () => {
  it('no filters keeps every restaurant', () => {
    expect(applyFilters(RESTAURANTS, DEFAULT_FILTERS, DISHES)).toHaveLength(RESTAURANTS.length);
  });
  it('veg options only keeps restaurants with veg options', () => {
    const out = applyFilters(RESTAURANTS, f({ vegOnly: true }), DISHES);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((r) => r.veg)).toBe(true);
  });
  it('rating 4.0+ excludes anything below 4', () => {
    const out = applyFilters(RESTAURANTS, f({ rating4: true }), DISHES);
    expect(out.every((r) => r.rating >= 4)).toBe(true);
    expect(out.length).toBeLessThan(RESTAURANTS.length);
  });
  it('cost bands match cost for two', () => {
    expect(applyFilters(RESTAURANTS, f({ cost: 'under300' }), DISHES).every((r) => r.costForTwo < 300)).toBe(true);
    expect(applyFilters(RESTAURANTS, f({ cost: '300to600' }), DISHES).every((r) => r.costForTwo >= 300 && r.costForTwo <= 600)).toBe(true);
    expect(applyFilters(RESTAURANTS, f({ cost: 'over600' }), DISHES).every((r) => r.costForTwo > 600)).toBe(true);
  });
  it('delivery time limit uses etaMinutes', () => {
    const out = applyFilters(RESTAURANTS, f({ maxMinutes: 20 }), DISHES);
    expect(out.every((r) => r.etaMinutes <= 20)).toBe(true);
  });
  it('several cuisines are OR-ed together', () => {
    const out = applyFilters(RESTAURANTS, f({ cuisines: ['South Indian', 'Pizza'] }), DISHES);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((r) => r.cuisines.some((c) => ['South Indian', 'Pizza'].includes(c)))).toBe(true);
  });
  it('search matches restaurant name, cuisine or a dish name', () => {
    expect(applyFilters(RESTAURANTS, f({ query: 'masala dosa' }), DISHES).some((r) => r.id === 'dosa-junction')).toBe(true);
    expect(applyFilters(RESTAURANTS, f({ query: 'zzz-no-such-thing' }), DISHES)).toHaveLength(0);
  });
  it('offers and campus picks filters', () => {
    expect(applyFilters(RESTAURANTS, f({ campusPicksOnly: true }), DISHES).every((r) => r.campusPick)).toBe(true);
    expect(applyFilters(RESTAURANTS, f({ offersOnly: true }), DISHES).every((r) => r.offer !== '')).toBe(true);
  });
  it('counts active filters', () => {
    expect(activeFilterCount(DEFAULT_FILTERS)).toBe(0);
    expect(activeFilterCount(f({ vegOnly: true, cost: 'under300', cuisines: ['Pizza'] }))).toBe(3);
  });
});

describe('sort', () => {
  it('top rated is descending by rating', () => {
    const out = sortRestaurants(RESTAURANTS, 'top');
    for (let i = 1; i < out.length; i++) expect(out[i - 1].rating).toBeGreaterThanOrEqual(out[i].rating);
  });
  it('price is ascending by cost for two', () => {
    const out = sortRestaurants(RESTAURANTS, 'price');
    for (let i = 1; i < out.length; i++) expect(out[i - 1].costForTwo).toBeLessThanOrEqual(out[i].costForTwo);
  });
  it('fastest is ascending by delivery time', () => {
    const out = sortRestaurants(RESTAURANTS, 'fastest');
    for (let i = 1; i < out.length; i++) expect(out[i - 1].etaMinutes).toBeLessThanOrEqual(out[i].etaMinutes);
  });
  it('most ordered is descending by order count', () => {
    const out = sortRestaurants(RESTAURANTS, 'popular');
    for (let i = 1; i < out.length; i++) expect(out[i - 1].orderCount).toBeGreaterThanOrEqual(out[i].orderCount);
  });
  it('does not change the input order', () => {
    const before = names(RESTAURANTS);
    sortRestaurants(RESTAURANTS, 'fastest');
    expect(names(RESTAURANTS)).toEqual(before);
  });
});

describe('paging', () => {
  it('shows the first page, then more on request', () => {
    const first = windowPage(RESTAURANTS, PAGE_SIZE);
    expect(first.items).toHaveLength(PAGE_SIZE);
    expect(first.hasMore).toBe(true);
    const all = windowPage(RESTAURANTS, RESTAURANTS.length);
    expect(all.items).toHaveLength(RESTAURANTS.length);
    expect(all.hasMore).toBe(false);
  });
  it('a count above the total returns everything without error', () => {
    expect(windowPage([1, 2], 50).items).toEqual([1, 2]);
  });
});

describe('URL state', () => {
  it('round-trips filters and sort', () => {
    const filters = f({ query: 'dosa', cuisines: ['South Indian', 'Pizza, Italian'], vegOnly: true, rating4: true, cost: '300to600', maxMinutes: 30, offersOnly: true, campusPicksOnly: true });
    const back = paramsToFilters(filtersToParams(filters, 'popular'));
    expect(back.filters).toEqual(filters);
    expect(back.sort).toBe('popular');
  });
  it('ignores unknown values and falls back to defaults', () => {
    const back = paramsToFilters(new URLSearchParams('sort=nope&cost=free&minutes=7'));
    expect(back.sort).toBe('top');
    expect(back.filters.cost).toBe('any');
    expect(back.filters.maxMinutes).toBe(0);
  });
});

describe('suggestions', () => {
  it('returns restaurant and dish matches, and nothing for an empty query', () => {
    const s = suggest(RESTAURANTS, DISHES, 'dosa');
    expect(s.restaurants.some((r) => r.id === 'dosa-junction')).toBe(true);
    expect(s.dishes.length).toBeGreaterThan(0);
    expect(suggest(RESTAURANTS, DISHES, '  ').restaurants).toHaveLength(0);
  });
});
