import { describe, expect, it } from 'vitest';
import { DISHES, listRestaurantsFor } from '../data/repository';
import { DEFAULT_FILTERS, applyFilters, filtersToParams, paramsToFilters } from './browse';
import { MODES, modeDishes, modeRestaurants } from './modes';

const scope = listRestaurantsFor('lakeview');
describe('Vibe Switch modes', () => {
  it('every mode has dishes and restaurants on the campus', () => {
    for (const m of MODES) { expect(modeDishes(m, scope, DISHES).length, m.id).toBeGreaterThan(5); expect(modeRestaurants(m, scope, DISHES).length, m.id).toBeGreaterThan(2); }
  });
  it('vegan and Jain are vegetarian and keep out dairy and roots', () => {
    for (const id of ['vegan', 'jain'] as const) {
      const m = MODES.find((x) => x.id === id)!;
      for (const { dish } of modeDishes(m, scope, DISHES)) { expect(dish.veg).toBe('veg'); expect(dish.name.toLowerCase()).not.toMatch(id === 'vegan' ? /paneer|cheese|butter|cream|raita/ : /onion|garlic|aloo|potato/); }
    }
  });
  it('budget is cheapest first and under 120', () => {
    const d = modeDishes(MODES.find((m) => m.id === 'budget')!, scope, DISHES);
    expect(d.every((x) => x.dish.price <= 120)).toBe(true); expect(d[0].dish.price).toBeLessThanOrEqual(d[d.length - 1].dish.price);
  });
  it('gourmet keeps only higher-end kitchens', () => {
    expect(modeRestaurants(MODES.find((m) => m.id === 'gourmet')!, scope, DISHES).every((r) => r.costForTwo >= 500 && r.rating >= 4)).toBe(true);
  });
  it('a mode filters restaurants and survives the address bar', () => {
    const f = { ...DEFAULT_FILTERS, mode: 'jain' as const };
    const out = applyFilters(scope, f, DISHES);
    expect(out.length).toBeGreaterThan(0); expect(out.length).toBeLessThan(scope.length + 1);
    expect(paramsToFilters(filtersToParams(f, 'top')).filters.mode).toBe('jain');
    expect(paramsToFilters(new URLSearchParams('mode=nonsense')).filters.mode).toBeNull();
  });
});
