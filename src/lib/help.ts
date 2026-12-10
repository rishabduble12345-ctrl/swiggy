// Help hub rules. Each issue says exactly what this build does, and nothing it cannot do.
import type { Order } from '../store';
import { autoCredit, arrivalWindow, evaluateArrival, inr } from './logic';
import { orderStatus, refundState } from './orders';

export type HelpIssueId = 'late' | 'wrong' | 'refund' | 'payment';

export type HelpIssue = {
  id: HelpIssueId;
  title: string;
  what: string;   // what this build does, in one sentence
  when: string;   // honest time: what the student will see and when
  kind: 'credit' | 'claim' | 'info';
};

export const HELP_ISSUES: HelpIssue[] = [
  {
    id: 'late',
    title: 'My order was late',
    what: 'If the order missed its arrival window, the late credit is added to your wallet.',
    when: 'Added to the wallet on this device straight away.',
    kind: 'credit',
  },
  {
    id: 'wrong',
    title: 'Wrong or missing item',
    what: 'Records a case for the order, with the items you name.',
    when: 'Recorded here. This build does not send it to the restaurant, so no credit is issued.',
    kind: 'claim',
  },
  {
    id: 'refund',
    title: 'Where is my refund?',
    what: 'Shows the credit and refund status for the order.',
    when: 'Shown now. Bank refunds are not tracked in this build.',
    kind: 'info',
  },
  {
    id: 'payment',
    title: 'Payment failed or charged twice',
    what: 'Records a case for the payment problem.',
    when: 'Recorded here. This build cannot reverse a payment.',
    kind: 'claim',
  },
];

export type HelpOutcome =
  | { kind: 'credit'; amount: number }
  | { kind: 'claim'; text: string }
  | { kind: 'info'; text: string }
  | { kind: 'none'; text: string };

/** What happens when the student confirms an issue for an order. Pure; the page applies the result. */
export function resolveHelp(issue: HelpIssueId, order: Order | null, now: number): HelpOutcome {
  if (issue === 'refund') {
    if (!order) return { kind: 'info', text: 'Pick an order to see its refund status.' };
    const r = refundState(order, now);
    return { kind: 'info', text: `${r.label}. ${r.detail}` };
  }
  if (!order) return { kind: 'none', text: 'Pick the order this is about first.' };
  if (issue === 'late') {
    const status = evaluateArrival(arrivalWindow(order.placedAt, order.etaMinutes, order.windowMinutes), order.arrivedAt, now);
    const amount = autoCredit(status, order.total);
    if (order.creditFiled && order.credited > 0) return { kind: 'none', text: `A ${inr(order.credited)} credit is already on order ${order.id}.` };
    if (amount === 0) return { kind: 'none', text: 'This order arrived inside its window, so no late credit applies.' };
    return { kind: 'credit', amount };
  }
  if (issue === 'wrong') return { kind: 'claim', text: `Case recorded for order ${order.id}. It is kept on this device only.` };
  return { kind: 'claim', text: `Payment case recorded for order ${order.id}. It is kept on this device only.` };
}
