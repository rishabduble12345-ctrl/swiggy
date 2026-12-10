// Model adapter for the Anthropic Messages API. Runs only on the server; the key never leaves it.
import type { ModelFn } from '../../src/lib/agent/loop';

const ENDPOINT = 'https://api.anthropic.com/v1/messages';

/** Returns a model function when AI_API_KEY is set, otherwise undefined (rules run instead). */
export function modelFromEnv(env: NodeJS.ProcessEnv = process.env, fetchFn: typeof fetch = fetch): ModelFn | undefined {
  const key = env.AI_API_KEY?.trim();
  if (!key) return undefined;
  const model = env.AI_MODEL?.trim() || 'claude-sonnet-5-5';
  return async ({ system, messages, tools }) => {
    const res = await fetchFn(ENDPOINT, {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 700, system, messages, tools }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`model request failed with status ${res.status}`);
    const body = (await res.json()) as { stop_reason?: string; content?: unknown[] };
    return { stop_reason: body.stop_reason ?? 'end_turn', content: (body.content ?? []) as any };
  };
}
