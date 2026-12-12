// Understanding what a student says. Works on the text a speech recogniser (or the keyboard) gives us, in English and
// everyday Hinglish. Pure functions, no browser needed, so the whole conversation can be tested.
import { termsFromText } from '../foodfinder';
import type { ModeId } from '../modes';

export const norm = (t: string) => t.toLowerCase().replace(/[’']/g, '').replace(/₹/g, ' rs ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

const NUM: Record<string, number> = { one: 1, ek: 1, 1: 1, two: 2, do: 2, 2: 2, three: 3, teen: 3, 3: 3, four: 4, char: 4, chaar: 4, 4: 4, five: 5, paanch: 5, panch: 5, 5: 5, six: 6, 6: 6, seven: 7, 7: 7, eight: 8, 8: 8, nine: 9, 9: 9, ten: 10, 10: 10 };
const ORD: Record<string, number> = { first: 1, pehla: 1, pehle: 1, pahla: 1, second: 2, dusra: 2, doosra: 2, dusre: 2, third: 3, teesra: 3, tisra: 3, fourth: 4, chautha: 4, chothe: 4, fifth: 5, paanchva: 5, paanchwa: 5 };
const num = (w: string | undefined) => (w !== undefined && w in NUM ? NUM[w] : undefined);

/** Which option (0-based) the student picked out of n, or -1. Handles "2", "number two", "the third one", "dusra". */
export function pickIndex(text: string, n: number): number {
  const t = norm(text);
  const words = t.split(' ').filter(Boolean);
  if (words.length === 0 || words.length > 8) return -1;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (w in ORD && ORD[w] <= n) return ORD[w] - 1;
    if (/^(number|option|no|choice|pick|select|take|wala|numbr)$/.test(w) && num(words[i + 1]) && num(words[i + 1])! <= n) return num(words[i + 1])! - 1;
  }
  if (words.length <= 3) {
    for (const w of words) { const v = num(w); if (v !== undefined && v >= 1 && v <= n && !/^(do|ek)$/.test(w) || (/^(do|ek)$/.test(w) && words.length === 1 && NUM[w] <= n)) return NUM[w] - 1; }
  }
  if (/\blast\b/.test(t) || /\bantim\b/.test(t)) return n - 1;
  return -1;
}

/** Every option picked in one breath: "1 and 3", "first and second", "all", "sab". 0-based, in the order said. */
export function pickIndexes(text: string, n: number): number[] {
  const t = norm(text);
  if (/\b(all|sab|sabhi|everything|all of them|both)\b/.test(t) && n > 0) return Array.from({ length: n }, (_, i) => i);
  const words = t.split(' ').filter(Boolean);
  if (words.length === 0 || words.length > 12) return [];
  const out: number[] = [];
  for (const w of words) {
    const v = w in ORD ? ORD[w] : w in NUM && !/^(do|ek)$/.test(w) ? NUM[w] : undefined;
    if (v !== undefined && v >= 1 && v <= n && !out.includes(v - 1)) out.push(v - 1);
  }
  if (!out.length) { const one = pickIndex(text, n); return one >= 0 ? [one] : []; }
  return out;
}

/** "two", "2", "x2", "3 plates": how many of something, or null if no count was said. */
export function quantityOf(text: string): number | null {
  const t = norm(text);
  const m = /\bx\s?(\d{1,2})\b/.exec(t) ?? /\b(\d{1,2}|one|two|three|four|five|six|ek|do|teen|char|chaar|paanch)\s+(?:of them|of it|more|plates?|portions?|pieces?|pcs|orders?|each|aur|extra)\b/.exec(t);
  if (m) return Math.min(10, Number.isNaN(Number(m[1])) ? NUM[m[1]] : Number(m[1]));
  return null;
}

export type Intent = 'yes' | 'no' | 'back' | 'repeat' | 'cart' | 'checkout' | 'more' | 'another' | 'remove' | 'clear' | 'help' | 'status' | 'exit' | 'stop';
const rules: [Intent, RegExp][] = [
  ['exit', /\b(exit|close|leave|quit|turn off|switch off|stop) (the )?(voice|voice only|voice mode|bol do)\b|\bexit\b|\bgo back to (the )?(app|site|normal)\b|\bshow (me )?(the )?(normal|full) (app|site|screen)\b/],
  ['clear', /\b(clear|empty|reset)( my| the)? (cart|basket|order)\b|\bstart over\b|\bsab hata\b|\bcancel everything\b/],
  ['remove', /\b(remove|undo|delete|hata|hatao|hata do)\b( that| it| last| the last)?/],
  ['status', /\b(where is my order|order status|track( my)? order|my order|kahan hai)\b/],
  ['checkout', /\b(check ?out|place( my| the)? order|order (it|now|karo|kar do)|thats all|that is all|nothing else|no more|bas|bas itna|finish|pay now|confirm order)\b/],
  ['cart', /\b(cart|basket|what do i have|whats in|what is in)\b/],
  ['another', /\b(another|one more|same again|ek aur|aur ek|add one more|one more of)\b|\b(\w+ more)\b(?! options)/],
  ['more', /\b(more options|show more|next|others|other options|aur options|aur dikhao|something else|kuch aur)\b/],
  ['back', /\b(go back|back|previous|pichhe|peeche|wapas)\b/],
  ['repeat', /\b(repeat|say that again|once more|dobara|phir se|again please|come again)\b/],
  ['help', /\b(help|what can you do|how does this work|kya kar sakte)\b/],
  ['stop', /^(stop|quiet|shh+|chup|be quiet|silence|cancel)$/],
  ['yes', /^(yes|yeah|yep|yup|haan|han|ha|ok|okay|sure|confirm|confirmed|correct|right|theek hai|thik hai|kar do|go ahead|do it|place it|yes please|bilkul|sahi)\b|\b(yes place|yes confirm|haan kar do|place it)\b/],
  ['no', /^(no|nope|nahi|nahin|na|not now|dont|do not|wait|rukko|ruko|mat)\b/],
];
/** Every intent the sentence matches, strongest first. */
export function intentsOf(text: string): Intent[] {
  const t = norm(text);
  return rules.filter(([, re]) => re.test(t)).map(([i]) => i);
}
export const hasIntent = (text: string, i: Intent) => intentsOf(text).includes(i);

export type Query = {
  terms: string[];          // food ids we know, e.g. "biryani"
  words: string[];          // other meaningful words, e.g. "maggi"
  veg: boolean;
  nonveg: boolean;
  maxPrice: number | null;
  sort: 'deal' | 'cheap' | 'fast' | 'rating';
  qty: number | null;
  /** A Vibe Switch mode said aloud: "jain", "vegan", "something healthy". */
  mode: ModeId | null;
};
const MODE_WORDS: [ModeId, RegExp][] = [
  ['gourmet', /\b(gourmet|fine dining|fancy|premium|classy)\b/],
  ['healthy', /\b(healthy|health|diet|light food|low cal(orie)?s?|eat healthy)\b/],
  ['jain', /\bjain\b/],
  ['vegan', /\b(vegan|plant based)\b/],
  ['protein', /\b(high protein|protein|gym)\b/],
  ['budget', /\b(budget bite|budget mode|budget food|pocket friendly|sasta mode)\b/],
  ['sweet', /\b(sweet tooth|sweet mode|something sweet|meetha)\b/],
  ['comfort', /\b(comfort( food| mode)?|ghar jaisa|ghar ka khana)\b/],
];
export const modeIn = (text: string): ModeId | null => MODE_WORDS.find(([, re]) => re.test(norm(text)))?.[0] ?? null;
const STOP = new Set('i want need would like to eat order get me some a an the please can you for from give show find have khana khani chahiye chaiye mujhe mereko mujhko kuch koi and or with of in on at my is are this that it any something food hungry hai ho kar do dena de bhai yaar bolo lao laao dikhao se kam tak under below less than within upto up rs rupees rupee max budget cheap sasta fast quick quickly jaldi best top rated good veg vegetarian non nonveg only just really very place near here campus gourmet fancy premium classy healthy health diet light cal calorie calories jain vegan plant based protein gym budget bite pocket friendly sweet tooth meetha comfort ghar jaisa mode modes'.split(' '));
export function parseQuery(text: string): Query {
  const t = norm(text);
  const terms = termsFromText(t);
  const words = t.split(' ').filter((w) => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w) && !(w in NUM));
  const price = /(?:under|below|less than|within|upto|up to|max|budget|se kam)\s*(?:rs\s*)?(\d{2,4})\b/.exec(t) ?? /\b(\d{2,4})\s*(?:rs|rupees?)?\s*(?:se kam|tak|ke andar|or less)\b/.exec(t) ?? /\brs\s*(\d{2,4})\b/.exec(t);
  const nonveg = /\bnon ?veg\b|\bnonveg\b/.test(t);
  return {
    terms, words,
    veg: !nonveg && /\b(veg|vegetarian|shakahari|pure veg)\b/.test(t),
    nonveg,
    maxPrice: price ? Number(price[1]) : null,
    sort: /\b(cheap|cheapest|sasta|budget|low price)\b/.test(t) ? 'cheap' : /\b(fast|fastest|quick|quickly|jaldi|asap)\b/.test(t) ? 'fast' : /\b(best|top rated|highest rated|good rating)\b/.test(t) ? 'rating' : 'deal',
    qty: quantityOf(t),
    mode: modeIn(t),
  };
}
export const hasFoodWords = (q: Query) => q.terms.length > 0 || q.words.length > 0 || q.mode !== null;
