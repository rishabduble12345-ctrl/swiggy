// Browser side of head-to-head challenges. Plain fetch to our own server.
import type { GoalKind, Tier } from './goals';

export type DuelView = {
  code: string; kind: GoalKind; title: string; unit: string; deadline: string; tier: Tier; rewardValue: number;
  status: 'open' | 'live' | 'ended' | 'disputed' | 'expired' | 'cancelled';
  me: { alias: string; result: number | null; confirmed: boolean };
  them: { alias: string; submitted: boolean; result: number | null; confirmed: boolean } | null;
  winner: 'me' | 'them' | 'tie' | null;
  claimable: boolean; canDispute: boolean; canConfirm: boolean; secondsToClaim: number;
};
export type DuelPreview = { code: string; kind: GoalKind; title: string; unit: string; deadline: string; tier: Tier; rewardValue: number; status: DuelView['status']; creatorAlias: string; joinable: boolean };

async function call<T>(path: string, init: { method?: string; body?: unknown; token?: string } = {}): Promise<T> {
  const res = await fetch(path, {
    method: init.method ?? (init.body ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(init.token ? { 'x-duel-token': init.token } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

export const duelApi = {
  create: (b: { kind: GoalKind; title: string; deadline: string; tier: Tier }) => call<{ token: string; duel: DuelView }>('/api/duels', { body: b }),
  preview: (code: string) => call<{ duel: DuelPreview }>(`/api/duels/${encodeURIComponent(code)}/preview`),
  join: (code: string) => call<{ token: string; duel: DuelView }>(`/api/duels/${encodeURIComponent(code)}/join`, { body: {} }),
  get: (code: string, token: string) => call<{ duel: DuelView }>(`/api/duels/${code}`, { token }),
  result: (code: string, token: string, value: number) => call<{ duel: DuelView }>(`/api/duels/${code}/result`, { token, body: { value } }),
  confirm: (code: string, token: string) => call<{ duel: DuelView }>(`/api/duels/${code}/confirm`, { token, body: {} }),
  dispute: (code: string, token: string) => call<{ duel: DuelView }>(`/api/duels/${code}/dispute`, { token, body: {} }),
  cancel: (code: string, token: string) => call<{ duel: DuelView }>(`/api/duels/${code}`, { token, method: 'DELETE' }),
};
