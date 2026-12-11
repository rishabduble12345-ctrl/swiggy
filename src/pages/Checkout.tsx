import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DISHES, RESTAURANTS, RULES } from '../data/repository';
import { useStore } from '../store';
import { PILOT_CAMPUS_IDS } from '../lib/pass';
import { useGroup } from '../lib/useGroup';
import { arrivalWindow, groupDiscount, groupDiscountRate, inr } from '../lib/logic';
import { evaluateCoupon, summarise } from '../lib/cart';
import { openRewards, rewardCoupon } from '../lib/goals';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { DishThumb } from '../components/Thumb';

const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });

export default function Checkout() {
  const navigate = useNavigate();
  const cart = useStore((s) => s.cart);
  const coupon = useStore((s) => s.coupon);
  const tip = useStore((s) => s.tip);
  const cutlery = useStore((s) => s.cutlery);
  const instructions = useStore((s) => s.instructions);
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
  let lines: { dishId: string; name: string; qty: number; price: number }[] = [];
  let restaurantId: string | undefined;
  let members = 1;
  if (useGroupOrder && group) {
    restaurantId = group.restaurantId;
    members = group.totals.members;
    const agg: Record<string, number> = {};
    group.members.forEach((m) => Object.entries(m.items).forEach(([d, q]) => (agg[d] = (agg[d] ?? 0) + q)));
    lines = Object.entries(agg).map(([d, q]) => ({ dishId: d, name: DISHES.find((x) => x.id === d)?.name ?? d, qty: q, price: DISHES.find((x) => x.id === d)?.price ?? 0 }));
  } else {
    const cartLines = Object.values(cart);
    lines = cartLines.map((l) => ({ dishId: l.dishId, name: l.optionText ? `${l.name} (${l.optionText})` : l.name, qty: l.qty, price: l.price }));
    restaurantId = cartLines.find((l) => l.restaurantId)?.restaurantId;
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);

  // A group order uses the group discount. A solo cart can use a campus code and a tip.
  const groupDisc = useGroupOrder ? groupDiscount(subtotal, members) : 0;
  const couponResult = useGroupOrder ? null : evaluateCoupon(coupon, subtotal, openRewards(useStore.getState().goals ?? []).map(rewardCoupon));
  const campusId = useStore((s) => s.campusId);
  const pilotFree = PILOT_CAMPUS_IDS.includes(campusId);
  const sum = summarise(subtotal, { coupon: couponResult, groupDiscount: groupDisc, tip: useGroupOrder ? 0 : tip, passFreeDelivery: pilotFree });
  const restaurant = RESTAURANTS.find((r) => r.id === restaurantId);
  const eta = restaurant?.etaMinutes ?? 30;
  const window = arrivalWindow(now, eta, RULES.windowMinutes);
  const notes = [useGroupOrder ? '' : instructions.trim(), !useGroupOrder && cutlery ? 'Cutlery requested.' : ''].filter(Boolean).join(' ');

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
      total: sum.total,
      discount: sum.couponDiscount + sum.groupDiscount,
      deliveryFee: sum.deliveryFee,
      restaurantName: restaurant?.name ?? 'Campus order',
      restaurantId: restaurant?.id,
      items: lines,
      tip: sum.tip,
      couponCode: couponResult?.ok ? couponResult.coupon.code : null,
      notes,
    });
    navigate(`/track/${id}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <SectionTitle title="Checkout" sub={useGroupOrder ? `Group order from ${restaurant?.name} · ${members} ${members === 1 ? 'person' : 'people'}` : restaurant ? `From ${restaurant.name}` : 'Your cart'} />

        <Card className="divide-y divide-black/5">
          {lines.map((l) => (
            <div key={l.name} className="flex items-center justify-between gap-3 p-4">
              <span className="flex min-w-0 items-center gap-3"><DishThumb dishId={l.dishId} restaurantId={restaurantId} size="sm" /><span>{l.qty} × {l.name}</span></span>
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
              <span className="tabular-nums text-ok">−{inr(groupDisc)}</span>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">No group discount on your own cart. <Link to="/group" className="font-bold text-brand-dark">Start a group order</Link> to unlock 5% for two people, or 10% for three to four.</p>
          )}
          {sum.couponDiscount > 0 && (
            <div className="flex justify-between text-sm">
              <span>Campus code {couponResult?.ok && <Pill tone="ok">{couponResult.coupon.code}</Pill>}</span>
              <span className="tabular-nums text-ok">−{inr(sum.couponDiscount)}</span>
            </div>
          )}
          {!useGroupOrder && coupon && couponResult && !couponResult.ok && (
            <p className="text-sm text-ink-muted">{couponResult.reason} It is not applied.</p>
          )}
          <div className="flex justify-between text-sm">
            <span>Delivery fee</span>
            <span className="tabular-nums">{sum.deliveryFee === 0 ? 'Free' : inr(sum.deliveryFee)}</span>
          </div>
          <p className="text-xs text-ink-muted">Delivery is free on orders of {inr(RULES.freeDeliveryAbove)} or more, after discounts.</p>
          {sum.tip > 0 && <div className="flex justify-between text-sm"><span>Tip</span><span className="tabular-nums">{inr(sum.tip)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-lg font-black"><span>To pay</span><span className="tabular-nums">{inr(sum.total)}</span></div>
          {useGroupOrder && <p className="text-xs text-ink-muted">Split across members: about {inr(Math.round(sum.total / members))} each, before rounding.</p>}
          {notes && <p className="text-xs text-ink-muted">Notes for the rider: {notes}</p>}
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="space-y-3 border-brand/30 p-5">
          <div className="flex items-center justify-between"><h2 className="font-extrabold">Arrival commitment</h2><Pill tone="brand">{RULES.windowMinutes}-min window</Pill></div>
          <p className="text-2xl font-black tabular-nums">{clock(window.start)} – {clock(window.end)}</p>
          <p className="text-sm text-ink-muted">Arrives in this window, or a {inr(RULES.lateCreditAmount)} credit is added to your wallet automatically. No ticket needed.</p>
        </Card>
        <Card className="space-y-3 p-5">
          <p className="text-sm text-ink-muted">Pay {inr(sum.total)} to place this order. Payment is simulated in this build, so no money is taken.</p>
          <Button className="w-full" onClick={place} disabled={busy}>{busy ? 'Placing…' : `Place order · ${inr(sum.total)}`}</Button>
          {!useGroupOrder && <Button variant="ghost" className="w-full" onClick={() => clearCart()}>Clear cart</Button>}
          {!useGroupOrder && <Link to="/cart" className="block text-center text-sm font-bold text-brand-dark">Edit cart</Link>}
        </Card>
      </aside>
    </div>
  );
}
