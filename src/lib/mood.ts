// "Kya khaun?": for students who do not know what they want. Reads a free-text mood in English,
// Hindi or Hinglish ("not very hungry, something sweet but light"), then picks the best dish at each
// campus restaurant. Pure rules over the bundled menu, so it works offline and never guesses a price.
import { DISHES, listRestaurantsFor } from '../data/repository';
import type { Dish, Restaurant } from '../data/types';
import { dealFor, DEFAULT_DEALS } from './deals';
import { termsFromText } from './foodfinder';

export type Kind = 'meal' | 'snack' | 'dessert' | 'drink' | 'breakfast';
export type Attr = { kind: Kind; spice: number; sweet: number; heavy: number };

const RULES: [RegExp, Attr][] = [
  [/gulab|jamun/, { kind: 'dessert', spice: 0, sweet: 3, heavy: 2 }],
  [/brownie|sundae|cheesecake|tiramisu/, { kind: 'dessert', spice: 0, sweet: 3, heavy: 2 }],
  [/cake|pastry|forest|muffin/, { kind: 'dessert', spice: 0, sweet: 2, heavy: 1 }],
  [/ice cream/, { kind: 'dessert', spice: 0, sweet: 2, heavy: 1 }],
  [/fruit/, { kind: 'dessert', spice: 0, sweet: 1, heavy: 0 }],
  [/shake/, { kind: 'drink', spice: 0, sweet: 3, heavy: 2 }],
  [/cold coffee|iced/, { kind: 'drink', spice: 0, sweet: 2, heavy: 1 }],
  [/mango/, { kind: 'drink', spice: 0, sweet: 2, heavy: 0 }],
  [/juice|watermelon|lime|soda/, { kind: 'drink', spice: 0, sweet: 1, heavy: 0 }],
  [/coffee|cappuccino|chai|tea/, { kind: 'drink', spice: 0, sweet: 1, heavy: 0 }],
  [/salad|sprout|quinoa|avocado/, { kind: 'snack', spice: 0, sweet: 0, heavy: 0 }],
  [/soup/, { kind: 'snack', spice: 1, sweet: 0, heavy: 0 }],
  [/idli|vada|dhokla|khandvi|uttapam|dosa|pongal/, { kind: 'breakfast', spice: 1, sweet: 0, heavy: 1 }],
  [/pani|puri|chaat/, { kind: 'snack', spice: 3, sweet: 0, heavy: 1 }],
  [/momo|nugget|fries|chips|samosa|toast|garlic bread/, { kind: 'snack', spice: 1, sweet: 0, heavy: 1 }],
  [/sandwich|\brolls?\b|wrap|kathi|pav|patty/, { kind: 'snack', spice: 1, sweet: 0, heavy: 2 }],
  [/biryani|thali|butter chicken|mutton|steak|sizzler|lasagna|korma|kadhi|undhiyu/, { kind: 'meal', spice: 2, sweet: 0, heavy: 3 }],
  [/pizza|burger|pasta|noodle|rice|manchurian|chole|bhature|paneer|curry|masala|tikka|kebab|bowl|dal|egg|fish|chicken/, { kind: 'meal', spice: 1, sweet: 0, heavy: 2 }],
];
const DEFAULT_ATTR: Attr = { kind: 'meal', spice: 1, sweet: 0, heavy: 2 };

export function attrsOf(name: string): Attr {
  const n = name.toLowerCase();
  const base = { ...(RULES.find(([re]) => re.test(n))?.[1] ?? DEFAULT_ATTR) };
  if (/schezwan|chilli|peri|chettinad|arrabbiata|kolhapuri|spicy|mirchi|seekh|tikka/.test(n)) base.spice = Math.max(base.spice, base.kind === 'meal' || base.kind === 'snack' ? 3 : base.spice);
  if (/butter|alfredo|cheese|malai|double|creamy|korma/.test(n)) base.heavy = Math.min(3, base.heavy + 1);
  if (/grilled|steamed|clear|salad|sprout/.test(n)) base.heavy = Math.max(0, base.heavy - 1);
  return base;
}

export type Pref = {
  open: boolean;
  spice: number | null; maxSpice: number | null;
  wantSweet: boolean; maxSweet: number | null;
  maxHeavy: number | null;
  hunger: 'low' | 'normal' | 'high';
  veg: boolean; nonveg: boolean;
  budget: number | null;
  temp: 'cold' | 'hot' | null;
  kinds: Kind[];
  foods: string[];
};

const NEG_WORDS = ['not', 'no', 'nahi', 'nahin', 'na', 'ni', 'never', 'without', "don't", 'dont', 'avoid', 'kam', 'less', 'mat', 'mild'];
const NEG_DEV = ['नहीं', 'ना ', 'ना,', 'ना.', 'मत', 'कम', 'बिना', 'नही'];
const NEG_RES = NEG_WORDS.map((w) => new RegExp(`(^|[^a-z'])(${w})(?=[^a-z']|$)`, 'g'));

/** Finds `re` in text; returns whether it appears, and whether a whole negation word sits right around it. */
function find(text: string, re: RegExp): { hit: boolean; neg: boolean } {
  const m = re.exec(text);
  if (!m) return { hit: false, neg: false };
  const lo = m.index - 18, hi = m.index + m[0].length + 12;
  const inWin = (i: number, len: number) => i + len > lo && i < hi;
  let neg = NEG_DEV.some((w) => { let i = text.indexOf(w.trim()); while (i >= 0) { if (inWin(i, w.trim().length)) return true; i = text.indexOf(w.trim(), i + 1); } return false; });
  for (const r of NEG_RES) {
    r.lastIndex = 0;
    let x: RegExpExecArray | null;
    while (!neg && (x = r.exec(text))) if (inWin(x.index + x[1].length, x[2].length)) neg = true;
  }
  return { hit: true, neg };
}

const SWEET = /sweet|meetha|meethe|meethi|mitha|मीठा|मीठे|मीठी|dessert|mithai|मिठाई/;
const SUGAR = /sugary|sugar|शुगरी|शुगर|चीनी/;
const HEAVY = /heavy|bhaari|bhari|भारी|हैवी|oily|greasy|तला/;
const LIGHT = /\blight\b|halka|halki|हल्का|हल्की|healthy|diet/;
const SPICY = /spicy|spice|teekha|teekhi|tikha|तीखा|तीखी|चटपटा|chatpata|masaledar|मसालेदार|mirchi|मिर्च/;
const HUNGER = /hungry|bhookh|bhook|भूख/;

export function parseMood(raw: string): Pref {
  const t = raw.toLowerCase().replace(/[.!?]+/g, ',');
  const p: Pref = { open: false, spice: null, maxSpice: null, wantSweet: false, maxSweet: null, maxHeavy: null, hunger: 'normal', veg: false, nonveg: false, budget: null, temp: null, kinds: [], foods: termsFromText(raw) };

  const sweet = find(t, SWEET), sugar = find(t, SUGAR), heavy = find(t, HEAVY), light = find(t, LIGHT), spicy = find(t, SPICY), hunger = find(t, HUNGER);
  if (sweet.hit) { if (sweet.neg && !/(thoda|thodi|थोड़ा|थोड़ी|little|bit)/.test(t)) p.maxSweet = 0; else p.wantSweet = true; }
  if (sugar.hit) { if (sugar.neg) p.maxSweet = Math.min(p.maxSweet ?? 3, 1); else p.wantSweet = true; }
  if (heavy.hit) { if (heavy.neg) p.maxHeavy = 1; else p.hunger = 'high'; }
  if (light.hit && !light.neg) p.maxHeavy = Math.min(p.maxHeavy ?? 3, 1);
  if (spicy.hit) { if (spicy.neg) p.maxSpice = 1; else p.spice = 3; }
  if (hunger.hit) {
    if (hunger.neg || /thodi|थोड़ी|little|halki|हल्की/.test(t)) p.hunger = 'low';
    else if (/very|bahut|बहुत|starving|super|zyada|ज्यादा/.test(t)) p.hunger = 'high';
  }
  if (/non.?veg|नॉन.?वेज|chicken|mutton|egg|अंडा/.test(t) && !/no non.?veg/.test(t)) p.nonveg = true;
  else if (/\bveg\b|vegetarian|शाकाहारी|pure veg|वेज/.test(t)) p.veg = true;
  const b = /(?:under|below|within|upto|up to|max|budget(?: of)?)\s*(?:₹|rs\.?|inr)?\s*(\d{2,4})|₹\s*(\d{2,4})|(\d{2,4})\s*(?:rs|rupees|rupay|tak|se kam|ke andar)/.exec(t);
  if (b) p.budget = Number(b[1] ?? b[2] ?? b[3]);
  if (/cold|thanda|ठंडा|chilled|cool/.test(t)) p.temp = 'cold'; else if (/\bhot\b|garam|गरम/.test(t)) p.temp = 'hot';
  if (/drink|pina|पीना|juice|shake|beverage/.test(t)) p.kinds.push('drink');
  if (/snack|nashta|नाश्ता|bite|munch/.test(t)) p.kinds.push('snack');
  if (/\bmeal\b|lunch|dinner|khana|खाना.*भरपेट|full meal|पेट भर/.test(t) && p.hunger !== 'low') { p.kinds.push('meal'); if (/full meal|पेट भर|bhookh lagi|बहुत भूख/.test(t)) p.hunger = 'high'; }
  const constrained = p.spice !== null || p.maxSpice !== null || p.wantSweet || p.maxSweet !== null || p.maxHeavy !== null || p.hunger !== 'normal' || p.veg || p.nonveg || p.budget !== null || p.temp || p.kinds.length || p.foods.length;
  p.open = !constrained || /surprise|no idea|pata nahi|पता नहीं|समझ नहीं|confused|kuch bhi|कुछ भी|anything/.test(t) && !constrained;
  return p;
}

/** Short, readable chips that tell the student what we understood. */
export function describePref(p: Pref): string[] {
  const out: string[] = [];
  if (p.hunger === 'low') out.push('Not very hungry'); if (p.hunger === 'high') out.push('Really hungry');
  if (p.wantSweet) out.push('Something sweet');
  if (p.maxSweet !== null) out.push(p.maxSweet === 0 ? 'No sweets' : 'Not too sugary');
  if (p.maxHeavy !== null) out.push('Not heavy');
  if (p.spice !== null) out.push('Spicy'); if (p.maxSpice !== null) out.push('Mild');
  if (p.veg) out.push('Veg'); if (p.nonveg) out.push('Non-veg');
  if (p.temp) out.push(p.temp === 'cold' ? 'Cold' : 'Hot');
  if (p.budget) out.push(`Under ₹${p.budget}`);
  if (p.kinds.includes('drink')) out.push('A drink'); if (p.kinds.includes('snack')) out.push('A snack');
  if (p.open) out.push('Surprise me');
  return out;
}

export type Suggestion = { dish: Dish; r: Restaurant; attr: Attr; score: number; why: string[]; saving: number };
export type MoodResult = { pref: Pref; chips: string[]; picks: Suggestion[]; relaxed: string };

const COLD = /cold|iced|ice cream|shake|juice|soda|lime|sundae|watermelon|mango/;
const HOT = /chai|tea|coffee|cappuccino|soup|biryani|thali|masala/;

function scoreDish(d: Dish, a: Attr, r: Restaurant, p: Pref): { score: number; why: string[] } {
  const why: string[] = [];
  let s = 40 + r.rating * 4 + (d.bestseller ? 6 : 0);
  if (p.spice !== null) { s += 24 - Math.abs(3 - a.spice) * 10; if (a.spice >= 2) why.push('Spicy'); }
  if (p.maxSpice !== null && a.spice <= 1) why.push('Mild');
  if (p.wantSweet) { s += a.sweet > 0 ? 24 + (p.maxSweet !== null ? (a.sweet <= p.maxSweet ? 8 * a.sweet : 0) : 5 * a.sweet) : -45; if (a.sweet > 0) why.push(a.sweet <= 1 ? 'Lightly sweet' : 'Sweet'); }
  if (p.hunger === 'low') { s += (a.kind === 'meal' ? -14 : 12) - a.heavy * 5; if (a.kind !== 'meal') why.push('Light bite'); }
  if (p.hunger === 'high') { s += a.kind === 'meal' ? 16 : -8; if (a.kind === 'meal') why.push('Filling'); }
  if (p.maxHeavy !== null && a.heavy <= 1) why.push('Not heavy');
  if (p.maxSweet !== null && a.sweet <= p.maxSweet && p.wantSweet) why.push('Not too sugary');
  if (p.kinds.includes(a.kind)) s += 18;
  const n = d.name.toLowerCase();
  if (p.temp === 'cold' && COLD.test(n)) { s += 22; why.push('Cold'); }
  if (p.temp === 'hot' && HOT.test(n)) { s += 16; why.push('Hot'); }
  if (p.foods.length) s += 0; // handled by the food filter
  return { score: s, why };
}

export function suggestFood(text: string, campusId: string, limit = 8): MoodResult {
  const pref = parseMood(text);
  const rs = new Map(listRestaurantsFor(campusId).map((r) => [r.id, r]));
  const foodRes = pref.foods.length ? pref.foods : null;
  let relaxed = '';

  const run = (pf: Pref): Suggestion[] => {
    const best = new Map<string, Suggestion>();
    for (const d of DISHES) {
      const r = rs.get(d.restaurantId);
      if (!r) continue;
      if (pf.veg && d.veg !== 'veg') continue;
      if (pf.nonveg && d.veg === 'veg' && false) continue;
      if (pf.budget !== null && d.price > pf.budget) continue;
      const a = attrsOf(d.name);
      if (pf.maxHeavy !== null && a.heavy > pf.maxHeavy) continue;
      if (pf.maxSweet !== null && a.sweet > pf.maxSweet) continue;
      if (pf.maxSpice !== null && a.spice > pf.maxSpice) continue;
      if (pf.wantSweet && a.sweet === 0) continue;
      if (foodRes && !foodRes.some((f) => termsFromText(d.name).includes(f))) continue;
      const { score, why } = scoreDish(d, a, r, pf);
      const saving = dealFor(r, { ...DEFAULT_DEALS, basket: d.price }).totalSaving;
      const sug: Suggestion = { dish: d, r, attr: a, score: score + Math.min(saving, 60) * 0.1 + (r.offer ? 2 : 0), why: [...new Set(why)].slice(0, 3), saving };
      const cur = best.get(r.id);
      if (!cur || sug.score > cur.score) best.set(r.id, sug);
    }
    return [...best.values()].sort((x, y) => y.score - x.score || x.dish.price - y.dish.price || x.dish.id.localeCompare(y.dish.id));
  };

  let picks = run(pref);
  // If the rules are too strict for this menu, loosen them one step at a time and say so.
  const steps: [string, (p: Pref) => Pref][] = [
    ['Nothing matched exactly, so these are the closest lighter options.', (p) => ({ ...p, maxSweet: null })],
    ['Nothing matched exactly, so these are the closest options.', (p) => ({ ...p, maxSweet: null, maxHeavy: null, maxSpice: null, budget: p.budget ? p.budget + 100 : null })],
  ];
  let cur = pref;
  for (const [msg, f] of steps) { if (picks.length) break; cur = f(cur); picks = run(cur); relaxed = picks.length ? msg : ''; }
  return { pref, chips: describePref(pref), picks: picks.slice(0, limit), relaxed };
}
