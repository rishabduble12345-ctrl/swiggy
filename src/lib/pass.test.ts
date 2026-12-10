import { describe, expect, it } from 'vitest';
import { badgeFor, dayKey, passStatus, streakDays } from './pass';

describe('streakDays', () => {
  it('counts consecutive days ending today', () => {
    expect(streakDays(['2026-12-08', '2026-12-09', '2026-12-10'], '2026-12-10')).toBe(3);
  });
  it('still counts when today has no choice yet, but yesterday does', () => {
    expect(streakDays(['2026-12-08', '2026-12-09'], '2026-12-10')).toBe(2);
  });
  it('resets after a gap', () => {
    expect(streakDays(['2026-12-05', '2026-12-06', '2026-12-08'], '2026-12-10')).toBe(0);
  });
  it('stops at the first gap going back', () => {
    expect(streakDays(['2026-12-01', '2026-12-09', '2026-12-10'], '2026-12-10')).toBe(2);
  });
  it('crosses month boundaries', () => {
    expect(streakDays(['2026-11-30', '2026-12-01'], '2026-12-01')).toBe(2);
  });
});

describe('badgeFor', () => {
  it('gives no badge below 3 days and the highest earned above', () => {
    expect(badgeFor(2)).toBeNull();
    expect(badgeFor(3)?.label).toBe('Bronze streak');
    expect(badgeFor(7)?.label).toBe('Silver streak');
    expect(badgeFor(20)?.label).toBe('Gold streak');
  });
});

describe('passStatus', () => {
  it('reports pilot campuses and the next badge', () => {
    const s = passStatus('lakeview', ['2026-12-09', '2026-12-10'], '2026-12-10');
    expect(s.pilot).toBe(true);
    expect(s.streak).toBe(2);
    expect(s.badge).toBeNull();
    expect(s.nextBadge?.label).toBe('Bronze streak');
  });
  it('marks non-pilot campuses', () => {
    expect(passStatus('riverbank', [], '2026-12-10').pilot).toBe(false);
  });
});

describe('dayKey', () => {
  it('formats a local day as YYYY-MM-DD', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

import { inviteMessage, makeReferralCode } from './pass';

describe('referral code', () => {
  it('is CG plus six characters from the unambiguous alphabet', () => {
    const code = makeReferralCode(() => 0.5);
    expect(code).toMatch(/^CG[A-HJ-NP-Z2-9]{6}$/);
  });
  it('differs for different random draws', () => {
    expect(makeReferralCode(() => 0)).not.toBe(makeReferralCode(() => 0.99));
  });
  it('invite message carries the code and campus and nothing personal', () => {
    const msg = inviteMessage('CGABC234', 'Lakeview Campus');
    expect(msg).toContain('CGABC234');
    expect(msg).toContain('Lakeview Campus');
    expect(msg).not.toMatch(/@/);
  });
});
