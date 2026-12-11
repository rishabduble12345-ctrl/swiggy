// Browser side of Junta Charts. Plain fetch to our own server.
export type ChartSummary = { counts: Record<string, [number, number]>; mine: Record<string, 1 | -1> };

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}
export const chartApi = {
  summary: (device: string) => call<ChartSummary>(`/api/dishvotes?device=${encodeURIComponent(device)}`),
  vote: (device: string, dish: string, value: 1 | -1 | 0, ordered: boolean) => call<{ counts: [number, number] }>('/api/dishvotes', { device, dish, value, ordered }),
};
