import { BAG_NAME, BAG_TAGLINE, BILL_NAME, BILL_TAGLINE } from '../lib/brand';
import { canClub, martLines, orderValue, statusLabel } from '../lib/bag';
import { useBag } from '../lib/useBag';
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
      <p className="mt-2 text-sm">Added at checkout: <b className="text-ok">{inr(0)}</b>. Your total can only go down from here (a window or a code), never up.</p>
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

/** Ek Bag: bring the student's existing Instamart orders into this food order. One rider, one delivery fee, one payment. */
export function EkBagCard({ summary }: { summary: Summary }) {
  const { orders, picked, sub } = useBag();
  const toggle = useStore((s) => s.toggleClub);
  const food = Math.max(0, summary.subtotal - summary.couponDiscount - summary.groupDiscount - summary.passDiscount - summary.jhundDiscount);
  const bag = food + sub;
  const left = Math.max(0, RULES.freeDeliveryAbove - bag);
  const pct = Math.min(100, Math.round((bag / RULES.freeDeliveryAbove) * 100));
  const free = summary.deliveryFee === 0;
  return (
    <section aria-label={BAG_NAME} className="overflow-hidden rounded-3xl border border-violet-200 bg-white shadow-card">
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/20 text-2xl" aria-hidden="true">🛍️</span>
          <div><h2 className="font-display text-xl font-black leading-none">{BAG_NAME}</h2><p className="mt-0.5 text-xs text-white/85"><span className="sm:hidden">Club Instamart orders. One bill.</span><span className="hidden sm:inline">Club your Instamart orders into this bill. {BAG_TAGLINE}</span></p></div>
        </div>
        <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs font-extrabold">{picked.length ? `${picked.length} clubbed` : 'Import'}</span>
      </div>

      <div className="space-y-2.5 p-3 sm:space-y-3 sm:p-4">
        {orders.length === 0 ? (
          <p className="rounded-2xl bg-violet-50 p-3 text-sm font-bold text-violet-800">No Instamart orders waiting. Orders you place on Instamart appear here, ready to club.</p>
        ) : (
          <ul className="space-y-2" aria-label="Your Instamart orders">
            {orders.map((o) => {
              const ok = canClub(o); const on = picked.some((p) => p.id === o.id);
              const lines = martLines(o.items);
              return (
                <li key={o.id}>
                  <label className={`flex items-center gap-3 rounded-2xl border-2 p-2.5 transition ${!ok ? 'cursor-not-allowed border-black/5 bg-black/[0.03] opacity-70' : on ? 'cursor-pointer border-violet-500 bg-violet-50' : 'cursor-pointer border-black/10 hover:border-violet-300'}`}>
                    <input type="checkbox" checked={on} disabled={!ok} onChange={() => toggle(o.id)} className="h-5 w-5 shrink-0 accent-violet-600" aria-label={`Club Instamart order ${o.id}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 text-sm font-extrabold">{o.title}<span className="text-xs font-bold text-ink-muted">#{o.id}</span>
                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${ok ? 'bg-violet-100 text-violet-700' : 'bg-amber-100 text-amber-800'}`}>{statusLabel(o.status)}</span></span>
                      <span className="block truncate text-xs text-ink-muted"><span aria-hidden="true">{lines.map((l) => l.emoji).join(' ')}</span> {lines.reduce((a, l) => a + l.qty, 0)} items · {o.minsAgo} min ago{!ok ? ' · cannot be clubbed' : ''}</span>
                    </span>
                    <span className="shrink-0 font-black tabular-nums">{inr(orderValue(o))}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1 text-center text-[11px] font-extrabold sm:gap-1.5 sm:text-xs" aria-label="What is in the bag">
          <div className="rounded-xl bg-orange-50 p-2"><span aria-hidden="true">🍽️ </span>Food <b className="tabular-nums">{inr(food)}</b></div>
          <span className="text-ink-muted" aria-hidden="true">+</span>
          <div className={`rounded-xl p-2 ${sub ? 'bg-violet-100 ring-2 ring-violet-400' : 'bg-black/[0.04]'}`}><span aria-hidden="true">🛒 </span>Instamart <b className="tabular-nums">{inr(sub)}</b></div>
          <span className="text-ink-muted" aria-hidden="true">=</span>
          <div className="rounded-xl bg-ink p-2 text-white"><span aria-hidden="true">🛵 </span>Delivery <b>{free ? 'Free' : inr(summary.deliveryFee)}</b></div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-bold"><span>{free ? '🎉 Free delivery on the whole bag' : `Add ${inr(left)} more for free delivery`}</span><span className="tabular-nums text-ink-muted">{inr(bag)} / {inr(RULES.freeDeliveryAbove)}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to free delivery"><div className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500 transition-all duration-500" style={{ width: `${pct}%` }} /></div>
        </div>

        {picked.length > 0 && (
          <p className="pop-in rounded-2xl bg-violet-600/10 p-2.5 text-sm font-bold text-violet-800" role="status">
            {summary.martFeeSaved > 0 ? `🎉 You save ${inr(summary.martFeeSaved)} in delivery fees. ` : ''}One rider, one payment: {inr(summary.total)}.<span className="hidden sm:inline"> Their own delivery fee and payment are replaced by this bill.</span>
          </p>
        )}
        <p className="text-[11px] leading-snug text-ink-muted">Sample orders: no Instamart account is connected in this build. Discounts apply to food only.</p>
      </div>
    </section>
  );
}
