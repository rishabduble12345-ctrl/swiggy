// Rule-based planner. Runs when no model is configured, so the assistant works fully offline.
// It reads one request, picks the tool calls for it, and asks a question when a detail is missing.
import { CAFES, DISHES, RESTAURANTS, listRestaurantsFor } from '../../data/repository';
import { COUPONS } from '../cart';
import { dayKey } from '../pass';
import { detectLang, type Lang } from './i18n';
import type { AgentContext } from './types';

export type PlannedCall = { name: string; input: Record<string, unknown> };
export type Plan = { lang: Lang; calls: PlannedCall[]; ask?: string; help?: boolean };

const CUISINES = Array.from(new Set(RESTAURANTS.flatMap((r) => r.cuisines))).sort();

/** Hindi words for cuisines, mapped to the cuisine names in the catalogue. */
const HINDI_CUISINE: [RegExp, string][] = [
  [/बिरयानी|बिरयानी/, 'Biryani'],
  [/पिज़्ज़ा|पिज्जा|पिज़ा/, 'Pizza'],
  [/बर्गर/, 'Burgers'],
  [/चाइनीज़|चाइनीज|चीनी/, 'Chinese'],
  [/डोसा|इडली|दक्षिण/, 'South Indian'],
  [/पंजाबी|उत्तर भारतीय/, 'North Indian'],
  [/मिठाई|डेज़र्ट|डेसर्ट/, 'Desserts'],
];

const L = (lang: Lang, en: string, hi: string) => (lang === 'hi' ? hi : en);

function findRestaurant(lower: string, ctx: AgentContext) {
  const rs = listRestaurantsFor(ctx.campusId);
  return rs.find((r) => lower.includes(r.name.toLowerCase()))
    ?? rs.find((r) => {
      const first = r.name.split(/\s+/)[0].toLowerCase();
      return first.length >= 5 && lower.includes(first);
    })
    ?? null;
}

function findCafe(lower: string) {
  return CAFES.find((c) => lower.includes(c.name.toLowerCase()))
    ?? CAFES.find((c) => {
      const first = c.name.split(/\s+/)[0].toLowerCase();
      return first.length >= 5 && lower.includes(first);
    })
    ?? null;
}

/** Longest dish name on this campus that appears in the message. */
function findDish(lower: string, ctx: AgentContext) {
  const ids = new Set(listRestaurantsFor(ctx.campusId).map((r) => r.id));
  let best: (typeof DISHES)[number] | null = null;
  for (const d of DISHES) {
    if (!ids.has(d.restaurantId)) continue;
    const name = d.name.toLowerCase();
    if (lower.includes(name) && (!best || name.length > best.name.length)) best = d;
  }
  return best;
}

/** Time of day in 24-hour HH:MM, from "7 pm", "7:30pm", "19:30" or "7 बजे". Returns null when absent. */
function parseTime(lower: string): string | null {
  const m = lower.match(/(?:at\s*)?(\d{1,2})(?::(\d{2}))\s*(am|pm)?|(\d{1,2})\s*(am|pm)|(\d{1,2})\s*बजे/);
  if (!m) return null;
  let hour = Number(m[1] ?? m[4] ?? m[6]);
  const minute = Number(m[2] ?? 0);
  const suffix = m[3] ?? m[5] ?? '';
  if (suffix === 'pm' && hour < 12) hour += 12;
  if (suffix === 'am' && hour === 12) hour = 0;
  if (!suffix && hour >= 1 && hour <= 6) hour += 12; // "at 7" in a booking means evening
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

function firstNumber(lower: string, after?: RegExp): number | null {
  const re = after ?? /(\d+)/;
  const m = lower.match(re);
  return m ? Number(m[1]) : null;
}

export function planRequest(text: string, ctx: AgentContext): Plan {
  const lang = detectLang(text);
  const lower = text.toLowerCase();
  const has = (re: RegExp) => re.test(lower) || re.test(text);

  if (/^\s*(hi|hello|hey|help)\b/.test(lower) || has(/नमस्ते|नमस्कार|मदद|क्या कर/)) return { lang, calls: [], help: true };

  // A human, asked for by name. Checked first so "talk to an agent about my refund" goes to a person.
  if (has(/(talk|speak|chat|connect|call)[^.]{0,25}(human|person|executive|customer (care|support|service)|real agent|someone)|human (agent|help|support)|customer (care|support|executive)|इंसान|कस्टमर केयर|कस्टमर एक्ज़ीक्यूटिव|किसी से बात|असली व्यक्ति|एजेंट से बात/)) {
    return { lang, calls: [{ name: 'talk_to_person', input: {} }] };
  }

  // Not sure what to eat: describe the mood, get the best dish at each matching restaurant.
  if (has(/what (should|shall|do) i (eat|have|order)|what to eat|don'?t know what|not sure what|no idea what|suggest (me )?(something|some food|food|a dish)|craving|in the mood|feel like (eating|having|something)|something (sweet|spicy|light|cold|hot)|kya khau|kya khaun|क्या खाऊं|क्या खाऊँ|समझ नहीं आ रहा|खाने का मन|मन कर रहा|कुछ (मीठा|तीखा|हल्का|ठंडा)|not (very |too )?hungry|ज्यादा भूख नहीं/)) {
    return { lang, calls: [{ name: 'suggest_food', input: { text } }] };
  }

  // Membership and "does this code work here?" questions get a plain-words explanation, not a blind apply.
  if (has(/campus pass|membership|\bpass\b|member (benefit|offer|discount)|which (codes?|coupons?|offers?)|(codes?|coupons?|offers?) (work|valid|apply)|(work|valid|eligible|apply)\b.{0,20}(code|coupon|offer)|can i use|मेंबरशिप|पास के फायदे|कौन सा कोड|कोड.{0,10}(चल|लागू)/i)) {
    const r = findRestaurant(lower, ctx);
    return { lang, calls: [{ name: 'explain_offers', input: r ? { restaurantId: r.id } : {} }] };
  }

  // Coupons: any campus code named in the message.
  const coupon = COUPONS.find((c) => text.toUpperCase().includes(c.code));
  if (coupon) return { lang, calls: [{ name: 'apply_coupon', input: { code: coupon.code } }] };

  // Claims and order status.
  if (has(/where is my|status|track|कहाँ|कहां|ट्रैक|स्टेटस/)) return { lang, calls: [{ name: 'track_order', input: {} }] };
  if (has(/refund|claim|compensat|charged twice|wrong item|missing item|money back|payment failed|रिफंड|क्लेम|पैसे वापस|गलत आइटम|गायब|भुगतान/)) {
    const issue = has(/payment|charged|twice|भुगतान/) ? 'payment' : has(/wrong|missing|गलत|गायब/) ? 'wrong' : 'late';
    return { lang, calls: [{ name: 'file_compensation_claim', input: { issue } }] };
  }
  if (has(/late|arriv|window|देर|लेट|समय-सीमा|पहुँच|पहुंच/)) return { lang, calls: [{ name: 'check_arrival_window', input: {} }] };

  // Dineout tables.
  if (has(/\bbook\b|table|reserve|cafe|café|टेबल|बुक|कैफे|कैफ़े/)) {
    const cafe = findCafe(lower);
    if (!cafe) {
      return { lang, calls: [], ask: L(lang, `Which café? Options: ${CAFES.map((c) => c.name).join(', ')}.`, `कौन सा कैफे? विकल्प: ${CAFES.map((c) => c.name).join(', ')}।`) };
    }
    const time = parseTime(lower);
    if (!time) {
      return { lang, calls: [], ask: L(lang, `What time? ${cafe.name} has slots at ${cafe.slots.join(', ')}.`, `कितने बजे? ${cafe.name} में ये स्लॉट हैं: ${cafe.slots.join(', ')}।`) };
    }
    const guests = firstNumber(lower, /(\d+)\s*(?:people|persons|guests|log|लोग)/) ?? 2;
    const tomorrow = has(/tomorrow|कल/);
    const d = new Date(ctx.now);
    if (tomorrow) d.setDate(d.getDate() + 1);
    return { lang, calls: [{ name: 'book_table', input: { cafeId: cafe.id, dateKey: dayKey(d), time, guests } }] };
  }

  // Savings and group orders.
  if (has(/saving|save|split|share|bachat|बचत|बाँट|बांट/) && /\d/.test(text)) {
    const people = firstNumber(lower, /(\d+)\s*(?:people|persons|friends|log|लोग)/) ?? 4;
    const priced = text.match(/(?:₹|rs\.?\s*)(\d+)/i);
    const subtotal = priced ? Number(priced[1]) : (ctx.cart.subtotal > 0 ? ctx.cart.subtotal : 600);
    return { lang, calls: [{ name: 'compute_group_saving', input: { people, subtotal } }] };
  }
  if (has(/\bgroup\b|ग्रुप/)) {
    const restaurant = findRestaurant(lower, ctx);
    if (!restaurant) return { lang, calls: [], ask: L(lang, 'Which restaurant should the group order be from?', 'ग्रुप ऑर्डर किस रेस्तरां से होगा?') };
    return { lang, calls: [{ name: 'create_group_order', input: { restaurantId: restaurant.id, host: ctx.memberName || 'Student' } }] };
  }

  // Price check, survey, cook-or-order, checkout.
  if (has(/price|cheap|compare|rival|कीमत|सस्ता|तुलना/)) return { lang, calls: [{ name: 'run_price_check', input: {} }] };
  if (has(/survey|feedback|validat|सर्वे|फीडबैक|फ़ीडबैक/)) return { lang, calls: [{ name: 'open_validation_survey', input: {} }] };
  if (has(/cook|khana banan|पकाऊं|खाना बनाऊं|बनाऊं/)) {
    const people = firstNumber(lower, /(\d+)\s*(?:people|persons|friends|log|लोग)/) ?? 4;
    const input: Record<string, unknown> = { people };
    if (ctx.cart.subtotal > 0) input.basket = ctx.cart.subtotal;
    return { lang, calls: [{ name: 'suggest_cook_or_order', input }] };
  }

  // Menus, adding dishes, and search.
  const restaurant = findRestaurant(lower, ctx);
  const dish = findDish(lower, ctx);
  if (has(/menu|मेनू|what do you have|items/) && restaurant) {
    return { lang, calls: [{ name: 'get_menu', input: { restaurantId: restaurant.id } }] };
  }
  if (dish && has(/add|order|want|chahiye|चाहिए|चाहिये|जोड़|डालो|लाओ/)) {
    const qty = firstNumber(lower, /(\d+)\s*(?:x|×|plates?|pieces?|pcs|प्लेट)?/) ?? 1;
    return { lang, calls: [{ name: 'build_cart', input: { restaurantId: dish.restaurantId, items: [{ dishId: dish.id, qty: Math.min(10, Math.max(1, qty)) }] } }] };
  }
  if (has(/place (my )?order|checkout|pay now|confirm (my )?order|चेकआउट|ऑर्डर (दो|कर दो|कन्फर्म)/)) {
    return { lang, calls: [{ name: 'place_order', input: {} }] };
  }
  const cuisine = CUISINES.find((c) => lower.includes(c.toLowerCase())) ?? HINDI_CUISINE.find(([re]) => re.test(text))?.[1];
  if (has(/find|search|show|suggest|recommend|looking|want|hungry|ढूंढ|खोज|दिखा|सुझा|भूख/) || cuisine || restaurant) {
    const input: Record<string, unknown> = {};
    if (cuisine) input.cuisine = cuisine;
    else if (restaurant) input.query = restaurant.name;
    if (has(/\bveg\b|veg |वेज|शाकाहारी/)) input.vegOnly = true;
    return { lang, calls: [{ name: 'search_restaurants', input }] };
  }

  return { lang, calls: [] };
}


