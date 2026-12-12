import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { DISHES, listRestaurantsFor } from '../data/repository';
import { useStore } from '../store';
import { dropApi, type DropView } from '../lib/dropApi';
import { clockIST } from '../lib/gate';
import { COLLECT_WINDOW_MIN, DROP_FEE, LATE_AFTER_MIN, LATE_CREDIT, PREP_LEAD_MIN, itemCount, itemsSubtotal } from '../lib/drop';
import { inr } from '../lib/logic';
import { Button, Card, Pill } from '../components/ui';
import { DishThumb } from '../components/Thumb';
import { DropStepper, PickupQr, hms, mmss } from '../components/DropBits';
import { GATE_NAME } from '../lib/brand';

function useDrop(id: string, memberId: string | null) {
  const [drop, setDrop] = useState<DropView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const refresh = useCallback(() => dropApi.get(id, memberId).then((d) => { setDrop(d); setError(null); }).catch((e) => setError((e as Error).message)), [id, memberId]);
  useEffect(() => { refresh(); const t = setInterval(refresh, 4000); return () => clearInterval(t); }, [refresh]);
  return { drop, setDrop, error, refresh };
}

function JoinCard({ drop, id }: { drop: DropView; id: string }) {
  const rememberDrop = useStore((s) => s.rememberDrop);
  const dropNick = useStore((s) => s.dropNick);
  const [name, setName] = useState(dropNick ?? '');
  const [err, setErr] = useState<string | null>(null);
  const join = async () => { try { const r = await dropApi.join(id, name); rememberDrop(id, r.memberId, drop.wing, name); } catch (e) { setErr((e as Error).message); } };
  return (
    <Card className="mx-auto max-w-md space-y-3 p-6">
      <p className="text-3xl" aria-hidden="true">{drop.slot.emoji}</p>
      <h1 className="text-xl font-black">{drop.host} opened a {drop.slot.label.toLowerCase()} drop for {drop.wing}</h1>
      <p className="text-sm text-ink-muted">Rider at your gate table {clockIST(drop.times.dropStart)}–{clockIST(drop.times.dropEnd)}. Add your own dishes before {clockIST(drop.times.cutoffAt)} and pay your share. You only ever pay for your own food.</p>
      {drop.phase !== 'open' ? <p role="alert" className="font-bold text-late">This drop closed at the cut-off.</p> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); join(); }}>
          <label className="block text-sm font-bold">Your nickname (your mates see this)
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
          </label>
          {err && <p role="alert" className="text-sm font-semibold text-late">{err}</p>}
          <Button type="submit" disabled={!name.trim()} className="w-full">Join the drop</Button>
        </form>
      )}
    </Card>
  );
}

function Detail({ id, memberId, drop, setDrop, refresh }: { id: string; memberId: string; drop: DropView; setDrop: (d: DropView) => void; refresh: () => void }) {
  const claim = useStore((s) => s.claimDropCredit);
  const [tick, setTick] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setTick(Date.now()), 1000); return () => clearInterval(t); }, []);
  const t = tick + drop.skew;
  const x = drop.times;
  const restaurants = useMemo(() => [...listRestaurantsFor(drop.campus)].sort((a, b) => a.name.localeCompare(b.name)), [drop.campus]);
  const [rid, setRid] = useState(restaurants[0]?.id ?? '');
  const dishes = useMemo(() => DISHES.filter((d) => d.restaurantId === rid), [rid]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const me = drop.members.find((m) => m.id === memberId);
  const open = drop.phase === 'open';
  useEffect(() => { if (drop.credit > 0) claim(id, drop.credit); }, [drop.credit, id, claim]);

  const act = async (key: string, fn: () => Promise<DropView>) => { setBusy(key); setErr(null); try { setDrop(await fn()); } catch (e) { setErr((e as Error).message); refresh(); } finally { setBusy(null); } };
  const link = `${window.location.origin}/drop/${id}`;
  const text = `${drop.slot.label} drop for ${drop.wing}: rider at the gate ${clockIST(x.dropStart)}. Add your food by ${clockIST(x.cutoffAt)} and pay your share: ${link}`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setErr(`Copy this link: ${link}`); } };
  const myCount = me ? itemCount(me.items) : 0;
  const mySubtotal = me ? itemsSubtotal(me.items) : 0;
  const runningLate = (drop.phase === 'onway' || drop.phase === 'atgate' || drop.phase === 'closed') && x.arriveAt > x.dropEnd && t > x.dropEnd;

  return (
    <div className="space-y-5">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#1E1B4B] p-6 text-white shadow-card sm:p-8">
        <div className="blob-a pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-emerald-300/30 blur-3xl" aria-hidden="true" />
        <p className="text-xs font-extrabold uppercase tracking-widest text-white/70">🛵 {GATE_NAME} · hostel drop · {drop.wing}</p>
        <h1 className="mt-1 font-display text-3xl font-black sm:text-4xl">{drop.slot.emoji} {drop.slot.label} drop {clockIST(x.dropStart)} <span className="text-emerald-300">· order by {clockIST(x.cutoffAt)}</span></h1>
        <p className="mt-1 text-white/85">Opened by {drop.host}. {drop.members.length} {drop.members.length === 1 ? 'person' : 'people'} in so far.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={copy} className="min-h-[44px] rounded-xl bg-white px-4 font-extrabold text-ink transition active:scale-95">{copied ? 'Link copied ✓' : '🔗 Copy invite link'}</button>
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center rounded-xl border border-white/40 px-4 font-extrabold transition hover:bg-white/10 active:scale-95">💬 Share on WhatsApp</a>
        </div>
      </section>

      <DropStepper phase={drop.phase} />
      {err && <p role="alert" className="text-sm font-semibold text-late">{err}</p>}

      {drop.phase === 'open' && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div><p className="text-xs font-bold uppercase text-ink-muted">Cart locks in</p><p className="text-3xl font-black tabular-nums" aria-live="off">{hms(x.cutoffAt - t)}</p></div>
          <p className="max-w-sm text-sm text-ink-muted">Pay your share before {clockIST(x.cutoffAt)}. At the cut-off the cart locks, and anyone who has not paid is left out of the batch.</p>
        </Card>
      )}

      {drop.phase === 'preparing' && <Card className="p-5"><p className="font-extrabold">👩‍🍳 Kitchens have the batch sheet</p><p className="text-sm text-ink-muted">Sent at {clockIST(x.cutoffAt)}. Every kitchen has to have its part ready by {clockIST(x.prepBy)}, {PREP_LEAD_MIN} minutes before the drop.</p></Card>}
      {drop.phase === 'onway' && <Card className="p-5"><p className="font-extrabold">🛵 Rider is on the way to the gate table</p><p className="text-sm text-ink-muted">Expected between {clockIST(x.dropStart)} and {clockIST(x.dropEnd)}. Head to the gate a few minutes early.</p></Card>}

      {runningLate && (
        <Card className="border-amber-300 bg-amber-50 p-5" role="status">
          <p className="font-extrabold">⏳ Running late{drop.phase === 'onway' ? '' : `: reached the gate ${clockIST(x.arriveAt)}`}</p>
          <p className="mt-1 text-sm">{drop.reason}</p>
          <p className="mt-1 text-sm text-ink-muted">If a drop is more than {LATE_AFTER_MIN} minutes past the end of its window ({clockIST(x.dropEnd)}), everyone who paid gets {inr(LATE_CREDIT)} back as credit automatically. No form, no chat.</p>
        </Card>
      )}
      {drop.credit > 0 && (
        <Card className="border-ok/30 bg-green-50 p-5" role="status">
          <p className="font-extrabold text-ok">✅ {inr(LATE_CREDIT)} late credit recorded</p>
          <p className="mt-1 text-sm">Your drop {drop.phase === 'onway' ? 'is now' : `reached the gate ${drop.lateMin} min after the window ended and was`} more than {LATE_AFTER_MIN} minutes late. {drop.reason}</p>
        </Card>
      )}

      {drop.phase === 'atgate' && drop.you && (
        <Card className="space-y-3 p-5 text-center">
          <p className="text-xl font-black">🚪 Your drop is at the gate table</p>
          {drop.you.collected ? <p className="font-extrabold text-ok">Collected ✓ Enjoy!</p> : drop.you.code ? (
            <>
              <p className="text-sm text-ink-muted">Show this at the table within {COLLECT_WINDOW_MIN} minutes. Time left: <b className="tabular-nums text-ink">{mmss(x.collectUntil - t)}</b></p>
              <PickupQr text={`DROP:${id}:${drop.you.code}`} label={`Pickup QR code ${drop.you.code}`} />
              <p className="font-mono text-lg font-black tracking-[0.3em]">{drop.you.code}</p>
              <Button disabled={busy === 'collect'} onClick={() => act('collect', () => dropApi.collect(id, memberId, drop.you!.code!))}>Gate table scans my QR</Button>
            </>
          ) : <p className="text-sm text-ink-muted">You did not pay before the cut-off, so there is nothing for you in this drop.</p>}
        </Card>
      )}
      {drop.phase === 'closed' && drop.you && (
        <Card className="p-5"><p className="font-extrabold">{drop.you.collected ? '✅ Collected. All done.' : drop.you.paid ? `⌛ The ${COLLECT_WINDOW_MIN}-minute collection window has closed` : 'This drop is finished'}</p>
          {!drop.you.collected && drop.you.paid && <p className="mt-1 text-sm text-ink-muted">The gate table has packed up. Open Help and tell us, and we will sort a replacement.</p>}</Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        {open ? (
          <section aria-label="Add your food" className="space-y-3">
            <h2 className="text-xl font-black">Add your food</h2>
            <label className="block text-sm font-bold">Kitchen
              <select value={rid} onChange={(e) => setRid(e.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-brand">
                {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name} · ★ {r.rating.toFixed(1)}</option>)}
              </select>
            </label>
            <p className="text-xs text-ink-muted">Mates can order from different kitchens. Each kitchen gets one batch sheet.</p>
            <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
              {dishes.map((d) => {
                const q = me?.items[d.id] ?? 0;
                return (
                  <li key={d.id} className="flex items-center gap-3 p-3">
                    <DishThumb dishId={d.id} restaurantId={rid} size="sm" />
                    <div className="min-w-0 flex-1"><p className="font-bold">{d.name}</p><p className="text-sm text-ink-muted tabular-nums">{inr(d.price)}</p></div>
                    {me?.paid ? <span className="text-xs font-bold text-ink-muted">{q ? `× ${q}` : ''}</span> : (
                      <div className="flex items-center rounded-xl border-2 border-brand" role="group" aria-label={`Quantity of ${d.name}`}>
                        <button type="button" disabled={busy === d.id || q === 0} onClick={() => act(d.id, () => dropApi.item(id, memberId, d.id, -1))} className="h-11 w-11 font-black text-brand-dark disabled:opacity-30" aria-label="Remove one">−</button>
                        <span className="w-8 text-center font-extrabold tabular-nums">{q}</span>
                        <button type="button" disabled={busy === d.id} onClick={() => act(d.id, () => dropApi.item(id, memberId, d.id, 1))} className="h-11 w-11 font-black text-brand-dark" aria-label="Add one">+</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : (
          <section aria-label="Batch sheet" className="space-y-3">
            <h2 className="text-xl font-black">Batch sheet <span className="text-sm font-bold text-ink-muted">one per kitchen</span></h2>
            {drop.batch.length === 0 ? <Card className="p-4 text-sm text-ink-muted">Nobody paid before the cut-off, so no kitchen was asked to cook.</Card> : drop.batch.map((b) => (
              <Card key={b.restaurantId} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-black">🍳 {b.kitchen}</p><Pill tone="brand">Ready by {clockIST(x.prepBy)}</Pill></div>
                <p className="text-sm text-ink-muted">{b.units} items · {b.orders} {b.orders === 1 ? 'order' : 'orders'} · packed as one bag for the {drop.wing} drop</p>
                <ul className="mt-2 space-y-1 text-sm">{b.lines.map((l) => <li key={l.dish} className="flex justify-between"><span>{l.dish}</span><b className="tabular-nums">× {l.qty}</b></li>)}</ul>
              </Card>
            ))}
          </section>
        )}

        <aside aria-label="Everyone's share" className="space-y-3">
          <h2 className="text-xl font-black">Who is in</h2>
          <Card className="divide-y divide-black/5">
            {drop.members.map((m) => {
              const lines = Object.entries(m.items).filter(([, q]) => q > 0).map(([d, q]) => `${q} × ${DISHES.find((y) => y.id === d)?.name ?? d}`);
              return (
                <div key={m.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-bold">{m.name}{m.id === memberId ? ' (you)' : ''} {m.paid ? <Pill tone="ok">Paid</Pill> : m.dropped ? <Pill tone="late">Not paid, left out</Pill> : <Pill>{open ? 'Not paid yet' : 'No order'}</Pill>}{m.collected ? ' ✅' : ''}</p>
                    {lines.length === 0 ? <p className="text-sm text-ink-muted">Nothing added yet</p> : <ul className="mt-1 space-y-0.5 text-sm text-ink-muted">{lines.map((l) => <li key={l}>{l}</li>)}</ul>}
                  </div>
                  <p className="shrink-0 font-extrabold tabular-nums">{m.share ? inr(m.share) : '—'}</p>
                </div>
              );
            })}
          </Card>
          {open && me && (
            <Card className="space-y-2 p-4">
              <div className="flex justify-between text-sm"><span>Your items</span><span className="tabular-nums">{inr(mySubtotal)}</span></div>
              <div className="flex justify-between text-sm"><span>Drop fee (shared rider trip)</span><span className="tabular-nums">{myCount ? inr(DROP_FEE) : inr(0)}</span></div>
              <div className="flex justify-between border-t border-black/5 pt-2 font-black"><span>Your share</span><span className="tabular-nums">{myCount ? inr(mySubtotal + DROP_FEE) : inr(0)}</span></div>
              {me.paid ? <p className="rounded-xl bg-green-50 p-3 text-sm font-bold text-ok">Paid ✓ Your items are locked in the batch.</p> : (
                <Button className="w-full" disabled={!myCount || busy === 'pay'} onClick={() => act('pay', () => dropApi.pay(id, memberId))}>Pay my share {myCount ? inr(mySubtotal + DROP_FEE) : ''}</Button>
              )}
              <p className="text-xs text-ink-muted">You pay only for your own food. Swiggy Campus never holds or moves money between friends. Payment is simulated in this build.</p>
            </Card>
          )}
        </aside>
      </div>

      <details className="rounded-2xl border border-black/10 bg-white p-4">
        <summary className="cursor-pointer font-extrabold">⏩ Try the whole journey without waiting</summary>
        <p className="mt-2 text-sm text-ink-muted">These buttons move only this drop's clock, so you can see each step. Real drops run on the real clock.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => act('s', () => dropApi.sim(id, memberId, 'cutoff'))}>Jump to the cut-off</Button>
          <Button variant="outline" onClick={() => act('s', () => dropApi.sim(id, memberId, 'ontime'))}>Rider is on time</Button>
          <Button variant="outline" onClick={() => act('s', () => dropApi.sim(id, memberId, 'late'))}>Rider is very late</Button>
          <Button variant="outline" onClick={() => act('s', () => dropApi.sim(id, memberId, 'arrive'))}>Jump to the gate</Button>
          <Button variant="ghost" onClick={() => act('s', () => dropApi.sim(id, memberId, 'reset'))}>Reset clock</Button>
        </div>
      </details>
    </div>
  );
}

export default function Drop() {
  const { id = '' } = useParams();
  const memberId = useStore((s) => (s.myDrops ?? {})[id] ?? null);
  const { drop, setDrop, error, refresh } = useDrop(id, memberId);
  if (!drop) return <Card className="p-8 text-center"><h1 className="text-xl font-black">Hostel drop</h1><p className="mt-2 text-ink-muted">{error ?? 'Loading your drop…'}</p></Card>;
  if (!memberId || !drop.you) return <JoinCard drop={drop} id={id} />;
  return <Detail id={id} memberId={memberId} drop={drop} setDrop={setDrop} refresh={refresh} />;
}
