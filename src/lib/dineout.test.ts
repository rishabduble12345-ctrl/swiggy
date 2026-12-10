import { describe, expect, it } from 'vitest';
import type { Cafe } from '../data/types';
import { BOOKING_FEE, MAX_GUESTS, availableSlots, bookableDates, bookingFee, validateBooking } from './dineout';

const cafe: Cafe = {
  id: 'c', name: 'Test Café', cuisine: 'Café', rating: 4.5, ratingCount: 100, costForTwo: 400,
  campusId: 'lakeview', slots: ['12:00', '19:00', '21:00'], deals: ['Free dessert'], colors: ['#000', '#111'],
};
const now = new Date(2026, 11, 10, 18, 30); // 10 Dec 2026, 6:30 pm local
const lateNow = new Date(2026, 11, 10, 19, 30); // 7:30 pm, so the 7 pm slot has passed
const today = '2026-12-10';
const tomorrow = '2026-12-11';

describe('booking fee', () => {
  it('waives the fee for students and charges it otherwise', () => {
    expect(bookingFee(true)).toBe(0);
    expect(bookingFee(false)).toBe(BOOKING_FEE);
  });
});

describe('bookable dates', () => {
  it('gives seven days starting today', () => {
    const dates = bookableDates(now);
    expect(dates).toHaveLength(7);
    expect(dates[0]).toEqual({ key: today, label: 'Today' });
    expect(dates[6].key).toBe('2026-12-16');
  });
});

describe('available slots', () => {
  it('hides slots that have already passed today', () => {
    expect(availableSlots(cafe, today, lateNow)).toEqual(['21:00']);
  });
  it('keeps a slot that is still later today', () => {
    expect(availableSlots(cafe, today, now)).toEqual(['19:00', '21:00']);
  });
  it('shows every slot on a later day', () => {
    expect(availableSlots(cafe, tomorrow, now)).toEqual(cafe.slots);
  });
});

describe('validateBooking', () => {
  const base = { cafe, dateKey: tomorrow, time: '19:00', guests: 2, deal: null };
  it('accepts a valid booking', () => {
    expect(validateBooking(base, now)).toEqual({ ok: true });
  });
  it('accepts a listed deal', () => {
    expect(validateBooking({ ...base, deal: 'Free dessert' }, now)).toEqual({ ok: true });
  });
  it('rejects a date outside the window', () => {
    expect(validateBooking({ ...base, dateKey: '2026-12-30' }, now).ok).toBe(false);
  });
  it('rejects guests outside 1 to MAX_GUESTS and non-integers', () => {
    expect(validateBooking({ ...base, guests: 0 }, now).ok).toBe(false);
    expect(validateBooking({ ...base, guests: MAX_GUESTS + 1 }, now).ok).toBe(false);
    expect(validateBooking({ ...base, guests: 2.5 }, now).ok).toBe(false);
  });
  it('rejects a time the café does not offer', () => {
    expect(validateBooking({ ...base, time: '15:00' }, now).ok).toBe(false);
  });
  it('rejects a slot that has passed today', () => {
    expect(validateBooking({ ...base, dateKey: today, time: '19:00' }, lateNow).ok).toBe(false);
    expect(validateBooking({ ...base, dateKey: today, time: '21:00' }, lateNow)).toEqual({ ok: true });
  });
  it('rejects a deal the café does not offer', () => {
    expect(validateBooking({ ...base, deal: 'Free cake' }, now).ok).toBe(false);
  });
});
