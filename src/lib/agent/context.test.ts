import { describe, expect, it } from 'vitest';
import { sanitizeContext } from './context';

describe('sanitizeContext', () => {
  it('gives safe defaults for an empty or malformed body', () => {
    const c = sanitizeContext(null, 123);
    expect(c.campusId).toBe('lakeview');
    expect(c.cart.lines).toEqual([]);
    expect(c.orders).toEqual([]);
    expect(c.memory).toEqual({ diet: 'any', budget: null });
    expect(c.now).toBe(123);
  });
  it('keeps valid fields and caps long text and list sizes', () => {
    const long = 'x'.repeat(500);
    const orders = Array.from({ length: 50 }, (_, i) => ({ id: `CG${i}`, total: 100, restaurantName: long }));
    const c = sanitizeContext({ campusId: 'maple-hill', memberName: long, orders, memory: { diet: 'veg', budget: 300 } }, 1);
    expect(c.campusId).toBe('maple-hill');
    expect(c.memberName.length).toBe(40);
    expect(c.orders.length).toBe(20);
    expect(c.orders[0].restaurantName.length).toBe(80);
    expect(c.memory).toEqual({ diet: 'veg', budget: 300 });
  });
});
