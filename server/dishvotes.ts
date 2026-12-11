// Junta Charts votes. One vote per device per dish, which can be changed or taken back.
// Held in server memory, no names or accounts. Votes from someone whose own order history includes the
// dish count double; that flag comes from the student's device, so treat it as a hint, not proof.
import { DISHES } from '../src/data/repository';
import { ORDERED_WEIGHT } from '../src/lib/charts';

const known = new Set(DISHES.map((d) => d.id));
type Entry = { v: 1 | -1; w: number };
const byDish = new Map<string, Map<string, Entry>>();
export const resetForTests = () => byDish.clear();

const okDevice = (d: unknown) => /^[A-Za-z0-9]{8,40}$/.test(String(d ?? ''));

export function vote(device: unknown, dishId: unknown, value: unknown, ordered: unknown) {
  if (!okDevice(device)) throw new Error('Something is off with this device. Refresh and try again.');
  const id = String(dishId ?? '');
  if (!known.has(id)) throw new Error('That dish is not on the chart.');
  if (value !== 1 && value !== -1 && value !== 0) throw new Error('Vote up, vote down, or take it back.');
  let m = byDish.get(id);
  if (!m) { m = new Map(); byDish.set(id, m); }
  if (value === 0) m.delete(String(device));
  else {
    if (m.size >= 20_000 && !m.has(String(device))) throw new Error('Voting is very busy. Try again in a bit.');
    m.set(String(device), { v: value, w: ordered === true ? ORDERED_WEIGHT : 1 });
  }
  return summary(device).counts[id] ?? [0, 0];
}

/** Real votes only, as [up, down] per dish, plus this device's own votes. */
export function summary(device: unknown) {
  const counts: Record<string, [number, number]> = {};
  const mine: Record<string, 1 | -1> = {};
  const me = okDevice(device) ? String(device) : '';
  for (const [id, m] of byDish) {
    let up = 0, down = 0;
    for (const [dev, e] of m) { if (e.v === 1) up += e.w; else down += e.w; if (dev === me) mine[id] = e.v; }
    if (up || down) counts[id] = [up, down];
  }
  return { counts, mine };
}
