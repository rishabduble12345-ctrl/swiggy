// Gate timing and Gate Runs. Many undergraduate campuses close the gate at night, so a rider who reaches it late
// cannot get in. Students say when their gate closes; we check every delivery against it.
// Gate Runs batch the orders of one meal slot (breakfast, brunch, lunch, dinner) into a single rider trip.
// All times are India time. Epoch values are milliseconds.
import { addDays, todayIST } from './tiffin';

const IST = 5.5 * 3600_000;
const MIN = 60_000;

export const SAFE_MARGIN_MIN = 15;   // a window that ends at least this long before the gate closes counts as safe
export const RUN_WINDOW_MIN = 15;    // a Gate Run drop lasts this long from its start

export const parseHM = (hm: string | null | undefined): number | null => {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(hm ?? '').trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const isGateTime = (hm: unknown) => parseHM(String(hm ?? '')) !== null;

/** Epoch for a given India date (YYYY-MM-DD) and "HH:MM". */
export function atIST(day: string, hm: string): number {
  const mins = parseHM(hm) ?? 0;
  const [y, mo, d] = day.split('-').map(Number);
  return Date.UTC(y, mo - 1, d, Math.floor(mins / 60), mins % 60) - IST;
}

/** "9:45 pm" in India time, whatever the viewer's own time zone. */
export const clockIST = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
export const hmLabel = (hm: string) => clockIST(atIST('2000-01-01', hm));

const fmtMin = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

export type GateState = 'unset' | 'safe' | 'tight' | 'closed';
export type GateCheck = { state: GateState; headline: string; detail: string; marginMin: number | null };

/**
 * Checks a delivery window against the gate. The gate that matters is the one on the same India day as the window starts.
 * safe: the window ends at least SAFE_MARGIN_MIN before closing. tight: it ends inside that margin, or runs past closing.
 * closed: the window starts after the gate has closed.
 */
export function gateCheck(windowStart: number, windowEnd: number, gateClose: string | null | undefined): GateCheck {
  const mins = parseHM(gateClose);
  if (mins === null) return { state: 'unset', headline: 'Add your gate closing time', detail: 'Tell us when your gate closes and we will check every delivery against it.', marginMin: null };
  const closeAt = atIST(todayIST(windowStart), gateClose as string);
  const label = hmLabel(gateClose as string);
  const margin = Math.round((closeAt - windowEnd) / MIN);
  if (windowStart >= closeAt) return { state: 'closed', headline: `Gate closes at ${label}`, detail: `This delivery would arrive after your gate closes. Pick an earlier time, or order for tomorrow.`, marginMin: margin };
  if (margin < SAFE_MARGIN_MIN) {
    return { state: 'tight', headline: `Tight: gate closes at ${label}`, detail: margin >= 0 ? `The window ends only ${margin} min before closing. Wait at the gate a little early.` : `The window runs ${-margin} min past closing. The rider may reach the gate after it closes.`, marginMin: margin };
  }
  return { state: 'safe', headline: `Safe: ${fmtMin(margin)} before your gate closes`, detail: `Gate closes at ${label}. The rider is due well before that.`, marginMin: margin };
}

export type RunSlot = { id: 'breakfast' | 'brunch' | 'lunch' | 'dinner'; label: string; emoji: string; cutoff: string; drop: string };
/** One rider trip per slot. Orders close at the cutoff, the rider reaches the gate at the drop time. */
export const RUN_SLOTS: RunSlot[] = [
  { id: 'breakfast', label: 'Breakfast', emoji: '🥞', cutoff: '07:30', drop: '08:15' },
  { id: 'brunch', label: 'Brunch', emoji: '🥪', cutoff: '10:30', drop: '11:15' },
  { id: 'lunch', label: 'Lunch', emoji: '🍛', cutoff: '12:30', drop: '13:15' },
  { id: 'dinner', label: 'Dinner', emoji: '🍽️', cutoff: '19:30', drop: '20:15' },
];

export type RunInstance = RunSlot & { day: string; key: string; cutoffAt: number; dropStart: number; dropEnd: number; today: boolean };

/** The next Gate Runs still open for orders, soonest first. Slots whose cutoff has passed roll to tomorrow. */
export function openRuns(now: number, count = 4): RunInstance[] {
  const out: RunInstance[] = [];
  const today = todayIST(now);
  for (let d = 0; out.length < count && d < 3; d++) {
    const day = addDays(today, d);
    for (const s of RUN_SLOTS) {
      const cutoffAt = atIST(day, s.cutoff);
      if (cutoffAt <= now) continue;
      const dropStart = atIST(day, s.drop);
      out.push({ ...s, day, key: `${day}|${s.id}`, cutoffAt, dropStart, dropEnd: dropStart + RUN_WINDOW_MIN * MIN, today: d === 0 });
      if (out.length >= count) break;
    }
  }
  return out;
}

export const runFromKey = (key: string, now = 0): RunInstance | null => {
  const [day, id] = key.split('|');
  const s = RUN_SLOTS.find((x) => x.id === id);
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const dropStart = atIST(day, s.drop);
  return { ...s, day, key, cutoffAt: atIST(day, s.cutoff), dropStart, dropEnd: dropStart + RUN_WINDOW_MIN * MIN, today: day === todayIST(now || Date.now()) };
};

/** "in 2 h 10 min" style countdown to a future moment. */
export function untilLabel(target: number, now: number): string {
  const m = Math.max(0, Math.ceil((target - now) / MIN));
  if (m < 1) return 'now';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h${m % 60 ? ` ${m % 60} min` : ''}`;
}
