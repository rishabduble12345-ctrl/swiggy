// Browser side of Saath Mein. Plain fetch to our own server.
export type SaathSignal = {
  id: string; campusId: string; restaurantId: string; alias: string; groupId: string;
  dishes: { id: string; name: string }[]; joined: number; secondsLeft: number;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, { ...init, headers: { 'content-type': 'application/json', ...(init.headers ?? {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

export const saathApi = {
  list: (campusId: string, restaurantId?: string) =>
    call<{ signals: SaathSignal[] }>(`/api/saath/signals?campusId=${encodeURIComponent(campusId)}${restaurantId ? `&restaurantId=${encodeURIComponent(restaurantId)}` : ''}`),
  create: (campusId: string, restaurantId: string, dishIds: string[]) =>
    call<{ signal: SaathSignal; memberId: string; alias: string }>('/api/saath/signals', { method: 'POST', body: JSON.stringify({ campusId, restaurantId, dishIds }) }),
  join: (id: string) => call<{ groupId: string; memberId: string; alias: string }>(`/api/saath/signals/${id}/join`, { method: 'POST', body: '{}' }),
  cancel: (id: string, memberId: string) => call<{ ok: true }>(`/api/saath/signals/${id}`, { method: 'DELETE', headers: { 'x-member-id': memberId } }),
  addItem: (groupId: string, memberId: string, dishId: string, delta: number) =>
    call(`/api/groups/${groupId}/items`, { method: 'POST', body: JSON.stringify({ memberId, dishId, delta }) }),
};
