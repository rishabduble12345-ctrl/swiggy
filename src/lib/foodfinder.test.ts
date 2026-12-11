import { describe, expect, it } from 'vitest';
import { FOODS, findFood, sanitizeFoodIds, termsFromText } from './foodfinder';

describe('foodfinder', () => {
  it('reads food names out of text', () => {
    expect(termsFromText('IMG_chicken-biryani.jpg')).toContain('biryani');
    expect(termsFromText('Screenshot 2026 reel')).toEqual([]);
  });
  it('keeps only known ids', () => {
    expect(sanitizeFoodIds(['pizza', 'pizza', 'rm -rf', 5, 'momos', 'dosa', 'paneer'])).toEqual(['pizza', 'momos', 'dosa']);
    expect(sanitizeFoodIds('pizza')).toEqual([]);
  });
  it('finds restaurants that serve it, best deal first, only on this campus', () => {
    const out = findFood(['pizza'], 'lakeview');
    expect(out.length).toBeGreaterThan(0);
    for (const m of out) expect(m.dishes.every((d) => /pizza|margherita|pepperoni|farmhouse/i.test(d.name))).toBe(true);
    const scores = out.map((m) => m.deal.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
    expect(findFood([], 'lakeview')).toEqual([]);
  });
  it('every food term matches at least one dish', () => {
    for (const f of FOODS) expect(findFood([f.id], 'lakeview').length, f.id).toBeGreaterThan(0);
  });
});
