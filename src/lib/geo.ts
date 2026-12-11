// Small map maths for the Food map. No map service: pins are drawn from latitude and longitude.
import { LANDMARKS, CITIES, type Landmark } from '../data/landmarks';

export type Pt = { lat: number; lng: number };

export function distanceKm(a: Pt, b: Pt): number {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Nearest landmark to a point, with the distance in km. */
export function nearestLandmark(p: Pt): { landmark: Landmark; km: number } {
  let best = LANDMARKS[0], km = Infinity;
  for (const l of LANDMARKS) { const d = distanceKm(p, l); if (d < km) { km = d; best = l; } }
  return { landmark: best, km };
}

export const landmarksIn = (city: string) => LANDMARKS.filter((l) => l.city === city);
export const cityOf = (name: string) => CITIES.find((c) => c === name) ?? null;

/** Plain-text search over landmark and city names. */
export function searchLandmarks(q: string, limit = 6): Landmark[] {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  return LANDMARKS.filter((l) => l.name.toLowerCase().includes(t) || l.city.toLowerCase().includes(t)).slice(0, limit);
}

/** Pin positions (0 to 100) for a city's landmarks, plus an optional "you are here" point, fitted to one box. */
export function project(items: Pt[], you: Pt | null, pad = 12) {
  const all = you ? [...items, you] : items;
  const lats = all.map((p) => p.lat), lngs = all.map((p) => p.lng);
  const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const spanLat = Math.max(maxLat - minLat, 0.005), spanLng = Math.max(maxLng - minLng, 0.005);
  const at = (p: Pt) => ({ x: pad + ((p.lng - minLng) / spanLng) * (100 - 2 * pad), y: pad + ((maxLat - p.lat) / spanLat) * (100 - 2 * pad) });
  return { items: items.map(at), you: you ? at(you) : null };
}
