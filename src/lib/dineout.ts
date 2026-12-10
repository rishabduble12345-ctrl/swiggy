// Dineout table booking rules. Pure functions so they are easy to test.
import type { Cafe } from '../data/types';
import { dayKey } from './pass';

/** Booking fee charged to non-students. Students get the waiver. */
export const BOOKING_FEE = 50;
export const MAX_GUESTS = 8;
export const BOOKABLE_DAYS = 7;

export function bookingFee(isStudent: boolean): number {
  return isStudent ? 0 : BOOKING_FEE;
}

/** Today plus the next days, as keys and short labels. */
export function bookableDates(today: Date, days = BOOKABLE_DAYS): { key: string; label: string }[] {
  return Array.from({ length: days }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const label = i === 0 ? 'Today' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
    return { key: dayKey(d), label };
  });
}

/** Slots a guest can still book on this date. Past slots are hidden for today. */
export function availableSlots(cafe: Cafe, dateKey: string, now: Date): string[] {
  if (dateKey !== dayKey(now)) return cafe.slots;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return cafe.slots.filter((s) => toMinutes(s) > nowMinutes);
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export type BookingInput = { cafe: Cafe; dateKey: string; time: string; guests: number; deal: string | null };
export type BookingCheck = { ok: true } | { ok: false; reason: string };

export function validateBooking(input: BookingInput, now: Date): BookingCheck {
  const { cafe, dateKey, time, guests, deal } = input;
  const allowed = bookableDates(now).map((d) => d.key);
  if (!allowed.includes(dateKey)) return { ok: false, reason: 'Pick a date within the next 7 days.' };
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) return { ok: false, reason: `Guests must be between 1 and ${MAX_GUESTS}.` };
  if (!cafe.slots.includes(time)) return { ok: false, reason: 'Pick one of the time slots offered by this café.' };
  if (!availableSlots(cafe, dateKey, now).includes(time)) return { ok: false, reason: 'That time has already passed today.' };
  if (deal !== null && !cafe.deals.includes(deal)) return { ok: false, reason: 'That deal is not offered by this café.' };
  return { ok: true };
}
