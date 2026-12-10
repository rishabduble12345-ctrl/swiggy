// Applies a proposal the student has confirmed. Every state or money change goes through here.
import { resolveHelp } from '../help';
import { inr } from '../logic';
import type { Lang } from './i18n';
import type { AgentOrder, Proposal } from './types';

export type ApplyDeps = {
  now: number;
  /** Adds one dish line to the cart. Returns false if the cart holds another restaurant's dishes. */
  addDish: (restaurantId: string, dishId: string, qty: number) => boolean;
  applyCoupon: (code: string) => void;
  createGroup: (restaurantId: string, host: string) => Promise<void>;
  addToGroup: (groupId: string, dishId: string, qty: number) => Promise<void>;
  findOrder: (orderId: string) => AgentOrder | undefined;
  fileCredit: (orderId: string, amount: number) => void;
  addHelpCase: (c: { issue: string; orderId: string | null; text: string }) => void;
  addBooking: (b: { cafeId: string; cafeName: string; dateKey: string; time: string; guests: number; deal: string | null; fee: number }) => void;
  cafeName: (cafeId: string) => string;
  bookingFee: number;
  navigate: (href: string) => void;
};

export type ApplyResult = { ok: boolean; message: string };

const L = (lang: Lang, en: string, hi: string) => (lang === 'hi' ? hi : en);

export async function applyProposal(p: Proposal, deps: ApplyDeps, lang: Lang = 'en'): Promise<ApplyResult> {
  switch (p.kind) {
    case 'add_to_cart': {
      let ok = true;
      for (const it of p.items) if (!deps.addDish(p.restaurantId, it.dishId, it.qty)) ok = false;
      return ok
        ? { ok: true, message: L(lang, 'Added to your cart.', 'कार्ट में जोड़ दिया गया।') }
        : { ok: false, message: L(lang, 'Your cart holds dishes from another restaurant. Clear it first.', 'आपकी कार्ट में दूसरे रेस्तरां के आइटम हैं। पहले उसे खाली करें।') };
    }
    case 'apply_coupon':
      deps.applyCoupon(p.code);
      return { ok: true, message: L(lang, `${p.code} applied to your cart.`, `${p.code} कार्ट पर लागू हो गया।`) };
    case 'create_group':
      await deps.createGroup(p.restaurantId, p.host);
      return { ok: true, message: L(lang, 'Group order started. Share the invite from the group page.', 'ग्रुप ऑर्डर शुरू हो गया। ग्रुप पेज से इनवाइट साझा करें।') };
    case 'add_to_group':
      await deps.addToGroup(p.groupId, p.dishId, p.qty);
      return { ok: true, message: L(lang, 'Added to the group order.', 'ग्रुप ऑर्डर में जोड़ दिया गया।') };
    case 'file_claim': {
      const order = deps.findOrder(p.orderId);
      if (!order) return { ok: false, message: L(lang, 'That order is no longer on this device.', 'वह ऑर्डर अब इस डिवाइस पर नहीं है।') };
      const outcome = resolveHelp(p.issue, order, deps.now);
      if (outcome.kind === 'credit') {
        deps.fileCredit(order.id, outcome.amount);
        return { ok: true, message: L(lang, `${inr(outcome.amount)} added to your wallet.`, `${inr(outcome.amount)} आपके वॉलेट में जोड़ दिए गए।`) };
      }
      if (outcome.kind === 'claim') {
        deps.addHelpCase({ issue: p.issue, orderId: order.id, text: outcome.text });
        return { ok: true, message: L(lang, 'Case recorded on this device.', 'केस इस डिवाइस पर दर्ज हो गया।') };
      }
      return { ok: false, message: outcome.text };
    }
    case 'book_table':
      deps.addBooking({ cafeId: p.cafeId, cafeName: deps.cafeName(p.cafeId), dateKey: p.dateKey, time: p.time, guests: p.guests, deal: p.deal, fee: deps.bookingFee });
      return { ok: true, message: L(lang, 'Table booked. It shows in Orders.', 'टेबल बुक हो गई। यह ऑर्डर्स में दिखेगी।') };
    case 'open_checkout':
      deps.navigate('/checkout');
      return { ok: true, message: L(lang, 'Opening checkout. Confirm the total there.', 'चेकआउट खुल रहा है। वहाँ कुल की पुष्टि करें।') };
    case 'open_page':
      deps.navigate(p.href);
      return { ok: true, message: L(lang, 'Opened.', 'खुल गया।') };
  }
}
