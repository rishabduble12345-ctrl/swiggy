import { beforeEach, describe, expect, it } from 'vitest';
import { counts, join, resetForTests } from './runs';

beforeEach(resetForTests);
describe('gate runs', () => {
  it('counts one join per device', () => {
    expect(join('devicedevice1', 'lakeview', '2026-03-10|lunch')).toBe(1);
    expect(join('devicedevice1', 'lakeview', '2026-03-10|lunch')).toBe(1);
    expect(join('devicedevice2', 'lakeview', '2026-03-10|lunch')).toBe(2);
    expect(counts('lakeview', '2026-03-10|lunch,2026-03-10|dinner')).toEqual({ '2026-03-10|lunch': 2, '2026-03-10|dinner': 0 });
  });
  it('rejects bad input', () => {
    expect(() => join('x', 'lakeview', '2026-03-10|lunch')).toThrow();
    expect(() => join('devicedevice1', 'lakeview', 'nope')).toThrow();
    expect(counts('lakeview', 'nope')).toEqual({});
  });
});
