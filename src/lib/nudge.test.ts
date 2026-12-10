import { describe, expect, it } from 'vitest';
import { cookOrOrderNudge, greeting } from './nudge';

describe('cook or order nudge', () => {
  it('appears late at night and in exam week, not in the afternoon', () => {
    expect(cookOrOrderNudge(new Date(2026, 11, 10, 21, 40), false)).not.toBeNull();
    expect(cookOrOrderNudge(new Date(2026, 11, 10, 14, 0), false)).toBeNull();
    expect(cookOrOrderNudge(new Date(2026, 11, 10, 14, 0), true)).not.toBeNull();
  });
  it('quotes the group saving on the sample basket', () => {
    const n = cookOrOrderNudge(new Date(2026, 11, 10, 21, 40), false)!;
    expect(n.saving).toBe(60);
    expect(n.body).toContain('₹60');
  });
  it('keys include the day, so a dismissal lasts only that day', () => {
    expect(cookOrOrderNudge(new Date(2026, 11, 10, 22, 0), false)!.key).not.toBe(cookOrOrderNudge(new Date(2026, 11, 11, 22, 0), false)!.key);
  });
});

describe('greeting', () => {
  it('changes with the time of day', () => {
    expect(greeting(8)).toBe('Good morning');
    expect(greeting(13)).toBe('Good afternoon');
    expect(greeting(20)).toBe('Good evening');
  });
});
