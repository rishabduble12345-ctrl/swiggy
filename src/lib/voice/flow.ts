// The voice conversation. A student says what they want, we read out a short list of options (and show them with
// photos), they pick one, and a few words later the order is placed. Nothing is placed without a spoken or tapped "yes".
// Pure: given the current step, what was said and a snapshot of the cart, it returns what to say, what to show and
// which actions the page should apply. Rules only, so it works with no model and no network.
import { DISHES, listRestaurantsFor } from '../../data/repository';
import type { Dish, Restaurant } from '../../data/types';
import { FOODS, findFood } from '../foodfinder';
import { hasFoodWords, hasIntent, intentsOf, norm, parseQuery, pickIndex, quantityOf, type Query } from './parse';

export const PAGE_SIZE = 4;

export type Option = {
  key: string;
  kind: 'restaurant' | 'dish';
  restaurantId: string;
  dishId?: string;
  label: string;
  sub: string;
  say: string;
  price?: number;
  rating: number;
  etaMinutes: number;
  veg?: boolean;
};

export type VState =
  | { step: 'idle' }
  | { step: 'pickRestaurant'; options: Option[]; all: Option[]; offset: number; query: Query }
  | { step: 'pickDish'; restaurantId: string; options: Option[]; query: Query }
  | { step: 'afterAdd'; restaurantId: string; lastDishId: string; query: Query | null }
  | { step: 'switch'; pending: Option; query: Query }
  | { step: 'confirm' }
  | { step: 'placed'; orderId: string };

export type Action =
  | { type: 'add'; dishId: string; qty: number }
  | { type: 'removeLast' }
  | { type: 'clear' }
  | { type: 'place' }
  | { type: 'exit' };

export type CartSnap = { restaurantId: string | null; lines: { dishId: string; name: string; qty: number; price: number }[] };
export type Quote = { total: number; arrives: string; saved: number };
export type Ctx = {
  campusId: string;
  cart: CartSnap;
  quote: () => Quote;
  latestOrder: { id: string; restaurantName: string; arrives: string; delivered: boolean } | null;
};
export type Turn = { state: VState; say: string; options: Option[]; actions: Action[]; hint: string };

const rs = (n: number) => `${n} rupees`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cartCount = (c: CartSnap) => c.lines.reduce((s, l) => s + l.qty, 0);
const cartTotal = (c: CartSnap) => c.lines.reduce((s, l) => s + l.qty * l.price, 0);
const restaurantOf = (id: string, campusId: string) => listRestaurantsFor(campusId).find((r) => r.id === id);
const HINT_START = 'Try: "biryani under 250", "veg pizza", or "something cheap".';

const turn = (state: VState, say: string, options: Option[] = [], actions: Action[] = [], hint = ''): Turn => ({ state, say, options, actions, hint });

const FOOD_RE: Record<string, RegExp> = Object.fromEntries(FOODS.map((f) => [f.id, f.re]));
const passes = (d: Dish, q: Query) => (!q.veg || d.veg === 'veg') && (!q.nonveg || d.veg !== 'veg') && (q.maxPrice === null || d.price <= q.maxPrice);
const named = (d: Dish, q: Query) => {
  const n = d.name.toLowerCase();
  if (q.terms.length) return q.terms.some((t) => FOOD_RE[t]?.test(n));
  if (q.words.length) return q.words.some((w) => n.includes(w) || (w.length >= 5 && n.includes(w.slice(0, -1))));
  return true;
};

function restaurantOption(r: Restaurant, cheapest: number | null, i: number): Option {
  const from = cheapest !== null ? `, from ${rs(cheapest)}` : '';
  return {
    key: `r-${r.id}`, kind: 'restaurant', restaurantId: r.id, label: r.name,
    sub: `${r.cuisine} · ★ ${r.rating.toFixed(1)} · ${r.etaMinutes} min${cheapest !== null ? ` · from ₹${cheapest}` : ''}`,
    say: `Number ${i + 1}, ${r.name}, rated ${r.rating.toFixed(1)}, ${r.etaMinutes} minutes${from}.`,
    price: cheapest ?? undefined, rating: r.rating, etaMinutes: r.etaMinutes,
  };
}
function dishOption(d: Dish, r: Restaurant, i: number): Option {
  return {
    key: `d-${d.id}`, kind: 'dish', restaurantId: r.id, dishId: d.id, label: d.name,
    sub: `₹${d.price} · ${d.veg === 'veg' ? 'Veg' : 'Non-veg'}${d.bestseller ? ' · Bestseller' : ''}`,
    say: `Number ${i + 1}, ${d.name}, ${rs(d.price)}, ${d.veg === 'veg' ? 'veg' : 'non veg'}${d.bestseller ? ', a bestseller' : ''}.`,
    price: d.price, rating: r.rating, etaMinutes: r.etaMinutes, veg: d.veg === 'veg',
  };
}

/** Restaurants on this campus that can serve the request, best first. */
export function searchRestaurants(q: Query, campusId: string): Option[] {
  const scope = listRestaurantsFor(campusId);
  const by = new Map<string, Dish[]>();
  for (const d of DISHES) {
    if (!scope.some((r) => r.id === d.restaurantId) || !passes(d, q) || !named(d, q)) continue;
    by.set(d.restaurantId, [...(by.get(d.restaurantId) ?? []), d]);
  }
  // A restaurant named in the request ("Masala Lane") shows up even if no dish name matches.
  if (!q.terms.length && q.words.length) {
    for (const r of scope) {
      const rn = norm(r.name);
      if (!by.has(r.id) && q.words.some((w) => w.length >= 4 && rn.includes(w))) {
        const ds = DISHES.filter((d) => d.restaurantId === r.id && passes(d, q));
        if (ds.length) by.set(r.id, ds);
      }
    }
  }
  const rank = new Map(findFood(q.terms, campusId).map((m, i) => [m.r.id, i] as const)); // best deal first
  const rows = [...by.entries()].map(([id, dishes]) => ({ r: scope.find((x) => x.id === id)!, cheapest: Math.min(...dishes.map((d) => d.price)) }));
  rows.sort((a, b) => {
    if (q.sort === 'cheap') return a.cheapest - b.cheapest;
    if (q.sort === 'fast') return a.r.etaMinutes - b.r.etaMinutes;
    if (q.sort === 'rating') return b.r.rating - a.r.rating;
    return q.terms.length ? (rank.get(a.r.id) ?? 99) - (rank.get(b.r.id) ?? 99) : b.r.rating - a.r.rating;
  });
  return rows.map((o, i) => restaurantOption(o.r, o.cheapest, i));
}

/** Dishes to read out once a restaurant is chosen: what was asked for first, else its bestsellers. */
export function dishesAt(restaurantId: string, q: Query | null): Dish[] {
  const all = DISHES.filter((d) => d.restaurantId === restaurantId);
  let pool = all;
  if (q) {
    const ok = all.filter((d) => passes(d, q));
    const hit = ok.filter((d) => (q.terms.length || q.words.length) && named(d, q));
    pool = hit.length ? hit : ok.length ? ok : all;
  }
  return [...pool].sort((a, b) => Number(!!b.bestseller) - Number(!!a.bestseller) || a.price - b.price).slice(0, PAGE_SIZE);
}

const listSay = (opts: Option[]) => opts.map((o) => o.say).join(' ');
const range = (n: number) => (n <= 1 ? 'Say one.' : n === 2 ? 'Say one or two.' : `Say a number from one to ${n}.`);

function showRestaurants(q: Query, all: Option[], offset: number, ctx: Ctx, intro = ''): Turn {
  const page = all.slice(offset, offset + PAGE_SIZE).map((o, i) => ({ ...o, say: o.say.replace(/^Number \d+/, `Number ${i + 1}`) }));
  const what = q.terms.length ? q.terms.map((t) => t.replace('-', ' ')).join(' and ') : q.words.join(' ') || 'that';
  const more = offset + PAGE_SIZE < all.length ? ' Or say "more options".' : '';
  const say = `${intro}${offset === 0 ? `I found ${plural(all.length, 'place')} for ${what}${q.veg ? ', veg only' : ''}${q.maxPrice ? `, under ${rs(q.maxPrice)}` : ''}. ` : 'Here are more. '}${listSay(page)} ${range(page.length)}${more}`;
  return turn({ step: 'pickRestaurant', options: page, all, offset, query: q }, say, page, [], 'Say a number, or a restaurant name.');
}

function showDishes(restaurantId: string, q: Query | null, ctx: Ctx, intro = ''): Turn {
  const r = restaurantOf(restaurantId, ctx.campusId)!;
  const ds = dishesAt(restaurantId, q);
  const opts = ds.map((d, i) => dishOption(d, r, i));
  return turn({ step: 'pickDish', restaurantId, options: opts, query: q ?? { terms: [], words: [], veg: false, nonveg: false, maxPrice: null, sort: 'deal', qty: null } }, `${intro}At ${r.name}: ${listSay(opts)} ${range(opts.length)}`, opts, [], 'Say a number. You can add "two of them".');
}

const afterAddTurn = (restaurantId: string, dish: Dish, qty: number, ctx: Ctx, q: Query | null): Turn => {
  const have = cartCount(ctx.cart) + qty;
  const total = cartTotal(ctx.cart) + dish.price * qty;
  const say = `Added ${qty === 1 ? 'one' : qty} ${dish.name}, ${rs(dish.price * qty)}. Your cart has ${plural(have, 'item')}, ${rs(total)}. Say "place order", "one more", or tell me something else to add.`;
  return turn({ step: 'afterAdd', restaurantId, lastDishId: dish.id, query: q }, say, [], [{ type: 'add', dishId: dish.id, qty }], 'Say "place order", "one more", or another food.');
};

function readCart(c: CartSnap): string {
  if (!c.lines.length) return 'Your cart is empty.';
  return `Your cart has ${c.lines.map((l) => `${l.qty} ${l.name}`).join(', ')}, ${rs(cartTotal(c))} in all.`;
}

function confirmTurn(ctx: Ctx): Turn {
  const q = ctx.quote();
  const r = ctx.cart.restaurantId ? restaurantOf(ctx.cart.restaurantId, ctx.campusId) : undefined;
  const say = `Your order: ${ctx.cart.lines.map((l) => `${l.qty} ${l.name}`).join(', ')}${r ? ` from ${r.name}` : ''}. ${rs(q.total)} to pay, all taxes included, nothing added later. It should reach you ${q.arrives}. Say "yes" to place it, or "no" to go back.`;
  return turn({ step: 'confirm' }, say, [], [], 'Say "yes" to place the order, or "no".');
}

export const GREETING = 'Voice only mode is on. Tell me what you would like to eat, for example "biryani under 250".';
export function greeting(ctx: Ctx): Turn {
  if (ctx.cart.lines.length) return turn({ step: 'idle' }, `Voice only mode is on. ${readCart(ctx.cart)} Say "place order" to check out, or tell me what else you want.`, [], [], 'Say "place order", or name a food.');
  return turn({ step: 'idle' }, GREETING, [], [], HINT_START);
}

const HELP = 'Just say a food, like "veg pizza under 200" or "biryani". I will read out a few places. Say a number to pick one, then a number for the dish. Say "place order" when you are done, "undo" to remove the last item, "repeat" to hear me again, or "exit" to leave voice mode.';

/** Starts a fresh search from what was said. */
function startSearch(q: Query, ctx: Ctx, intro = ''): Turn {
  const all = searchRestaurants(q, ctx.campusId);
  if (all.length === 0) {
    const what = q.terms.length ? q.terms.join(' ') : q.words.join(' ') || 'that';
    return turn({ step: 'idle' }, `${intro}I could not find ${what}${q.veg ? ' in veg' : ''}${q.maxPrice ? ` under ${rs(q.maxPrice)}` : ''} on your campus. Try another food, or a higher budget.`, [], [], HINT_START);
  }
  // One place only, or a restaurant named outright: skip the list and read its dishes.
  if (all.length === 1) return showDishes(all[0].restaurantId, q, ctx, `${intro}Only one place has it. `);
  return showRestaurants(q, all, 0, ctx, intro);
}

function chooseRestaurant(o: Option, q: Query, ctx: Ctx): Turn {
  if (ctx.cart.restaurantId && ctx.cart.restaurantId !== o.restaurantId && ctx.cart.lines.length > 0) {
    const cur = restaurantOf(ctx.cart.restaurantId, ctx.campusId);
    return turn({ step: 'switch', pending: o, query: q }, `Your cart already has ${cartCount(ctx.cart)} ${cartCount(ctx.cart) === 1 ? 'item' : 'items'} from ${cur?.name ?? 'another restaurant'}. A cart holds one restaurant. Switch to ${o.label} and empty the cart? Say yes or no.`, [], [], 'Say "yes" to switch, or "no".');
  }
  return showDishes(o.restaurantId, q, ctx);
}

/** What happens when the student says something. */
export function respond(state: VState, said: string, ctx: Ctx): Turn {
  const text = said.trim();
  const ints = intentsOf(text);
  const has = (i: (typeof ints)[number]) => ints.includes(i);
  if (!text) return turn(state, 'I did not hear anything. Try again, or type.', optionsOf(state), [], '');

  if (has('exit')) return turn({ step: 'idle' }, 'Okay, leaving voice mode.', [], [{ type: 'exit' }]);
  if (has('help')) return { ...turn(state, HELP, optionsOf(state)), hint: '' };
  if (has('status')) {
    const o = ctx.latestOrder;
    return turn(state, o ? (o.delivered ? `Your last order ${spell(o.id)} from ${o.restaurantName} has been delivered.` : `Your order ${spell(o.id)} from ${o.restaurantName} should reach you ${o.arrives}.`) : 'You have no orders yet.', optionsOf(state));
  }
  if (has('clear') && ctx.cart.lines.length) return turn({ step: 'idle' }, 'Cart emptied. What would you like to eat?', [], [{ type: 'clear' }], HINT_START);

  switch (state.step) {
    case 'confirm': {
      if (has('yes') && !has('no')) return turn({ step: 'placed', orderId: '' }, 'Placing your order.', [], [{ type: 'place' }]);
      if (has('no') || has('back') || has('stop')) return turn({ step: 'idle' }, `Okay, not placing it yet. ${readCart(ctx.cart)} Say "place order" when you are ready, or tell me what to add.`, [], [], 'Say "place order", or name a food.');
      return turn(state, 'Please say "yes" to place the order, or "no" to go back.', [], [], 'Say "yes" or "no".');
    }
    case 'switch': {
      if (has('yes') && !has('no')) return withActions(showDishes(state.pending.restaurantId, state.query, { ...ctx, cart: { restaurantId: null, lines: [] } }, 'Cart emptied. '), [{ type: 'clear' }]);
      if (has('no') || has('back')) return turn({ step: 'idle' }, `Okay, keeping your cart. ${readCart(ctx.cart)}`, [], [], '');
      return turn(state, 'Say "yes" to switch restaurants, or "no" to keep your cart.');
    }
    case 'pickRestaurant': {
      const idx = pickIndex(text, state.options.length);
      if (idx >= 0) return chooseRestaurant(state.options[idx], state.query, ctx);
      const named = byName(text, state.options);
      if (named) return chooseRestaurant(named, state.query, ctx);
      if (has('more') && state.offset + PAGE_SIZE < state.all.length) return showRestaurants(state.query, state.all, state.offset + PAGE_SIZE, ctx);
      if (has('back') && state.offset > 0) return showRestaurants(state.query, state.all, Math.max(0, state.offset - PAGE_SIZE), ctx);
      if (has('repeat')) return turn(state, listSay(state.options) + ' ' + range(state.options.length), state.options);
      if (has('checkout') && ctx.cart.lines.length) return confirmTurn(ctx);
      break; // maybe a brand new search
    }
    case 'pickDish': {
      const idx = pickIndex(text, state.options.length);
      const named = idx < 0 ? byName(text, state.options) : null;
      const pick = idx >= 0 ? state.options[idx] : named;
      if (pick?.dishId) {
        const dish = DISHES.find((d) => d.id === pick.dishId)!;
        const qty = quantityOf(text) ?? 1;
        return afterAddTurn(state.restaurantId, dish, qty, ctx, state.query);
      }
      if (has('back')) return state.query.terms.length || state.query.words.length ? startSearch(state.query, ctx) : turn({ step: 'idle' }, 'Okay. What would you like to eat?', [], [], HINT_START);
      if (has('repeat')) return turn(state, listSay(state.options) + ' ' + range(state.options.length), state.options);
      if (has('checkout') && ctx.cart.lines.length) return confirmTurn(ctx);
      break;
    }
    case 'afterAdd': {
      if (has('checkout') || (has('yes') && !has('no') && ctx.cart.lines.length)) return confirmTurn(ctx);
      if (has('another')) {
        const dish = DISHES.find((d) => d.id === state.lastDishId)!;
        const n = quantityOf(text) ?? 1;
        return afterAddTurn(state.restaurantId, dish, n, ctx, state.query);
      }
      if (has('remove')) return turn({ step: 'afterAdd', restaurantId: state.restaurantId, lastDishId: state.lastDishId, query: state.query }, 'Removed the last item you added. Say "place order", or tell me what else you want.', [], [{ type: 'removeLast' }]);
      if (has('no') || has('stop')) return confirmTurn(ctx);
      if (has('cart')) return turn(state, readCart(ctx.cart) + ' Say "place order" when ready.', []);
      if (has('repeat')) return turn(state, `${readCart(ctx.cart)} Say "place order", "one more", or another food.`, []);
      break;
    }
    case 'idle':
    case 'placed': {
      if (has('checkout') || (has('yes') && ctx.cart.lines.length > 0 && !hasFoodWords(parseQuery(text)))) {
        return ctx.cart.lines.length ? confirmTurn(ctx) : turn({ step: 'idle' }, 'Your cart is empty. Tell me what you would like to eat.', [], [], HINT_START);
      }
      if (has('cart')) return turn(state, readCart(ctx.cart) + (ctx.cart.lines.length ? ' Say "place order" to check out.' : ' What would you like to eat?'));
      if (has('remove') && ctx.cart.lines.length) return turn({ step: 'idle' }, 'Removed the last item you added.', [], [{ type: 'removeLast' }]);
      if (has('repeat')) return turn(state, GREETING);
      break;
    }
  }

  // Anything else: treat it as a new food request.
  const q = parseQuery(text);
  if (hasFoodWords(q) || q.veg || q.nonveg || q.maxPrice !== null || q.sort !== 'deal') return startSearch(q, ctx);
  return turn(state, `Sorry, I did not catch that. ${state.step === 'idle' ? HINT_START : 'Say a number, or tell me another food.'}`, optionsOf(state), [], state.step === 'idle' ? HINT_START : '');
}

const optionsOf = (s: VState): Option[] => (s.step === 'pickRestaurant' || s.step === 'pickDish' ? s.options : []);
const withActions = (t: Turn, a: Action[]): Turn => ({ ...t, actions: [...a, ...t.actions] });
const spell = (id: string) => id.replace(/(\d)/g, '$1 ').trim();

/** "the masala lane one": the option whose name shares a word with what was said. */
function byName(text: string, opts: Option[]): Option | null {
  const words = norm(text).split(' ').filter((w) => w.length >= 4);
  if (!words.length) return null;
  const score = opts.map((o) => ({ o, s: words.filter((w) => norm(o.label).includes(w)).length })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  if (!score.length || (score[1] && score[1].s === score[0].s)) return null;
  return score[0].o;
}
