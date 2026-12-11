import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DISHES, getRestaurant, listRestaurantsFor } from '../data/repository';
import { useStore } from '../store';
import { CHARTS_NAME, CHARTS_TAGLINE } from '../lib/brand';
import { DEFAULT_CHOICE, describeChoice, lineKey, optionsFor, priceFor } from '../lib/cart';
import { ORDERED_WEIGHT, SORTS, addVote, lovePct, openingTally, sortBy, total, type SortId, type Tally, type Vote } from '../lib/charts';
import { chartApi, type ChartSummary } from '../lib/chartApi';
import { inr } from '../lib/logic';
import { useToast } from '../components/Toast';
import { Button, Card } from '../components/ui';

const PAGE = 20;

export default function Charts() {
  const campusId = useStore((s) => s.campusId);
  const device = useStore((s) => s.deviceId);
  const orders = useStore((s) => s.orders);
  const addToCart = useStore((s) => s.addToCart);
  const toast = useToast();
  const navigate = useNavigate();
  const [sort, setSort] = useState<SortId>('top');
  const [vegOnly, setVegOnly] = useState(false);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [sum, setSum] = useState<ChartSummary>({ counts: {}, mine: {} });
  // The order is worked out from the chart as it stood when you opened it or changed the sort, so rows do not jump while you vote.
  const [orderSum, setOrderSum] = useState<ChartSummary>({ counts: {}, mine: {} });
  const [offline, setOffline] = useState(false);

  useEffect(() => { chartApi.summary(device).then((s) => { setSum(s); setOrderSum(s); setOffline(false); }).catch(() => setOffline(true)); }, [device]);

  // Dishes this student has already ordered, so their votes count for more.
  const ordered = useMemo(() => new Set(orders.flatMap((o) => o.items.map((i) => `${o.restaurantName}|${i.name}`))), [orders]);
  const scope = useMemo(() => new Map(listRestaurantsFor(campusId).map((r) => [r.id, r])), [campusId]);
  const tallyOf = (id: string, bestseller: boolean | undefined, from: ChartSummary): Tally => {
    const base = openingTally(id, bestseller), real = from.counts[id] ?? [0, 0];
    return { up: base.up + real[0], down: base.down + real[1] };
  };
  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    return DISHES.filter((d) => scope.has(d.restaurantId) && (!vegOnly || d.veg === 'veg'))
      .filter((d) => !term || d.name.toLowerCase().includes(term) || scope.get(d.restaurantId)!.name.toLowerCase().includes(term))
      .map((d) => {
        return { d, r: scope.get(d.restaurantId)!, tally: tallyOf(d.id, d.bestseller, sum), at: tallyOf(d.id, d.bestseller, orderSum), mine: sum.mine[d.id] ?? 0 };
      });
  }, [scope, vegOnly, q, sum, orderSum]);
  const ranked = useMemo(() => {
    const order = sortBy(rows.map((x) => ({ ...x, tally: x.at })), sort).map((x) => x.d.id);
    const pos = new Map(order.map((id, i) => [id, i]));
    return [...rows].sort((a, b) => pos.get(a.d.id)! - pos.get(b.d.id)!);
  }, [rows, sort]);
  useEffect(() => { setShown(PAGE); setOrderSum(sum); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, vegOnly, q, campusId]);

  const cast = async (dishId: string, restaurantName: string, dishName: string, current: Vote | 0, want: Vote) => {
    const next: Vote | 0 = current === want ? 0 : want;
    const isOrdered = ordered.has(`${restaurantName}|${dishName}`);
    const prev = sum;
    // Show the change straight away, then settle with the server's answer.
    const old = prev.counts[dishId] ?? [0, 0];
    const w = isOrdered ? ORDERED_WEIGHT : 1;
    let [up, down] = old;
    if (current === 1) up -= w; if (current === -1) down -= w;
    if (next === 1) up += w; if (next === -1) down += w;
    setSum({ counts: { ...prev.counts, [dishId]: [Math.max(0, up), Math.max(0, down)] }, mine: { ...prev.mine, [dishId]: next as Vote } });
    try {
      const r = await chartApi.vote(device, dishId, next, isOrdered);
      setSum((s) => ({ ...s, counts: { ...s.counts, [dishId]: r.counts } }));
      if (isOrdered && next !== 0) toast('Thanks. Your vote counts double because you ordered this.');
    } catch (e) {
      setSum(prev);
      toast((e as Error).message);
    }
  };

  const order = (dishId: string, restaurantId: string) => {
    const d = DISHES.find((x) => x.id === dishId)!;
    const menu = optionsFor(d);
    const ok = addToCart({ id: lineKey(d.id, DEFAULT_CHOICE), dishId: d.id, name: d.name, price: priceFor(d.price, menu, DEFAULT_CHOICE), restaurantId, optionText: describeChoice(menu, DEFAULT_CHOICE) });
    if (ok) toast(`Added ${d.name} to your cart`);
    else { toast('Your cart has another restaurant. Opening this one.'); navigate(`/restaurant/${restaurantId}`); }
  };

  const hint = SORTS.find((s) => s.id === sort)!.hint;
  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#1C1C1C] via-[#2B1A3F] to-[#6D28D9] p-6 text-white shadow-card sm:p-9">
        <div className="blob-a pointer-events-none absolute -right-10 -top-16 h-60 w-60 rounded-full bg-fuchsia-400/30 blur-3xl" aria-hidden="true" />
        <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
        <span className="floaty pointer-events-none absolute right-[8%] top-[18%] hidden text-6xl md:block" aria-hidden="true">👍</span>
        <p className="text-xs font-extrabold uppercase tracking-widest text-white/70">📊 Trust beats ads</p>
        <h1 className="mt-1 font-display text-4xl font-black sm:text-5xl">{CHARTS_NAME}</h1>
        <p className="mt-1 text-lg font-bold text-brand">{CHARTS_TAGLINE}</p>
        <p className="mt-2 max-w-2xl text-white/85">Your friends already know what is actually good. Upvote the dishes you would order again, downvote the ones that let you down, and watch the campus favourites climb. Votes from people who ordered the dish count double.</p>
      </section>

      <Card className="space-y-3 p-4">
        <div role="tablist" aria-label="Sort the chart" className="flex flex-wrap gap-2">
          {SORTS.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={sort === s.id} onClick={() => setSort(s.id)} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${sort === s.id ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{s.label}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex-1 min-w-[200px]"><span className="sr-only">Filter dishes</span>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by dish or restaurant" className="w-full rounded-full border border-black/10 bg-white px-4 py-2.5 text-sm outline-none focus:border-brand" />
          </label>
          <button type="button" aria-pressed={vegOnly} onClick={() => setVegOnly(!vegOnly)} className={`min-h-[44px] rounded-full border px-4 text-sm font-extrabold ${vegOnly ? 'border-green-600 bg-green-50 text-green-800' : 'border-black/10 bg-white'}`}>🟢 Veg only</button>
        </div>
        <p className="text-xs text-ink-muted">{hint}. {ranked.length} dishes from restaurants that deliver to your campus.</p>
        {offline && <p role="status" className="text-sm text-ink-muted">Votes could not be loaded, so you are seeing the opening chart. Try again later.</p>}
      </Card>

      {ranked.length === 0 ? <Card className="p-8 text-center text-ink-muted">Nothing matches. Clear the filter.</Card> : (
        <ol className="space-y-3">
          {ranked.slice(0, shown).map((x, i) => {
            const t = x.tally, pct = lovePct(t), mine = x.mine as Vote | 0;
            const was = ordered.has(`${x.r.name}|${x.d.name}`);
            return (
              <li key={x.d.id} className="card-in" style={{ animationDelay: `${Math.min(i, 10) * 35}ms` }}>
                <Card className="flex flex-wrap items-center gap-3 p-3 sm:gap-4 sm:p-4">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-lg font-black ${i < 3 && sort === 'top' ? 'bg-gradient-to-br from-[#FF9A3D] to-[#EE6A0C] text-white' : 'bg-black/5 text-ink/70'}`} aria-label={`Rank ${i + 1}`}>{i + 1}</span>
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="flex items-center gap-2 font-extrabold"><span className={`inline-block h-3 w-3 rounded-sm border-2 ${x.d.veg === 'veg' ? 'border-green-600' : 'border-red-600'}`} aria-label={x.d.veg === 'veg' ? 'Veg' : 'Non-veg'} /><span className="truncate">{x.d.name}</span>{was && <span className="shrink-0 rounded-full bg-brand-soft px-2 text-[11px] font-extrabold text-brand-dark">You ordered</span>}</p>
                    <p className="truncate text-sm text-ink-muted"><Link to={`/restaurant/${x.r.id}`} className="font-bold hover:text-brand-dark">{x.r.name}</Link> · {inr(x.d.price)}</p>
                    <div className="mt-1.5 flex items-center gap-2" aria-label={`${pct} percent love it`}>
                      <div className="h-2 w-full max-w-[200px] overflow-hidden rounded-full bg-red-100"><div className="h-full rounded-full bg-gradient-to-r from-green-400 to-green-600 transition-all duration-500" style={{ width: `${pct}%` }} /></div>
                      <span className="text-xs font-extrabold text-ink/70">{pct}% love it · {total(t)} votes</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-pressed={mine === 1} aria-label={`Upvote ${x.d.name}`} onClick={() => cast(x.d.id, x.r.name, x.d.name, mine, 1)} className={`min-h-[44px] min-w-[64px] rounded-full border px-3 text-sm font-extrabold transition active:scale-90 ${mine === 1 ? 'border-green-600 bg-green-600 text-white' : 'border-black/10 bg-white hover:border-green-600'}`}>👍 {t.up}</button>
                    <button type="button" aria-pressed={mine === -1} aria-label={`Downvote ${x.d.name}`} onClick={() => cast(x.d.id, x.r.name, x.d.name, mine, -1)} className={`min-h-[44px] min-w-[64px] rounded-full border px-3 text-sm font-extrabold transition active:scale-90 ${mine === -1 ? 'border-red-600 bg-red-600 text-white' : 'border-black/10 bg-white hover:border-red-600'}`}>👎 {t.down}</button>
                    <Button onClick={() => order(x.d.id, x.r.id)} aria-label={`Order ${x.d.name}`}>Order</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ol>
      )}
      {shown < ranked.length && <div className="text-center"><Button variant="outline" onClick={() => setShown(shown + PAGE)}>Show more</Button></div>}
      <p className="text-center text-xs text-ink-muted">Opening tallies are illustrative. Votes from students add on top. One vote per dish per device, and you can change or take it back. No names are shown.</p>
    </div>
  );
}
