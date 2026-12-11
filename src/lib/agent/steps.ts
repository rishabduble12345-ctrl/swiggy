// Plain-language descriptions of what the agent did, for the "How I got this" list.
import type { TraceStep } from './types';

const LABELS: Record<string, string> = {
  search_restaurants: 'Searched restaurants',
  get_menu: 'Opened a menu',
  build_cart: 'Priced your items',
  apply_coupon: 'Checked a campus code',
  create_group_order: 'Set up a group order',
  add_to_group: 'Added to the group order',
  compute_group_saving: 'Worked out the group saving',
  check_arrival_window: 'Checked your arrival window',
  track_order: 'Looked up your order',
  file_compensation_claim: 'Prepared a claim',
  book_table: 'Prepared a table booking',
  run_price_check: 'Compared prices with rivals',
  open_validation_survey: 'Found the survey',
  suggest_food: 'Picked food for your mood',
  talk_to_person: 'Found the customer team chat',
  suggest_cook_or_order: 'Compared cooking with ordering',
  place_order: 'Prepared your order',
};

const ERRORS: Record<string, string> = {
  not_on_campus: 'That restaurant does not deliver to your campus',
  conflict: 'Your cart already has another restaurant',
  invalid_dish: 'That dish is not on the menu',
  no_cart: 'Your cart is empty',
  unknown_code: 'That code does not exist',
  coupon_rejected: 'The code does not apply to this cart',
  no_order: 'No order found',
  no_group: 'You are not in a group yet',
  not_found: 'Nothing found',
  booking_invalid: 'That booking is not possible',
  not_eligible: 'Not eligible right now',
  invalid_input: 'I could not read that request',
  unknown_tool: 'I could not do that',
};

const words = (v: unknown): string => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** What the agent was asked, in a few words: "Biryani", "code FREEDELIVERY", "2 guests at 19:00". */
function about(tool: string, input: unknown): string {
  const i = (input ?? {}) as Record<string, unknown>;
  switch (tool) {
    case 'search_restaurants': return [words(i.cuisine), words(i.query), i.vegOnly ? 'vegetarian' : ''].filter(Boolean).join(', ');
    case 'apply_coupon': return words(i.code) && `code ${words(i.code)}`;
    case 'book_table': return [i.guests ? `${words(i.guests)} guests` : '', words(i.time) && `at ${words(i.time)}`].filter(Boolean).join(' ');
    case 'compute_group_saving': return i.people ? `${words(i.people)} people` : '';
    case 'suggest_cook_or_order': return i.people ? `${words(i.people)} people` : '';
    case 'file_compensation_claim': return words(i.issue);
    default: return '';
  }
}

export type StepView = { label: string; detail: string; ok: boolean };

export function describeStep(step: TraceStep): StepView {
  const label = LABELS[step.tool] ?? 'Did a step';
  const topic = about(step.tool, step.input);
  if (step.ok) return { label, detail: topic, ok: true };
  const code = step.output.replace(/^error:\s*/, '');
  return { label, detail: ERRORS[code] ?? 'That did not work', ok: false };
}
