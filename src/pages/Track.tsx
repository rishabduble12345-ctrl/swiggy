import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DISHES, RESTAURANTS } from '../data/repository';
import { useStore } from '../store';
import { arrivalWindow, autoCredit, inr } from '../lib/logic';
import { orderStatus, partnerFor, planReorder, refundState } from '../lib/orders';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { OrderItemThumb } from '../components/Thumb';
import { RatingStars } from '../components/RatingStars';
import { GateBadge, GateTimeField } from '../components/GateBits';
import { clockIST, gateCheck } from '../lib/gate';
import { progress, trackOrder } from '../lib/tracking';
import { cheese } from '../lib/cheese';

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : word + 's'}`;
const clock = clockIST;
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export default function Track() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const orders = useStore((s) => s.orders);
  const cart = useStore((s) => s.cart);
  const setArrival = useStore((s) => s.setArrival);
  const fileCredit = useStore((s) => s.fileCredit);
  const rateOrder = useStore((s) => s.rateOrder);
  const addToCart = useStore((s) => s.addToCart);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState('');
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const savedGate = useStore((st) => st.gateClose);

  const order = orderId ? orders.find((o) => o.id === orderId) : orders[0];
  const status = order ? orderStatus(order, now) : 'pending';
  const credit = order ? autoCredit(status, order.total) : 0;
  const live = order ? trackOrder(order, now, order.run?.label) : null;

  // The courier feed is not connected here, so the order is marked arrived when its live estimate is reached.
  useEffect(() => {
    if (order && live && order.arrivedAt === null && now >= live.arriveAt) setArrival(order.id, live.arriveAt);
  }, [order, live, now, setArrival]);

  // Automatic credit: applied once, as soon as the window is missed or the delivery is late.
  useEffect(() => {
    if (order && !order.creditFiled && credit > 0) fileCredit(order.id, credit);
  }, [order, credit, fileCredit]);

  if (!order) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-black">No orders yet</h1>
        <p className="mt-2 text-ink-muted">Place an order to see live tracking here.</p>
        <Link to="/discover" className="mt-4 inline-block"><Button>Browse restaurants</Button></Link>
      </Card>
    );
  }

  const w = arrivalWindow(order.placedAt, order.etaMinutes, order.windowMinutes);
  const lv = live!;
  const gateTime = order.gateClose ?? savedGate;
  const gate = gateCheck(lv.arriveAt, Math.max(lv.arriveAt, w.end + lv.delayMin * 60_000), gateTime);
  const partner = partnerFor(order.id);
  const refund = refundState(order, now);
  const delivered = order.arrivedAt !== null;
  const restaurantId = order.restaurantId ?? RESTAURANTS.find((r) => r.name === order.restaurantName)?.id;
  const cartRestaurantId = Object.values(cart).find((l) => l.restaurantId)?.restaurantId;

  const reorder = () => {
    const plan = planReorder(order, DISHES, RESTAURANTS, cartRestaurantId);
    if (plan.conflict) { setNotice('Your cart has dishes from another restaurant. Clear it first to reorder.'); return; }
    if (plan.adds.length === 0) { setNotice('None of these dishes are on the menu any more.'); return; }
    let added = 0;
    for (const { dish, qty } of plan.adds) {
      for (let i = 0; i < qty; i++) {
        if (addToCart({ id: dish.id, dishId: dish.id, name: dish.name, price: dish.price, restaurantId: plan.restaurantId ?? undefined })) added++;
      }
    }
    navigate('/cart');
    return added;
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <SectionTitle title={`Order ${order.id}`} sub={`${order.restaurantName} · ${plural(order.items.reduce((s, i) => s + i.qty, 0), 'item')} · placed ${clock(order.placedAt)}`} />
        {order.saath && (
          <p className="-mt-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-900">🤝 Saath Saath: {order.saath.holdMin > 0 ? `${order.restaurantName} starts cooking about ${order.saath.holdMin} min later so ` : ''}this order arrives with {order.saath.with.join(' and ')} in about {order.saath.arriveIn} min.</p>
        )}

        {(status === 'late' || status === 'missed') && (
          <Card role="status" className="border-late/30 bg-red-50 p-5">
            <p className="font-extrabold text-late">We missed your window. {credit > 0 && order.creditFiled ? `${inr(credit)} credit added to your wallet.` : `Adding ${inr(credit)} credit.`}</p>
            <p className="mt-1 text-sm text-ink-muted">No ticket needed. The credit is applied automatically.</p>
          </Card>
        )}

        <Card className="overflow-hidden p-0">
          <div className={`relative isolate p-6 text-white ${lv.state === 'late' ? 'bg-gradient-to-br from-red-500 to-rose-800' : lv.state === 'delayed' ? 'bg-gradient-to-br from-amber-500 to-orange-700' : lv.state === 'delivered' ? 'bg-gradient-to-br from-emerald-500 to-teal-800' : 'bg-gradient-to-br from-[#FF9A3D] via-[#FC8019] to-[#D9480F]'}`}>
            <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold uppercase tracking-widest text-white/85">
              <span className="inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full bg-white ${lv.state === 'delivered' ? '' : 'animate-pulse'}`} aria-hidden="true" />{lv.state === 'delivered' ? 'Delivered' : 'Live estimate'}</span>
              <span>{order.run ? `${order.run.emoji} ${order.run.label} Gate Run` : 'Rider to your gate'}</span>
            </div>
            <p className="mt-3 font-display text-4xl font-black sm:text-5xl" role="status" aria-live="polite">{lv.headline}</p>
            {lv.state !== 'delivered' && lv.state !== 'late' && lv.secondsLeft <= 300 && <p className="mt-1 text-3xl font-black tabular-nums">{mmss(lv.secondsLeft)}</p>}
            <p className="mt-2 text-lg font-bold">{lv.state === 'delivered' ? `Arrived ${clock(order.arrivedAt as number)}` : `Due by ${clock(lv.arriveAt)}`}{lv.delayMin > 0 && lv.state !== 'delivered' && <span className="ml-2 rounded-full bg-black/25 px-3 py-0.5 text-sm">+{lv.delayMin} min</span>}</p>
            <p className="mt-1 text-white/90">{lv.now}</p>
            <div className="mt-5" aria-hidden="true">
              <div className="relative h-3 rounded-full bg-black/25">
                <div className="h-full rounded-full bg-white transition-all duration-1000" style={{ width: `${Math.round(progress(order, lv, now) * 100)}%` }} />
                <span className="absolute top-1/2 -translate-y-1/2 text-2xl transition-all duration-1000" style={{ left: `calc(${Math.round(progress(order, lv, now) * 100)}% - 14px)` }}>{lv.state === 'delivered' ? '🏠' : '🛵'}</span>
              </div>
              <div className="mt-2 flex justify-between text-xs font-bold text-white/80"><span>Placed {clock(order.placedAt)}</span><span>Your gate</span></div>
            </div>
            <p className="mt-3 text-xs text-white/85">Window {clock(w.start)}–{clock(w.end)}. Miss it and {inr(autoCredit('late', order.total))} credit goes to your wallet on its own.</p>
          </div>

          <div className="space-y-5 p-6">
            {lv.delays.length > 0 && lv.state !== 'delivered' && (
              <div role="status" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
                <p className="font-extrabold">Why it moved: +{lv.delayMin} min in total</p>
                <ul className="mt-1 list-disc pl-5 text-sm">{lv.delays.map((d) => <li key={d.key}>+{d.minutes} min. {d.reason}</li>)}</ul>
              </div>
            )}
            <div>
              {gateTime ? <GateBadge check={gate} /> : <div className="rounded-2xl border border-black/10 bg-black/[0.03] p-3"><GateTimeField /></div>}
            </div>

            <ol className="space-y-5">
              {lv.stages.map((s, i, arr) => (
                <li key={s.key} className="relative flex gap-4">
                  {i < arr.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-0.5 ${s.done ? 'bg-brand' : 'bg-black/10'}`} aria-hidden="true" />}
                  <span className={`relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${s.done ? 'bg-brand text-white' : 'bg-black/10 text-ink-muted'} ${s.active && lv.state !== 'delivered' ? 'ring-4 ring-brand/30' : ''}`} aria-hidden="true">{s.done ? '✓' : ''}</span>
                  <div>
                    <p className={`font-bold ${s.done || s.active ? '' : 'text-ink-muted'}`}>{s.label}{s.active && lv.state !== 'delivered' && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-extrabold text-brand-dark">Now</span>}</p>
                    <p className="text-sm text-ink-muted tabular-nums">{s.done ? '' : 'Expected '}{clock(s.at)}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wide text-ink-muted">Updates</h2>
              <ul className="mt-2 space-y-2">
                {lv.updates.map((u, i) => (
                  <li key={`${u.at}-${i}`} className={`flex gap-3 rounded-xl px-3 py-2 text-sm ${u.tone === 'warn' ? 'bg-amber-50' : 'bg-black/[0.03]'}`}>
                    <span className="shrink-0 font-bold tabular-nums text-ink-muted">{clock(u.at)}</span><span>{u.text}</span>
                  </li>
                ))}
              </ul>
            </div>
            {lv.state !== 'delivered' && <p className="text-sm font-bold text-brand-dark">{cheese('track', Math.floor(now / 20000))}</p>}
            <p className="text-xs text-ink-muted">Estimates are worked out from the clock and counted down live. Delays and their reasons are shown here as soon as they are known. Live rider location is not connected.</p>
          </div>
        </Card>

        <Card className="flex flex-wrap items-center gap-4 p-5">
          <img src="/images/ui/partner.svg" alt="" width={200} height={200} loading="lazy" className="h-20 w-20 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Your delivery partner (fictional)</p>
            <p className="text-lg font-black">{partner.name}</p>
            <p className="text-sm text-ink-muted">{partner.vehicle} · ★ {partner.rating} · Contact is through this page only.</p>
          </div>
        </Card>

        <Card className="space-y-2 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-extrabold">Refund and credit</h2>
            <Pill tone={refund.tone === 'ok' ? 'ok' : refund.tone === 'brand' ? 'brand' : 'neutral'}>{refund.label}</Pill>
          </div>
          <p className="text-sm text-ink-muted">{refund.detail}</p>
        </Card>

        {delivered && (
          <Card className="space-y-3 p-5">
            <h2 className="font-extrabold">How was it?</h2>
            <RatingStars value={order.rating ?? 0} onChange={(n) => rateOrder(order.id, n)} label={`Rate order ${order.id}`} />
          </Card>
        )}

        <Card className="space-y-3 border-dashed p-5">
          <h2 className="font-extrabold">Simulate delivery outcome</h2>
          <p className="text-sm text-ink-muted">Live courier tracking is not connected yet. Use these to see both outcomes.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={delivered} onClick={() => setArrival(order.id, w.start + (w.end - w.start) / 2)}>Deliver inside window</Button>
            <Button variant="outline" disabled={delivered} onClick={() => setArrival(order.id, w.end + 10 * 60_000)}>Deliver 10 min late</Button>
          </div>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="p-5">
          <h2 className="font-extrabold">Bill</h2>
          <div className="mt-3 space-y-1 text-sm">
            {order.items.map((i) => <div key={i.name} className="flex items-center justify-between gap-2"><span className="flex min-w-0 items-center gap-2"><OrderItemThumb name={i.name} restaurantId={order.restaurantId} restaurantName={order.restaurantName} /><span>{i.qty} × {i.name}</span></span><span className="tabular-nums">{inr(i.price * i.qty)}</span></div>)}
            {order.bag && <p className="rounded-xl bg-violet-50 p-3 text-xs font-bold text-violet-800">🛍️ Ek Bag: {order.bag.units} Instamart {order.bag.units === 1 ? 'item' : 'items'} came in the same trip and the same payment{order.bag.feeSaved > 0 ? `, saving ${inr(order.bag.feeSaved)} on delivery` : ''}.</p>}
            {order.discount > 0 && <div className="flex justify-between text-ok"><span>Discounts</span><span className="tabular-nums">−{inr(order.discount)}</span></div>}
            <div className="flex justify-between"><span>Delivery</span><span>{order.deliveryFee === 0 ? 'Free' : inr(order.deliveryFee)}</span></div>
            {order.tip ? <div className="flex justify-between"><span>Tip</span><span className="tabular-nums">{inr(order.tip)}</span></div> : null}
            <div className="mt-2 flex justify-between border-t border-black/10 pt-2 font-black"><span>Total</span><span className="tabular-nums">{inr(order.total)}</span></div>
            {order.creditFiled && <div className="flex justify-between text-ok"><span>Credit applied</span><span className="tabular-nums">{inr(order.credited)}</span></div>}
          </div>
        </Card>
        <Card className="space-y-3 p-5 text-sm">
          <Button variant="outline" className="w-full" onClick={reorder}>Reorder these items</Button>
          {notice && <p className="text-sm font-bold text-late" role="status">{notice}</p>}
          <p className="text-ink-muted">Refund or wrong item? <Link className="font-bold text-brand-dark" to="/help">Open Help</Link> to resolve it in one step.</p>
          <p className="text-ink-muted"><Link className="font-bold text-brand-dark" to="/orders">All orders</Link></p>
        </Card>
      </aside>
    </div>
  );
}
