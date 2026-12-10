import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DISHES, RESTAURANTS, RULES } from '../data/repository';
import { useStore, cartTotal, findItem } from '../store';
import { useGroup } from '../lib/useGroup';
import { amountToFreeDelivery, arrivalWindow, deliveryFee, groupDiscount, groupDiscountRate, inr } from '../lib/logic';
import { Button, Card, Pill, SectionTitle } from '../components/ui';

const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

export default function Checkout() {
  const navigate = useNavigate();
  const cart = useStore((s) => s.cart);
  const groupId = useStore((s) => s.groupId);
  const memberId = useStore((s) => s.memberId);
  const placeOrder = useStore((s) => s.placeOrder);
  const clearCart = useStore((s) => s.clearCart);
  const { group } = useGroup(groupId && memberId ? groupId : null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  // Build the order: the shared group if the user is in one, otherwise their own cart.
  const useGroupOrder = Boolean(group && memberId);
  let lines: { name: string; qty: number; price: number }[] = [];
  let restaurantId: string | undefined;
  let members = 1;
  if (useGroupOrder && group) {
    restaurantId = group.restaurantId;
    members = group.totals.members;
    const agg: Record<string, number> = {};
    group.members.forEach((m) => Object.entries(m.items).forEach(([d, q]) => (agg[d] = (agg[d] ?? 0) + q)));
    lines = Object.entries(agg).map(([d, q]) => ({ name: DISHES.find((x) => x.id === d)?.name ?? d, qty: q, price: DISHES.find((x) => x.id === d)?.price ?? 0 }));
  } else {
    const cartLines = Object.values(cart);
    lines = cartLines.map((l) => ({ name: l.name, qty: l.qty, price: l.price }));
    restaurantId = cartLines.find((l) => l.restaurantId)?.restaurantId;
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const discount = useGroupOrder ? groupDiscount(subtotal, members) : 0;
  const fee = deliveryFee(subtotal - discount);
  const total = subtotal - discount + fee;
  const restaurant = RESTAURANTS.find((r) => r.id === restaurantId);
  const eta = restaurant?.etaMinutes ?? 30;
  const window = arrivalWindow(now, eta, RULES.windowMinutes);
  const toFree = amountToFreeDelivery(subtotal - discount);

  if (lines.length === 0) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-black">Your cart is empty</h1>
        <p className="mt-2 text-ink-muted">Add dishes from a restaurant or from a group order.</p>
        <Link to="/discover" className="mt-4 inline-block"><Button>Browse restaurants</Button></Link>
      </Card>
    );
  }

  const place = () => {
    setBusy(true);
    const id = placeOrder({
      etaMinutes: eta,
      windowMinutes: RULES.windowMinutes,
      total,
      discount,
      deliveryFee: fee,
      restaurantName: restaurant?.name ?? 'Campus order',
      items: lines,
    });
    navigate(`/track/${id}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <SectionTitle title="Checkout" sub={useGroupOrder ? `Group order from ${restaurant?.name} · ${members} ${members === 1 ? 'person' : 'people'}` : restaurant ? `From ${restaurant.name}` : 'Your cart'} />

        <Card className="divide-y divide-black/5">
          {lines.map((l) => (
            <div key={l.name} className="flex justify-between gap-3 p-4">
              <span>{l.qty} × {l.name}</span>
              <span className="tabular-nums">{inr(l.price * l.qty)}</span>
            </div>
          ))}
        </Card>

        <Card className="space-y-2 p-5">
          <h2 className="font-extrabold">Every discount, shown</h2>
          <div className="flex justify-between text-sm"><span>Items total</span><span className="tabular-nums">{inr(subtotal)}</span></div>
          {useGroupOrder ? (
            <div className="flex justify-between text-sm">
              <span>Group discount ({Math.round(groupDiscountRate(members) * 100)}% for {members} {members === 1 ? 'person' : 'people'}, capped at {inr(150)})</span>
              <span className="tabular-nums text-ok">−{inr(discount)}</span>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">No group discount on your own cart. <Link to="/group" className="font-bold text-brand-dark">Start a group order</Link> to unlock 5% for two people, or 10% for three to four.</p>
          )}
          <div className="flex justify-between text-sm">
            <span>Delivery fee</span>
            <span className="tabular-nums">{fee === 0 ? 'Free' : inr(fee)}</span>
          </div>
          <p className="text-xs text-ink-muted">Delivery is free on orders of {inr(RULES.freeDeliveryAbove)} or more. {toFree > 0 ? `You are ${inr(toFree)} away.` : 'You have unlocked free delivery.'}</p>
          <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-lg font-black"><span>To pay</span><span className="tabular-nums">{inr(total)}</span></div>
          {useGroupOrder && <p className="text-xs text-ink-muted">Split across members: about {inr(Math.round(total / members))} each, before rounding.</p>}
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="space-y-3 border-brand/30 p-5">
          <div className="flex items-center justify-between"><h2 className="font-extrabold">Arrival commitment</h2><Pill tone="brand">{RULES.windowMinutes}-min window</Pill></div>
          <p className="text-2xl font-black tabular-nums">{clock(window.start)} – {clock(window.end)}</p>
          <p className="text-sm text-ink-muted">Arrives in this window, or a {inr(RULES.lateCreditAmount)} credit is added to your wallet automatically. No ticket needed.</p>
        </Card>
        <Card className="space-y-3 p-5">
          <p className="text-sm text-ink-muted">Pay {inr(total)} to place this order. Payment is simulated in this build, so no money is taken.</p>
          <Button className="w-full" onClick={place} disabled={busy}>{busy ? 'Placing…' : `Place order · ${inr(total)}`}</Button>
          {!useGroupOrder && <Button variant="ghost" className="w-full" onClick={() => clearCart()}>Clear cart</Button>}
        </Card>
      </aside>
    </div>
  );
}
