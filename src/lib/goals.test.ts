import { describe, expect, it } from 'vitest';
import { LOCK_MINUTES, MAX_ACTIVE, closeGoal, closesAt, makeReward, openRewards, rewardCoupon, stats, statusNow, validateGoal, type Goal } from './goals';
import { evaluateCoupon } from './cart';

const NOW = Date.parse('2026-12-11T10:00:00Z');
const base = (o: Partial<Goal> = {}): Goal => ({ id: 'g1', kind: 'run', title: 'Run 3 km', target: 3, tier: 'solid', createdAt: NOW - 3600_000, deadline: '2026-12-11', status: 'active', ...o });

describe('validateGoal', () => {
  const ok = { kind: 'run' as const, title: 'Run 3 km', target: 3, tier: 'chill' as const, deadline: '2026-12-12' };
  it('accepts a good goal', () => expect(validateGoal(ok, 0, NOW)).toBeNull());
  it('rejects bad input', () => {
    expect(validateGoal({ ...ok, title: 'x' }, 0, NOW)).toMatch(/short name/);
    expect(validateGoal({ ...ok, target: 0 }, 0, NOW)).toMatch(/target/);
    expect(validateGoal({ ...ok, target: 500 }, 0, NOW)).toMatch(/target/);
    expect(validateGoal({ ...ok, deadline: '2026-12-01' }, 0, NOW)).toMatch(/past/);
    expect(validateGoal({ ...ok, deadline: '2027-03-01' }, 0, NOW)).toMatch(/30 days/);
    expect(validateGoal(ok, MAX_ACTIVE, NOW)).toMatch(/at once/);
  });
  it('lets yes/no goals skip the target', () => expect(validateGoal({ ...ok, kind: 'contest', target: 0 }, 0, NOW)).toBeNull());
});

describe('closeGoal', () => {
  it('wins when the target is met with proof', () => {
    const r = closeGoal(base(), 3.5, true, [], NOW);
    expect(r.ok && r.won && r.reward?.value).toBe(60);
  });
  it('needs proof to win', () => expect(closeGoal(base(), 4, false, [], NOW)).toMatchObject({ ok: false }));
  it('is a miss, not an error, when the target is not met', () => expect(closeGoal(base(), 1, false, [], NOW)).toMatchObject({ ok: true, won: false, reward: null }));
  it('locks a brand-new goal', () => expect(closeGoal(base({ createdAt: NOW - (LOCK_MINUTES - 5) * 60_000 }), 5, true, [], NOW)).toMatchObject({ ok: false }));
  it('limits rewards to two a week but still logs the win', () => {
    const rewarded = [base({ id: 'a', reward: makeReward('a', 'chill'), completedAt: NOW - 86400_000, status: 'won' }), base({ id: 'b', reward: makeReward('b', 'chill'), completedAt: NOW - 3600_000, status: 'won' })];
    const r = closeGoal(base(), 5, true, rewarded, NOW);
    expect(r).toMatchObject({ ok: true, won: true, reward: null });
  });
  it('rejects a goal whose window has closed', () => expect(closeGoal(base({ deadline: '2026-12-01' }), 5, true, [], NOW)).toMatchObject({ ok: false }));
  it('treats yes/no goals as met with a 1', () => expect(closeGoal(base({ kind: 'contest', target: 1 }), 1, true, [], NOW)).toMatchObject({ won: true }));
});

describe('rewards', () => {
  it('makes a stable code per goal', () => { expect(makeReward('x', 'beast').code).toBe(makeReward('x', 'beast').code); expect(makeReward('x', 'beast').code).not.toBe(makeReward('y', 'beast').code); });
  it('works as a cart coupon', () => {
    const c = rewardCoupon(makeReward('x', 'solid'));
    expect(evaluateCoupon(c.code, 500, [c])).toMatchObject({ ok: true, discount: 60 });
    expect(evaluateCoupon(c.code, 200, [c])).toMatchObject({ ok: false });
    expect(evaluateCoupon(c.code, 500)).toMatchObject({ ok: false });
  });
  it('lists only unused rewards', () => {
    const used = base({ id: 'u', reward: { ...makeReward('u', 'chill'), usedOn: 'CG1' } });
    expect(openRewards([used, base({ id: 'o', reward: makeReward('o', 'chill') })])).toHaveLength(1);
  });
});

describe('status and stats', () => {
  it('expires after the grace window', () => {
    expect(statusNow(base(), NOW)).toBe('active');
    expect(statusNow(base(), closesAt('2026-12-11') + 1)).toBe('expired');
  });
  it('counts wins, misses and streak', () => {
    const g = [base({ id: '1', status: 'won', completedAt: NOW - 3e6 }), base({ id: '2', status: 'won', completedAt: NOW - 2e6 }), base({ id: '3', status: 'missed', completedAt: NOW - 9e6 })];
    expect(stats(g, NOW)).toMatchObject({ won: 2, missed: 1, streak: 2, winRate: 67 });
  });
});
