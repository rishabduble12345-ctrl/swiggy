import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { DISHES, RESTAURANTS } from '../data/repository';
import { useStore } from '../store';
import { arrivalWindow, autoCredit, inr } from '../lib/logic';
import { orderStages, orderStatus, partnerFor, planReorder, refundState } from '../lib/orders';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { OrderItemThumb } from '../components/Thumb';
import { RatingStars } from '../components/RatingStars';

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : word + 's'}`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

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
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  const order = orderId ? orders.find((o) => o.id === orderId) : orders[0];
  const status = order ? orderStatus(order, now) : 'pending';
  const credit = order ? autoCredit(status, order.total) : 0;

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
  const tone = status === 'on_time' ? 'ok' : status === 'pending' ? 'brand' : 'late';
  const label = { pending: 'On the way', on_time: 'Delivered on time', late: 'Arrived after the window', missed: 'Window missed' }[status];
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

        {(status === 'late' || status === 'missed') && (
          <Card role="status" className="border-late/30 bg-red-50 p-5">
            <p className="font-extrabold text-late">We missed your window. {credit > 0 && order.creditFiled ? `${inr(credit)} credit added to your wallet.` : `Adding ${inr(credit)} credit.`}</p>
            <p className="mt-1 text-sm text-ink-muted">No ticket needed. The credit is applied automatically.</p>
          </Card>
        )}

        <Card className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black">{label}</h2>
            <Pill tone={tone}>{order.arrivedAt === null ? `Window ${clock(w.start)}–${clock(w.end)}` : `Arrived ${clock(order.arrivedAt)}`}</Pill>
          </div>
          <ol className="mt-6 space-y-5">
            {orderStages(order, now).map((s, i, arr) => (
              <li key={s.key} className="relative flex gap-4">
                {i < arr.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-0.5 ${s.done ? 'bg-brand' : 'bg-black/10'}`} aria-hidden="true" />}
                <span className={`relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${s.done ? 'bg-brand text-white' : 'bg-black/10 text-ink-muted'}`} aria-hidden="true">{s.done ? '✓' : ''}</span>
                <div>
                  <p className={`font-bold ${s.done ? '' : 'text-ink-muted'}`}>{s.label}</p>
                  <p className="text-sm text-ink-muted tabular-nums">{clock(s.at)}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-ink-muted">Times are estimates from the restaurant's delivery time. Live courier location is not connected in this build.</p>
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
