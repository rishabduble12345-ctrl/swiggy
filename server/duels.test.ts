import { beforeEach, describe, expect, it } from 'vitest';
import { DISPUTE_WINDOW_MIN, cancelDuel, createDuel, getDuel, joinDuel, preview, resetForTests, respond, submitResult } from './duels';
import { todayIST, addDays } from '../src/lib/tiffin';

const NOW = Date.parse('2026-12-11T10:00:00Z');
const input = { kind: 'run', title: 'Who runs more?', deadline: addDays(todayIST(NOW), 3), tier: 'solid' };
beforeEach(resetForTests);

function live() {
  const a = createDuel(input, NOW);
  const b = joinDuel(a.duel.code, NOW);
  return { code: a.duel.code, ta: a.token, tb: b.token };
}

describe('duels', () => {
  it('creates, previews and joins', () => {
    const a = createDuel(input, NOW);
    expect(a.duel.status).toBe('open');
    expect(preview(a.duel.code.toLowerCase(), NOW)).toMatchObject({ joinable: true, rewardValue: 60 });
    const b = joinDuel(a.duel.code, NOW);
    expect(b.duel.status).toBe('live');
    expect(b.duel.them?.alias).toBe(a.duel.me.alias);
    expect(() => joinDuel(a.duel.code, NOW)).toThrow(/not open/);
  });
  it('rejects bad input', () => {
    expect(() => createDuel({ ...input, kind: 'custom' }, NOW)).toThrow();
    expect(() => createDuel({ ...input, tier: 'x' }, NOW)).toThrow();
    expect(() => createDuel({ ...input, deadline: '2026-12-01' }, NOW)).toThrow(/past/);
    expect(() => createDuel({ ...input, deadline: '2027-02-01' }, NOW)).toThrow(/within/);
  });
  it('hides the opponent number until you submit yours', () => {
    const { code, ta, tb } = live();
    submitResult(code, ta, 5, NOW);
    expect(getDuel(code, tb, NOW).them).toMatchObject({ submitted: true, result: null });
    const done = submitResult(code, tb, 3, NOW);
    expect(done.status).toBe('ended');
    expect(done.them?.result).toBe(5);
    expect(done.winner).toBe('them');
    expect(getDuel(code, ta, NOW).winner).toBe('me');
  });
  it('lets only participants in and blocks double submits', () => {
    const { code, ta } = live();
    expect(() => getDuel(code, 'nope', NOW)).toThrow();
    submitResult(code, ta, 2, NOW);
    expect(() => submitResult(code, ta, 3, NOW)).toThrow(/already/);
    expect(() => submitResult(code, ta, -1, NOW)).toThrow();
  });
  it('lets the winner claim after the loser confirms or the window passes', () => {
    const { code, ta, tb } = live();
    submitResult(code, ta, 6, NOW); submitResult(code, tb, 4, NOW);
    expect(getDuel(code, ta, NOW).claimable).toBe(false);
    expect(getDuel(code, ta, NOW + DISPUTE_WINDOW_MIN * 60_000).claimable).toBe(true);
    respond(code, tb, 'confirm', NOW + 1000);
    expect(getDuel(code, ta, NOW + 1000).claimable).toBe(true);
  });
  it('a dispute cancels the prize', () => {
    const { code, ta, tb } = live();
    submitResult(code, ta, 6, NOW); submitResult(code, tb, 4, NOW);
    expect(respond(code, tb, 'dispute', NOW + 1000).status).toBe('disputed');
    expect(getDuel(code, ta, NOW + 1000).claimable).toBe(false);
    expect(() => respond(code, ta, 'dispute', NOW)).toThrow();
  });
  it('a tie has no winner or prize', () => {
    const { code, ta, tb } = live();
    submitResult(code, ta, 4, NOW); submitResult(code, tb, 4, NOW);
    expect(getDuel(code, ta, NOW + 9e9)).toMatchObject({ winner: 'tie', claimable: false });
  });
  it('expires with no walkover win', () => {
    const { code, ta } = live();
    submitResult(code, ta, 9, NOW);
    const late = NOW + 30 * 86400_000;
    expect(getDuel(code, ta, late).status).toBe('expired');
    expect(getDuel(code, ta, late).claimable).toBe(false);
  });
  it('lets the creator cancel only before someone joins', () => {
    const a = createDuel(input, NOW);
    expect(cancelDuel(a.duel.code, a.token, NOW).status).toBe('cancelled');
    const { code, ta } = live();
    expect(() => cancelDuel(code, ta, NOW)).toThrow();
  });
});
