import { describe, expect, it } from 'vitest';
import { DISHES, listRestaurantsFor } from '../../data/repository';
import { hasIntent, norm, parseQuery, pickIndex, quantityOf } from './parse';
import { greeting, respond, searchRestaurants, type Ctx, type VState } from './flow';

const C = (restaurantId: string | null, lines: { dishId: string; name: string; qty: number; price: number }[]) => ({ restaurantId, restaurantIds: restaurantId ? [restaurantId] : [], lines: lines.map((l) => ({ restaurantId, ...l })) });
const empty: Ctx = { campusId: 'lakeview', cart: C(null, []), quote: () => ({ total: 274, arrives: 'between 8:05 pm and 8:35 pm', saved: 0, extras: [] }), latestOrder: null, coupon: null, couponApplied: false, coupons: [], bag: [], runs: [], runKey: null, passMember: false, together: true, orders: [], memberName: '' };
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
    const cart: Ctx = { ...empty, cart: C(dish.restaurantId, [{ dishId: dish.id, name: dish.name, qty: 1, price: dish.price }]) };
    t = say(t.state, 'place order', cart);
    expect(t.state.step).toBe('confirm'); expect(t.say).toMatch(/274 rupees/); expect(t.say).toMatch(/all taxes included/); expect(t.actions).toEqual([]);
    expect(say(t.state, 'hmm what', cart).actions).toEqual([]);              // not a yes: nothing happens
    const done = say(t.state, 'yes', cart);
    expect(done.actions).toEqual([{ type: 'place' }]);
  });
  it('"no" at the confirm step places nothing', () => {
    const d = DISHES[0];
    const cart: Ctx = { ...empty, cart: C(d.restaurantId, [{ dishId: d.id, name: d.name, qty: 1, price: d.price }]) };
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
  it('a dish from another restaurant joins the same cart, nothing is emptied', () => {
    const [a] = listRestaurantsFor('lakeview');
    const da = DISHES.find((d) => d.restaurantId === a.id)!;
    const cart: Ctx = { ...empty, cart: C(a.id, [{ dishId: da.id, name: da.name, qty: 1, price: da.price }]) };
    const opts = searchRestaurants(parseQuery('biryani'), 'lakeview').filter((o) => o.restaurantId !== a.id);
    expect(opts.length).toBeGreaterThan(0);
    const t = say({ step: 'pickRestaurant', options: [opts[0]], all: [opts[0]], offset: 0, query: parseQuery('biryani') }, '1', cart);
    expect(t.state.step).toBe('pickDish'); expect(t.say).toMatch(/same cart/); expect(t.actions).toEqual([]);
    const add = say(t.state, 'one', { ...cart });
    expect(add.actions[0]).toMatchObject({ type: 'add' }); expect(add.actions.some((x) => x.type === 'clear')).toBe(false);
  });
  it('exit, help, empty cart, status', () => {
    expect(say({ step: 'idle' }, 'exit voice mode').actions).toEqual([{ type: 'exit' }]);
    expect(say({ step: 'idle' }, 'help').say).toMatch(/place order/);
    expect(say({ step: 'idle' }, 'place order').say).toMatch(/cart is empty/);
    expect(say({ step: 'idle' }, 'where is my order').say).toMatch(/no orders/);
  });
});

describe('more than food', () => {
  const rest = listRestaurantsFor('lakeview')[0];
  const dish = DISHES.find((d) => d.restaurantId === rest.id)!;
  const withCart: Ctx = { ...empty, cart: C(rest.id, [{ dishId: dish.id, name: dish.name, qty: 1, price: dish.price }]) };
  const runs = [{ key: '2030-01-01|dinner', label: 'Dinner', emoji: '🍽️', cutoff: '7:30 pm', drop: '8:15 pm to 8:30 pm', today: true, count: 23, off: 20 }];
  const rich: Ctx = {
    ...withCart, runs,
    coupons: [{ code: 'CAMPUS10', label: '10% off', ok: true, reason: '' }, { code: 'HOSTEL50', label: '₹50 off', ok: false, reason: 'Add 100 rupees more.' }],
    bag: [{ id: 'IM1', title: 'Late-night restock', status: 'Being packed', canClub: true, picked: false, value: 120, units: 3 }, { id: 'IM2', title: 'Study kit', status: 'Placed', canClub: true, picked: false, value: 200, units: 3 }],
    orders: [{ id: 'SW1', restaurantName: rest.name, restaurantId: rest.id, total: 200, items: [{ name: dish.name, qty: 2 }] }],
  };

  it('"more from here" opens the full menu of the restaurant being ordered from', () => {
    const menu = say({ step: 'afterAdd', restaurantId: rest.id, lastDishId: dish.id, query: null }, 'more from here', withCart);
    expect(menu.state.step).toBe('pickDish'); expect(menu.options.length).toBeGreaterThan(0);
  });
  it('picks several dishes in one go', () => {
    const menu = say({ step: 'afterAdd', restaurantId: rest.id, lastDishId: dish.id, query: null }, 'menu', withCart);
    if (menu.options.length >= 2) {
      const t = say(menu.state, 'one and two', withCart);
      expect(t.actions.filter((a) => a.type === 'add')).toHaveLength(2);
    }
  });
  it('codes: list, apply by name', () => {
    expect(say({ step: 'idle' }, 'any coupon', rich).options).toHaveLength(2);
    expect(say({ step: 'idle' }, 'apply campus 10', rich).actions).toEqual([{ type: 'coupon', code: 'CAMPUS10' }]);
    expect(say({ step: 'idle' }, 'apply hostel 50', rich).actions).toEqual([]);
  });
  it('Ek Bag: club Instamart orders by number', () => {
    const t = say({ step: 'idle' }, 'club my instamart orders', rich);
    expect(t.state.step).toBe('pickFeature'); expect(t.options).toHaveLength(2);
    expect(say(t.state, 'one and two', rich).actions).toEqual([{ type: 'club', ids: ['IM1', 'IM2'] }]);
    expect(say(t.state, 'all', rich).actions).toEqual([{ type: 'club', ids: ['IM1', 'IM2'] }]);
  });
  it('Gate Run: pick a slot, or go back to normal delivery', () => {
    const t = say({ step: 'idle' }, 'deliver with the gate run', rich);
    expect(t.state.step).toBe('pickFeature');
    expect(say(t.state, 'one', rich).actions).toEqual([{ type: 'run', key: '2030-01-01|dinner' }]);
    expect(say({ step: 'idle' }, 'dinner gate run', rich).actions).toEqual([{ type: 'run', key: '2030-01-01|dinner' }]);
    expect(say({ step: 'idle' }, 'gate run as soon as possible', rich).actions).toEqual([{ type: 'run', key: null }]);
  });
  it('Campus Pass, group order, order again, cart edits, pages', () => {
    expect(say({ step: 'idle' }, 'join campus pass', rich).actions).toEqual([{ type: 'pass', on: true }]);
    expect(say({ step: 'idle' }, 'start a group order', rich).actions).toEqual([{ type: 'group', restaurantId: rest.id }]);
    expect(say({ step: 'idle' }, 'order again', rich).actions).toEqual([{ type: 'reorder', orderId: 'SW1' }]);
    expect(say({ step: 'idle' }, `remove the ${dish.name.split(' ')[0]}`, rich).actions).toEqual([{ type: 'setQty', dishId: dish.id, qty: 0 }]);
    expect(say({ step: 'idle' }, 'open junta charts', rich).actions).toEqual([{ type: 'go', path: '/charts' }]);
    expect(say({ step: 'idle' }, 'take me to aura', rich).actions).toEqual([{ type: 'go', path: '/aura' }]);
  });
});

describe('Vibe Switch by voice', () => {
  it('understands mode words', () => {
    expect(parseQuery('jain food').mode).toBe('jain'); expect(parseQuery('something healthy').mode).toBe('healthy');
    expect(parseQuery('vegan pizza').mode).toBe('vegan'); expect(parseQuery('gourmet').mode).toBe('gourmet');
    expect(parseQuery('biryani').mode).toBeNull();
    expect(parseQuery('jain food').words).not.toContain('jain');
  });
  it('"jain food" lists only places with Jain dishes, and its dishes fit the mode', () => {
    const t = say({ step: 'idle' }, 'I want jain food');
    expect(t.state.step).toBe('pickRestaurant'); expect(t.say).toMatch(/Jain mode/); expect(t.say).toMatch(/confirm with the kitchen/);
    const d = say(t.state, 'one');
    expect(d.state.step).toBe('pickDish');
    for (const o of d.options) expect(o.sub).not.toMatch(/Non-veg/);
  });
  it('a mode and a food together', () => {
    const t = say({ step: 'idle' }, 'vegan burger');
    if (t.state.step === 'pickRestaurant' || t.state.step === 'pickDish') for (const o of t.options) if (o.kind === 'dish') expect(o.label.toLowerCase()).not.toMatch(/cheese|paneer|butter/);
  });
  it('"vibe switch" lists the eight modes and a number picks one', () => {
    const t = say({ step: 'idle' }, 'vibe switch');
    expect(t.state.step).toBe('pickFeature'); expect(t.options).toHaveLength(8);
    const r = say(t.state, 'six');
    expect(r.say).toMatch(/Budget bite mode/);
  });
});

describe('Saath Saath by voice', () => {
  it('turn it on or off by saying so', () => {
    expect(say({ step: 'idle' }, 'deliver them together').actions).toEqual([{ type: 'together', on: true }]);
    expect(say({ step: 'idle' }, 'saath saath').actions).toEqual([{ type: 'together', on: true }]);
    expect(say({ step: 'idle' }, 'deliver separately').actions).toEqual([{ type: 'together', on: false }]);
  });
});
