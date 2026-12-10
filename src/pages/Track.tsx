import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useStore, type Order } from '../store';
import { arrivalWindow, autoCredit, evaluateArrival, inr, type ArrivalStatus } from '../lib/logic';
import { Button, Card, Pill, SectionTitle } from '../components/ui';

const plural = (n: number, word: string) => `${n} ${n === 1 ? word : word + 's'}`;
const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

function stages(o: Order, now: number, status: ArrivalStatus) {
  const t = (m: number) => o.placedAt + m * 60_000;
  const delivered = o.arrivedAt !== null;
  return [
    { label: 'Order placed', at: o.placedAt, done: true },
    { label: 'Restaurant accepted', at: t(2), done: now >= t(2) || delivered },
    { label: 'Picked up', at: t(Math.max(3, o.etaMinutes - 10)), done: now >= t(Math.max(3, o.etaMinutes - 10)) || delivered },
    { label: 'On the way', at: t(o.etaMinutes), done: now >= t(o.etaMinutes) || delivered },
    { label: status === 'late' || status === 'missed' ? 'Window missed' : 'Delivered', at: o.arrivedAt ?? arrivalWindow(o.placedAt, o.etaMinutes, o.windowMinutes).end, done: delivered || status === 'missed' },
  ];
}

export default function Track() {
  const { orderId } = useParams();
  const orders = useStore((s) => s.orders);
  const setArrival = useStore((s) => s.setArrival);
  const fileCredit = useStore((s) => s.fileCredit);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  const order = orderId ? orders.find((o) => o.id === orderId) : orders[0];
  const status = order ? evaluateArrival(arrivalWindow(order.placedAt, order.etaMinutes, order.windowMinutes), order.arrivedAt, now) : 'pending';
  const credit = order ? autoCredit(status, order.total) : 0;

  // Automatic credit: applied once, as soon as the window is missed.
  useEffect(() => {
    if (order && !order.creditFiled && credit > 0) { fileCredit(order.id, credit); }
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

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <SectionTitle title={`Order ${order.id}`} sub={`${order.restaurantName} · ${plural(order.items.reduce((s, i) => s + i.qty, 0), 'item')}`} />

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
            {stages(order, now, status).map((s, i, arr) => (
              <li key={s.label} className="relative flex gap-4">
                {i < arr.length - 1 && <span className={`absolute left-[11px] top-6 h-full w-0.5 ${s.done ? 'bg-brand' : 'bg-black/10'}`} aria-hidden="true" />}
                <span className={`relative z-10 mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-black ${s.done ? 'bg-brand text-white' : 'bg-black/10 text-ink-muted'}`} aria-hidden="true">{s.done ? '✓' : ''}</span>
                <div>
                  <p className={`font-bold ${s.done ? '' : 'text-ink-muted'}`}>{s.label}</p>
                  <p className="text-sm text-ink-muted tabular-nums">{clock(s.at)}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>

        <Card className="space-y-3 border-dashed p-5">
          <h2 className="font-extrabold">Simulate delivery outcome</h2>
          <p className="text-sm text-ink-muted">Live courier tracking is not connected yet. Use these to see both outcomes.</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" disabled={order.arrivedAt !== null} onClick={() => setArrival(order.id, w.start + (w.end - w.start) / 2)}>Deliver inside window</Button>
            <Button variant="outline" disabled={order.arrivedAt !== null} onClick={() => setArrival(order.id, w.end + 10 * 60_000)}>Deliver 10 min late</Button>
          </div>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="p-5">
          <h2 className="font-extrabold">Bill</h2>
          <div className="mt-3 space-y-1 text-sm">
            {order.items.map((i) => <div key={i.name} className="flex justify-between"><span>{i.qty} × {i.name}</span><span className="tabular-nums">{inr(i.price * i.qty)}</span></div>)}
            {order.discount > 0 && <div className="flex justify-between text-ok"><span>Group discount</span><span className="tabular-nums">−{inr(order.discount)}</span></div>}
            <div className="flex justify-between"><span>Delivery</span><span>{order.deliveryFee === 0 ? 'Free' : inr(order.deliveryFee)}</span></div>
            <div className="mt-2 flex justify-between border-t border-black/10 pt-2 font-black"><span>Total</span><span className="tabular-nums">{inr(order.total)}</span></div>
            {order.creditFiled && <div className="flex justify-between text-ok"><span>Credit applied</span><span className="tabular-nums">{inr(order.credited)}</span></div>}
          </div>
        </Card>
        <Card className="p-5 text-sm text-ink-muted">Refund or wrong item? <Link className="font-bold text-brand-dark" to="/help">Open Help</Link> to resolve it in one step.</Card>
      </aside>
    </div>
  );
}
