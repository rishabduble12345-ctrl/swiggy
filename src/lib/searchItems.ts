// Suggestions for the search boxes. Every row, restaurant or dish, carries the restaurant's rating.
import { DISHES, RESTAURANTS } from '../data/repository';
import type { Restaurant } from '../data/types';
import { suggest } from './browse';

export type SearchItem = {
  key: string;
  label: string;
  sub: string;
  restaurantId: string;
  kind: 'restaurant' | 'dish';
  rating: number;
  etaMinutes: number;
  veg?: boolean;
};

const BY_ID = new Map(RESTAURANTS.map((r) => [r.id, r]));

export function buildSearchItems(scope: Restaurant[], query: string): SearchItem[] {
  const sg = suggest(scope, DISHES, query);
  return [
    ...sg.restaurants.map((r): SearchItem => ({ key: `r-${r.id}`, label: r.name, sub: `${r.cuisine} · ${r.etaMinutes} min`, restaurantId: r.id, kind: 'restaurant', rating: r.rating, etaMinutes: r.etaMinutes })),
    ...sg.dishes.map((d): SearchItem => {
      const r = BY_ID.get(d.restaurantId);
      return { key: `d-${d.id}`, label: d.name, sub: `₹${d.price} · at ${r?.name ?? ''}`, restaurantId: d.restaurantId, kind: 'dish', rating: r?.rating ?? 0, etaMinutes: r?.etaMinutes ?? 0, veg: d.veg === 'veg' };
    }),
  ];
}
