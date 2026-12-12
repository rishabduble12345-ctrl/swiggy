import { Link } from 'react-router-dom';
import { BAG_NAME, BAG_TAGLINE, BILL_NAME, BILL_TAGLINE } from '../lib/brand';
import { MART_FEE, MART_FREE_ABOVE, martLines, martSubtotal, martUnits, quickPicks } from '../lib/bag';
import { ZERO_CHARGES, inrExact, taxInside } from '../lib/bill';
import { inr } from '../lib/logic';
import type { MartLine } from '../lib/bag';
import type { Summary } from '../lib/cart';
import { useStore } from '../store';

/** Small reassurance chip: the price on the dish is the price on the bill. */
export function AllInBadge({ className = '' }: { className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-1 text-xs font-extrabold text-ok ${className}`}><span aria-hidden="true">🧾</span>{BILL_NAME}: all taxes included</span>;
}

/** What is inside the total. Nothing is added after the cart, and the page says so line by line. */
export function WahiBillCard({ summary, foodAfterDiscounts, mart = [] }: { summary: Summary; foodAfterDiscounts: number; mart?: MartLine[] }) {
  const tax = taxInside(foodAfterDiscounts, summary.deliveryFee, mart);
  return (
    <details className="group rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-white p-4" open>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-extrabold">
        <span>🧾 {BILL_NAME} <span className="font-semibold text-ink-muted">· {BILL_TAGLINE}</span></span>
        <span className="text-xs text-ink-muted transition group-open:rotate-180" aria-hidden="true">▾</span>
      </summary>
      <p className="mt-2 text-sm">Added at checkout: <b className="text-ok">{inr(0)}</b>. Your total stays <b className="tabular-nums">{inr(summary.total)}</b> from cart to payment.</p>
      <dl className="mt-3 space-y-1 text-sm">
        <div className="flex justify-between"><dt className="text-ink-muted">GST already inside your food prices</dt><dd className="tabular-nums">{inrExact(tax.food)}</dd></div>
        {summary.deliveryFee > 0 && <div className="flex justify-between"><dt className="text-ink-muted">GST already inside the delivery fee</dt><dd className="tabular-nums">{inrExact(tax.delivery)}</dd></div>}
        {mart.length > 0 && <div className="flex justify-between"><dt className="text-ink-muted">GST already inside Instamart items</dt><dd className="tabular-nums">{inrExact(tax.mart)}</dd></div>}
        {ZERO_CHARGES.map((c) => <div key={c} className="flex justify-between"><dt className="text-ink-muted">{c}</dt><dd className="font-bold text-ok">{inr(0)}</dd></div>)}
      </dl>
      <p className="mt-2 text-xs text-ink-muted">Tax amounts are worked out from the tax-inclusive prices, so they are for your information and are not extra. Rates shown are illustrative.</p>
    </details>
  );
}

/** Ek Bag: club the Instamart basket into this food order, so there is one rider, one delivery fee and one payment. */
export function EkBagCard({ summary, compact = false }: { summary: Summary; compact?: boolean }) {
  const basket = useStore((s) => s.martBasket ?? {});
  const bagOn = useStore((s) => s.bagOn ?? false);
  const setMartQty = useStore((s) => s.setMartQty);
  const setBagOn = useStore((s) => s.setBagOn);
  const lines = martLines(basket);
  const sub = martSubtotal(lines);
  const on = bagOn && lines.length > 0;
  return (
    <section aria-label={BAG_NAME} className="relative overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-50 via-white to-orange-50 p-5 shadow-card">
      <div className="pointer-events-none absolute -right-6 -top-6 text-7xl opacity-10" aria-hidden="true">🛍️</div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-widest text-violet-600">Food + Instamart</p>
          <h2 className="font-display text-2xl font-black">🛍️ {BAG_NAME}</h2>
          <p className="text-sm text-ink-muted">{BAG_TAGLINE} Pay once for both and skip the second delivery fee.</p>
        </div>
        {lines.length > 0 && (
          <button type="button" role="switch" aria-checked={on} onClick={() => setBagOn(!on)}
            className={`flex min-h-[44px] items-center gap-3 rounded-full border-2 px-4 font-extrabold transition active:scale-95 ${on ? 'border-violet-600 bg-violet-600 text-white shadow-[0_6px_18px_rgba(124,58,237,0.35)]' : 'border-violet-300 bg-white text-violet-700 hover:bg-violet-50'}`}>
            <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-white/40' : 'bg-violet-200'}`} aria-hidden="true"><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>
            {on ? 'Clubbed into this order' : `Import ${martUnits(lines)} Instamart ${martUnits(lines) === 1 ? 'item' : 'items'}`}
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-bold">Nothing in your Instamart basket yet. Add a few things and they ride along:</p>
          <div className="flex flex-wrap gap-2">
            {quickPicks().map((i) => (
              <button key={i.id} type="button" onClick={() => { setMartQty(i.id, 1); setBagOn(true); }} className="min-h-[44px] rounded-full border border-violet-200 bg-white px-3 text-sm font-bold transition hover:-translate-y-0.5 hover:border-violet-500 active:scale-95">
                {i.emoji} {i.name} <span className="text-ink-muted">+ {inr(i.price)}</span>
              </button>
            ))}
          </div>
          <Link to="/mart" className="inline-block text-sm font-extrabold text-violet-700 underline">Browse all of Instamart</Link>
        </div>
      ) : (
        <div className="mt-3 space-y-2">
          <ul className="divide-y divide-violet-100 rounded-2xl bg-white/80">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-xl" aria-hidden="true">{l.emoji}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-bold">{l.name}</p><p className="text-xs text-ink-muted">{l.unit} · {inr(l.price)} each</p></div>
                <div className="flex items-center rounded-xl border-2 border-violet-500" role="group" aria-label={`Quantity of ${l.name}`}>
                  <button type="button" onClick={() => setMartQty(l.id, l.qty - 1)} className="h-9 w-9 font-black text-violet-700" aria-label={`Remove one ${l.name}`}>−</button>
                  <span className="w-6 text-center font-extrabold tabular-nums">{l.qty}</span>
                  <button type="button" onClick={() => setMartQty(l.id, l.qty + 1)} className="h-9 w-9 font-black text-violet-700" aria-label={`Add one ${l.name}`}>+</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-bold">Instamart items {inr(sub)}</span>
            <Link to="/mart" className="font-extrabold text-violet-700 underline">Add more</Link>
          </div>
          {on ? (
            <p className="rounded-xl bg-violet-600/10 p-3 text-sm font-bold text-violet-800" role="status">
              {summary.martFeeSaved > 0 ? `🎉 You save ${inr(summary.martFeeSaved)} in delivery fees. ` : ''}One rider, one payment: {inr(summary.total)} covers food and Instamart.
            </p>
          ) : (
            <p className="text-sm text-ink-muted">Turn it on to bring these into this order. On their own they would cost {inr(sub >= MART_FREE_ABOVE ? 0 : MART_FEE)} delivery and a second payment.</p>
          )}
        </div>
      )}
      {!compact && <p className="mt-3 text-xs text-ink-muted">Campus codes, Campus Pass and group discounts apply to the food only. Instamart items are charged at their listed prices, taxes included. Items are fictional and prices illustrative.</p>}
    </section>
  );
}
