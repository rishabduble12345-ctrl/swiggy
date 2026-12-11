// Applications from small kitchens and tiffin makers who want to sell to students. In memory only; the team reviews them on the desk.
import { randomBytes } from 'node:crypto';
import { ensureSchema, getPool } from './db';

export type Application = {
  id: string; kitchen: string; owner: string; phone: string; area: string; campus: string;
  meals: string[]; veg: 'veg' | 'both'; pricePerMeal: number; capacity: number; note: string; createdAt: number;
};

const MAX = 200;
const MEALS = ['breakfast', 'lunch', 'dinner'];
const apps: Application[] = [];
const recent = new Map<string, number[]>();

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

function build(input: Record<string, unknown>, now: number): Application {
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
  return { id: 'K' + randomBytes(3).toString('hex').toUpperCase(), kitchen, owner, phone, area, campus, meals, veg: input.veg === 'veg' ? 'veg' : 'both', pricePerMeal: price, capacity, note, createdAt: now };
}

const TOO_MANY = 'Too many applications from this connection. Try again in an hour.';

/** Saves an application. Uses Postgres when DATABASE_URL is set, otherwise memory. */
export async function apply(input: Record<string, unknown>, ip = 'x', now = Date.now()): Promise<Application> {
  const a = build(input, now);
  const db = getPool();
  if (!db) {
    const hits = (recent.get(ip) ?? []).filter((t) => now - t < 3600_000);
    if (hits.length >= 5) throw new Error(TOO_MANY);
    if (apps.length >= MAX) apps.pop();
    hits.push(now); recent.set(ip, hits); apps.unshift(a);
    return a;
  }
  await ensureSchema();
  await db.query('DELETE FROM apply_hits WHERE at < $1', [now - 3600_000]);
  const { rows } = await db.query('SELECT count(*)::int AS n FROM apply_hits WHERE ip = $1 AND at >= $2', [ip, now - 3600_000]);
  if (rows[0].n >= 5) throw new Error(TOO_MANY);
  await db.query('INSERT INTO apply_hits (ip, at) VALUES ($1, $2)', [ip, now]);
  await db.query(
    'INSERT INTO kitchen_applications (id, kitchen, owner, phone, area, campus, meals, veg, price_per_meal, capacity, note, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)',
    [a.id, a.kitchen, a.owner, a.phone, a.area, a.campus, a.meals, a.veg, a.pricePerMeal, a.capacity, a.note, a.createdAt],
  );
  return a;
}

export async function list(): Promise<Application[]> {
  const db = getPool();
  if (!db) return apps.slice();
  await ensureSchema();
  const { rows } = await db.query('SELECT * FROM kitchen_applications ORDER BY created_at DESC LIMIT 500');
  return rows.map((r) => ({ id: r.id, kitchen: r.kitchen, owner: r.owner, phone: r.phone, area: r.area, campus: r.campus, meals: r.meals, veg: r.veg, pricePerMeal: r.price_per_meal, capacity: r.capacity, note: r.note, createdAt: Number(r.created_at) }));
}

export const reset = () => { apps.length = 0; recent.clear(); };
