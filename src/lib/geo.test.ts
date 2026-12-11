import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../data/landmarks';
import { FOOD_IDS } from './foodfinder';
import { distanceKm, nearestLandmark, project, searchLandmarks } from './geo';

describe('landmarks data', () => {
  it('has unique ids and only valid food ids', () => {
    expect(new Set(LANDMARKS.map((l) => l.id)).size).toBe(LANDMARKS.length);
    for (const l of LANDMARKS) for (const f of l.foods) expect(FOOD_IDS, `${l.id} ${f.food}`).toContain(f.food);
  });
});
describe('geo', () => {
  it('measures distance', () => {
    expect(distanceKm({ lat: 22.5448, lng: 88.3426 }, { lat: 22.5448, lng: 88.3426 })).toBe(0);
    const d = distanceKm({ lat: 22.5448, lng: 88.3426 }, { lat: 22.5851, lng: 88.3468 });
    expect(d).toBeGreaterThan(4); expect(d).toBeLessThan(5);
  });
  it('finds the nearest landmark, e.g. near Victoria Memorial in Kolkata', () => {
    expect(nearestLandmark({ lat: 22.545, lng: 88.343 }).landmark.id).toBe('kol-victoria');
    expect(nearestLandmark({ lat: 17.36, lng: 78.47 }).landmark.id).toBe('hyd-charminar');
  });
  it('searches by name or city', () => {
    expect(searchLandmarks('victoria')[0].name).toBe('Victoria Memorial');
    expect(searchLandmarks('kolkata').length).toBeGreaterThan(3);
    expect(searchLandmarks('')).toEqual([]);
  });
  it('projects points inside the box', () => {
    const { items, you } = project([{ lat: 1, lng: 1 }, { lat: 2, lng: 3 }], { lat: 1.5, lng: 2 });
    for (const p of [...items, you!]) { expect(p.x).toBeGreaterThanOrEqual(0); expect(p.x).toBeLessThanOrEqual(100); expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(100); }
    expect(project([{ lat: 1, lng: 1 }], null).you).toBeNull();
  });
});
