// Browser side of Hostel Drops. Plain fetch to our own server.
import type { DropView } from '../../server/drops';
export type { DropView };
async function call<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}
export const dropApi = {
  create: (b: { nickname: string; wing: string; campus: string; runKey: string }) => call<{ memberId: string; drop: DropView }>('/api/drops', b),
  get: (id: string, member: string | null) => call<DropView>(`/api/drops/${id}?member=${encodeURIComponent(member ?? '')}`),
  join: (id: string, nickname: string) => call<{ memberId: string; drop: DropView }>(`/api/drops/${id}/join`, { nickname }),
  item: (id: string, memberId: string, dishId: string, delta: number) => call<DropView>(`/api/drops/${id}/items`, { memberId, dishId, delta }),
  pay: (id: string, memberId: string) => call<DropView>(`/api/drops/${id}/pay`, { memberId }),
  collect: (id: string, memberId: string, code: string) => call<DropView>(`/api/drops/${id}/collect`, { memberId, code }),
  sim: (id: string, memberId: string, action: 'cutoff' | 'arrive' | 'late' | 'ontime' | 'reset') => call<DropView>(`/api/drops/${id}/sim`, { memberId, action }),
};
