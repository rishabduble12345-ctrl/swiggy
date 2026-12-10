import { describe, expect, it } from 'vitest';
import { RESTAURANTS, DISHES } from '../data/repository';

describe('catalogue', () => {
  it('has at least 60 restaurants across at least 10 cuisines', () => {
    expect(RESTAURANTS.length).toBeGreaterThanOrEqual(60);
    const cuisines = new Set(RESTAURANTS.flatMap((r) => r.cuisines));
    expect(cuisines.size).toBeGreaterThanOrEqual(10);
  });
  it('has at least 400 dishes', () => {
    expect(DISHES.length).toBeGreaterThanOrEqual(400);
  });
  it('restaurant and dish ids are unique', () => {
    expect(new Set(RESTAURANTS.map((r) => r.id)).size).toBe(RESTAURANTS.length);
    expect(new Set(DISHES.map((d) => d.id)).size).toBe(DISHES.length);
  });
  it('every dish points at a real restaurant and every restaurant has at least 3 dishes', () => {
    const ids = new Set(RESTAURANTS.map((r) => r.id));
    expect(DISHES.every((d) => ids.has(d.restaurantId))).toBe(true);
    for (const r of RESTAURANTS) expect(DISHES.filter((d) => d.restaurantId === r.id).length).toBeGreaterThanOrEqual(3);
  });
  it('every restaurant has valid rating, delivery time and cost', () => {
    for (const r of RESTAURANTS) {
      expect(r.rating).toBeGreaterThanOrEqual(0);
      expect(r.rating).toBeLessThanOrEqual(5);
      expect(r.etaMinutes).toBeGreaterThan(0);
      expect(r.costForTwo).toBeGreaterThan(0);
    }
  });
});
