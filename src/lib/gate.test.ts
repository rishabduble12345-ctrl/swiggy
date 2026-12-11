import { describe, expect, it } from 'vitest';
import { atIST, gateCheck, openRuns, parseHM, runFromKey, untilLabel } from './gate';

const at = (day: string, hm: string) => atIST(day, hm);
describe('gate timing', () => {
  it('parses times', () => {
    expect(parseHM('23:30')).toBe(1410);
    expect(parseHM('9:05')).toBe(545);
    expect(parseHM('25:00')).toBeNull();
    expect(parseHM(null)).toBeNull();
  });
  it('11 pm order with an 11:30 pm gate and a 30 min window is tight, 10 pm is safe', () => {
    const day = '2026-03-10';
    expect(gateCheck(at(day, '23:15'), at(day, '23:45'), '23:30').state).toBe('tight');
    expect(gateCheck(at(day, '22:00'), at(day, '22:30'), '23:30').state).toBe('safe');
    expect(gateCheck(at(day, '23:40'), at(day, '23:55'), '23:30').state).toBe('closed');
    expect(gateCheck(at(day, '22:00'), at(day, '22:30'), '').state).toBe('unset');
  });
  it('margin edge: exactly 15 min is safe', () => {
    const day = '2026-03-10';
    expect(gateCheck(at(day, '22:30'), at(day, '23:00'), '23:15').state).toBe('safe');
    expect(gateCheck(at(day, '22:30'), at(day, '23:01'), '23:15').state).toBe('tight');
  });
  it('lists only runs still open and rolls to tomorrow', () => {
    const now = at('2026-03-10', '12:00');
    const r = openRuns(now);
    expect(r.map((x) => x.id)).toEqual(['lunch', 'dinner', 'breakfast', 'brunch']);
    expect(r[0].today).toBe(true);
    expect(r[2].day).toBe('2026-03-11');
    expect(openRuns(at('2026-03-10', '12:31'))[0].id).toBe('dinner');
  });
  it('restores a run from its key and counts down', () => {
    expect(runFromKey('2026-03-10|lunch')?.dropStart).toBe(at('2026-03-10', '13:15'));
    expect(runFromKey('bad')).toBeNull();
    expect(untilLabel(5 * 60000, 0)).toBe('5 min');
    expect(untilLabel(130 * 60000, 0)).toBe('2 h 10 min');
  });
});
