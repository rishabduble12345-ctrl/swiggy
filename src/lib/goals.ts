// Shabaash: a student pledges a goal, proves it later and earns a food reward. Pure rules; dates are India time.
import type { Coupon } from './cart';
import { addDays, todayIST } from './tiffin';

export type GoalKind = 'run' | 'exam' | 'contest' | 'study' | 'streak' | 'custom';
export type Tier = 'chill' | 'solid' | 'beast';
export type GoalStatus = 'active' | 'won' | 'missed' | 'expired';

export type KindInfo = { id: GoalKind; label: string; emoji: string; unit: string; yesNo: boolean; max: number; titleHint: string; proofHint: string };
export const KINDS: KindInfo[] = [
  { id: 'run', label: 'Run or walk', emoji: '🏃', unit: 'km', yesNo: false, max: 100, titleHint: 'Run 3 km before breakfast', proofHint: 'Screenshot from your fitness app' },
  { id: 'exam', label: 'Exam score', emoji: '📝', unit: '%', yesNo: false, max: 100, titleHint: 'Score 80% in Data Structures', proofHint: 'Photo of your marksheet (hide your ID number)' },
  { id: 'contest', label: 'Win a contest', emoji: '🏆', unit: '', yesNo: true, max: 1, titleHint: 'Win the hostel quiz', proofHint: 'Photo of the certificate or result sheet' },
  { id: 'study', label: 'Study hours', emoji: '📚', unit: 'hours', yesNo: false, max: 24, titleHint: 'Study 5 hours for the viva', proofHint: 'Photo of your notes or study log' },
  { id: 'streak', label: 'Daily habit', emoji: '🔥', unit: 'days', yesNo: false, max: 30, titleHint: 'Gym 5 days in a row', proofHint: 'Screenshot of your tracker' },
  { id: 'custom', label: 'My own goal', emoji: '✨', unit: '', yesNo: true, max: 1, titleHint: 'Finish my project report', proofHint: 'Any photo that shows you did it' },
];
export const kindInfo = (k: GoalKind) => KINDS.find((x) => x.id === k)!;

export type TierInfo = { id: Tier; label: string; blurb: string; value: number; minOrder: number };
export const TIERS: TierInfo[] = [
  { id: 'chill', label: 'Chill', blurb: 'A comfortable target', value: 30, minOrder: 250 },
  { id: 'solid', label: 'Solid', blurb: 'You will have to work for it', value: 60, minOrder: 400 },
  { id: 'beast', label: 'Beast', blurb: 'A real stretch', value: 100, minOrder: 600 },
];
export const tierInfo = (t: Tier) => TIERS.find((x) => x.id === t)!;

export type Reward = { code: string; value: number; minOrder: number; usedOn: string | null };
export type Goal = {
  id: string; kind: GoalKind; title: string; target: number; tier: Tier;
  createdAt: number; deadline: string; status: GoalStatus;
  achieved?: number; proof?: string | null; completedAt?: number; reward?: Reward | null; note?: string;
};

export const MAX_ACTIVE = 3;
export const MAX_REWARDS_PER_WEEK = 2;
export const LOCK_MINUTES = 30;        // a goal must be set this long before it can be closed, so nobody pledges after the fact
export const GRACE_HOURS = 24;         // time after the deadline day to upload proof
const IST = 5.5 * 3600_000;

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

export type GoalInput = { kind: GoalKind; title: string; target: number; tier: Tier; deadline: string };

export function validateGoal(input: GoalInput, activeCount: number, now = Date.now()): string | null {
  const info = kindInfo(input.kind);
  const title = input.title.trim();
  if (title.length < 3 || title.length > 60) return 'Give your goal a short name (3 to 60 characters).';
  if (!info.yesNo && !(input.target > 0 && input.target <= info.max)) return `Pick a target between 1 and ${info.max} ${info.unit}.`;
  if (!TIERS.some((t) => t.id === input.tier)) return 'Pick how big the stretch is.';
  const today = todayIST(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.deadline) || input.deadline < today) return 'The deadline cannot be in the past.';
  if (input.deadline > addDays(today, 30)) return 'Pick a deadline within the next 30 days.';
  if (activeCount >= MAX_ACTIVE) return `You can have ${MAX_ACTIVE} goals running at once. Finish one first.`;
  return null;
}

/** When the proof window closes: the end of the deadline day plus the grace period. */
export const closesAt = (deadline: string) => Date.parse(`${deadline}T00:00:00Z`) - IST + 86400_000 + GRACE_HOURS * 3600_000;

export function statusNow(g: Goal, now = Date.now()): GoalStatus {
  return g.status === 'active' && now > closesAt(g.deadline) ? 'expired' : g.status;
}

export type Outcome =
  | { ok: false; reason: string }
  | { ok: true; won: boolean; reward: Reward | null; message: string };

export const rewardsInLastWeek = (goals: Goal[], now = Date.now()) => goals.filter((g) => g.reward && g.completedAt && now - g.completedAt < 7 * 86400_000).length;

export function makeReward(goalId: string, tier: Tier): Reward {
  const t = tierInfo(tier);
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = hash(`shabaash:${goalId}`), code = '';
  for (let i = 0; i < 5; i++) { code += letters[h % letters.length]; h = Math.floor(h / letters.length) || hash(code + i); }
  return { code: `SHAB-${code}`, value: t.value, minOrder: t.minOrder, usedOn: null };
}

/** Closes a goal. A win needs the target met and a proof photo; the reward is limited per week so it stays fair. */
export function closeGoal(g: Goal, achieved: number, hasProof: boolean, allGoals: Goal[], now = Date.now()): Outcome {
  if (statusNow(g, now) !== 'active') return { ok: false, reason: 'This goal is already closed.' };
  if (now - g.createdAt < LOCK_MINUTES * 60_000) return { ok: false, reason: `Goals lock for ${LOCK_MINUTES} minutes after you set them. Come back soon.` };
  const info = kindInfo(g.kind);
  if (!info.yesNo && !(achieved >= 0 && achieved <= info.max)) return { ok: false, reason: `Enter a number between 0 and ${info.max}.` };
  const met = info.yesNo ? achieved >= 1 : achieved >= g.target;
  if (met && !hasProof) return { ok: false, reason: 'Add a proof photo to claim the win.' };
  if (!met) return { ok: true, won: false, reward: null, message: 'Not this time. The next goal is the one. 💪' };
  if (rewardsInLastWeek(allGoals, now) >= MAX_REWARDS_PER_WEEK) {
    return { ok: true, won: true, reward: null, message: `Win logged! You have already earned ${MAX_REWARDS_PER_WEEK} rewards this week, so the next coupon opens up in a few days.` };
  }
  return { ok: true, won: true, reward: makeReward(g.id, g.tier), message: 'Shabaash! You did it.' };
}

export const rewardCoupon = (r: Reward): Coupon => ({ code: r.code, label: `₹${r.value} off orders of ₹${r.minOrder}+ (your Shabaash reward)`, minSubtotal: r.minOrder, kind: 'flat', value: r.value, cap: r.value });

export const openRewards = (goals: Goal[]): Reward[] => goals.flatMap((g) => (g.reward && !g.reward.usedOn ? [g.reward] : []));

export type Stats = { won: number; missed: number; active: number; streak: number; winRate: number; saved: number; rewards: number };
export function stats(goals: Goal[], now = Date.now()): Stats {
  const st = goals.map((g) => statusNow(g, now));
  const won = st.filter((s) => s === 'won').length;
  const missed = st.filter((s) => s === 'missed' || s === 'expired').length;
  const closed = goals.map((g, i) => ({ g, s: st[i] })).filter((x) => x.s !== 'active').sort((a, b) => (b.g.completedAt ?? closesAt(b.g.deadline)) - (a.g.completedAt ?? closesAt(a.g.deadline)));
  let streak = 0;
  for (const x of closed) { if (x.s === 'won') streak++; else break; }
  return {
    won, missed, active: st.filter((s) => s === 'active').length, streak,
    winRate: won + missed ? Math.round((won / (won + missed)) * 100) : 0,
    saved: goals.reduce((n, g) => n + (g.reward?.usedOn ? g.reward.value : 0), 0),
    rewards: goals.filter((g) => g.reward).length,
  };
}

const WIN = ['Absolute scenes. Shabaash!', 'Told you. Main character energy.', 'That is a W. Go eat something good.', 'Topper behaviour. We are cheering for you.', 'Pledged it, did it. Legend.'];
const MISS = ['Missed this one. Set the next one.', 'Plot twist: you try again. We are still here.', 'Not today. Tomorrow has another goal.'];
export const cheerLine = (g: Goal, won: boolean) => { const list = won ? WIN : MISS; return list[hash(g.id) % list.length]; };

/** Whole days left until the deadline, 0 on the day itself, negative after. */
export const daysLeft = (deadline: string, now = Date.now()) => Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${todayIST(now)}T00:00:00Z`)) / 86400_000);
export const progressLabel = (g: Goal) => { const i = kindInfo(g.kind); return i.yesNo ? 'Yes or no' : `${g.target} ${i.unit}`; };
