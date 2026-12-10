import { describe, expect, it } from 'vitest';
import { summarise } from './cart';

describe('Campus Pass free delivery in summarise', () => {
  it('charges the normal fee below the free-delivery threshold', () => {
    expect(summarise(300).deliveryFee).toBe(25);
  });
  it('waives the fee on a pilot campus', () => {
    expect(summarise(300, { passFreeDelivery: true }).deliveryFee).toBe(0);
    expect(summarise(300, { passFreeDelivery: true }).total).toBe(300);
  });
  it('leaves the fee unchanged when the flag is off', () => {
    expect(summarise(300, { passFreeDelivery: false }).deliveryFee).toBe(25);
  });
});
