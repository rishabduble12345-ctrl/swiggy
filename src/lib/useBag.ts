import { useMemo } from 'react';
import { useStore } from '../store';
import { canClub, clubbedLines, instamartOrders, martSubtotal, type ImOrder, type MartLine } from './bag';

/** The student's Instamart orders still waiting, the ones chosen to club, and what they add to this bill. */
export function useBag(): { orders: ImOrder[]; picked: ImOrder[]; lines: MartLine[]; sub: number } {
  const device = useStore((s) => s.deviceId);
  const clubIds = useStore((s) => s.clubIds);
  const clubDone = useStore((s) => s.clubDone);
  return useMemo(() => {
    const done = clubDone ?? [];
    const orders = instamartOrders(device).filter((o) => !done.includes(o.id));
    const picked = orders.filter((o) => (clubIds ?? []).includes(o.id) && canClub(o));
    const lines = clubbedLines(picked);
    return { orders, picked, lines, sub: martSubtotal(lines) };
  }, [device, clubIds, clubDone]);
}
