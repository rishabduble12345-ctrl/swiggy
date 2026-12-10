import { describe, expect, it } from 'vitest';
import { describeStep } from './steps';

const step = (tool: string, input: unknown, ok = true, output = '{}') => ({ n: 1, tool, input, ok, output });

describe('describeStep', () => {
  it('describes a search in words', () => {
    expect(describeStep(step('search_restaurants', { cuisine: 'Biryani' }))).toEqual({ label: 'Searched restaurants', detail: 'Biryani', ok: true });
  });
  it('mentions the code and the booking details', () => {
    expect(describeStep(step('apply_coupon', { code: 'FREEDELIVERY' })).detail).toBe('code FREEDELIVERY');
    expect(describeStep(step('book_table', { guests: 2, time: '19:00' })).detail).toBe('2 guests at 19:00');
  });
  it('turns an error code into a sentence and never shows raw data', () => {
    const v = describeStep(step('apply_coupon', { code: 'X' }, false, 'error: unknown_code'));
    expect(v).toEqual({ label: 'Checked a campus code', detail: 'That code does not exist', ok: false });
    const all = describeStep(step('search_restaurants', {}, true, '{"count":5,"restaurants":[{"id":"a"}]}'));
    expect(JSON.stringify(all)).not.toContain('restaurants":[');
  });
  it('has a fallback for unknown tools and errors', () => {
    expect(describeStep(step('mystery', {})).label).toBe('Did a step');
    expect(describeStep(step('get_menu', {}, false, 'error: weird')).detail).toBe('That did not work');
  });
});
