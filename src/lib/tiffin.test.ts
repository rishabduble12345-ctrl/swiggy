import { describe, expect, it } from 'vitest';
import { KITCHENS, findPlan, kitchensFor } from '../data/tiffin';
import { CYCLE_DAYS, addDays, canSkip, cycleDates, quote, seatsLeft, skipCredit, slotLabel, slotStart, upcoming, todayIST, type SubLike } from './tiffin';

const NOW = Date.UTC(2026, 11, 14, 4, 30); // Mon 14 Dec 2026, 10:00 IST

describe('tiffin data', () => {
  it('has unique ids, valid slots and every campus covered', () => {
    const ids = KITCHENS.flatMap((k) => k.plans.map((p) => p.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const k of KITCHENS) for (const p of k.plans) for (const s of p.slots) expect(s).toMatch(/^\d\d:\d\d-\d\d:\d\d$/);
    for (const c of ['lakeview', 'harbor-ridge', 'maple-hill', 'riverbank']) expect(kitchensFor(c).length).toBeGreaterThan(3);
    expect(findPlan('maa-lunch')?.kitchen.id).toBe('maa-ka-tiffin');
  });
});

describe('dates and prices', () => {
  it('uses India time for today', () => { expect(todayIST(Date.UTC(2026, 11, 14, 20, 0))).toBe('2026-12-15'); });
  it('skips Sundays on mon-sat plans', () => {
    const d = cycleDates('2026-12-14', 'mon-sat');
    expect(d).toHaveLength(26); // 30 days minus 4 Sundays
    expect(cycleDates('2026-12-14', 'mon-sun')).toHaveLength(CYCLE_DAYS);
  });
  it('quotes a month with the 10% plan discount', () => {
    const q = quote({ pricePerMeal: 100 }, '2026-12-14', 'mon-sat');
    expect(q).toEqual({ meals: 26, gross: 2600, discount: 260, total: 2340, perMeal: 90 });
  });
  it('knows when a skip is still allowed', () => {
    expect(canSkip('2026-12-15', '12:30-13:00', NOW)).toBe(true);
    expect(canSkip('2026-12-14', '12:30-13:00', NOW)).toBe(false); // starts in 2.5 hours
    expect(slotStart('2026-12-14', '12:30-13:00')).toBe(Date.UTC(2026, 11, 14, 7, 0));
  });
  it('lists upcoming deliveries with skips and pauses', () => {
    const sub: SubLike = { startDate: '2026-12-14', days: 'mon-sat', slot: '12:30-13:00', skips: ['2026-12-16'], pausedUntil: '2026-12-15', status: 'active' };
    const u = upcoming(sub, NOW, 4);
    expect(u.map((x) => x.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
    expect(u[1].paused).toBe(true); expect(u[2].skipped).toBe(true); expect(u[0].skippable).toBe(false);
    expect(upcoming({ ...sub, status: 'cancelled' }, NOW)).toEqual([]);
  });
  it('credits skipped and paused meals', () => {
    const sub: SubLike = { startDate: '2026-12-14', days: 'mon-sat', slot: '12:30-13:00', skips: ['2026-12-16'], pausedUntil: '2026-12-15', status: 'active' };
    expect(skipCredit(sub, { pricePerMeal: 100 })).toBe(90 * 3);
  });
  it('seats stay within capacity and shrink with own plans', () => {
    const p = { id: 'x', seatsPerSlot: 10 };
    const s = seatsLeft(p, '12:00-12:30');
    expect(s).toBeGreaterThanOrEqual(0); expect(s).toBeLessThanOrEqual(10);
    expect(seatsLeft(p, '12:00-12:30', 1)).toBe(Math.max(0, s - 1));
  });
  it('formats slots', () => { expect(slotLabel('12:30-13:00')).toBe('12:30 pm to 1 pm'); expect(slotLabel('07:00-07:30')).toBe('7 am to 7:30 am'); });
  it('addDays crosses months', () => { expect(addDays('2026-12-30', 3)).toBe('2027-01-02'); });
});
