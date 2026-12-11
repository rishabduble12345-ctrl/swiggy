// Applications from small kitchens and tiffin makers who want to sell to students. In memory only; the team reviews them on the desk.
import { randomBytes } from 'node:crypto';

export type Application = {
  id: string; kitchen: string; owner: string; phone: string; area: string; campus: string;
  meals: string[]; veg: 'veg' | 'both'; pricePerMeal: number; capacity: number; note: string; createdAt: number;
};

const MAX = 200;
const MEALS = ['breakfast', 'lunch', 'dinner'];
const apps: Application[] = [];
const recent = new Map<string, number[]>();

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

export function apply(input: Record<string, unknown>, ip = 'x', now = Date.now()): Application {
  const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3600_000);
  if (hits.length >= 5) throw new Error('Too many applications from this connection. Try again in an hour.');
  const kitchen = clean(input.kitchen, 60), owner = clean(input.owner, 60), area = clean(input.area, 80), campus = clean(input.campus, 40), note = clean(input.note, 400);
  const phone = clean(input.phone, 20).replace(/[^\d+]/g, '');
  if (kitchen.length < 3) throw new Error('Add your kitchen name.');
  if (owner.length < 2) throw new Error('Add the owner name.');
  if (phone.replace(/\D/g, '').length < 10) throw new Error('Add a 10-digit phone number so the team can call you.');
  if (!area) throw new Error('Tell us where the kitchen is.');
  const meals = (Array.isArray(input.meals) ? input.meals : []).map(String).filter((m, i, a) => MEALS.includes(m) && a.indexOf(m) === i);
  if (!meals.length) throw new Error('Pick at least one meal you can serve.');
  const price = Math.round(Number(input.pricePerMeal)), capacity = Math.round(Number(input.capacity));
  if (!(price >= 30 && price <= 500)) throw new Error('Price per meal should be between ₹30 and ₹500.');
  if (!(capacity >= 5 && capacity <= 500)) throw new Error('Daily capacity should be between 5 and 500 meals.');
  if (apps.length >= MAX) apps.shift();
  hits.push(now); recent.set(ip, hits);
  const a: Application = { id: 'K' + randomBytes(3).toString('hex').toUpperCase(), kitchen, owner, phone, area, campus, meals, veg: input.veg === 'veg' ? 'veg' : 'both', pricePerMeal: price, capacity, note, createdAt: now };
  apps.unshift(a);
  return a;
}

export const list = () => apps.slice();
export const reset = () => { apps.length = 0; recent.clear(); };
