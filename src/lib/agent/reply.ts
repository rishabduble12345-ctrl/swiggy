// Reply text in English and Hindi. Tools return data; this module decides the words.
import { inr } from '../logic';
import type { Lang } from './i18n';
import type { ToolResult } from './types';

const L = (lang: Lang, en: string, hi: string) => (lang === 'hi' ? hi : en);

const ARRIVAL: Record<string, [string, string]> = {
  pending: ['The arrival window is still open.', 'अभी समय-सीमा खुली है।'],
  on_time: ['It arrived inside its window.', 'यह समय-सीमा के अंदर पहुँचा।'],
  late: ['It arrived late, so a credit applies.', 'यह देर से पहुँचा, इसलिए क्रेडिट मिलेगा।'],
  missed: ['It missed its window, so a credit applies.', 'यह समय-सीमा चूक गया, इसलिए क्रेडिट मिलेगा।'],
};

export const HELP_TEXT = {
  en: 'I can find restaurants, show menus, build a cart, apply campus codes, start group orders, check arrivals, record claims, book Dineout tables, compare prices and suggest cook-or-order. Every change waits for your confirmation.',
  hi: 'मैं रेस्तरां खोज सकता हूँ, मेनू दिखा सकता हूँ, कार्ट बना सकता हूँ, कैंपस कोड लगा सकता हूँ, ग्रुप ऑर्डर शुरू कर सकता हूँ, पहुँचने का समय देख सकता हूँ, क्लेम दर्ज कर सकता हूँ, डाइन-आउट टेबल बुक कर सकता हूँ और कीमतें तुलना कर सकता हूँ। हर बदलाव आपकी पुष्टि के बाद होगा।',
};

export const STEP_LIMIT_TEXT = {
  en: 'I couldn\'t finish that in a few steps. Try a shorter request.',
  hi: 'मैं इसे कुछ चरणों में पूरा नहीं कर सका। छोटा अनुरोध आज़माएँ।',
};

export const UNKNOWN_TEXT = {
  en: 'I didn\'t catch that. Try "find biryani", "add 2 Veg Biryani", "track my order" or "book a table at Lantern Café at 7 pm".',
  hi: 'मैं यह नहीं समझ पाया। "बिरयानी खोजो", "2 वेज बिरयानी जोड़ो", "मेरा ऑर्डर देखो" या "लैंटर्न कैफे में 7 बजे टेबल बुक करो" आज़माएँ।',
};

const ERRORS: Record<string, [string, string]> = {
  not_on_campus: ['That restaurant does not deliver to your campus.', 'वह रेस्तरां आपके कैंपस में डिलीवरी नहीं करता।'],
  conflict: ['Your cart has dishes from another restaurant. Clear it first, then add these.', 'आपकी कार्ट में दूसरे रेस्तरां के आइटम हैं। पहले उसे खाली करें, फिर ये जोड़ें।'],
  invalid_dish: ['That dish is not on this menu.', 'यह आइटम इस मेनू में नहीं है।'],
  unknown_code: ['That is not a campus code.', 'यह कैंपस कोड नहीं है।'],
  coupon_rejected: ['That code cannot be used yet.', 'यह कोड अभी लागू नहीं हो सकता।'],
  no_cart: ['Your cart is empty. Add something first.', 'आपकी कार्ट खाली है। पहले कुछ जोड़ें।'],
  no_order: ['I can\'t find an order for that. Place one first.', 'इसके लिए कोई ऑर्डर नहीं मिला। पहले एक ऑर्डर दें।'],
  no_group: ['Join or start a group order first.', 'पहले ग्रुप ऑर्डर में शामिल हों या शुरू करें।'],
  not_found: ['I can\'t find that café.', 'मुझे वह कैफे नहीं मिला।'],
  booking_invalid: ['That booking can\'t be made.', 'यह बुकिंग नहीं हो सकती।'],
  not_eligible: ['No claim applies to that order.', 'इस ऑर्डर पर कोई क्लेम लागू नहीं होता।'],
  invalid_input: ['That request was not in the right form.', 'यह अनुरोध सही रूप में नहीं था।'],
  unknown_tool: ['I can\'t do that yet.', 'मैं यह अभी नहीं कर सकता।'],
};

export function errorText(lang: Lang, error: string, data?: Record<string, unknown>): string {
  if (error === 'coupon_rejected' && data?.reason) {
    return L(lang, `${String(data.reason)}`, `${ERRORS.coupon_rejected[1]} ${String(data.reason)}`);
  }
  if (error === 'booking_invalid' && data?.reason) {
    return L(lang, `That booking can't be made: ${String(data.reason)}`, `${ERRORS.booking_invalid[1]} (${String(data.reason)})`);
  }
  if (error === 'not_eligible' && data?.reason) {
    return L(lang, String(data.reason), ERRORS.not_eligible[1]);
  }
  const pair = ERRORS[error] ?? ['Something went wrong with that request.', 'इस अनुरोध में कुछ गड़बड़ हो गई।'];
  return L(lang, pair[0], pair[1]);
}

/** One sentence per tool result, in the student's language. */
export function composeToolReply(lang: Lang, tool: string, result: ToolResult): string {
  if (!result.ok) return errorText(lang, result.error, result.data);
  const d = result.data as any;
  switch (tool) {
    case 'search_restaurants': {
      if (!d.count) return L(lang, 'No restaurants on your campus match that. Try a cuisine such as Biryani.', 'आपके कैंपस में इससे मेल खाने वाला कोई रेस्तरां नहीं है। बिरयानी जैसा कुज़ीन आज़माएँ।');
      const names = d.restaurants.map((r: any) => r.name).join(', ');
      return L(lang, `Found ${d.count}. Top picks: ${names}.`, `${d.count} रेस्तरां मिले। शीर्ष विकल्प: ${names}।`);
    }
    case 'get_menu': {
      const items = d.dishes.slice(0, 6).map((x: any) => `${x.name} (${inr(x.price)})`).join(', ');
      return L(lang, `${d.restaurant} menu: ${items}.`, `${d.restaurant} का मेनू: ${items}।`);
    }
    case 'build_cart':
      return L(lang, `Ready to add these from ${d.restaurant} for ${inr(d.addedTotal)}. Confirm below.`, `${d.restaurant} से ये आइटम ${inr(d.addedTotal)} में जोड़ने के लिए नीचे पुष्टि करें।`);
    case 'apply_coupon':
      return L(lang, `${d.code} saves ${inr(d.discount)}${d.deliveryWaived ? ' and waives delivery' : ''}. Confirm below to apply it.`, `${d.code} से ${inr(d.discount)} की बचत होगी। लागू करने के लिए नीचे पुष्टि करें।`);
    case 'explain_offers': {
      const where = d.restaurant ? ` at ${d.restaurant}` : '';
      const ok = (d.coupons as any[]).filter((c) => c.eligible).map((c) => c.code);
      const no = (d.coupons as any[]).filter((c) => !c.eligible).map((c) => `${c.code} (${c.reason})`);
      const p = d.pass;
      const codes = d.restaurant
        ? `Codes${where}: ${ok.length ? `${ok.join(', ')} work` : 'none work'}${no.length ? `. Not valid: ${no.join(' ')}` : ''}.`
        : `Codes: ${(d.coupons as any[]).map((c) => `${c.code} (${c.rule})`).join(' ')} Open a restaurant to see which work there.`;
      const passText = !p.covered
        ? ` ${p.name} does not cover this partner: ${p.coverReason}`
        : ` ${p.name}: free delivery on ${inr(p.freeDeliveryMin)}+ and ${p.itemPct}% off covered dishes, up to ${inr(p.itemCap)} an order. Dishes under ${inr(p.minDishPrice)} and beverage or dessert partners are left out. ${p.member ? 'You are a member.' : 'Joining is free in the pilot, on the Campus Pass page.'}`;
      return L(lang, codes + passText,
        `कोड${where}: ${ok.length ? ok.join(', ') + ' चलेंगे' : 'कोई नहीं चलेगा'}${no.length ? `। नहीं चलेंगे: ${no.join(' ')}` : ''}। कैंपस पास: ₹${p.freeDeliveryMin}+ पर फ्री डिलीवरी और कवर किए गए आइटम पर ${p.itemPct}% छूट (अधिकतम ₹${p.itemCap})। ₹${p.minDishPrice} से कम के आइटम शामिल नहीं हैं।`);
    }
    case 'create_group_order':
      return L(lang, `Ready to start a group order at ${d.restaurant}. Confirm below.`, `${d.restaurant} पर ग्रुप ऑर्डर शुरू करने के लिए नीचे पुष्टि करें।`);
    case 'add_to_group':
      return L(lang, `Ready to add ${d.qty} × ${d.dish} to the group. Confirm below.`, `ग्रुप में ${d.qty} × ${d.dish} जोड़ने के लिए नीचे पुष्टि करें।`);
    case 'compute_group_saving':
      return L(lang,
        `For ${d.people} people: saving ${inr(d.saving)} (${Math.round(d.rate * 100)}%), pay ${inr(d.payable)} in total, about ${inr(d.perPerson)} each.`,
        `${d.people} लोगों के लिए: बचत ${inr(d.saving)} (${Math.round(d.rate * 100)}%), कुल ${inr(d.payable)}, हर व्यक्ति लगभग ${inr(d.perPerson)}।`);
    case 'check_arrival_window': {
      const [en, hi] = ARRIVAL[d.status] ?? ARRIVAL.pending;
      return L(lang, `Order ${d.orderId} from ${d.restaurant}: ${en}`, `ऑर्डर ${d.orderId} (${d.restaurant}): ${hi}`);
    }
    case 'track_order':
      return L(lang, `Order ${d.orderId} from ${d.restaurant}: ${ARRIVAL[d.status]?.[0] ?? 'status unknown'} Refund: ${d.refund}.`, `ऑर्डर ${d.orderId} (${d.restaurant}): ${ARRIVAL[d.status]?.[1] ?? ''} रिफंड: ${d.refund}।`);
    case 'file_compensation_claim':
      return d.outcome === 'credit'
        ? L(lang, `A late credit of ${inr(d.amount)} applies to ${d.orderId}. Confirm below to add it to your wallet.`, `${d.orderId} पर ${inr(d.amount)} का देर का क्रेडिट लागू है। वॉलेट में जोड़ने के लिए नीचे पुष्टि करें।`)
        : L(lang, `Ready to record a case for ${d.orderId} on this device. Confirm below.`, `${d.orderId} के लिए इस डिवाइस पर केस दर्ज करने के लिए नीचे पुष्टि करें।`);
    case 'book_table':
      return L(lang, `Ready to book ${d.cafe} on ${d.dateKey} at ${d.time} for ${d.guests}. The booking fee of ${inr(d.fee)} is waived for students. Confirm below.`, `${d.cafe} में ${d.dateKey} को ${d.time} बजे, ${d.guests} लोगों के लिए टेबल बुक करने के लिए नीचे पुष्टि करें। छात्रों के लिए बुकिंग फीस माफ है।`);
    case 'run_price_check':
      return L(lang,
        `Across ${d.dishes} sample dishes our total is ${inr(d.ourTotal)}. We are cheaper than rival A on ${d.cheaperThan.A}, rival B on ${d.cheaperThan.B} and rival C on ${d.cheaperThan.C}. These are sample figures.`,
        `${d.dishes} नमूना आइटमों में हमारा कुल ${inr(d.ourTotal)} है। रिवल A से ${d.cheaperThan.A}, B से ${d.cheaperThan.B} और C से ${d.cheaperThan.C} आइटम सस्ते हैं। ये नमूना आँकड़े हैं।`);
    case 'suggest_food': {
      const first = (d.picks as any[])[0];
      if (!first) return L(lang, 'I could not find a match on your campus for that. Try describing it differently.', 'आपके कैंपस में इसका कोई मैच नहीं मिला। इसे थोड़ा अलग तरीके से बताइए।');
      const chips = (d.chips as string[]).join(', ');
      const base = L(lang,
        `${chips ? `Got it: ${chips}. ` : ''}My top pick is ${first.dish} at ${first.restaurant} for ${inr(first.price)}. More options are below.`,
        `${chips ? `समझ गया: ${chips}। ` : ''}मेरी पहली पसंद: ${first.restaurant} का ${first.dish}, ${inr(first.price)} में। और विकल्प नीचे हैं।`);
      return d.relaxed ? `${base} ${d.relaxed}` : base;
    }
    case 'talk_to_person':
      return L(lang, 'Of course. Let me connect you with the customer team, where a real person can help. Confirm below to open the chat.', 'ज़रूर। मैं आपको कस्टमर टीम से जोड़ता हूँ, जहाँ असली इंसान मदद करेगा। चैट खोलने के लिए नीचे पुष्टि करें।');
    case 'open_validation_survey':
      return L(lang, 'Ready to open the validation survey. Confirm below.', 'वैलिडेशन सर्वे खोलने के लिए नीचे पुष्टि करें।');
    case 'suggest_cook_or_order': {
      const base = L(lang,
        `For ${d.people} people on a ${inr(d.basket)} basket, a group order saves ${inr(d.saving)} and comes to about ${inr(d.perPerson)} each.`,
        `${d.people} लोगों के लिए ${inr(d.basket)} के बास्केट पर ग्रुप ऑर्डर ${inr(d.saving)} बचाता है, हर व्यक्ति लगभग ${inr(d.perPerson)}।`);
      const late = d.lateNightNow ? L(lang, ' It is late enough for the suggestion now.', ' अभी देर रात का समय है, इसलिए यह सुझाव ठीक है।') : '';
      return base + late;
    }
    case 'place_order':
      return L(lang, 'Ready to place your order. You will confirm the total on the checkout page.', 'ऑर्डर देने के लिए चेकआउट पेज पर कुल देखकर पुष्टि करें।');
    default:
      return L(lang, 'Done.', 'हो गया।');
  }
}
