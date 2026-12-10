import { useEffect, useState, useCallback } from 'react';
import { api } from './api';

export type MemberView = { id: string; name: string; items: Record<string, number> };
export type GroupView = { id: string; restaurantId: string; host: string; cutoffAt: number; createdAt: number; members: MemberView[]; totals: { subtotal: number; members: number } };

/** Polls a shared group every 5 seconds. */
export function useGroup(id: string | null) {
  const [group, setGroup] = useState<GroupView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    if (!id) return;
    try {
      setGroup(await api<GroupView>(`/api/groups/${id}`));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);
  useEffect(() => {
    if (!id) { setGroup(null); return; }
    refresh();
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [id, refresh]);
  return { group, error, refresh, setGroup };
}
