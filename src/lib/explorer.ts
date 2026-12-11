// Explorer passport: unique restaurants you ordered from and unique Dineout cafés you booked. Counted from real orders
// and bookings on this device, so there is nothing to self-report. Reaching a milestone unlocks a reward.
import type { Tier } from './goals';

export type Milestone = { at: number; tier: Tier; aura: number; label: string };
export type PassportKind = 'food' | 'dineout';
export const MILESTONES: Record<PassportKind, Milestone[]> = {
  food: [
    { at: 3, tier: 'chill', aura: 60, label: 'Taste tester' },
    { at: 6, tier: 'solid', aura: 120, label: 'Campus regular' },
    { at: 10, tier: 'beast', aura: 250, label: 'Restaurant explorer' },
  ],
  dineout: [
    { at: 3, tier: 'chill', aura: 60, label: 'Table hopper' },
    { at: 6, tier: 'solid', aura: 150, label: 'Café crawler' },
    { at: 10, tier: 'beast', aura: 300, label: 'Dineout legend' },
  ],
};
export const KIND_LABEL: Record<PassportKind, string> = { food: 'Restaurant Explorer', dineout: 'Dineout Explorer' };
export const claimId = (kind: PassportKind, at: number) => `X-${kind}-${at}`;

export const uniqueCount = (ids: (string | undefined)[]) => new Set(ids.filter(Boolean)).size;
export const nextMilestone = (kind: PassportKind, count: number) => MILESTONES[kind].find((m) => count < m.at) ?? null;
export const reached = (kind: PassportKind, count: number) => MILESTONES[kind].filter((m) => count >= m.at);
