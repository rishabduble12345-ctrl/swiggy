import { describe, expect, it, vi } from 'vitest';
import { listDishes, listRestaurantsFor } from '../../data/repository';
import { MAX_STEPS, runAgent, type ModelFn } from './loop';
import { baseContext, sampleRestaurantAndDish } from './fixtures';

describe('runAgent with the rule planner (no key)', () => {
  it('answers a status question with one trace step and no proposals', async () => {
    const r = await runAgent('where is my order', baseContext({ orders: [] }));
    expect(r.mode).toBe('rules');
    expect(r.fallback).toBe(false);
    expect(r.trace.map((s) => s.tool)).toEqual(['track_order']);
    expect(r.trace[0].ok).toBe(false); // no order yet
    expect(r.proposals).toEqual([]);
  });
  it('turns an add request into a proposal, not a change', async () => {
    const { d } = sampleRestaurantAndDish();
    const r = await runAgent(`add 2 ${d.name}`, baseContext());
    expect(r.trace[0].tool).toBe('build_cart');
    expect(r.proposals).toEqual([expect.objectContaining({ kind: 'add_to_cart' })]);
  });
  it('replies in Hindi for a Hindi request', async () => {
    const r = await runAgent('बिरयानी ढूंढो', baseContext());
    expect(r.lang).toBe('hi');
    expect(r.reply).toMatch(/[ऀ-ॿ]/);
  });
  it('gives help for a greeting', async () => {
    const r = await runAgent('hi', baseContext());
    expect(r.trace).toEqual([]);
    expect(r.reply.length).toBeGreaterThan(20);
  });
});

describe('runAgent with a model', () => {
  it('runs a tool the model asks for, then returns its final text', async () => {
    const campus = listRestaurantsFor('lakeview')[0];
    const model: ModelFn = vi.fn()
      .mockResolvedValueOnce({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'get_menu', input: { restaurantId: campus.id } }] })
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Here is the menu.' }] });
    const r = await runAgent('menu please', baseContext(), { model });
    expect(r.mode).toBe('model');
    expect(r.reply).toBe('Here is the menu.');
    expect(r.trace).toHaveLength(1);
    expect(r.trace[0]).toMatchObject({ tool: 'get_menu', ok: true });
    // The second call carries the tool result back to the model.
    const second = (model as any).mock.calls[1][0].messages;
    expect(JSON.stringify(second)).toContain('tool_result');
  });
  it('sends invalid tool input back as an error instead of crashing', async () => {
    const model: ModelFn = vi.fn()
      .mockResolvedValueOnce({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'get_menu', input: { nope: 1 } }] })
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Sorry.' }] });
    const r = await runAgent('x', baseContext(), { model });
    expect(r.trace[0]).toMatchObject({ tool: 'get_menu', ok: false });
    expect(JSON.stringify((model as any).mock.calls[1][0].messages)).toContain('"is_error":true');
  });
  it('reports an unknown tool name as an error step', async () => {
    const model: ModelFn = vi.fn()
      .mockResolvedValueOnce({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't1', name: 'delete_everything', input: {} }] })
      .mockResolvedValueOnce({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Okay.' }] });
    const r = await runAgent('x', baseContext(), { model });
    expect(r.trace[0]).toMatchObject({ tool: 'delete_everything', ok: false });
  });
  it('falls back to the rules when the model fails, and says so', async () => {
    const model: ModelFn = vi.fn(async () => { throw new Error('network down'); });
    const r = await runAgent('where is my order', baseContext(), { model });
    expect(r.fallback).toBe(true);
    expect(r.mode).toBe('rules');
    expect(r.reply.length).toBeGreaterThan(0);
  });
  it('stops after the step limit instead of looping', async () => {
    const model = vi.fn(async () => ({ stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 't', name: 'run_price_check', input: {} }] })) as unknown as ModelFn;
    const r = await runAgent('x', baseContext(), { model });
    expect(r.trace).toHaveLength(MAX_STEPS);
    expect(r.reply.length).toBeGreaterThan(0);
  });
});
