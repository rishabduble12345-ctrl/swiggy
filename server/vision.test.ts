import { describe, expect, it, vi } from 'vitest';
import { parseDataUrl, readFoodPhoto } from './vision';

const img = { mediaType: 'image/jpeg', data: 'AAAA' };
const reply = (text: string) => vi.fn(async () => new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200 })) as unknown as typeof fetch;

describe('vision', () => {
  it('accepts small images only', () => {
    expect(parseDataUrl('data:image/jpeg;base64,AAAA')).toEqual(img);
    expect(parseDataUrl('data:text/html;base64,AAAA')).toBeNull();
    expect(parseDataUrl('data:image/png;base64,' + 'A'.repeat(700_000))).toBeNull();
    expect(parseDataUrl('not a data url')).toBeNull();
  });
  it('does nothing without a key', async () => {
    const f = vi.fn();
    expect(await readFoodPhoto(img, {}, f as never)).toEqual({ terms: [], fallback: true });
    expect(f).not.toHaveBeenCalled();
  });
  it('keeps only known food ids from the reply', async () => {
    const out = await readFoodPhoto(img, { AI_API_KEY: 'k' }, reply('Sure: ["pizza","hack","momos"]'));
    expect(out).toEqual({ terms: ['pizza', 'momos'], fallback: false });
  });
  it('survives a garbled reply and a failed call', async () => {
    expect((await readFoodPhoto(img, { AI_API_KEY: 'k' }, reply('no idea'))).terms).toEqual([]);
    const bad = vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch;
    await expect(readFoodPhoto(img, { AI_API_KEY: 'k' }, bad)).rejects.toThrow();
  });
});
