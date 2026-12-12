import { Link } from 'react-router-dom';
import { BAG_NAME, BAG_TAGLINE, BILL_NAME, BILL_TAGLINE } from '../lib/brand';
import { martDeliveryFee, martLines, martSubtotal, martUnits } from '../lib/bag';
import { MART_ITEMS } from '../data/mart';
import { RULES } from '../data/repository';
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
    <section aria-label={BILL_NAME} className="rounded-2xl border border-green-200 bg-gradient-to-br from-green-50 to-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div><p className="font-extrabold">🧾 {BILL_NAME}</p><p className="text-sm text-ink-muted">{BILL_TAGLINE}</p></div>
        <p className="shrink-0 rounded-full bg-ok px-3 py-1 text-sm font-black text-white tabular-nums">{inr(summary.total)} final</p>
      </div>
      <p className="mt-2 text-sm">Added at checkout: <b className="text-ok">{inr(0)}</b>. Your total stays the same from cart to payment.</p>
      <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Charges that are zero">
        {ZERO_CHARGES.map((c) => <span key={c} className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-ok ring-1 ring-green-200">✓ {c} ₹0</span>)}
      </div>
      <details className="group mt-3">
        <summary className="cursor-pointer list-none text-sm font-extrabold text-brand-dark">GST already inside the price: {inrExact(tax.total)} <span className="inline-block transition group-open:rotate-180" aria-hidden="true">▾</span></summary>
        <dl className="mt-2 space-y-1 text-sm">
          <div className="flex justify-between"><dt className="text-ink-muted">Food prices</dt><dd className="tabular-nums">{inrExact(tax.food)}</dd></div>
          {summary.deliveryFee > 0 && <div className="flex justify-between"><dt className="text-ink-muted">Delivery fee</dt><dd className="tabular-nums">{inrExact(tax.delivery)}</dd></div>}
          {mart.length > 0 && <div className="flex justify-between"><dt className="text-ink-muted">Instamart items</dt><dd className="tabular-nums">{inrExact(tax.mart)}</dd></div>}
        </dl>
        <p className="mt-2 text-xs text-ink-muted">Worked out from the tax-inclusive prices, so for your information only and not extra. Rates are illustrative.</p>
      </details>
    </section>
  );
}

/** Ek Bag: club the Instamart basket into this food order, so there is one rider, one delivery fee and one payment. */
export function EkBagCard({ summary }: { summary: Summary }) {
  const basket = useStore((s) => s.martBasket ?? {});
  const bagOn = useStore((s) => s.bagOn ?? false);
  const setMartQty = useStore((s) => s.setMartQty);
  const setBagOn = useStore((s) => s.setBagOn);
  const lines = martLines(basket);
  const sub = martSubtotal(lines);
  const on = bagOn && lines.length > 0;
  const food = Math.max(0, summary.subtotal - summary.couponDiscount - summary.groupDiscount - summary.passDiscount);
  const bag = food + (on ? sub : 0);
  const left = Math.max(0, RULES.freeDeliveryAbove - bag);
  const pct = Math.min(100, Math.round((bag / RULES.freeDeliveryAbove) * 100));
  const free = summary.deliveryFee === 0;
  const rail = MART_ITEMS.filter((i) => ['Late-night snacks', 'Drinks', 'Hostel essentials', 'Study kit'].includes(i.category)).slice(0, 14);

  return (
    <section aria-label={BAG_NAME} className="relative overflow-hidden rounded-3xl border border-violet-200 bg-gradient-to-br from-violet-100/70 via-white to-orange-50 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-5 py-4 text-white">
        <div className="flex items-center gap-3">
          <span className="floaty grid h-12 w-12 place-items-center rounded-2xl bg-white/20 text-3xl backdrop-blur" aria-hidden="true">🛍️</span>
          <div>
            <h2 className="font-display text-2xl font-black leading-none">{BAG_NAME}</h2>
            <p className="mt-1 text-sm text-white/85">{BAG_TAGLINE}</p>
          </div>
        </div>
        {lines.length > 0 && (
          <button type="button" role="switch" aria-checked={on} onClick={() => setBagOn(!on)}
            className={`flex min-h-[44px] items-center gap-3 rounded-full px-4 font-extrabold transition active:scale-95 ${on ? 'bg-white text-violet-700 shadow-lg' : 'border-2 border-white/60 text-white hover:bg-white/15'}`}>
            <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-violet-600' : 'bg-white/40'}`} aria-hidden="true"><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>
            {on ? 'In this order' : `Import ${martUnits(lines)} ${martUnits(lines) === 1 ? 'item' : 'items'}`}
          </button>
        )}
      </div>

      <div className="space-y-4 p-5">
        {/* One bag: food + Instamart, and the delivery fee that covers both. */}
        <div className="grid grid-cols-[1fr_auto_1fr_auto_1fr] items-center gap-2 text-center text-xs font-extrabold sm:text-sm" aria-label="What is in the bag">
          <div className="rounded-2xl bg-orange-50 p-2.5"><p aria-hidden="true">🍽️</p><p className="text-ink-muted">Food</p><p className="tabular-nums text-base">{inr(food)}</p></div>
          <span className="text-lg text-ink-muted" aria-hidden="true">+</span>
          <div className={`rounded-2xl p-2.5 transition-colors ${on ? 'bg-violet-100 ring-2 ring-violet-400' : 'bg-black/[0.04]'}`}><p aria-hidden="true">🛒</p><p className="text-ink-muted">Instamart</p><p className="tabular-nums text-base">{inr(on ? sub : 0)}</p></div>
          <span className="text-lg text-ink-muted" aria-hidden="true">=</span>
          <div className="rounded-2xl bg-ink p-2.5 text-white"><p aria-hidden="true">🛵</p><p className="text-white/70">One trip</p><p className="tabular-nums text-base">{free ? 'Free' : inr(summary.deliveryFee)}</p></div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-bold"><span>{free ? '🎉 Free delivery on the whole bag' : `Add ${inr(left)} more, food or Instamart, for free delivery`}</span><span className="tabular-nums text-ink-muted">{inr(bag)} / {inr(RULES.freeDeliveryAbove)}</span></div>
          <div className="h-2.5 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to free delivery">
            <div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500" style={{ width: `${pct}%` }} />
          </div>
        </div>

        {on && (
          <p className="pop-in rounded-2xl bg-violet-600/10 p-3 text-sm font-bold text-violet-800" role="status">
            {summary.martFeeSaved > 0 ? `🎉 You save ${inr(summary.martFeeSaved)} in delivery fees. ` : ''}One rider, one payment: {inr(summary.total)} covers food and Instamart.
          </p>
        )}
        {!on && lines.length > 0 && <p className="text-sm text-ink-muted">Switch it on to bring {martUnits(lines)} {martUnits(lines) === 1 ? 'item' : 'items'} into this order. On their own they would cost {inr(martDeliveryFee(sub))} delivery and a second payment.</p>}

        {lines.length > 0 && (
          <ul className="divide-y divide-violet-100 overflow-hidden rounded-2xl bg-white/80 ring-1 ring-violet-100">
            {lines.map((l) => (
              <li key={l.id} className="flex items-center gap-3 p-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-50 text-2xl" aria-hidden="true">{l.emoji}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-bold">{l.name}</p><p className="text-xs text-ink-muted">{l.unit} · {inr(l.price)} each</p></div>
                <div className="flex items-center rounded-xl border-2 border-violet-500" role="group" aria-label={`Quantity of ${l.name}`}>
                  <button type="button" onClick={() => setMartQty(l.id, l.qty - 1)} className="h-9 w-9 font-black text-violet-700" aria-label={`Remove one ${l.name}`}>−</button>
                  <span className="w-6 text-center font-extrabold tabular-nums">{l.qty}</span>
                  <button type="button" onClick={() => setMartQty(l.id, l.qty + 1)} className="h-9 w-9 font-black text-violet-700" aria-label={`Add one ${l.name}`}>+</button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div>
          <div className="mb-2 flex items-center justify-between"><p className="text-sm font-extrabold">{lines.length ? 'Forgot something?' : 'Add from Instamart, it rides along'}</p><Link to="/mart" className="text-sm font-extrabold text-violet-700 underline">See all</Link></div>
          <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:none]">
            {rail.map((i) => {
              const n = basket[i.id] ?? 0;
              return (
                <div key={i.id} className="w-[132px] shrink-0 snap-start rounded-2xl border border-violet-100 bg-white p-3 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <p className="text-3xl" aria-hidden="true">{i.emoji}</p>
                  <p className="mt-1 line-clamp-2 min-h-[2.5rem] text-xs font-bold leading-tight">{i.name}</p>
                  <p className="text-[11px] text-ink-muted">{i.unit}</p>
                  <p className="font-black tabular-nums">{inr(i.price)}</p>
                  {n === 0 ? (
                    <button type="button" onClick={() => { setMartQty(i.id, 1); if (!bagOn) setBagOn(true); }} aria-label={`Add ${i.name} to Ek Bag`} className="mt-1 min-h-[36px] w-full rounded-full border-2 border-violet-500 text-sm font-extrabold text-violet-700 transition hover:bg-violet-50 active:scale-95">Add</button>
                  ) : (
                    <div className="mt-1 flex items-center justify-between rounded-full bg-violet-600 text-white" role="group" aria-label={`Quantity of ${i.name}`}>
                      <button type="button" onClick={() => setMartQty(i.id, n - 1)} className="h-9 w-9 font-black" aria-label={`Remove one ${i.name}`}>−</button>
                      <span className="font-extrabold tabular-nums">{n}</span>
                      <button type="button" onClick={() => setMartQty(i.id, n + 1)} className="h-9 w-9 font-black" aria-label={`Add one ${i.name}`}>+</button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        <p className="text-xs text-ink-muted">Campus codes, Campus Pass and group discounts apply to the food only. Instamart items are charged at their listed prices, taxes included. Items are fictional and prices illustrative.</p>
      </div>
    </section>
  );
}
