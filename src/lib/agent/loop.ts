// The agent loop. Runs the rule planner, or a model that calls the same tools, and records every step.
import { TOOL_BY_NAME, toolSpecs } from './tools';
import { validate } from './schema';
import { detectLang, type Lang } from './i18n';
import { composeToolReply, HELP_TEXT, STEP_LIMIT_TEXT, UNKNOWN_TEXT } from './reply';
import { planRequest } from './planner';
import type { AgentCard, AgentContext, AgentResponse, Proposal, ToolResult, TraceStep } from './types';

export type ModelBlock = { type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; input: unknown };
export type ModelTurn = { stop_reason: string; content: ModelBlock[] };
export type ModelFn = (req: { system: string; messages: unknown[]; tools: ReturnType<typeof toolSpecs> }) => Promise<ModelTurn>;

export const MAX_STEPS = 6;

const SYSTEM = [
  'You are the Swiggy Campus assistant for students.',
  'Use the tools to look things up. Never invent restaurants, dishes, prices or order status.',
  'Anything that changes the cart, a group, a claim or a booking is a proposal: say the student must confirm it.',
  'Reply in the same language as the student (Hindi or English), in under 80 words.',
].join(' ');

type Run = { trace: TraceStep[]; proposals: Proposal[]; cards: AgentCard[] };

/** Validates and runs one tool. Records the step and any proposal. */
export function execute(name: string, input: unknown, ctx: AgentContext, run: Run): ToolResult {
  const tool = TOOL_BY_NAME.get(name);
  let result: ToolResult;
  if (!tool) result = { ok: false, error: 'unknown_tool' };
  else {
    const v = validate(tool.schema, input ?? {});
    result = v.ok ? tool.run(v.value, ctx) : { ok: false, error: 'invalid_input', data: { reason: v.error } };
  }
  const output = result.ok ? JSON.stringify(result.data).slice(0, 240) : `error: ${result.error}`;
  run.trace.push({ n: run.trace.length + 1, tool: name, input: input ?? {}, ok: result.ok, output });
  if (result.ok && result.proposal) run.proposals.push(result.proposal);
  if (result.ok) collectCards(name, result.data, run.cards);
  return result;
}

/** Turns search and menu results into cards the page can draw. */
function collectCards(tool: string, data: Record<string, unknown>, cards: AgentCard[]) {
  if (tool === 'search_restaurants' && Array.isArray(data.restaurants)) {
    for (const r of data.restaurants as any[]) cards.push({ kind: 'restaurant', id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, etaMinutes: r.etaMinutes });
  }
  if (tool === 'suggest_food' && Array.isArray(data.picks)) {
    for (const d of data.picks as any[]) cards.push({ kind: 'dish', restaurantId: String(d.restaurantId), id: d.dishId, name: `${d.dish} · ${d.restaurant}`, price: d.price, veg: Boolean(d.veg) });
  }
  if (tool === 'get_menu' && Array.isArray(data.dishes)) {
    for (const d of (data.dishes as any[]).slice(0, 6)) cards.push({ kind: 'dish', restaurantId: String(data.restaurantId), id: d.id, name: d.name, price: d.price, veg: Boolean(d.veg) });
  }
}

function runRules(message: string, ctx: AgentContext, lang: Lang): AgentResponse {
  const plan = planRequest(message, ctx);
  const run: Run = { trace: [], proposals: [], cards: [] };
  const parts: string[] = [];
  if (plan.help) parts.push(HELP_TEXT[lang]);
  else if (plan.ask) parts.push(plan.ask);
  for (const call of plan.calls) {
    const result = execute(call.name, call.input, ctx, run);
    parts.push(composeToolReply(lang, call.name, result));
  }
  if (parts.length === 0) parts.push(UNKNOWN_TEXT[lang]);
  return { reply: parts.join(' '), lang, mode: 'rules', fallback: false, trace: run.trace, proposals: run.proposals, cards: run.cards };
}

async function runModel(message: string, ctx: AgentContext, lang: Lang, model: ModelFn): Promise<AgentResponse> {
  const run: Run = { trace: [], proposals: [], cards: [] };
  const messages: unknown[] = [{ role: 'user', content: message }];
  const tools = toolSpecs();
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const turn = await model({ system: SYSTEM, messages, tools });
    if (turn.stop_reason !== 'tool_use') {
      const text = turn.content.filter((b): b is { type: 'text'; text: string } => b.type === 'text').map((b) => b.text).join(' ').trim();
      return { reply: text || UNKNOWN_TEXT[lang], lang, mode: 'model', fallback: false, trace: run.trace, proposals: run.proposals, cards: run.cards };
    }
    messages.push({ role: 'assistant', content: turn.content });
    const results = turn.content
      .filter((b): b is Extract<ModelBlock, { type: 'tool_use' }> => b.type === 'tool_use')
      .map((b) => {
        const result = execute(b.name, b.input, ctx, run);
        return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(result), is_error: !result.ok };
      });
    messages.push({ role: 'user', content: results });
  }
  return { reply: STEP_LIMIT_TEXT[lang], lang, mode: 'model', fallback: false, trace: run.trace, proposals: run.proposals, cards: run.cards };
}

/**
 * Answers one student message. With a model, the model chooses tools. If the model fails,
 * the rule planner answers instead and fallback is set. Without a model, the rules run.
 */
export async function runAgent(message: string, ctx: AgentContext, opts: { model?: ModelFn } = {}): Promise<AgentResponse> {
  const lang = detectLang(message);
  if (!opts.model) return runRules(message, ctx, lang);
  try {
    return await runModel(message, ctx, lang, opts.model);
  } catch {
    return { ...runRules(message, ctx, lang), fallback: true };
  }
}
