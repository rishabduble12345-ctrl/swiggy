// Browser side of live support. Plain fetch to our own server.
export type Topic = 'order' | 'payment' | 'refund' | 'group' | 'account' | 'other';
export type Msg = { id: number; from: 'student' | 'executive' | 'system'; text: string; at: number };
export type SupportThread = {
  id: string; name: string; topic: Topic; orderId: string; status: 'waiting' | 'active' | 'resolved';
  executive: string; messages: Msg[]; rating: number | null; updatedAt: number; createdAt?: number;
};
export type SupportStatus = { executivesOnline: number; waiting: number };

export const TOPIC_LABELS: Record<Topic, string> = {
  order: 'Order problem', payment: 'Payment', refund: 'Refund or credit', group: 'Group order', account: 'My account', other: 'Something else',
};

async function call<T>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...init.headers },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

const st = (token: string) => ({ 'x-support-token': token });
const dk = (token: string) => ({ 'x-desk-token': token });

export const supportApi = {
  status: () => call<SupportStatus>('/api/support/status'),
  create: (b: { name: string; topic: Topic; orderId: string; message: string; context: string }) =>
    call<{ token: string; thread: SupportThread }>('/api/support/threads', { body: b }),
  get: (id: string, token: string) => call<{ thread: SupportThread } & SupportStatus>(`/api/support/threads/${id}`, { headers: st(token) }),
  send: (id: string, token: string, text: string) => call<{ thread: SupportThread }>(`/api/support/threads/${id}/messages`, { body: { text }, headers: st(token) }),
  end: (id: string, token: string, rating: number | null) => call<{ thread: SupportThread }>(`/api/support/threads/${id}/end`, { body: { rating }, headers: st(token) }),
  login: (pin: string, name: string) => call<{ token: string; name: string }>('/api/support/desk/login', { body: { pin, name } }),
  deskList: (t: string) => call<{ threads: SupportThread[] } & SupportStatus>('/api/support/desk/threads', { headers: dk(t) }),
  claim: (t: string, id: string) => call<{ thread: SupportThread }>(`/api/support/desk/threads/${id}/claim`, { body: {}, headers: dk(t) }),
  reply: (t: string, id: string, text: string) => call<{ thread: SupportThread }>(`/api/support/desk/threads/${id}/reply`, { body: { text }, headers: dk(t) }),
  resolve: (t: string, id: string) => call<{ thread: SupportThread }>(`/api/support/desk/threads/${id}/resolve`, { body: {}, headers: dk(t) }),
};
