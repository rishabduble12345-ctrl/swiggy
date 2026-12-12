import { describe, expect, it } from 'vitest';
import { DISHES, listRestaurantsFor } from '../../data/repository';
import { hasIntent, norm, parseQuery, pickIndex, quantityOf } from './parse';
import { greeting, respond, searchRestaurants, type Ctx, type VState } from './flow';

const empty: Ctx = { campusId: 'lakeview', cart: { restaurantId: null, lines: [] }, quote: () => ({ total: 274, arrives: 'between 8:05 pm and 8:35 pm', saved: 0 }), latestOrder: null };
const say = (s: VState, t: string, ctx: Ctx = empty) => respond(s, t, ctx);

describe('understanding speech', () => {
  it('normalises', () => expect(norm("I'd like ₹200, please!")).toBe('id like rs 200 please'));
  it('picks by number, word, ordinal and Hindi', () => {
    expect(pickIndex('2', 4)).toBe(1); expect(pickIndex('number three', 4)).toBe(2); expect(pickIndex('the first one', 4)).toBe(0);
    expect(pickIndex('dusra', 4)).toBe(1); expect(pickIndex('option 4 please', 4)).toBe(3); expect(pickIndex('5', 4)).toBe(-1); expect(pickIndex('biryani', 4)).toBe(-1);
  });
  it('quantities', () => { expect(quantityOf('two of them')).toBe(2); expect(quantityOf('number 1 x3')).toBe(3); expect(quantityOf('number 2')).toBeNull(); });
  it('queries: food, veg, budget, sort', () => {
    const q = parseQuery('veg biryani under 250 jaldi');
    expect(q.terms).toContain('biryani'); expect(q.veg).toBe(true); expect(q.maxPrice).toBe(250); expect(q.sort).toBe('fast');
    expect(parseQuery('non veg pizza').nonveg).toBe(true); expect(parseQuery('200 se kam').maxPrice).toBe(200);
  });
  it('intents', () => {
    expect(hasIntent('yes place it', 'yes')).toBe(true); expect(hasIntent('haan', 'yes')).toBe(true); expect(hasIntent('nahi', 'no')).toBe(true);
    expect(hasIntent("that's all", 'checkout')).toBe(true); expect(hasIntent('exit voice mode', 'exit')).toBe(true); expect(hasIntent('one more', 'another')).toBe(true);
  });
});

describe('a voice order from start to finish', () => {
  it('greets', () => expect(greeting(empty).say).toMatch(/Voice only mode is on/));
  it('"biryani" gives up to four places with rating, time and price', () => {
    const t = say({ step: 'idle' }, 'I want biryani');
    expect(t.state.step).toBe('pickRestaurant');
    expect(t.options.length).toBeGreaterThanOrEqual(2); expect(t.options.length).toBeLessThanOrEqual(4);
    for (const o of t.options) expect(o.sub).toMatch(/★ \d\.\d · \d+ min · from ₹\d+/);
    expect(t.say).toMatch(/Number 1, /); expect(t.say).toMatch(/rupees/);
  });
  it('picking a place lists dishes, picking a dish adds it, "place order" asks to confirm, "yes" places it', () => {
    let t = say({ step: 'idle' }, 'biryani');
    t = say(t.state, 'number 1');
    expect(t.state.step).toBe('pickDish'); expect(t.options.every((o) => o.kind === 'dish')).toBe(true);
    const dish = DISHES.find((d) => d.id === t.options[0].dishId)!;
    t = say(t.state, 'one');
    expect(t.state.step).toBe('afterAdd'); expect(t.actions).toEqual([{ type: 'add', dishId: dish.id, qty: 1 }]);
    const cart: Ctx = { ...empty, cart: { restaurantId: dish.restaurantId, lines: [{ dishId: dish.id, name: dish.name, qty: 1, price: dish.price }] } };
    t = say(t.state, 'place order', cart);
    expect(t.state.step).toBe('confirm'); expect(t.say).toMatch(/274 rupees/); expect(t.say).toMatch(/all taxes included/); expect(t.actions).toEqual([]);
    expect(say(t.state, 'hmm what', cart).actions).toEqual([]);              // not a yes: nothing happens
    const done = say(t.state, 'yes', cart);
    expect(done.actions).toEqual([{ type: 'place' }]);
  });
  it('"no" at the confirm step places nothing', () => {
    const d = DISHES[0];
    const cart: Ctx = { ...empty, cart: { restaurantId: d.restaurantId, lines: [{ dishId: d.id, name: d.name, qty: 1, price: d.price }] } };
    const t = say({ step: 'confirm' }, 'no', cart);
    expect(t.actions).toEqual([]); expect(t.state.step).toBe('idle');
  });
  it('quantity can be said with the pick: "number 2, two of them"', () => {
    const t0 = say(say({ step: 'idle' }, 'biryani').state, '1');
    const t = say(t0.state, 'number 2 two of them');
    expect(t.actions[0]).toMatchObject({ type: 'add', qty: 2 });
  });
  it('"one more" adds another of the last dish; "undo" removes it', () => {
    const t0 = say(say(say({ step: 'idle' }, 'biryani').state, '1').state, '1');
    const more = say(t0.state, 'one more');
    expect(more.actions[0]).toMatchObject({ type: 'add', qty: 1 });
    expect(say(t0.state, 'undo').actions).toEqual([{ type: 'removeLast' }]);
  });
  it('filters: veg and budget are respected', () => {
    const q = parseQuery('veg biryani under 200');
    for (const o of searchRestaurants(q, 'lakeview')) expect(o.price!).toBeLessThanOrEqual(200);
    const t = say({ step: 'idle' }, 'veg biryani under 200');
    if (t.state.step === 'pickRestaurant') {
      const dish = say(t.state, '1');
      for (const o of dish.options) { expect(o.veg).toBe(true); expect(o.price!).toBeLessThanOrEqual(200); }
    }
  });
  it('says so when nothing matches', () => {
    const t = say({ step: 'idle' }, 'biryani under 10');
    expect(t.state.step).toBe('idle'); expect(t.say).toMatch(/could not find/);
  });
  it('a new food request mid-way starts a new search', () => {
    const t = say(say({ step: 'idle' }, 'biryani').state, 'actually pizza');
    expect(t.state.step === 'pickRestaurant' || t.state.step === 'pickDish').toBe(true);
  });
  it('Hinglish works', () => {
    const t = say({ step: 'idle' }, 'mujhe biryani chahiye');
    expect(t.state.step).toBe('pickRestaurant');
    expect(say(t.state, 'pehla').state.step).toBe('pickDish');
  });
  it('a cart from another restaurant asks before switching', () => {
    const [a, b] = listRestaurantsFor('lakeview');
    const da = DISHES.find((d) => d.restaurantId === a.id)!;
    const cart: Ctx = { ...empty, cart: { restaurantId: a.id, lines: [{ dishId: da.id, name: da.name, qty: 1, price: da.price }] } };
    const opts = searchRestaurants(parseQuery('biryani'), 'lakeview').filter((o) => o.restaurantId !== a.id);
    if (opts.length) {
      const t = say({ step: 'pickRestaurant', options: [opts[0]], all: [opts[0]], offset: 0, query: parseQuery('biryani') }, '1', cart);
      expect(t.state.step).toBe('switch'); expect(t.actions).toEqual([]);
      expect(say(t.state, 'yes', cart).actions[0]).toEqual({ type: 'clear' });
    }
    expect(b).toBeTruthy();
  });
  it('exit, help, empty cart, status', () => {
    expect(say({ step: 'idle' }, 'exit voice mode').actions).toEqual([{ type: 'exit' }]);
    expect(say({ step: 'idle' }, 'help').say).toMatch(/place order/);
    expect(say({ step: 'idle' }, 'place order').say).toMatch(/cart is empty/);
    expect(say({ step: 'idle' }, 'where is my order').say).toMatch(/no orders/);
  });
});
