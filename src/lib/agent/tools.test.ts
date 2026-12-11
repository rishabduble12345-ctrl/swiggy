import { describe, expect, it } from 'vitest';
import { CAFES, listRestaurantsFor } from '../../data/repository';
import { dayKey } from '../pass';
import { TOOLS, TOOL_BY_NAME } from './tools';
import { validate } from './schema';
import { baseContext, sampleRestaurantAndDish, NOW } from './fixtures';
import type { AgentContext, AgentOrder } from './types';

const { r: restaurant, d: dish } = sampleRestaurantAndDish();
const order = (over: Partial<AgentOrder> = {}): AgentOrder => ({
  id: 'CG111111', placedAt: NOW - 2 * 3600_000, etaMinutes: 30, windowMinutes: 30, total: 400, discount: 0, deliveryFee: 25,
  restaurantName: restaurant.name, items: [], arrivedAt: null, credited: 0, creditFiled: false, ...over,
});
const withOrder = (o: AgentOrder = order()): AgentContext => baseContext({ orders: [o] });
/** A cart above the CAMPUS10 minimum (₹300) so coupon checks test the coupon, not the cart size. */
const bigCart = (): AgentContext => baseContext({
  cart: { restaurantId: restaurant.id, lines: [{ dishId: dish.id, name: dish.name, qty: 1, price: 500 }], subtotal: 500 },
});
const inCart = (): AgentContext => baseContext({
  cart: { restaurantId: restaurant.id, lines: [{ dishId: dish.id, name: dish.name, qty: 1, price: dish.price }], subtotal: dish.price },
});

/** One valid input per tool, used to check each schema and each run. */
const VALID: Record<string, { input: unknown; ctx: AgentContext }> = {
  search_restaurants: { input: { cuisine: 'Biryani', maxResults: 3 }, ctx: baseContext() },
  get_menu: { input: { restaurantId: restaurant.id }, ctx: baseContext() },
  build_cart: { input: { restaurantId: restaurant.id, items: [{ dishId: dish.id, qty: 2 }] }, ctx: baseContext() },
  apply_coupon: { input: { code: 'CAMPUS10' }, ctx: bigCart() },
  explain_offers: { input: { restaurantId: restaurant.id }, ctx: baseContext() },
  create_group_order: { input: { restaurantId: restaurant.id, host: 'Asha' }, ctx: baseContext() },
  add_to_group: { input: { groupId: 'abcd1234', dishId: dish.id, qty: 1 }, ctx: baseContext({ groupId: 'abcd1234', memberId: 'm1' }) },
  compute_group_saving: { input: { people: 4, subtotal: 800 }, ctx: baseContext() },
  check_arrival_window: { input: {}, ctx: withOrder() },
  track_order: { input: {}, ctx: withOrder() },
  file_compensation_claim: { input: { issue: 'late' }, ctx: withOrder() },
  book_table: { input: { cafeId: CAFES[0].id, dateKey: dayKey(new Date(2026, 11, 11)), time: '19:00', guests: 2 }, ctx: baseContext() },
  run_price_check: { input: {}, ctx: baseContext() },
  open_validation_survey: { input: {}, ctx: baseContext() },
  talk_to_person: { input: {}, ctx: baseContext() },
  suggest_food: { input: { text: 'something spicy' }, ctx: baseContext() },
  suggest_cook_or_order: { input: { people: 3 }, ctx: baseContext() },
  place_order: { input: {}, ctx: inCart() },
};

describe('tool registry', () => {
  it('has the eighteen tools the assistant needs, each with a unique name and description', () => {
    expect(TOOLS).toHaveLength(18);
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(18);
    for (const t of TOOLS) expect(t.description.length).toBeGreaterThan(10);
  });
  it('has a valid sample for every tool', () => {
    for (const t of TOOLS) expect(VALID[t.name], t.name).toBeDefined();
  });
});

describe.each(TOOLS.map((t) => [t.name]))('tool %s', (name) => {
  const tool = TOOL_BY_NAME.get(name)!;
  const sample = VALID[name];

  it('schema accepts its valid sample', () => {
    expect(validate(tool.schema, sample.input).ok).toBe(true);
  });
  it('schema rejects an unknown field', () => {
    expect(validate(tool.schema, { ...(sample.input as object), surprise: true }).ok).toBe(false);
  });
  it('runs on its valid sample and returns structured data', () => {
    const v = validate(tool.schema, sample.input);
    if (!v.ok) throw new Error(v.error);
    const result = tool.run(v.value, sample.ctx);
    expect(result.ok, JSON.stringify(result)).toBe(true);
  });
});

describe('tool behaviour', () => {
  it('search returns campus restaurants only, capped at maxResults', () => {
    const r = TOOL_BY_NAME.get('search_restaurants')!.run({ maxResults: 2 }, baseContext());
    expect(r.ok && (r.data.restaurants as unknown[]).length).toBe(2);
    if (r.ok) {
      const campus = new Set(listRestaurantsFor('lakeview').map((x) => x.id));
      for (const x of r.data.restaurants as { id: string }[]) expect(campus.has(x.id)).toBe(true);
    }
  });
  it('build_cart prices the dishes and proposes adding them', () => {
    const r = TOOL_BY_NAME.get('build_cart')!.run({ restaurantId: restaurant.id, items: [{ dishId: dish.id, qty: 2 }] }, baseContext());
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.addedTotal).toBe(dish.price * 2);
      expect(r.proposal?.kind).toBe('add_to_cart');
    }
  });
  it('build_cart refuses a second restaurant while the cart holds another', () => {
    const other = listRestaurantsFor('lakeview').find((x) => x.id !== restaurant.id)!;
    const menu = TOOL_BY_NAME.get('get_menu')!.run({ restaurantId: other.id }, baseContext());
    const dishId = menu.ok ? (menu.data.dishes as { id: string }[])[0].id : '';
    const r = TOOL_BY_NAME.get('build_cart')!.run({ restaurantId: other.id, items: [{ dishId, qty: 1 }] }, inCart());
    expect(r).toMatchObject({ ok: false, error: 'conflict' });
  });
  it('build_cart rejects a dish that is not on that restaurant\'s menu', () => {
    const r = TOOL_BY_NAME.get('build_cart')!.run({ restaurantId: restaurant.id, items: [{ dishId: 'not-a-dish', qty: 1 }] }, baseContext());
    expect(r).toMatchObject({ ok: false, error: 'invalid_dish' });
  });
  it('refuses restaurants that do not deliver to the campus', () => {
    const r = TOOL_BY_NAME.get('get_menu')!.run({ restaurantId: 'no-such-restaurant' }, baseContext());
    expect(r).toMatchObject({ ok: false, error: 'not_on_campus' });
  });
  it('apply_coupon proposes a valid code and explains a rejected one', () => {
    const good = TOOL_BY_NAME.get('apply_coupon')!.run({ code: 'campus10' }, bigCart());
    expect(good.ok && good.proposal?.kind).toBe('apply_coupon');
    const small = baseContext({ cart: { restaurantId: restaurant.id, lines: [{ dishId: dish.id, name: dish.name, qty: 1, price: 100 }], subtotal: 100 } });
    const bad = TOOL_BY_NAME.get('apply_coupon')!.run({ code: 'HOSTEL50' }, small);
    expect(bad).toMatchObject({ ok: false, error: 'coupon_rejected' });
    expect(TOOL_BY_NAME.get('apply_coupon')!.run({ code: 'CAMPUS10' }, baseContext())).toMatchObject({ ok: false, error: 'no_cart' });
  });
  it('compute_group_saving applies the group rule and the cap', () => {
    const r = TOOL_BY_NAME.get('compute_group_saving')!.run({ people: 5, subtotal: 2000 }, baseContext());
    expect(r.ok && r.data.saving).toBe(150);
  });
  it('check_arrival_window reports a missed window for an old order', () => {
    const r = TOOL_BY_NAME.get('check_arrival_window')!.run({}, withOrder());
    expect(r.ok && r.data.status).toBe('missed');
  });
  it('track_order without orders says so', () => {
    expect(TOOL_BY_NAME.get('track_order')!.run({}, baseContext())).toMatchObject({ ok: false, error: 'no_order' });
  });
  it('file_compensation_claim proposes a wallet credit for a missed window', () => {
    const r = TOOL_BY_NAME.get('file_compensation_claim')!.run({ issue: 'late' }, withOrder());
    expect(r.ok && r.data.amount).toBe(50);
    expect(r.ok && r.proposal?.kind).toBe('file_claim');
  });
  it('file_compensation_claim records a case for a wrong item', () => {
    const r = TOOL_BY_NAME.get('file_compensation_claim')!.run({ issue: 'wrong' }, withOrder());
    expect(r.ok && r.data.outcome).toBe('claim');
  });
  it('book_table refuses a time that is not a slot and proposes a valid one', () => {
    const cafe = CAFES[0];
    const bad = TOOL_BY_NAME.get('book_table')!.run({ cafeId: cafe.id, dateKey: dayKey(new Date(2026, 11, 11)), time: '15:00', guests: 2 }, baseContext());
    expect(bad).toMatchObject({ ok: false, error: 'booking_invalid' });
    const good = TOOL_BY_NAME.get('book_table')!.run({ cafeId: cafe.id, dateKey: dayKey(new Date(2026, 11, 11)), time: '19:00', guests: 2 }, baseContext());
    expect(good.ok && good.proposal?.kind).toBe('book_table');
  });
  it('book_table reports an unknown café', () => {
    expect(TOOL_BY_NAME.get('book_table')!.run({ cafeId: 'nope', dateKey: '2026-12-11', time: '19:00', guests: 2 }, baseContext())).toMatchObject({ ok: false, error: 'not_found' });
  });
  it('price check counts the sample dishes that are cheaper than each rival', () => {
    const r = TOOL_BY_NAME.get('run_price_check')!.run({}, baseContext());
    expect(r.ok && typeof r.data.ourTotal).toBe('number');
    expect(r.ok && (r.data.cheaperThan as object)).toBeTruthy();
  });
  it('add_to_group refuses unless the student is in that group', () => {
    expect(TOOL_BY_NAME.get('add_to_group')!.run({ groupId: 'abcd1234', dishId: dish.id, qty: 1 }, baseContext())).toMatchObject({ ok: false, error: 'no_group' });
  });
  it('place_order needs a cart and proposes opening checkout', () => {
    expect(TOOL_BY_NAME.get('place_order')!.run({}, baseContext())).toMatchObject({ ok: false, error: 'no_cart' });
    const r = TOOL_BY_NAME.get('place_order')!.run({}, inCart());
    expect(r.ok && r.proposal?.kind).toBe('open_checkout');
  });
});

describe('explain_offers', () => {
  it('says which codes work at the cart restaurant and what the pass covers', () => {
    const res = TOOL_BY_NAME.get('explain_offers')!.run({}, bigCart());
    expect(res.ok).toBe(true);
    const d = (res as any).data;
    expect(d.coupons).toHaveLength(3);
    expect(d.coupons.every((c: any) => typeof c.reason === 'string' && c.reason.length > 0)).toBe(true);
    expect(d.pass.freeDeliveryMin).toBe(199);
  });
});
