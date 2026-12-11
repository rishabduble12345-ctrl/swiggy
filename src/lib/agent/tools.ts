// The assistant's tools. Each has a typed schema, validates its input, and returns structured data.
// Tools never change state themselves: state changes come back as proposals the student must confirm.
import { suggestFood } from '../mood';
import { CAFES, DISHES, PRICE_CHECK, listDishes, listRestaurantsFor } from '../../data/repository';
import type { Dish, Restaurant } from '../../data/types';
import { COUPONS, couponEligibility, evaluateCoupon, summarise } from '../cart';
import { PASS_NAME, PASS_RULES, passBenefit } from '../membership';
import { cookOrOrderNudge } from '../nudge';
import { bookingFee, validateBooking } from '../dineout';
import { resolveHelp } from '../help';
import { inr, arrivalWindow, evaluateArrival, rankRestaurants } from '../logic';
import { orderStatus, refundState } from '../orders';
import { PILOT_CAMPUS_IDS } from '../pass';
import { sharedBudget } from '../occasions';
import type { ObjectSchema } from './schema';
import type { AgentContext, AgentOrder, ToolResult } from './types';

export type ToolDef = {
  name: string;
  description: string;
  schema: ObjectSchema;
  run: (input: any, ctx: AgentContext) => ToolResult;
};

const campusRestaurant = (id: string, ctx: AgentContext): Restaurant | null =>
  listRestaurantsFor(ctx.campusId).find((r) => r.id === id) ?? null;

/** The order named by id, or the latest order when no id is given. */
function pickOrder(ctx: AgentContext, orderId?: string): AgentOrder | null {
  if (orderId) return ctx.orders.find((o) => o.id === orderId) ?? null;
  return ctx.orders[0] ?? null;
}

const LINE_ITEMS = { type: 'object', properties: { dishId: { type: 'string', maxLength: 80 }, qty: { type: 'integer', minimum: 1, maximum: 10 } }, required: ['dishId', 'qty'] } as const;

export const TOOLS: ToolDef[] = [
  {
    name: 'search_restaurants',
    description: 'Find restaurants that deliver to the student\'s campus. Filter by cuisine, dish or name, and optionally vegetarian only.',
    schema: {
      type: 'object',
      properties: {
        query: { type: 'string', maxLength: 80, description: 'Restaurant name, dish or cuisine words' },
        cuisine: { type: 'string', maxLength: 40, description: 'A cuisine such as Biryani or South Indian' },
        vegOnly: { type: 'boolean', description: 'Only restaurants with vegetarian options' },
        maxResults: { type: 'integer', minimum: 1, maximum: 10 },
      },
    },
    run: (input, ctx) => {
      const query = String(input.query ?? '').toLowerCase().trim();
      const cuisine = String(input.cuisine ?? '').toLowerCase().trim();
      const veg = Boolean(input.vegOnly) || ctx.memory.diet === 'veg';
      const list = listRestaurantsFor(ctx.campusId).filter((r) => {
        if (cuisine && !r.cuisines.some((c) => c.toLowerCase().includes(cuisine))) return false;
        if (veg && !r.veg) return false;
        if (!query) return true;
        if (r.name.toLowerCase().includes(query) || r.cuisine.toLowerCase().includes(query)) return true;
        return listDishes(r.id).some((d) => d.name.toLowerCase().includes(query));
      });
      const max = input.maxResults ?? 5;
      const top = rankRestaurants(list, 'top').slice(0, max);
      return {
        ok: true,
        data: {
          count: list.length,
          restaurants: top.map((r) => ({ id: r.id, name: r.name, cuisine: r.cuisine, rating: r.rating, etaMinutes: r.etaMinutes })),
        },
      };
    },
  },
  {
    name: 'get_menu',
    description: 'List the dishes at one restaurant that delivers to the campus.',
    schema: { type: 'object', properties: { restaurantId: { type: 'string', maxLength: 80 } }, required: ['restaurantId'] },
    run: (input, ctx) => {
      const r = campusRestaurant(input.restaurantId, ctx);
      if (!r) return { ok: false, error: 'not_on_campus' };
      const dishes = listDishes(r.id).slice(0, 40);
      return {
        ok: true,
        data: { restaurantId: r.id, restaurant: r.name, dishes: dishes.map((d) => ({ id: d.id, name: d.name, price: d.price, veg: d.veg === 'veg' })) },
      };
    },
  },
  {
    name: 'build_cart',
    description: 'Price a set of dishes from one restaurant and propose adding them to the cart. Carts hold one restaurant at a time.',
    schema: {
      type: 'object',
      properties: {
        restaurantId: { type: 'string', maxLength: 80 },
        items: { type: 'array', items: LINE_ITEMS as unknown as ObjectSchema, minItems: 1, maxItems: 10 },
      },
      required: ['restaurantId', 'items'],
    },
    run: (input, ctx) => {
      const r = campusRestaurant(input.restaurantId, ctx);
      if (!r) return { ok: false, error: 'not_on_campus' };
      if (ctx.cart.restaurantId && ctx.cart.restaurantId !== r.id && ctx.cart.lines.length > 0) {
        return { ok: false, error: 'conflict', data: { currentRestaurantId: ctx.cart.restaurantId } };
      }
      const menu = listDishes(r.id);
      const lines: { dishId: string; name: string; qty: number; lineTotal: number }[] = [];
      for (const it of input.items as { dishId: string; qty: number }[]) {
        const dish = menu.find((d: Dish) => d.id === it.dishId);
        if (!dish) return { ok: false, error: 'invalid_dish', data: { dishId: it.dishId } };
        lines.push({ dishId: dish.id, name: dish.name, qty: it.qty, lineTotal: dish.price * it.qty });
      }
      const base = ctx.cart.restaurantId === r.id ? ctx.cart.subtotal : 0;
      const subtotal = base + lines.reduce((s, l) => s + l.lineTotal, 0);
      const money = summarise(subtotal, { passFreeDelivery: PILOT_CAMPUS_IDS.includes(ctx.campusId) });
      const added = lines.reduce((s, l) => s + l.lineTotal, 0);
      return {
        ok: true,
        data: { restaurant: r.name, lines, addedTotal: added, subtotal, deliveryFee: money.deliveryFee, total: money.total },
        proposal: {
          kind: 'add_to_cart',
          restaurantId: r.id,
          items: lines.map((l) => ({ dishId: l.dishId, qty: l.qty })),
          summary: `Add ${lines.reduce((s, l) => s + l.qty, 0)} item(s) from ${r.name} for ${inr(added)}`,
        },
      };
    },
  },
  {
    name: 'apply_coupon',
    description: 'Check a campus code against the current cart and propose applying it.',
    schema: { type: 'object', properties: { code: { type: 'string', minLength: 3, maxLength: 20 } }, required: ['code'] },
    run: (input, ctx) => {
      if (ctx.cart.lines.length === 0) return { ok: false, error: 'no_cart' };
      const code = String(input.code).toUpperCase();
      const res = evaluateCoupon(code, ctx.cart.subtotal, [], ctx.cart.restaurantId ? campusRestaurant(ctx.cart.restaurantId, ctx) : null);
      if (!res) return { ok: false, error: 'unknown_code' };
      if (!res.ok) return { ok: false, error: 'coupon_rejected', data: { code, reason: res.reason } };
      const saves = res.discount;
      return {
        ok: true,
        data: { code, discount: res.discount, deliveryWaived: res.deliveryWaived },
        proposal: { kind: 'apply_coupon', code, summary: `Apply ${code}: saves ${inr(saves)}${res.deliveryWaived ? ' and waives delivery' : ''}` },
      };
    },
  },
  {
    name: 'explain_offers',
    description: 'Explain which campus codes work at a restaurant and why, and what Campus Pass gives. Read only.',
    schema: { type: 'object', properties: { restaurantId: { type: 'string', maxLength: 80 } }, required: [] },
    run: (input, ctx) => {
      const id = typeof input.restaurantId === 'string' && input.restaurantId ? input.restaurantId : ctx.cart.restaurantId;
      const r = id ? campusRestaurant(id, ctx) : null;
      const pass = passBenefit(r, ctx.cart.lines, 25);
      return {
        ok: true,
        data: {
          restaurant: r?.name ?? null,
          coupons: COUPONS.map((c) => ({ code: c.code, ...couponEligibility(c, r), rule: c.scope?.rule ?? '' })),
          pass: { member: Boolean(ctx.passMember), covered: pass.covered, coverReason: pass.coverReason, freeDeliveryMin: PASS_RULES.freeDeliveryMin, itemPct: PASS_RULES.itemPct, itemCap: PASS_RULES.itemCap, minDishPrice: PASS_RULES.minDishPrice, worth: pass.worth, name: PASS_NAME },
        },
      };
    },
  },
  {
    name: 'create_group_order',
    description: 'Propose starting a shared group order at one restaurant. The group closes at the cut-off time.',
    schema: {
      type: 'object',
      properties: { restaurantId: { type: 'string', maxLength: 80 }, host: { type: 'string', minLength: 1, maxLength: 40 } },
      required: ['restaurantId', 'host'],
    },
    run: (input, ctx) => {
      const r = campusRestaurant(input.restaurantId, ctx);
      if (!r) return { ok: false, error: 'not_on_campus' };
      return {
        ok: true,
        data: { restaurant: r.name },
        proposal: { kind: 'create_group', restaurantId: r.id, host: input.host, summary: `Start a group order at ${r.name}` },
      };
    },
  },
  {
    name: 'add_to_group',
    description: 'Propose adding a dish to the student\'s current group order.',
    schema: {
      type: 'object',
      properties: {
        groupId: { type: 'string', minLength: 4, maxLength: 16 },
        dishId: { type: 'string', maxLength: 80 },
        qty: { type: 'integer', minimum: 1, maximum: 20 },
      },
      required: ['groupId', 'dishId', 'qty'],
    },
    run: (input, ctx) => {
      if (!ctx.groupId || !ctx.memberId || ctx.groupId !== input.groupId) return { ok: false, error: 'no_group' };
      const dish = DISHES.find((d) => d.id === input.dishId);
      if (!dish) return { ok: false, error: 'invalid_dish', data: { dishId: input.dishId } };
      return {
        ok: true,
        data: { dish: dish.name, qty: input.qty },
        proposal: { kind: 'add_to_group', groupId: input.groupId, dishId: dish.id, qty: input.qty, summary: `Add ${input.qty} × ${dish.name} to the group` },
      };
    },
  },
  {
    name: 'compute_group_saving',
    description: 'Work out the group saving and the per-person share for a party size and basket.',
    schema: {
      type: 'object',
      properties: { people: { type: 'integer', minimum: 2, maximum: 10 }, subtotal: { type: 'number', minimum: 0, maximum: 50000 } },
      required: ['people', 'subtotal'],
    },
    run: (input) => {
      const b = sharedBudget(input.subtotal, input.people);
      return { ok: true, data: { people: b.people, saving: b.saving, rate: b.rate, payable: b.payable, perPerson: b.perPerson } };
    },
  },
  {
    name: 'check_arrival_window',
    description: 'Say whether an order arrived inside its arrival window. Uses the latest order when no id is given.',
    schema: { type: 'object', properties: { orderId: { type: 'string', maxLength: 20 } } },
    run: (input, ctx) => {
      const o = pickOrder(ctx, input.orderId);
      if (!o) return { ok: false, error: 'no_order' };
      const status = evaluateArrival(arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes), o.arrivedAt, ctx.now);
      return { ok: true, data: { orderId: o.id, restaurant: o.restaurantName, status } };
    },
  },
  {
    name: 'track_order',
    description: 'Get the status and refund position of an order. Uses the latest order when no id is given.',
    schema: { type: 'object', properties: { orderId: { type: 'string', maxLength: 20 } } },
    run: (input, ctx) => {
      const o = pickOrder(ctx, input.orderId);
      if (!o) return { ok: false, error: 'no_order' };
      const refund = refundState(o as Parameters<typeof refundState>[0], ctx.now);
      return { ok: true, data: { orderId: o.id, restaurant: o.restaurantName, status: orderStatus(o as Parameters<typeof orderStatus>[0], ctx.now), refund: refund.label } };
    },
  },
  {
    name: 'file_compensation_claim',
    description: 'Propose a claim for a late order (wallet credit), a wrong item, or a payment problem. The claim is recorded on this device.',
    schema: {
      type: 'object',
      properties: {
        orderId: { type: 'string', maxLength: 20 },
        issue: { type: 'string', enum: ['late', 'wrong', 'payment'] },
      },
      required: ['issue'],
    },
    run: (input, ctx) => {
      const o = pickOrder(ctx, input.orderId);
      if (!o) return { ok: false, error: 'no_order' };
      const outcome = resolveHelp(input.issue, o as Parameters<typeof resolveHelp>[1], ctx.now);
      if (outcome.kind === 'credit') {
        return {
          ok: true,
          data: { orderId: o.id, outcome: 'credit', amount: outcome.amount },
          proposal: { kind: 'file_claim', orderId: o.id, issue: input.issue, summary: `Add ${inr(outcome.amount)} late credit to your wallet for ${o.id}` },
        };
      }
      if (outcome.kind === 'claim') {
        return {
          ok: true,
          data: { orderId: o.id, outcome: 'claim' },
          proposal: { kind: 'file_claim', orderId: o.id, issue: input.issue, summary: `Record a ${input.issue} case for ${o.id} on this device` },
        };
      }
      return { ok: false, error: 'not_eligible', data: { reason: outcome.text } };
    },
  },
  {
    name: 'book_table',
    description: 'Propose booking a table at a Dineout café on a date in the next 7 days, at one of the café\'s slots.',
    schema: {
      type: 'object',
      properties: {
        cafeId: { type: 'string', maxLength: 80 },
        dateKey: { type: 'string', pattern: '^\\d{4}-\\d{2}-\\d{2}$' },
        time: { type: 'string', pattern: '^\\d{2}:\\d{2}$' },
        guests: { type: 'integer', minimum: 1, maximum: 8 },
        deal: { type: 'string', maxLength: 120 },
      },
      required: ['cafeId', 'dateKey', 'time', 'guests'],
    },
    run: (input, ctx) => {
      const cafe = CAFES.find((c) => c.id === input.cafeId);
      if (!cafe) return { ok: false, error: 'not_found' };
      const check = validateBooking({ cafe, dateKey: input.dateKey, time: input.time, guests: input.guests, deal: input.deal ?? null }, new Date(ctx.now));
      if (!check.ok) return { ok: false, error: 'booking_invalid', data: { reason: check.reason } };
      return {
        ok: true,
        data: { cafe: cafe.name, dateKey: input.dateKey, time: input.time, guests: input.guests, fee: bookingFee(true) },
        proposal: {
          kind: 'book_table',
          cafeId: cafe.id,
          dateKey: input.dateKey,
          time: input.time,
          guests: input.guests,
          deal: input.deal ?? null,
          summary: `Book ${cafe.name} on ${input.dateKey} at ${input.time} for ${input.guests}`,
        },
      };
    },
  },
  {
    name: 'run_price_check',
    description: 'Compare the campus sample prices with three rival price sets. These are illustrative sample figures, not live prices.',
    schema: { type: 'object', properties: {} },
    run: () => {
      const rows = PRICE_CHECK.dishes;
      const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
      const cheaperThan = (key: 'rivalA' | 'rivalB' | 'rivalC') => rows.filter((r) => r.ours < r[key]).length;
      return {
        ok: true,
        data: {
          dishes: rows.length,
          ourTotal: sum((r) => r.ours),
          rivalTotals: { A: sum((r) => r.rivalA), B: sum((r) => r.rivalB), C: sum((r) => r.rivalC) },
          cheaperThan: { A: cheaperThan('rivalA'), B: cheaperThan('rivalB'), C: cheaperThan('rivalC') },
          note: PRICE_CHECK.note,
        },
      };
    },
  },
  {
    name: 'open_validation_survey',
    description: 'Offer to open the validation survey page.',
    schema: { type: 'object', properties: {} },
    run: () => ({
      ok: true,
      data: { href: '/validate' },
      proposal: { kind: 'open_page', href: '/validate', summary: 'Open the validation survey' },
    }),
  },
  {
    name: 'suggest_food',
    description: 'For a student who does not know what to eat. Pass their mood in their own words (hunger, sweet, spicy, light, veg, budget). Returns the best dish at each matching campus restaurant.',
    schema: { type: 'object', properties: { text: { type: 'string', maxLength: 300 } }, required: ['text'] },
    run: (input, ctx) => {
      const out = suggestFood(String(input.text ?? ''), ctx.campusId, 6);
      return {
        ok: true,
        data: {
          chips: out.chips, relaxed: out.relaxed,
          picks: out.picks.map((p) => ({ dishId: p.dish.id, dish: p.dish.name, price: p.dish.price, veg: p.dish.veg === 'veg', restaurantId: p.r.id, restaurant: p.r.name, why: p.why })),
        },
      };
    },
  },
  {
    name: 'talk_to_person',
    description: 'Offer to open live chat with a human customer executive, when the student asks for a person or the assistant cannot solve the problem.',
    schema: { type: 'object', properties: {} },
    run: () => ({
      ok: true,
      data: { href: '/support' },
      proposal: { kind: 'open_page', href: '/support', summary: 'Talk to a person on the customer team' },
    }),
  },
  {
    name: 'suggest_cook_or_order',
    description: 'Compare cooking with a shared group order for a party and basket, and say whether the late-night suggestion applies now.',
    schema: {
      type: 'object',
      properties: { people: { type: 'integer', minimum: 2, maximum: 10 }, basket: { type: 'number', minimum: 100, maximum: 5000 } },
    },
    run: (input, ctx) => {
      const people = input.people ?? 4;
      const basket = input.basket ?? (ctx.cart.subtotal > 0 ? ctx.cart.subtotal : 600);
      const b = sharedBudget(basket, people);
      const nudge = cookOrOrderNudge(new Date(ctx.now), ctx.examWeek);
      return { ok: true, data: { people: b.people, basket, saving: b.saving, payable: b.payable, perPerson: b.perPerson, lateNightNow: nudge !== null } };
    },
  },
  {
    name: 'place_order',
    description: 'Propose placing the current cart. The student confirms the total on the checkout page, where the order is placed.',
    schema: { type: 'object', properties: {} },
    run: (_input, ctx) => {
      if (ctx.cart.lines.length === 0) return { ok: false, error: 'no_cart' };
      return {
        ok: true,
        data: { items: ctx.cart.lines.length, subtotal: ctx.cart.subtotal },
        proposal: { kind: 'open_checkout', summary: `Review and place your order: ${ctx.cart.lines.length} item line(s), ${inr(ctx.cart.subtotal)} before fees` },
      };
    },
  },
];

export const TOOL_BY_NAME = new Map(TOOLS.map((t) => [t.name, t]));

/** Tool specs in the shape the model API expects. */
export function toolSpecs() {
  return TOOLS.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema }));
}


