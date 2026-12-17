// Everything the voice screen can do besides finding food: codes, Gate Run slots, Ek Bag, Campus Pass, group orders,
// reorders, cart edits, and opening any page of the app. Rules only, like the rest of the conversation.
import { listRestaurantsFor } from '../../data/repository';
import { PASS_RULES } from '../membership';
import { MODES, VIBE_NAME, modeById } from '../modes';
import { norm, pickIndexes } from './parse';
import type { Ctx, Option, Turn, VState } from './flow';

const rs = (n: number) => `${n} rupees`;
const t = (state: VState, say: string, options: Option[] = [], actions: Turn['actions'] = [], hint = ''): Turn => ({ state, say, options, actions, hint });
const idle = (say: string, actions: Turn['actions'] = [], hint = ''): Turn => t({ step: 'idle' }, say, [], actions, hint);
const cartLeft = (ctx: Ctx) => (ctx.cart.lines.length ? ' Say "place order" when you are ready.' : ' What would you like to eat?');

/** Pages the student can ask for by name. Opening one leaves voice mode. */
export const PAGES: { re: RegExp; path: string; name: string }[] = [
  { re: /\b(junta charts?|charts?|leaderboard|trending)\b/, path: '/charts', name: 'Junta Charts' },
  { re: /\b(gate run|gate runs|hostel drops?|drops?)\b/, path: '/gate-run', name: 'Gate Run' },
  { re: /\b(snap( and| n)? eat|snap|photo search)\b/, path: '/snap', name: 'Snap and Eat' },
  { re: /\b(bhookh radar|radar|food map|map)\b/, path: '/map', name: 'Bhookh Radar' },
  { re: /\b(aura|goals?|duels?|games?)\b/, path: '/aura', name: 'Aura' },
  { re: /\b(dabba club|dabba|tiffin|meal plans?|subscriptions?)\b/, path: '/tiffin', name: 'Dabba Club' },
  { re: /\b(swaad wrap|wrapped|my year)\b/, path: '/wrapped', name: 'Swaad Wrap' },
  { re: /\b(campus pass|membership)\b/, path: '/campus-pass', name: 'Campus Pass' },
  { re: /\b(dine ?out|book a table|table booking)\b/, path: '/dineout', name: 'Dineout' },
  { re: /\b(occasions?|party|celebrations?)\b/, path: '/occasions', name: 'Occasions' },
  { re: /\b(help|support|talk to a person|complaint|refund)\b/, path: '/help', name: 'Help' },
  { re: /\b(profile|settings|my account|my details)\b/, path: '/profile', name: 'Profile' },
  { re: /\b(my orders|orders|order history|past orders)\b/, path: '/orders', name: 'Orders' },
  { re: /\b(group order|group)\b/, path: '/group', name: 'Group order' },
  { re: /\b(price check)\b/, path: '/price-check', name: 'Price Check' },
  { re: /\b(discover|browse|all restaurants|restaurants page)\b/, path: '/discover', name: 'Discover' },
  { re: /\b(home|home page|main page)\b/, path: '/', name: 'Home' },
  { re: /\b(cart page|full cart)\b/, path: '/cart', name: 'your cart' },
  { re: /\b(assistant|bhukkad|chat)\b/, path: '/assistant', name: 'Bhukkad' },
];
const GO = /\b(open|go to|take me to|show me|show|navigate to|visit|launch|switch to|kholo|dikhao|le chalo)\b/;

const opt = (key: string, kind: Option['kind'], label: string, sub: string, say: string, emoji: string, extra: Partial<Option> = {}): Option => ({ key, kind, restaurantId: '', label, sub, say, rating: 0, etaMinutes: 0, emoji, ...extra });

function bagTurn(ctx: Ctx): Turn {
  const list = ctx.bag.filter((o) => o.canClub);
  if (!list.length) return idle(ctx.bag.length ? 'Your Instamart orders are already out for delivery, so they cannot be clubbed now.' : 'You have no Instamart orders waiting to club.');
  const options = list.slice(0, 4).map((o, i) => opt(`bag-${o.id}`, 'bag', o.title, `${o.status} · ${o.units} ${o.units === 1 ? 'item' : 'items'} · ₹${o.value}`, `Number ${i + 1}, ${o.title}, ${rs(o.value)}, ${o.status.toLowerCase()}.`, '🛍️', { ref: o.id, chosen: o.picked, price: o.value }));
  const say = `Ek Bag. You have ${list.length} Instamart ${list.length === 1 ? 'order' : 'orders'} you can club into your food order: one rider, one delivery fee, one payment. ${options.map((o) => o.say).join(' ')} Say the numbers to club, like "one and two", or say "all".`;
  return t({ step: 'pickFeature', kind: 'bag', options }, say, options, [], 'Say "one and two", "all", or "skip".');
}

function runTurn(ctx: Ctx): Turn {
  const runs = ctx.runs.slice(0, 4);
  const options = runs.map((r, i) => opt(`run-${r.key}`, 'run', `${r.label} Gate Run`, `${r.today ? 'Today' : 'Tomorrow'} · gate ${r.drop} · order by ${r.cutoff} · ${r.count} orders${r.off ? ` · ₹${r.off} off` : ''}`,
    `Number ${i + 1}, ${r.label} run, ${r.today ? 'today' : 'tomorrow'}. Order by ${r.cutoff}, rider at your gate ${r.drop}. ${r.count} students have ordered${r.off ? `, so the Jhund Bonus gives ${rs(r.off)} off` : ''}.`, r.emoji, { ref: r.key, chosen: ctx.runKey === r.key }));
  const say = `Gate Run: order inside a window, and the more students join, the bigger the Jhund Bonus. ${options.map((o) => o.say).join(' ')} Say a number to pick one, or say "as soon as possible" for normal delivery.`;
  return t({ step: 'pickFeature', kind: 'run', options }, say, options, [], 'Say a number, or "as soon as possible".');
}

function couponTurn(ctx: Ctx): Turn {
  const options = ctx.coupons.map((c, i) => opt(`cp-${c.code}`, 'coupon', c.code, `${c.label}${c.ok ? '' : ` · ${c.reason}`}`, `Number ${i + 1}, ${c.code}: ${c.label}.${c.ok ? '' : ` ${c.reason}`}`, '🏷️', { ref: c.code, chosen: ctx.coupon === c.code && ctx.couponApplied }));
  const say = `Campus codes. ${options.map((o) => o.say).join(' ')} Say a number to apply one.`;
  return t({ step: 'pickFeature', kind: 'coupon', options }, say, options, [], 'Say a number, or the code.');
}

const byWord = (text: string, names: { id: string; name: string }[]) => {
  const words = norm(text).split(' ').filter((w) => w.length >= 3);
  const scored = names.map((n) => ({ n, s: words.filter((w) => norm(n.name).split(' ').includes(w)).length })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
  return scored.length && (!scored[1] || scored[1].s < scored[0].s) ? scored[0].n : null;
};

function modesTurn(ctx: Ctx): Turn {
  const options = MODES.map((m, i) => opt(`mode-${m.id}`, 'mode', m.name, `${m.blurb}`, `Number ${i + 1}, ${m.name}, ${m.blurb.toLowerCase()}.`, m.emoji, { ref: m.id }));
  return t({ step: 'pickFeature', kind: 'mode', options }, `${VIBE_NAME}. Pick a mood and I will filter for you. ${options.map((o) => o.say).join(' ')} Say a number.`, options, [], 'Say a number, or a mode like "jain".');
}

/** What the student said, if it is about a feature rather than food. Null when it is not one. */
export function featureTurn(text: string, state: VState, ctx: Ctx): Turn | null {
  const n = norm(text);
  if (!n) return null;

  // Answers to a feature list we just read out.
  if (state.step === 'pickFeature') {
    const done = pickFeature(text, state, ctx);
    if (done) return done;
  }
  if (state.step === 'askGroup') {
    const all = listRestaurantsFor(ctx.campusId).map((r) => ({ id: r.id, name: r.name }));
    const hit = byWord(text, all);
    if (hit) return t({ step: 'idle' }, `Starting a group order at ${hit.name}.`, [], [{ type: 'group', restaurantId: hit.id }]);
    if (/\b(cancel|never ?mind|skip|no)\b/.test(n)) return idle('Okay, no group order.');
    return t(state, 'Which restaurant should the group order at? Say its name.', [], [], 'Say a restaurant name.');
  }

  // Vibe Switch list. A mode said with food ("jain pizza") goes to the normal search instead.
  if (/\b(vibe switch|vibe|modes|eating mode|diet mode)\b/.test(n) && !MODES.some((m) => modeById(m.id) && n.includes(m.name.toLowerCase()))) return modesTurn(ctx);

  // Cart edits by name: "remove the biryani", "make the biryani 3".
  const lineHit = byWord(text, ctx.cart.lines.map((l) => ({ id: l.dishId, name: l.name })));
  if (lineHit) {
    const line = ctx.cart.lines.find((l) => l.dishId === lineHit.id)!;
    const q = /\b(?:to|make it|make that|x)\s*(\d{1,2}|one|two|three|four|five)\b/.exec(n);
    const num = q ? ({ one: 1, two: 2, three: 3, four: 4, five: 5 } as Record<string, number>)[q[1]] ?? Number(q[1]) : null;
    if (/\b(remove|delete|hata|hatao|take out|drop|cancel)\b/.test(n)) return idle(`Removed ${line.name}.${cartLeft(ctx)}`, [{ type: 'setQty', dishId: line.dishId, qty: 0 }]);
    if (num !== null && /\b(make|change|set|to)\b/.test(n)) return idle(`Okay, ${num} ${line.name}.${cartLeft(ctx)}`, [{ type: 'setQty', dishId: line.dishId, qty: num }]);
  }

  // Saath Saath: arrive together, or each as soon as it is ready.
  if (/\b(saath saath|deliver (them )?together|arrive together|come together|same time|ek saath|at once)\b/.test(n) || /\b(separately|one by one|different times|as soon as (each|it)s? ready|dont wait)\b/.test(n)) {
    const off = /\b(separately|one by one|different times|as soon as (each|its?) ready|dont wait|no saath|turn off|off)\b/.test(n);
    const many = ctx.cart.restaurantIds.length > 1;
    const body = off
      ? 'Saath Saath is off. Each restaurant delivers as soon as its food is ready, so they may arrive at different times.'
      : 'Saath Saath is on. The nearer restaurant starts later, so everything reaches you at the same time.';
    return idle(`${body}${many ? '' : ' It only matters when your cart has more than one restaurant.'}${cartLeft(ctx)}`, [{ type: 'together', on: !off }]);
  }

  // Codes.
  if (/\b(coupon|promo|promo code|code|offers?|discounts?)\b/.test(n) || /campus ?10|hostel ?50|free ?delivery/.test(n.replace(/ /g, ''))) {
    if (/\b(remove|clear|cancel|hata)\b/.test(n)) return idle('Code removed.', [{ type: 'coupon', code: null }]);
    const flat = n.replace(/ /g, '');
    const code = ctx.coupons.find((c) => flat.includes(c.code.toLowerCase()));
    if (code) return code.ok ? idle(`Applied ${code.code}. ${code.label}.${cartLeft(ctx)}`, [{ type: 'coupon', code: code.code }]) : idle(`${code.code} cannot be used yet. ${code.reason}`);
    return couponTurn(ctx);
  }

  // Ek Bag: Instamart orders.
  if (/\b(instamart|ek bag|insta mart)\b|\bclub (my|the|all|them|it|these)\b|\bclubbing\b|\bimport\b/.test(n)) {
    if (/\b(remove|unclub|skip|cancel|hata)\b/.test(n)) return idle('Okay, your Instamart orders are not clubbed.', [{ type: 'club', ids: [] }]);
    return bagTurn(ctx);
  }

  // Gate Run, windows, Jhund Bonus.
  if (/\b(gate run|gate runs|window|jhund|slot|batch|hostel drop|drop window|dinner run|lunch run|breakfast run|brunch run)\b/.test(n) || /\b(deliver|delivery)\b.*\b(later|tonight|tomorrow)/.test(n)) {
    if (/\b(asap|as soon as possible|right now|normal|regular)\b/.test(n)) return idle(`Okay, normal delivery as soon as it is ready.${cartLeft(ctx)}`, [{ type: 'run', key: null }]);
    const slot = ctx.runs.find((r) => n.includes(r.label.toLowerCase()));
    if (slot) return idle(`${slot.label} Gate Run chosen. Order by ${slot.cutoff}, rider at your gate ${slot.drop}.${slot.off ? ` The Jhund Bonus is already ${rs(slot.off)} off.` : ''}${cartLeft(ctx)}`, [{ type: 'run', key: slot.key }]);
    return runTurn(ctx);
  }

  // Campus Pass.
  if (/\bcampus pass\b|\bmembership\b/.test(n)) {
    if (/\b(join|get|buy|activate|turn on|start)\b/.test(n)) return idle(`Campus Pass is on. Free delivery from ${rs(PASS_RULES.freeDeliveryMin)}, and ${PASS_RULES.itemPct} percent off covered dishes, up to ${rs(PASS_RULES.itemCap)} an order.${cartLeft(ctx)}`, [{ type: 'pass', on: true }]);
    if (/\b(cancel|leave|turn off|stop|remove)\b/.test(n)) return idle('Campus Pass is off.', [{ type: 'pass', on: false }]);
    return idle(`${ctx.passMember ? 'You have Campus Pass.' : 'You do not have Campus Pass yet.'} It gives free delivery from ${rs(PASS_RULES.freeDeliveryMin)}, and ${PASS_RULES.itemPct} percent off covered dishes, up to ${rs(PASS_RULES.itemCap)} an order.${ctx.passMember ? '' : ' Say "join Campus Pass" to turn it on.'}`);
  }

  // Group orders.
  if (/\bgroup order\b|\border together\b|\bstart a group\b/.test(n)) {
    const all = listRestaurantsFor(ctx.campusId).map((r) => ({ id: r.id, name: r.name }));
    const hit = byWord(text.replace(/group|order|start|make|create/gi, ' '), all) ?? (ctx.cart.restaurantId ? all.find((r) => r.id === ctx.cart.restaurantId) ?? null : null);
    if (hit) return t({ step: 'idle' }, `Starting a group order at ${hit.name}. I will open it so you can share the invite.`, [], [{ type: 'group', restaurantId: hit.id }]);
    return t({ step: 'askGroup' }, 'Which restaurant should the group order at? Say its name.', [], [], 'Say a restaurant name.');
  }

  // Order again.
  if (/\b(order again|reorder|re order|same as (last|before)|repeat (my )?(last )?order|same again|usual)\b/.test(n)) {
    const last = ctx.orders[0];
    if (!last) return idle('You have no earlier orders to repeat.');
    return idle(`Adding your last order from ${last.restaurantName} again: ${last.items.map((i) => `${i.qty} ${i.name}`).join(', ')}. Say "place order" to check out.`, [{ type: 'reorder', orderId: last.id }]);
  }

  // Tracking opens the live tracker.
  if (/\b(track|tracking|live tracking)\b/.test(n) && ctx.latestOrder) return idle('Opening live tracking.', [{ type: 'go', path: `/track/${ctx.latestOrder.id}` }]);

  // Open any page.
  const pg = PAGES.find((p) => p.re.test(n));
  if (pg && (GO.test(n) || n.split(' ').length <= 3)) return idle(`Opening ${pg.name}. Voice mode will close; switch it on again any time.`, [{ type: 'go', path: pg.path }]);
  return null;
}

function pickFeature(text: string, state: Extract<VState, { step: 'pickFeature' }>, ctx: Ctx): Turn | null {
  const n = norm(text);
  const opts = state.options;
  if (state.kind === 'mode') return null;
  if (/\b(skip|none|no|cancel|never ?mind|back)\b/.test(n) && !/\b(one|two|three|four|1|2|3|4)\b/.test(n)) return idle(`Okay, leaving that as it is.${cartLeft(ctx)}`);
  if (state.kind === 'run') {
    if (/\b(asap|as soon as possible|right now|normal|regular|now)\b/.test(n)) return idle(`Okay, normal delivery as soon as it is ready.${cartLeft(ctx)}`, [{ type: 'run', key: null }]);
    const slot = opts.find((o) => n.includes(o.label.split(' ')[0].toLowerCase()));
    const idx = pickIndexes(text, opts.length)[0];
    const pick = slot ?? (idx !== undefined ? opts[idx] : undefined);
    if (!pick) return null;
    const r = ctx.runs.find((x) => x.key === pick.ref)!;
    return idle(`${r.label} Gate Run chosen. Order by ${r.cutoff}, rider at your gate ${r.drop}.${r.off ? ` The Jhund Bonus is ${rs(r.off)} off on baskets of 150 rupees or more.` : ''}${cartLeft(ctx)}`, [{ type: 'run', key: pick.ref! }]);
  }
  if (state.kind === 'coupon') {
    const flat = n.replace(/ /g, '');
    const idx = pickIndexes(text, opts.length)[0];
    const pick = opts.find((o) => flat.includes((o.ref ?? '').toLowerCase())) ?? (idx !== undefined ? opts[idx] : undefined);
    if (!pick) return null;
    const c = ctx.coupons.find((x) => x.code === pick.ref)!;
    return c.ok ? idle(`Applied ${c.code}. ${c.label}.${cartLeft(ctx)}`, [{ type: 'coupon', code: c.code }]) : idle(`${c.code} cannot be used yet. ${c.reason}`);
  }
  // bag: several can be picked together
  const idxs = pickIndexes(text, opts.length);
  if (!idxs.length) return null;
  const ids = [...new Set([...ctx.bag.filter((o) => o.picked).map((o) => o.id), ...idxs.map((i) => opts[i].ref!)])];
  const names = idxs.map((i) => opts[i].label).join(' and ');
  return idle(`Clubbed ${names} into this order. One rider, one delivery fee, one payment.${cartLeft(ctx)}`, [{ type: 'club', ids }]);
}
