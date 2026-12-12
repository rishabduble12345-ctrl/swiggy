import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { MART_CATEGORIES, MART_ITEMS, type MartCategory } from '../data/mart';
import { BAG_NAME, BAG_TAGLINE } from '../lib/brand';
import { MART_FEE, MART_FREE_ABOVE, martLines, martSubtotal, martUnits } from '../lib/bag';
import { inr } from '../lib/logic';
import { useStore } from '../store';
import { Button, Card } from '../components/ui';
import { AllInBadge } from '../components/BillBits';

/** Instamart basket. Add essentials here, then club them into a food order at checkout with Ek Bag. */
export default function Mart() {
  const basket = useStore((s) => s.martBasket ?? {});
  const setQty = useStore((s) => s.setMartQty);
  const setBagOn = useStore((s) => s.setBagOn);
  const cartCount = useStore((s) => Object.keys(s.cart).length);
  const [cat, setCat] = useState<MartCategory | 'All'>('All');
  const [q, setQ] = useState('');
  const lines = martLines(basket);
  const sub = martSubtotal(lines);
  const items = useMemo(() => MART_ITEMS.filter((i) => (cat === 'All' || i.category === cat) && i.name.toLowerCase().includes(q.trim().toLowerCase())), [cat, q]);
  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#7C3AED] via-[#6D28D9] to-[#312E81] p-6 text-white shadow-card sm:p-9">
        <div className="blob-a pointer-events-none absolute -right-10 -top-16 h-60 w-60 rounded-full bg-fuchsia-300/30 blur-3xl" aria-hidden="true" />
        <span className="floaty pointer-events-none absolute right-[8%] top-[18%] hidden text-6xl md:block" aria-hidden="true">🛍️</span>
        <p className="text-xs font-extrabold uppercase tracking-widest text-white/70">🛒 Instamart basket</p>
        <h1 className="mt-1 font-display text-4xl font-black sm:text-5xl">{BAG_NAME}</h1>
        <p className="mt-1 text-lg font-bold text-fuchsia-200">{BAG_TAGLINE}</p>
        <p className="mt-2 max-w-2xl text-white/85">Fill your Instamart basket, then bring it into your food order at checkout. One rider, one delivery fee, one payment. On its own, Instamart under {inr(MART_FREE_ABOVE)} costs {inr(MART_FEE)} for delivery.</p>
        <div className="mt-3"><AllInBadge /></div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section className="space-y-4" aria-label="Instamart items">
          <div className="flex flex-wrap items-center gap-2">
            {(['All', ...MART_CATEGORIES] as const).map((c) => (
              <button key={c} type="button" aria-pressed={cat === c} onClick={() => setCat(c)} className={`min-h-[40px] rounded-full border px-4 text-sm font-extrabold transition active:scale-95 ${cat === c ? 'border-transparent bg-violet-600 text-white shadow-lg' : 'border-black/10 bg-white hover:border-violet-400'}`}>{c}</button>
            ))}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search Instamart" aria-label="Search Instamart" className="ml-auto min-h-[40px] w-full rounded-full border border-black/10 px-4 text-sm outline-none focus:border-violet-500 sm:w-56" />
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {items.map((i) => {
              const n = basket[i.id] ?? 0;
              return (
                <li key={i.id}>
                  <Card className="flex items-center gap-3 p-3">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-violet-50 text-3xl" aria-hidden="true">{i.emoji}</span>
                    <div className="min-w-0 flex-1"><p className="font-bold leading-tight">{i.name}</p><p className="text-xs text-ink-muted">{i.unit}</p><p className="font-black tabular-nums">{inr(i.price)}</p></div>
                    {n === 0 ? <Button variant="outline" onClick={() => setQty(i.id, 1)} aria-label={`Add ${i.name}`}>Add</Button> : (
                      <div className="flex items-center rounded-xl border-2 border-violet-500" role="group" aria-label={`Quantity of ${i.name}`}>
                        <button type="button" onClick={() => setQty(i.id, n - 1)} className="h-10 w-10 font-black text-violet-700" aria-label={`Remove one ${i.name}`}>−</button>
                        <span className="w-6 text-center font-extrabold tabular-nums">{n}</span>
                        <button type="button" onClick={() => setQty(i.id, n + 1)} className="h-10 w-10 font-black text-violet-700" aria-label={`Add one ${i.name}`}>+</button>
                      </div>
                    )}
                  </Card>
                </li>
              );
            })}
            {items.length === 0 && <li className="text-ink-muted">Nothing matches that. Try another word.</li>}
          </ul>
        </section>

        <aside className="space-y-3 lg:sticky lg:top-28 lg:h-fit" aria-label="Your Instamart basket">
          <Card className="space-y-3 p-5">
            <h2 className="font-extrabold">Your Instamart basket</h2>
            {lines.length === 0 ? <p className="text-sm text-ink-muted">Empty for now. Add anything from the list.</p> : (
              <>
                <ul className="space-y-1 text-sm">{lines.map((l) => <li key={l.id} className="flex justify-between gap-2"><span>{l.qty} × {l.name}</span><span className="tabular-nums">{inr(l.price * l.qty)}</span></li>)}</ul>
                <div className="flex justify-between border-t border-black/10 pt-2 font-black"><span>{martUnits(lines)} items</span><span className="tabular-nums">{inr(sub)}</span></div>
                <p className="text-xs text-ink-muted">On its own: {inr(sub >= MART_FREE_ABOVE ? 0 : MART_FEE)} delivery, paid separately. Clubbed into a food order: one fee for both.</p>
              </>
            )}
            <Link to={cartCount > 0 ? '/checkout' : '/discover'} onClick={() => lines.length > 0 && setBagOn(true)}>
              <Button className="w-full" disabled={lines.length === 0}>{cartCount > 0 ? 'Club it into my food order' : 'Pick food to club it with'}</Button>
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
