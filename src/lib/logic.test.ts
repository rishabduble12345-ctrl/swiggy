import { describe, it, expect } from 'vitest';
import {
  groupDiscountRate, groupDiscount, savingsProgress, nextGroupTier, deliveryFee,
  arrivalWindow, evaluateArrival, autoCredit, rankRestaurants, projectPilot, PILOT_BASELINE, inr, formatClock, creditCostPer100, splitGroup,
} from './logic';
import { RESTAURANTS } from '../data/repository';

describe('group discount', () => {
  it('uses tiers by member count', () => {
    expect(groupDiscountRate(1)).toBe(0);
    expect(groupDiscountRate(2)).toBe(0.05);
    expect(groupDiscountRate(3)).toBe(0.1);
    expect(groupDiscountRate(4)).toBe(0.1);
    expect(groupDiscountRate(5)).toBe(0.15);
  });
  it('applies the rate to the subtotal and caps at ₹150', () => {
    expect(groupDiscount(1000, 3)).toBe(100);
    expect(groupDiscount(2000, 5)).toBe(150); // 15% of 2000 is 300, capped
    expect(groupDiscount(0, 5)).toBe(0);
    expect(groupDiscount(500, 1)).toBe(0);
  });
  it('shows progress toward the ₹100 saving target', () => {
    expect(savingsProgress(50)).toBe(0.5);
    expect(savingsProgress(150)).toBe(1);
    expect(savingsProgress(-5)).toBe(0);
  });
  it('names the next tier', () => {
    expect(nextGroupTier(1)).toEqual({ moreMembers: 1, rate: 0.05 });
    expect(nextGroupTier(3)).toEqual({ moreMembers: 2, rate: 0.15 });
    expect(nextGroupTier(5)).toBeNull();
  });
});

describe('delivery fee', () => {
  it('charges ₹25 under ₹500 and nothing at ₹500 or above', () => {
    expect(deliveryFee(499)).toBe(25);
    expect(deliveryFee(500)).toBe(0);
    expect(deliveryFee(0)).toBe(0);
  });
});

describe('arrival window and auto-credit', () => {
  const t0 = Date.UTC(2026, 11, 10, 14, 0);
  const w = arrivalWindow(t0, 30, 30); // starts 30 min after placing, lasts 30 min
  it('builds a window from the ETA', () => {
    expect(w.start).toBe(t0 + 30 * 60_000);
    expect(w.end).toBe(t0 + 60 * 60_000);
  });
  it('classifies arrivals', () => {
    expect(evaluateArrival(w, w.start + 1000, w.start)).toBe('on_time');
    expect(evaluateArrival(w, w.end + 1000, w.end)).toBe('late');
    expect(evaluateArrival(w, null, w.start)).toBe('pending');
    expect(evaluateArrival(w, null, w.end + 1)).toBe('missed');
  });
  it('credits only late or missed deliveries, capped at the order total', () => {
    expect(autoCredit('on_time', 400)).toBe(0);
    expect(autoCredit('pending', 400)).toBe(0);
    expect(autoCredit('late', 400)).toBe(50);
    expect(autoCredit('missed', 30)).toBe(30);
    expect(autoCredit('missed', 400, 80)).toBe(80);
  });
});

describe('ranking', () => {
  it('sorts quality first by default, then review count', () => {
    const sorted = rankRestaurants(RESTAURANTS, 'top');
    for (let i = 1; i < sorted.length; i++) expect(sorted[i - 1].rating).toBeGreaterThanOrEqual(sorted[i].rating);
    expect(sorted[0].rating).toBe(Math.max(...RESTAURANTS.map((r) => r.rating))); // highest rating in the whole catalogue
  });
  it('sorts by ETA and by price band', () => {
    const eta = rankRestaurants(RESTAURANTS, 'eta');
    for (let i = 1; i < eta.length; i++) expect(eta[i - 1].etaMinutes).toBeLessThanOrEqual(eta[i].etaMinutes);
    const price = rankRestaurants(RESTAURANTS, 'price');
    for (let i = 1; i < price.length; i++) expect(price[i - 1].priceBand).toBeLessThanOrEqual(price[i].priceBand);
  });
  it('does not mutate the input', () => {
    const copy = [...RESTAURANTS];
    rankRestaurants(RESTAURANTS, 'eta');
    expect(RESTAURANTS).toEqual(copy);
  });
});

describe('pilot projections', () => {
  it('keeps the baseline when assumptions match the baseline', () => {
    const p = projectPilot(PILOT_BASELINE, { discountPercent: 0, cutoffHour: 20, windowMinutes: 30, creditAmount: 0 });
    expect(p.onTimeRate).toBeCloseTo(PILOT_BASELINE.onTimeRate);
    expect(p.groupShare).toBeCloseTo(PILOT_BASELINE.groupShare);
  });
  it('raises group share with discount and caps at 60%', () => {
    const low = projectPilot(PILOT_BASELINE, { discountPercent: 5, cutoffHour: 20, windowMinutes: 30, creditAmount: 50 });
    const high = projectPilot(PILOT_BASELINE, { discountPercent: 20, cutoffHour: 20, windowMinutes: 30, creditAmount: 50 });
    expect(high.groupShare).toBeGreaterThan(low.groupShare);
    expect(high.groupShare).toBeLessThanOrEqual(0.6);
  });
  it('lowers refund and support rates when credits are on', () => {
    const on = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20, windowMinutes: 30, creditAmount: 50 });
    const off = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20, windowMinutes: 30, creditAmount: 0 });
    expect(on.supportPer100).toBeLessThan(off.supportPer100);
    expect(on.refundRate).toBeLessThan(off.refundRate);
  });
  it('a wider arrival window raises the on-time rate and a tighter one lowers it', () => {
    const at = (windowMinutes: number) => projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20.5, windowMinutes, creditAmount: 50 }).onTimeRate;
    expect(at(60)).toBeGreaterThan(at(30));
    expect(at(15)).toBeLessThan(at(30));
    expect(at(35) - at(30)).toBeCloseTo(0.01);
  });
  it('a bigger credit cuts refunds more, with a floor', () => {
    const at = (creditAmount: number) => projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20.5, windowMinutes: 30, creditAmount }).refundRate;
    expect(at(100)).toBeLessThan(at(50));
    expect(at(150)).toBeCloseTo(PILOT_BASELINE.refundRate * 0.2);
    expect(at(50)).toBeCloseTo(PILOT_BASELINE.refundRate * 0.6);
  });
  it('a half-hour cut-off after 8 pm costs no group share', () => {
    const a = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20.5, windowMinutes: 30, creditAmount: 50 });
    const b = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 20, windowMinutes: 30, creditAmount: 50 });
    expect(a.groupShare).toBeCloseTo(b.groupShare);
  });
  it('earlier cut-off lowers group share', () => {
    const late = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 22, windowMinutes: 30, creditAmount: 50 });
    const early = projectPilot(PILOT_BASELINE, { discountPercent: 10, cutoffHour: 18, windowMinutes: 30, creditAmount: 50 });
    expect(early.groupShare).toBeLessThan(late.groupShare);
  });
});

describe('credit cost and group split', () => {
  it('prices automatic credits per 100 orders', () => {
    expect(creditCostPer100(0.72, 50)).toBe(1400);
    expect(creditCostPer100(1, 50)).toBe(0);
    expect(creditCostPer100(0.72, 0)).toBe(0);
  });
  it('splits the discount in proportion and the shares add up exactly', () => {
    const shares = splitGroup([300, 200, 100], 60);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(540);
    expect(shares).toEqual([270, 180, 90]);
    const odd = splitGroup([100, 100, 100], 10);
    expect(odd.reduce((a, b) => a + b, 0)).toBe(290);
    expect(Math.max(...odd) - Math.min(...odd)).toBeLessThanOrEqual(1);
  });
  it('handles an empty group', () => {
    expect(splitGroup([0, 0], 0)).toEqual([0, 0]);
    expect(splitGroup([], 0)).toEqual([]);
  });
});

describe('formatting', () => {
  it('formats the cut-off clock', () => {
    expect(formatClock(20, 30)).toBe('8:30 pm');
    expect(formatClock(12, 0)).toBe('12:00 pm');
    expect(formatClock(0, 5)).toBe('12:05 am');
  });
  it('formats rupees with Indian digit grouping', () => {
    expect(inr(125000)).toBe('₹1,25,000');
  });
});
