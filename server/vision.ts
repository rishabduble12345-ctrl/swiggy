// Reads a food photo and says which food types from our list it shows.
// Needs AI_API_KEY and runs only on the server. The photo is sent to the model for this one request,
// is never stored or logged, and the key never reaches the browser. Without a key, nothing is sent anywhere.
import { FOOD_IDS, sanitizeFoodIds } from '../src/lib/foodfinder';

const ENDPOINT = 'https://api.anthropic.com/v1/messages';
export const MAX_IMAGE_CHARS = 600_000; // base64 length, about 450 KB of image
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export function parseDataUrl(input: unknown): { mediaType: string; data: string } | null {
  const m = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(input ?? ''));
  if (!m || !TYPES.includes(m[1]) || m[2].length > MAX_IMAGE_CHARS) return null;
  return { mediaType: m[1], data: m[2] };
}

export type SnapResult = { terms: string[]; fallback: boolean };

export async function readFoodPhoto(image: { mediaType: string; data: string }, env: NodeJS.ProcessEnv = process.env, fetchFn: typeof fetch = fetch): Promise<SnapResult> {
  const key = env.AI_API_KEY?.trim();
  if (!key) return { terms: [], fallback: true };
  const res = await fetchFn(ENDPOINT, {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: env.AI_MODEL?.trim() || 'claude-sonnet-5-5',
      max_tokens: 100,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
          { type: 'text', text: `Which foods or drinks are in this picture? Answer with only a JSON array of at most 3 ids chosen from this list: ${JSON.stringify(FOOD_IDS)}. Use [] if none fit.` },
        ],
      }],
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`photo reading failed with status ${res.status}`);
  const body = (await res.json()) as { content?: { type: string; text?: string }[] };
  const text = (body.content ?? []).find((c) => c.type === 'text')?.text ?? '';
  const arr = /\[[^\]]*\]/.exec(text)?.[0];
  let parsed: unknown = [];
  try { parsed = arr ? JSON.parse(arr) : []; } catch { /* ignore */ }
  return { terms: sanitizeFoodIds(parsed), fallback: false };
}
