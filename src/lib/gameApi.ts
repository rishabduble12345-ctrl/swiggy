// Browser side of Rare Take. Plain fetch to our own server.
export type TakeResult = { questionId: string; choice: number; share: number; points: number; shares: number[]; votes: number; already: boolean };

async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}
export const gameApi = {
  today: (device: string) => call<{ result: TakeResult | null }>(`/api/picks/today?device=${encodeURIComponent(device)}`).then((r) => r.result),
  vote: (device: string, option: number) => call<{ result: TakeResult }>('/api/picks/vote', { device, option }).then((r) => r.result),
};
