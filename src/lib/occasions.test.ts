import { describe, expect, it } from 'vitest';
import { sharedBudget } from './occasions';

describe('sharedBudget', () => {
  it('applies the 5% rate for two people', () => {
    const b = sharedBudget(1000, 2);
    expect(b.rate).toBe(0.05);
    expect(b.saving).toBe(50);
    expect(b.payable).toBe(950);
    expect(b.perPerson).toBe(475);
  });
  it('applies the 15% rate for five people and caps the saving at the group cap', () => {
    const b = sharedBudget(2000, 5);
    expect(b.rate).toBe(0.15);
    expect(b.saving).toBe(150);
    expect(b.payable).toBe(1850);
    expect(b.perPerson).toBe(370);
  });
  it('rounds the per-person share up so the group never falls short', () => {
    const b = sharedBudget(100, 3); // 10% off -> 90 payable across 3
    expect(b.payable).toBe(90);
    expect(b.perPerson).toBe(30);
    const odd = sharedBudget(501, 2); // 5% off -> 476 payable (saving rounds to 25)
    expect(odd.perPerson * odd.people).toBeGreaterThanOrEqual(odd.payable);
  });
  it('clamps the party size and ignores negative budgets', () => {
    expect(sharedBudget(500, 1).people).toBe(2);
    expect(sharedBudget(500, 40).people).toBe(10);
    expect(sharedBudget(-200, 4).total).toBe(0);
  });
});
