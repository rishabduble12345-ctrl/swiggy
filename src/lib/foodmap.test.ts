import { describe, expect, it } from 'vitest';
import { listRestaurantsFor } from '../data/repository';
import { SPOTS, nearestSpot, spotInfo, spotOf } from './foodmap';

describe('foodmap', () => {
  it('puts every campus restaurant on exactly one spot, the same way each time', () => {
    const rs = listRestaurantsFor('lakeview');
    const total = SPOTS.reduce((n, s) => n + (spotInfo(s.id, 'lakeview', '2026-12-11')?.restaurants.length ?? 0), 0);
    expect(total).toBe(rs.length);
    expect(spotOf(rs[0], 'lakeview')).toBe(spotOf(rs[0], 'lakeview'));
  });
  it('finds the nearest spot to a tap', () => {
    expect(nearestSpot(15, 45).spot.id).toBe('gate');
    expect(nearestSpot(86, 9).spot.id).toBe('stadium');
  });
  it('gives famous, trending and offers for busy spots', () => {
    const busiest = SPOTS.map((s) => spotInfo(s.id, 'lakeview', 'd')!).sort((a, b) => b.restaurants.length - a.restaurants.length)[0];
    expect(busiest.famous?.r.orderCount).toBe(Math.max(...busiest.restaurants.map((r) => r.orderCount)));
    expect(busiest.trending.length).toBeGreaterThan(0);
  });
  it('trending can change by day but is stable within a day', () => {
    const s = SPOTS[0].id;
    expect(spotInfo(s, 'lakeview', 'a')).toEqual(spotInfo(s, 'lakeview', 'a'));
    expect(spotInfo('nope', 'lakeview', 'a')).toBeNull();
  });
});
