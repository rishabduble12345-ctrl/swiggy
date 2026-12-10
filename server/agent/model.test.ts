import { describe, expect, it, vi } from 'vitest';
import { modelFromEnv } from './model';

describe('modelFromEnv', () => {
  it('returns nothing without a key, so the rules run', () => {
    expect(modelFromEnv({} as NodeJS.ProcessEnv)).toBeUndefined();
    expect(modelFromEnv({ AI_API_KEY: '   ' } as NodeJS.ProcessEnv)).toBeUndefined();
  });
  it('sends the key only in the request header and returns the model turn', async () => {
    const fetchFn = vi.fn(async () => new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Hi' }] }), { status: 200 }));
    const model = modelFromEnv({ AI_API_KEY: 'test-key-123', AI_MODEL: 'claude-test' } as NodeJS.ProcessEnv, fetchFn as unknown as typeof fetch)!;
    const turn = await model({ system: 's', messages: [], tools: [] });
    expect(turn.content).toEqual([{ type: 'text', text: 'Hi' }]);
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect((init.headers as Record<string, string>)['x-api-key']).toBe('test-key-123');
    expect(JSON.parse(String(init.body)).model).toBe('claude-test');
  });
  it('throws on an error status so the loop can fall back', async () => {
    const fetchFn = vi.fn(async () => new Response('no', { status: 401 }));
    const model = modelFromEnv({ AI_API_KEY: 'k' } as NodeJS.ProcessEnv, fetchFn as unknown as typeof fetch)!;
    await expect(model({ system: 's', messages: [], tools: [] })).rejects.toThrow(/401/);
  });
});
