// Gate Runs: how many orders have joined each rider trip. One join per device per run, no names.
// Counts live in server memory. The page adds an illustrative opening count so a quiet run does not look empty.
const runs = new Map<string, Set<string>>();
export const resetForTests = () => runs.clear();

const okDevice = (d: unknown) => /^[A-Za-z0-9]{8,40}$/.test(String(d ?? ''));
const okKey = (k: string) => /^[a-z0-9-]{1,30}\|\d{4}-\d{2}-\d{2}\|(breakfast|brunch|lunch|dinner)$/.test(k);
const keyOf = (campus: unknown, slot: unknown) => `${String(campus ?? '')}|${String(slot ?? '')}`;

export function join(device: unknown, campus: unknown, slot: unknown): number {
  if (!okDevice(device)) throw new Error('Something is off with this device. Refresh and try again.');
  const k = keyOf(campus, slot);
  if (!okKey(k)) throw new Error('That Gate Run is not valid.');
  let s = runs.get(k);
  if (!s) { if (runs.size >= 5000) throw new Error('Gate Runs are very busy. Try again in a bit.'); s = new Set(); runs.set(k, s); }
  s.add(String(device));
  return s.size;
}

export function counts(campus: unknown, slots: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  for (const slot of String(slots ?? '').split(',').slice(0, 12)) {
    const k = keyOf(campus, slot);
    if (okKey(k)) out[slot] = runs.get(k)?.size ?? 0;
  }
  return out;
}
