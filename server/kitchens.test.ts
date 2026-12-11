import { beforeEach, describe, expect, it } from 'vitest';
import { apply, list, reset } from './kitchens';

const ok = { kitchen: 'Test Kitchen', owner: 'Asha', phone: '98765 43210', area: 'Near gate', meals: ['lunch', 'lunch', 'brunch'], pricePerMeal: 80, capacity: 30 };
beforeEach(reset);

describe('kitchen applications', () => {
  it('accepts a good application and cleans it', async () => {
    const a = await apply({ ...ok, kitchen: '<b>Test</b> Kitchen' });
    expect(a.meals).toEqual(['lunch']);
    expect(a.kitchen).not.toContain('<');
    expect(await list()).toHaveLength(1);
  });
  it('rejects bad input', async () => {
    await expect(apply({ ...ok, phone: '123' })).rejects.toThrow();
    await expect(apply({ ...ok, meals: [] })).rejects.toThrow();
    await expect(apply({ ...ok, pricePerMeal: 5 })).rejects.toThrow();
    await expect(apply({ ...ok, capacity: 0 })).rejects.toThrow();
  });
  it('limits one connection to 5 an hour', async () => {
    for (let i = 0; i < 5; i++) await apply(ok, 'ip');
    await expect(apply(ok, 'ip')).rejects.toThrow(/Too many/);
  });
});
