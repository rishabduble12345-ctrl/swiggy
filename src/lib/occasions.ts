// Shared budget for occasion group orders. Uses the same group discount as the group page.
import { groupDiscount, groupDiscountRate } from './logic';

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 10;

export type SharedBudget = {
  people: number;
  total: number;      // budget before the group saving
  saving: number;     // group saving on the total, capped
  rate: number;       // group saving rate for this party size
  payable: number;    // total after saving
  perPerson: number;  // payable split, rounded up so nobody is short
};

export function sharedBudget(total: number, people: number): SharedBudget {
  const n = Math.min(MAX_PEOPLE, Math.max(MIN_PEOPLE, Math.round(people)));
  const amount = Math.max(0, Math.round(total));
  const saving = groupDiscount(amount, n);
  const payable = amount - saving;
  return {
    people: n,
    total: amount,
    saving,
    rate: groupDiscountRate(n),
    payable,
    perPerson: Math.ceil(payable / n),
  };
}
