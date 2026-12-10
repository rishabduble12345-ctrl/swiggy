// Swiggy MCP adapter. One place for all calls to the Swiggy MCP server.
//
// Rules:
// - Tools are never guessed. The server's tool list is read at startup (tools/list) and logged,
//   so the mapping below can be written against the names it actually exposes.
// - TOOL_MAP is empty until Swiggy grants access and publishes tool names. Until then every
//   call falls back to the bundled campus dataset.
// - The badge reads "Live via Swiggy MCP" only when a mapped tool actually answered.

import { RESTAURANTS, DISHES } from '../src/data/campus';

export type Source = 'live' | 'dataset';

// Maps our operations to real Swiggy MCP tool names. Fill in after access is granted.
const TOOL_MAP: Partial<Record<'search_restaurants' | 'get_menu', string>> = {};

const MCP_URL = process.env.SWIGGY_MCP_URL || '';
const TIMEOUT_MS = 4000;
let discovered: string[] = [];
let lastError: string | null = null;

async function rpc(method: string, params: unknown = {}): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(MCP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method, params }),
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`MCP HTTP ${res.status}`);
    const body = (await res.json()) as { result?: unknown; error?: { message: string } };
    if (body.error) throw new Error(body.error.message);
    return body.result;
  } finally {
    clearTimeout(timer);
  }
}

/** Reads the server's tool list once at startup, for logging and for writing TOOL_MAP. */
export async function discoverTools(): Promise<void> {
  if (!MCP_URL) return;
  try {
    await rpc('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'swiggy-campus', version: '1.0.0' },
    });
    const result = (await rpc('tools/list')) as { tools?: { name: string }[] };
    discovered = (result.tools ?? []).map((t) => t.name);
    console.log('[mcp] tools exposed by server:', discovered.join(', ') || '(none)');
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    console.warn('[mcp] unavailable, using campus dataset:', lastError);
  }
}

export function sourceStatus(): Source {
  // Live only when a mapped tool exists on the server. Otherwise we say so honestly.
  const mapped = Object.values(TOOL_MAP).filter(Boolean) as string[];
  return mapped.length > 0 && mapped.every((t) => discovered.includes(t)) ? 'live' : 'dataset';
}

export function mcpDebug() {
  return { configured: Boolean(MCP_URL), discoveredTools: discovered, mappedTools: TOOL_MAP, lastError };
}

/** Restaurants for the app. Returns the dataset until TOOL_MAP has a live tool. */
export async function getRestaurants() {
  if (TOOL_MAP.search_restaurants && sourceStatus() === 'live') {
    try {
      const result = await rpc('tools/call', { name: TOOL_MAP.search_restaurants, arguments: {} });
      if (result) return { source: 'live' as const, data: result };
    } catch {
      // fall through to dataset
    }
  }
  return { source: 'dataset' as const, data: RESTAURANTS };
}

export async function getMenu(restaurantId: string) {
  if (TOOL_MAP.get_menu && sourceStatus() === 'live') {
    try {
      const result = await rpc('tools/call', { name: TOOL_MAP.get_menu, arguments: { restaurantId } });
      if (result) return { source: 'live' as const, data: result };
    } catch {
      // fall through to dataset
    }
  }
  return { source: 'dataset' as const, data: DISHES.filter((d) => d.restaurantId === restaurantId) };
}
