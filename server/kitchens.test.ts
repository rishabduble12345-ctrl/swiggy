import { beforeEach, describe, expect, it } from 'vitest';
import { apply, list, reset } from './kitchens';

const ok = { kitchen: 'Test Kitchen', owner: 'Asha', phone: '98765 43210', area: 'Near gate', meals: ['lunch', 'lunch', 'brunch'], pricePerMeal: 80, capacity: 30 };
beforeEach(reset);

describe('kitchen applications', () => {
  it('accepts a good application and cleans it', () => {
    const a = apply({ ...ok, kitchen: '<b>Test</b> Kitchen' });
    expect(a.meals).toEqual(['lunch']);
    expect(a.kitchen).not.toContain('<');
    expect(list()).toHaveLength(1);
  });
  it('rejects bad input', () => {
    expect(() => apply({ ...ok, phone: '123' })).toThrow();
    expect(() => apply({ ...ok, meals: [] })).toThrow();
    expect(() => apply({ ...ok, pricePerMeal: 5 })).toThrow();
    expect(() => apply({ ...ok, capacity: 0 })).toThrow();
  });
  it('limits one connection to 5 an hour', () => {
    for (let i = 0; i < 5; i++) apply(ok, 'ip');
    expect(() => apply(ok, 'ip')).toThrow(/Too many/);
  });
});
