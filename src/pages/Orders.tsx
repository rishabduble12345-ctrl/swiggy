import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DISHES, RESTAURANTS } from '../data/repository';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { orderStatus, planReorder, refundState } from '../lib/orders';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { RestaurantThumb, OrderItemThumb } from '../components/Thumb';
import { RatingStars } from '../components/RatingStars';

const when = (ms: number) => new Date(ms).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });

const STATUS: Record<string, { label: string; tone: 'ok' | 'late' | 'brand' }> = {
  pending: { label: 'On the way', tone: 'brand' },
  on_time: { label: 'Delivered on time', tone: 'ok' },
  late: { label: 'Arrived late', tone: 'late' },
  missed: { label: 'Window missed', tone: 'late' },
};

/** Dineout table bookings, shown alongside delivery orders. */
function TableBookings() {
  const bookings = useStore((s) => s.bookings);
  if (bookings.length === 0) return null;
  return (
    <section aria-labelledby="tables-title" className="space-y-3">
      <h2 id="tables-title" className="text-lg font-black">Table bookings</h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {bookings.map((b) => (
          <li key={b.id}>
            <Card className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="font-bold">{b.cafeName}</p>
                <Pill tone="brand">{b.id}</Pill>
              </div>
              <p className="text-sm text-ink-muted">
                {new Date(`${b.dateKey}T${b.time}`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} at {b.time} · {b.guests} {b.guests === 1 ? 'guest' : 'guests'}
              </p>
              {b.deal && <p className="text-sm">Deal requested: {b.deal}</p>}
              <p className="text-sm">Booking fee {b.fee === 0 ? 'waived (student)' : inr(b.fee)}</p>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function Orders() {
  const navigate = useNavigate();
  const orders = useStore((s) => s.orders);
  const cart = useStore((s) => s.cart);
  const addToCart = useStore((s) => s.addToCart);
  const rateOrder = useStore((s) => s.rateOrder);
  const [now, setNow] = useState(Date.now());
  const [notice, setNotice] = useState<{ id: string; text: string } | null>(null);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(t); }, []);

  const cartRestaurantId = Object.values(cart).find((l) => l.restaurantId)?.restaurantId;

  const reorder = (orderId: string) => {
    const o = orders.find((x) => x.id === orderId);
    if (!o) return;
    const plan = planReorder(o, DISHES, RESTAURANTS, cartRestaurantId);
    if (plan.conflict) { setNotice({ id: orderId, text: 'Your cart has dishes from another restaurant. Clear it first to reorder.' }); return; }
    if (plan.adds.length === 0) { setNotice({ id: orderId, text: 'None of these dishes are on the menu any more.' }); return; }
    for (const { dish, qty } of plan.adds) {
      for (let i = 0; i < qty; i++) addToCart({ id: dish.id, dishId: dish.id, name: dish.name, price: dish.price, restaurantId: plan.restaurantId ?? undefined });
    }
    const missing = plan.missing.length ? ` No longer on the menu: ${plan.missing.join(', ')}.` : '';
    setNotice({ id: orderId, text: `Added to your cart at today's prices.${missing}` });
    if (!missing) navigate('/cart');
  };

  if (orders.length === 0) {
    return (
      <div className="space-y-6">
        <Card className="mx-auto max-w-md p-8 text-center">
          <h1 className="text-xl font-black">No orders yet</h1>
          <p className="mt-2 text-ink-muted">Orders you place appear here, with their status, refunds and a reorder button.</p>
          <Link to="/discover" className="mt-4 inline-block"><Button>Browse restaurants</Button></Link>
        </Card>
        <TableBookings />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionTitle title="Your orders" page sub={`${orders.length} ${orders.length === 1 ? 'order' : 'orders'}, newest first. Refunds and credits are listed on each order.`} />
      <TableBookings />
      <ul className="space-y-4">
        {orders.map((o) => {
          const status = orderStatus(o, now);
          const st = STATUS[status];
          const refund = refundState(o, now);
          const items = o.items.map((i) => `${i.qty} × ${i.name}`).join(', ');
          return (
            <li key={o.id}>
              <Card className="space-y-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    {o.restaurantId && <RestaurantThumb restaurantId={o.restaurantId} />}
                    <div className="min-w-0">
                      <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">{o.id} · {when(o.placedAt)}</p>
                      <h2 className="text-lg font-black">{o.restaurantName}</h2>
                      <p className="text-sm text-ink-muted">{items}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-black tabular-nums">{inr(o.total)}</p>
                    <Pill tone={st.tone}>{st.label}</Pill>
                  </div>
                </div>
                <p className="text-sm"><b>Refund:</b> {refund.label}. <span className="text-ink-muted">{refund.detail}</span></p>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-black/5 pt-4">
                  <div className="flex flex-wrap gap-2">
                    <Link to={`/track/${o.id}`}><Button variant="outline">Track</Button></Link>
                    <Button variant="outline" onClick={() => reorder(o.id)}>Reorder</Button>
                  </div>
                  <div>
                    {o.arrivedAt !== null
                      ? <RatingStars value={o.rating ?? 0} onChange={(n) => rateOrder(o.id, n)} label={`Rate order ${o.id}`} />
                      : <p className="text-sm text-ink-muted">You can rate this order after it arrives.</p>}
                  </div>
                </div>
                {notice?.id === o.id && <p className="text-sm font-bold text-ok" role="status">{notice.text} {cartRestaurantId && <Link className="underline" to="/cart">View cart</Link>}</p>}
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
