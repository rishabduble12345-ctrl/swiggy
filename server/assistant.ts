// Agentic assistant. Tools run on the server against the catalog and the order context sent by the browser.
// Anything that changes state (add to cart, file a credit, navigate) is returned as a proposal.
// The browser applies a proposal only after the user confirms it.
import { DISHES, PRICE_CHECK, RESTAURANTS, RULES } from '../src/data/campus';
import { arrivalWindow, autoCredit, evaluateArrival, groupDiscount, groupDiscountRate, inr, nextGroupTier } from '../src/lib/logic';
import { getMenu, getRestaurants } from './mcp';

export type OrderCtx = { id: string; placedAt: number; etaMinutes: number; windowMinutes: number; total: number; arrivedAt: number | null; creditFiled: boolean };
export type Proposal = { id: string; type: 'add_to_cart' | 'file_credit' | 'navigate'; label: string; payload: Record<string, unknown> };
export type TraceItem = { tool: string; input: unknown; output: unknown };
export type AssistantResult = { reply: string; trace: TraceItem[]; proposals: Proposal[] };

const ALLOWED_PAGES = ['/discover', '/group', '/checkout', '/track', '/help', '/price-check', '/validate', '/insights', '/pilot', '/profile'];
const uid = () => Math.random().toString(36).slice(2, 9);

type Ctx = { orders: OrderCtx[] };

const TOOLS = [
  { name: 'search_restaurants', description: 'Search restaurants by name or cuisine. Returns rating, ETA and price band.', input_schema: { type: 'object', properties: { query: { type: 'string' } } } },
  { name: 'get_menu', description: 'Get the menu for a restaurant id.', input_schema: { type: 'object', properties: { restaurant_id: { type: 'string' } }, required: ['restaurant_id'] } },
  { name: 'best_group_discount', description: 'Compute the group discount for a subtotal and number of members. Tiers: 2 people 5%, 3-4 people 10%, 5+ people 15%, capped at ₹150.', input_schema: { type: 'object', properties: { subtotal: { type: 'number' }, members: { type: 'number' } }, required: ['subtotal', 'members'] } },
  { name: 'check_arrival_window', description: 'Check whether an order arrived inside its window, and whether a credit applies.', input_schema: { type: 'object', properties: { order_id: { type: 'string' } }, required: ['order_id'] } },
  { name: 'run_price_check', description: 'Compare eight common dishes with three anonymised rivals on campus (illustrative sample).', input_schema: { type: 'object', properties: {} } },
  { name: 'file_compensation', description: 'Propose an automatic credit for a late or missed order. The user must confirm.', input_schema: { type: 'object', properties: { order_id: { type: 'string' } }, required: ['order_id'] } },
  { name: 'add_to_cart', description: 'Propose adding a dish to the cart. The user must confirm.', input_schema: { type: 'object', properties: { dish_id: { type: 'string' }, qty: { type: 'number' } }, required: ['dish_id'] } },
  { name: 'open_page', description: 'Propose opening an app page. The user must confirm.', input_schema: { type: 'object', properties: { path: { type: 'string', enum: ALLOWED_PAGES } }, required: ['path'] } },
];

async function runTool(name: string, input: any, ctx: Ctx, proposals: Proposal[]): Promise<unknown> {
  switch (name) {
    case 'search_restaurants': {
      const { data } = await getRestaurants();
      const q = String(input?.query ?? '').toLowerCase();
      return (data as typeof RESTAURANTS).filter((r) => !q || r.name.toLowerCase().includes(q) || r.cuisine.toLowerCase().includes(q))
        .map((r) => ({ id: r.id, name: r.name, rating: r.rating, eta: r.etaMinutes, priceBand: r.priceBand }));
    }
    case 'get_menu': {
      const { data } = await getMenu(String(input.restaurant_id));
      return (data as typeof DISHES).map((d) => ({ id: d.id, name: d.name, price: d.price, veg: d.veg === 'veg' }));
    }
    case 'best_group_discount': {
      const subtotal = Number(input.subtotal) || 0;
      const members = Math.max(1, Math.floor(Number(input.members) || 1));
      return {
        discount: groupDiscount(subtotal, members),
        rate: groupDiscountRate(members),
        nextTier: nextGroupTier(members),
        note: `Saving on ${inr(subtotal)} with ${members} people: ${inr(groupDiscount(subtotal, members))}`,
      };
    }
    case 'check_arrival_window': {
      const o = ctx.orders.find((x) => x.id === input.order_id);
      if (!o) return { error: 'Order not found in this session' };
      const w = arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes);
      const status = evaluateArrival(w, o.arrivedAt, Date.now());
      return { status, creditDue: autoCredit(status, o.total), creditFiled: o.creditFiled };
    }
    case 'run_price_check':
      return {
        note: PRICE_CHECK.note,
        rows: PRICE_CHECK.dishes.map((d) => ({ dish: d.dish, ours: d.ours, gapVsCheapestRival: d.ours - Math.min(d.rivalA, d.rivalB, d.rivalC) })),
      };
    case 'file_compensation': {
      const o = ctx.orders.find((x) => x.id === input.order_id);
      if (!o) return { error: 'Order not found in this session' };
      const w = arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes);
      const status = evaluateArrival(w, o.arrivedAt, Date.now());
      const amount = autoCredit(status, o.total);
      if (o.creditFiled) return { status, message: 'A credit was already applied to this order.' };
      if (amount <= 0) return { status, message: 'No credit is due. The order arrived on time.' };
      proposals.push({ id: uid(), type: 'file_credit', label: `Add ${inr(amount)} credit for order ${o.id}`, payload: { orderId: o.id, amount } });
      return { status, amount, message: 'Credit proposed. Waiting for your confirmation.' };
    }
    case 'add_to_cart': {
      const d = DISHES.find((x) => x.id === input.dish_id);
      if (!d) return { error: 'Unknown dish' };
      const qty = Math.min(10, Math.max(1, Math.floor(Number(input.qty) || 1)));
      proposals.push({ id: uid(), type: 'add_to_cart', label: `Add ${qty} × ${d.name} (${inr(d.price)} each)`, payload: { dishId: d.id, qty } });
      return { message: 'Proposed. Waiting for your confirmation.' };
    }
    case 'open_page': {
      const path = String(input.path);
      if (!ALLOWED_PAGES.includes(path)) return { error: 'Page not allowed' };
      proposals.push({ id: uid(), type: 'navigate', label: `Open ${path}`, payload: { path } });
      return { message: 'Proposed. Waiting for your confirmation.' };
    }
    default:
      return { error: `Unknown tool ${name}` };
  }
}

// ---------- Deterministic planner (runs when AI_API_KEY is not set) ----------
async function planWithRules(message: string, ctx: Ctx, trace: TraceItem[], proposals: Proposal[]): Promise<string> {
  const m = message.toLowerCase();
  const num = (re: RegExp, d: number) => { const x = message.match(re); return x ? Number(x[1]) : d; };
  const call = async (tool: string, input: any) => {
    const output = await runTool(tool, input, ctx, proposals);
    trace.push({ tool, input, output });
    return output as any;
  };

  if (/late|refund|credit|compensat|missed|window/.test(m)) {
    const order = ctx.orders[0];
    if (!order) return 'I can\'t see an order in this session yet. Place an order first, then ask again.';
    const check = await call('check_arrival_window', { order_id: order.id });
    if (check.status === 'on_time' || check.status === 'pending') return `Order ${order.id} is ${check.status === 'on_time' ? 'on time' : 'still inside its window'}, so no credit is due.`;
    await call('file_compensation', { order_id: order.id });
    return `Order ${order.id} is ${check.status}. I've proposed a ${inr(check.creditDue)} credit. Confirm below to add it to your wallet.`;
  }
  if (/price|cheap|rival|compare|costlier|higher/.test(m)) {
    const pc = await call('run_price_check', {});
    const avgGap = Math.round(pc.rows.reduce((s: number, r: any) => s + r.gapVsCheapestRival, 0) / pc.rows.length);
    return `On the eight campus sample dishes, we are on average ${inr(avgGap)} above the cheapest rival. The full table is on the Price check page.`;
  }
  if (/split|group|friends|saving|discount|save/.test(m)) {
    const subtotal = num(/₹\s?(\d+)|rs\.?\s?(\d+)|(\d{3,4})/i, 600);
    const members = num(/(\d+)\s*(people|friends|of us|students|members)/i, 3);
    const r = await call('best_group_discount', { subtotal, members });
    return `${r.note}. ${r.nextTier ? `Add ${r.nextTier.moreMembers} more ${r.nextTier.moreMembers === 1 ? 'person' : 'people'} to reach ${Math.round(r.nextTier.rate * 100)}%.` : 'You are at the top tier.'}`;
  }
  if (/survey|validate|question/.test(m)) {
    await call('open_page', { path: '/validate' });
    return 'The on-campus survey is the place to share your view. I\'ve proposed opening it.';
  }
  if (/order|hungry|eat|craving|biryani|pizza|burger|dosa|noodle|chai|food|dinner|lunch/.test(m)) {
    const found = await call('search_restaurants', { query: '' });
    const keyword = (m.match(/biryani|pizza|burger|dosa|noodle|chai|sandwich|kebab|tikka|paneer/) ?? [''])[0];
    const dish = keyword ? DISHES.find((d) => d.name.toLowerCase().includes(keyword)) : undefined;
    if (dish) {
      await call('add_to_cart', { dish_id: dish.id, qty: 1 });
      return `${dish.name} at ${RESTAURANTS.find((r) => r.id === dish.restaurantId)?.name} is ${inr(dish.price)}. I've proposed adding one to your cart.`;
    }
    const top = found.slice(0, 3).map((r: any) => `${r.name} (★ ${r.rating})`).join(', ');
    return `Top rated restaurants on campus: ${top}. Tell me a dish, like "biryani", and I'll propose adding it.`;
  }
  return 'I can search restaurants, plan a group discount, check a late delivery, run the price check, or open the survey. What would you like?';
}

// ---------- LLM tool loop (runs when AI_API_KEY is set) ----------
async function planWithModel(message: string, ctx: Ctx, trace: TraceItem[], proposals: Proposal[], key: string, model: string): Promise<string> {
  const system = [
    'You are the Swiggy Campus assistant for students at a campus with hostel group orders.',
    'Use tools for every fact about restaurants, prices, discounts and orders. Never invent ratings or prices.',
    'Anything that changes the cart, a credit or the page is proposed with a tool and needs the user to confirm.',
    `Free delivery is above ₹${RULES.freeDeliveryAbove}. Late credit is ${inr(RULES.lateCreditAmount)}. Keep answers short.`,
    `Orders in this session: ${JSON.stringify(ctx.orders.map((o) => ({ id: o.id, total: o.total, arrivedAt: o.arrivedAt })))}`,
  ].join('\n');
  const messages: any[] = [{ role: 'user', content: message }];
  for (let step = 0; step < 6; step++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 800, system, tools: TOOLS, messages }),
    });
    if (!res.ok) throw new Error(`Model request failed (${res.status})`);
    const body: any = await res.json();
    messages.push({ role: 'assistant', content: body.content });
    if (body.stop_reason !== 'tool_use') {
      return body.content.filter((b: any) => b.type === 'text').map((b: any) => b.text).join('\n').trim() || 'Done.';
    }
    const results = [];
    for (const block of body.content.filter((b: any) => b.type === 'tool_use')) {
      const output = await runTool(block.name, block.input, ctx, proposals);
      trace.push({ tool: block.name, input: block.input, output });
      results.push({ type: 'tool_result', tool_use_id: block.id, content: JSON.stringify(output) });
    }
    messages.push({ role: 'user', content: results });
  }
  return 'I ran out of steps for this request. Try a shorter question.';
}

export async function runAssistant(message: string, ctx: Ctx): Promise<AssistantResult & { mode: 'model' | 'rules' }> {
  const trace: TraceItem[] = [];
  const proposals: Proposal[] = [];
  const key = process.env.AI_API_KEY || '';
  const model = process.env.AI_MODEL || 'claude-sonnet-5-5';
  let reply: string;
  let mode: 'model' | 'rules' = 'rules';
  if (key) {
    try {
      reply = await planWithModel(message, ctx, trace, proposals, key, model);
      mode = 'model';
    } catch (err) {
      console.warn('[assistant] model unavailable, using rules:', err instanceof Error ? err.message : err);
      reply = await planWithRules(message, ctx, trace, proposals);
    }
  } else {
    reply = await planWithRules(message, ctx, trace, proposals);
  }
  return { reply, trace, proposals, mode };
}
