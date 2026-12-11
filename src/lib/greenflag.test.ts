import { describe, expect, it } from 'vitest';
import { flagProgress, isHealthyDay, isHealthyRestaurant, type FlagGoal } from './greenflag';
import { MILESTONES, nextMilestone, reached, uniqueCount } from './explorer';

const goal = (o: Partial<FlagGoal> = {}): FlagGoal => ({ id: 'g', target: 3, startedOn: '2026-12-09', createdAt: 0, status: 'active', ...o });
const ok = { habits: ['veg', 'water', 'nofry'], healthy: true };
const bad = { habits: ['veg'], healthy: false };

describe('Green Flag', () => {
  it('needs 3 of 4 real habits for a healthy day', () => {
    expect(isHealthyDay(['veg', 'protein', 'water'])).toBe(true);
    expect(isHealthyDay(['veg', 'protein'])).toBe(false);
    expect(isHealthyDay(['veg', 'veg', 'veg', 'junk'])).toBe(false);
  });
  it('counts consecutive healthy days since the start', () => {
    expect(flagProgress(goal(), { '2026-12-09': ok }, '2026-12-10')).toMatchObject({ streak: 1, broken: false, done: false });
    expect(flagProgress(goal(), { '2026-12-09': ok, '2026-12-10': ok, '2026-12-11': ok }, '2026-12-11')).toMatchObject({ streak: 3, done: true });
  });
  it('breaks on a missed or unhealthy day but not on today before check-in', () => {
    expect(flagProgress(goal(), { '2026-12-09': ok }, '2026-12-11')).toMatchObject({ broken: true, streak: 1 });
    expect(flagProgress(goal(), { '2026-12-09': ok, '2026-12-10': bad }, '2026-12-11')).toMatchObject({ broken: true });
    expect(flagProgress(goal(), { '2026-12-09': ok, '2026-12-10': ok }, '2026-12-11')).toMatchObject({ broken: false, streak: 2, done: false });
  });
  it('spots healthy restaurants', () => { expect(isHealthyRestaurant(['Salads', 'Healthy'])).toBe(true); expect(isHealthyRestaurant(['Biryani'])).toBe(false); });
});

describe('Explorer passport', () => {
  it('counts unique places', () => expect(uniqueCount(['a', 'b', 'a', undefined])).toBe(2));
  it('finds reached and next milestones', () => {
    expect(reached('dineout', 6).map((m) => m.at)).toEqual([3, 6]);
    expect(nextMilestone('dineout', 6)?.at).toBe(10);
    expect(nextMilestone('food', 12)).toBeNull();
    expect(MILESTONES.dineout.at(-1)?.at).toBe(10);
  });
});
