import { describe, expect, it } from 'vitest';
import type { Restaurant } from '../data/types';
import { DEFAULT_DEALS, PRESETS, applyPreset, dealFor, inRanges, parseOffer, rankDeals, topPick, DEAL_FEATURE_NAME } from './deals';

const mk = (id: string, o: Partial<Restaurant> = {}): Restaurant => ({
  id, name: id, cuisine: 'x', cuisines: ['x'], rating: 4, ratingCount: 100, etaMinutes: 25, priceBand: 2, costForTwo: 400,
  orderCount: 10, veg: false, campusPick: false, colors: ['#000', '#fff'] as never, offer: '', campusIds: ['lakeview'], ...o,
} as Restaurant);
const S = { ...DEFAULT_DEALS, on: true };

describe('parseOffer', () => {
  it('reads flat offers only above the minimum', () => {
    expect(parseOffer('Flat ₹50 off over ₹400', 400, 1).rupees).toBe(50);
    expect(parseOffer('Flat ₹50 off over ₹400', 300, 1).rupees).toBe(0);
  });
  it('reads free delivery, percent and group offers', () => {
    expect(parseOffer('Free delivery over ₹500', 600, 1).freeDelivery).toBe(true);
    expect(parseOffer('10% off on 5+ items', 1000, 1).rupees).toBe(100);
    expect(parseOffer('Group of 3+ saves 10%', 400, 2).rupees).toBe(0);
    expect(parseOffer('Group of 3+ saves 10%', 400, 3).rupees).toBe(40);
  });
  it('treats other lines as perks with no rupees', () => {
    const p = parseOffer('Chai at ₹20', 400, 1);
    expect(p.rupees).toBe(0);
    expect(p.perk).toBe('Chai at ₹20');
    expect(parseOffer('', 400, 1).perk).toBeNull();
  });
});

describe('dealFor', () => {
  it('picks the coupon that saves the most', () => {
    expect(dealFor(mk('a', { costForTwo: 400, campusPick: true }), S).couponCode).toBe('HOSTEL50');
    // HOSTEL50 is for Campus Picks only, so a restaurant that is not one never gets it.
    expect(dealFor(mk('a', { costForTwo: 400 }), S).couponCode).not.toBe('HOSTEL50');
    const big = dealFor(mk('b', { costForTwo: 900 }), S);
    expect(big.couponCode).toBe('CAMPUS10');
    expect(big.couponSaving).toBe(90);
  });
  it('uses a fixed basket when set', () => {
    expect(dealFor(mk('a', { costForTwo: 100 }), { ...S, basket: 400 }).basket).toBe(400);
  });
  it('never makes the bill negative', () => {
    expect(dealFor(mk('a', { costForTwo: 10 }), S).payable).toBeGreaterThanOrEqual(0);
  });
});

describe('ranking', () => {
  const list = [
    mk('plain', { rating: 4.9, offer: '' }),
    mk('deal', { rating: 3.6, offer: 'Flat ₹50 off over ₹400' }),
    mk('low', { rating: 3.0, offer: '' }),
  ];
  it('puts the restaurant with the big offer on top for savings', () => {
    expect(topPick(list, applyPreset(S, 'bachat'))?.r.id).toBe('deal');
  });
  it('puts the best rated on top for the rating preset', () => {
    expect(topPick(list, applyPreset(S, 'rated'))?.r.id).toBe('plain');
  });
  it('respects customised ranges', () => {
    const res = rankDeals(list, { ...S, ratingMin: 4.0 });
    expect(res.map((x) => x.r.id)).toEqual(['plain']);
    expect(rankDeals(list, { ...S, discountMin: 99 })).toEqual([]);
  });
  it('is stable when everything is equal', () => {
    const eq = [mk('b'), mk('a')];
    expect(rankDeals(eq, S).map((x) => x.r.id)).toEqual(['a', 'b']);
    expect(rankDeals([], S)).toEqual([]);
  });
  it('inRanges checks all three ranges', () => {
    const r = mk('a');
    expect(inRanges(r, { couponSaving: 50, savingPct: 10 }, S)).toBe(true);
    expect(inRanges(r, { couponSaving: 500, savingPct: 10 }, S)).toBe(false);
  });
});

describe('presets and name', () => {
  it('has Hinglish presets and a single name constant', () => {
    expect(PRESETS.some((p) => p.label === 'Sasta sundar')).toBe(true);
    expect(DEAL_FEATURE_NAME).toBe('Jugaad Mode');
    expect(/flash/i.test(DEAL_FEATURE_NAME + PRESETS.map((p) => p.label + p.hint).join(''))).toBe(false);
  });
});
