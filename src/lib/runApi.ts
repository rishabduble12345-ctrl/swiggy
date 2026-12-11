// Browser side of Gate Runs. Plain fetch to our own server.
async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}
/** Opening count so a quiet run does not look empty. Same for everyone, never changes. Real joins add on top. */
export function openingRunCount(campus: string, key: string): number {
  let h = 2166136261;
  for (const c of `${campus}|${key}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return 9 + ((h >>> 0) % 22);
}
export const runApi = {
  counts: (campus: string, keys: string[]) => call<{ counts: Record<string, number> }>(`/api/runs?campus=${encodeURIComponent(campus)}&slots=${encodeURIComponent(keys.join(','))}`).then((r) => r.counts),
  join: (device: string, campus: string, slot: string) => call<{ count: number }>('/api/runs/join', { device, campus, slot }).then((r) => r.count),
};
