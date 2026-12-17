import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { DISHES, RESTAURANTS, RULES } from '../data/repository';
import { useStore } from '../store';
import { PILOT_CAMPUS_IDS } from '../lib/pass';
import { useGroup } from '../lib/useGroup';
import { arrivalWindow, groupDiscount, groupDiscountRate, inr } from '../lib/logic';
import { evaluateCoupon, summarise } from '../lib/cart';
import { openRewards, rewardCoupon } from '../lib/goals';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { DishThumb } from '../components/Thumb';
import { GateBadge, GateTimeField } from '../components/GateBits';
import { RUN_WINDOW_MIN, clockIST, gateCheck, openRuns, runFromKey, untilLabel } from '../lib/gate';
import { openingRunCount, runApi } from '../lib/runApi';
import { GATE_NAME, JHUND_NAME } from '../lib/brand';
import { jhundBonus } from '../lib/jhund';
import { JhundChip } from '../components/JhundBits';
import { OffersPanel } from '../components/OffersPanel';
import { passBenefit } from '../lib/membership';
import { cheese } from '../lib/cheese';
import { AllInBadge, EkBagCard, WahiBillCard } from '../components/BillBits';
import { useBag } from '../lib/useBag';
import { orderValue } from '../lib/bag';

const clock = clockIST;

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
  const gateClose = useStore((s) => s.gateClose);
  const device = useStore((s) => s.deviceId);
  const [runKey, setRunKey] = useState<string | null>(null);   // null = deliver as soon as it is ready
  const [joined, setJoined] = useState<Record<string, number>>({});
  const runs = openRuns(now);
  const runKeys = runs.map((r) => r.key).join(',');
  const campusForRuns = useStore((s) => s.campusId);
  useEffect(() => { runApi.counts(campusForRuns, runKeys.split(',')).then(setJoined).catch(() => {}); }, [campusForRuns, runKeys]);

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
  const restaurant = RESTAURANTS.find((r) => r.id === restaurantId);
  const couponResult = useGroupOrder ? null : evaluateCoupon(coupon, subtotal, openRewards(useStore.getState().goals ?? []).map(rewardCoupon), restaurant);
  const campusId = useStore((s) => s.campusId);
  const member = useStore((s) => s.passMember);
  const pilotFree = PILOT_CAMPUS_IDS.includes(campusId);
  const pass = passBenefit(restaurant, lines, RULES.deliveryFee, !useGroupOrder);
  const { picked, lines: mart, sub: martSub } = useBag();
  const finishClub = useStore((s) => s.finishClub);
  const run = runKey ? runFromKey(runKey, now) : null;
  const runCount = (key: string) => openingRunCount(campusForRuns, key) + (joined[key] ?? 0);
  const jh = run ? jhundBonus(runCount(run.key), subtotal) : null;
  const sum = summarise(subtotal, { jhundDiscount: jh?.off ?? 0, martSubtotal: martSub, coupon: couponResult, groupDiscount: groupDisc, passDiscount: member ? pass.itemDiscount : 0, tip: useGroupOrder ? 0 : tip, passFreeDelivery: pilotFree || (member && pass.freeDelivery) });
  const eta = run ? Math.max(1, Math.ceil((run.dropStart - now) / 60_000)) : restaurant?.etaMinutes ?? 30;
  const windowMin = run ? RUN_WINDOW_MIN : RULES.windowMinutes;
  const window = run ? { start: run.dropStart, end: run.dropEnd } : arrivalWindow(now, eta, windowMin);
  const gate = gateCheck(window.start, window.end, gateClose);
  const asapGate = gateCheck(arrivalWindow(now, restaurant?.etaMinutes ?? 30, RULES.windowMinutes).start, arrivalWindow(now, restaurant?.etaMinutes ?? 30, RULES.windowMinutes).end, gateClose);
  const safeRun = runs.find((r) => gateCheck(r.dropStart, r.dropEnd, gateClose).state === 'safe');
  const notes = [useGroupOrder ? '' : instructions.trim(), !useGroupOrder && cutlery ? 'Cutlery requested.' : ''].filter(Boolean).join(' ');

  if (!useGroupOrder && new Set(Object.values(cart).map((l) => l.restaurantId)).size > 1) return <Navigate to="/cart" replace />;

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
    if (run) runApi.join(device, campusForRuns, run.key).catch(() => {});
    const id = placeOrder({
      etaMinutes: eta,
      windowMinutes: windowMin,
      gateClose,
      run: run ? { key: run.key, label: run.label, emoji: run.emoji } : null,
      total: sum.total,
      discount: sum.couponDiscount + sum.groupDiscount + sum.passDiscount + sum.jhundDiscount,
      deliveryFee: sum.deliveryFee,
      restaurantName: restaurant?.name ?? 'Campus order',
      restaurantId: restaurant?.id,
      items: [...lines, ...mart.map((m) => ({ name: `Instamart: ${m.name} (${m.unit})`, qty: m.qty, price: m.price }))],
      bag: mart.length > 0 ? { martTotal: sum.martSubtotal, units: mart.reduce((a, m) => a + m.qty, 0), feeSaved: sum.martFeeSaved, orders: picked.map((o) => o.id) } : null,
      tip: sum.tip,
      couponCode: couponResult?.ok ? couponResult.coupon.code : null,
      notes,
    });
    if (picked.length > 0) finishClub(picked.map((o) => o.id));
    navigate(`/track/${id}`);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-6">
        <SectionTitle title="Checkout" sub={useGroupOrder ? `Group order from ${restaurant?.name} · ${members} ${members === 1 ? 'person' : 'people'}` : restaurant ? `From ${restaurant.name}` : 'Your cart'} />

        <Card className="divide-y divide-black/5">
          {lines.map((l) => (
            <div key={l.name} className="flex items-center justify-between gap-3 p-4">
              <span className="flex min-w-0 items-center gap-3"><DishThumb dishId={l.dishId} restaurantId={restaurantId} size="sm" /><span className="min-w-0"><span className="block">{l.qty} × {l.name}</span>{restaurant && !run && <span className="block text-xs font-bold text-brand-dark">⏱ Arrives in ~{restaurant.etaMinutes} min</span>}{run && <span className="block text-xs font-bold text-brand-dark">⏱ {run.label} Gate Run, at your gate {clockIST(run.dropStart)}</span>}</span></span>
              <span className="tabular-nums">{inr(l.price * l.qty)}</span>
            </div>
          ))}
          {picked.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-3 bg-violet-50/60 p-4">
              <span className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-xl" aria-hidden="true">🛍️</span><span>Instamart: {o.title} <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-extrabold text-violet-700">#{o.id} · Ek Bag</span></span></span>
              <span className="tabular-nums">{inr(orderValue(o))}</span>
            </div>
          ))}
        </Card>

        <EkBagCard summary={sum} />

        <Card className="space-y-2 p-5">
          <h2 className="font-extrabold">Every discount, shown</h2>
          <div className="flex justify-between text-sm"><span>Items total</span><span className="tabular-nums">{inr(subtotal)}</span></div>
          {sum.martSubtotal > 0 && <div className="flex justify-between text-sm"><span>🛍️ Instamart items (Ek Bag)</span><span className="tabular-nums">{inr(sum.martSubtotal)}</span></div>}
          {useGroupOrder ? (
            <div className="flex justify-between text-sm">
              <span>Group discount ({Math.round(groupDiscountRate(members) * 100)}% for {members} {members === 1 ? 'person' : 'people'}, capped at {inr(150)})</span>
              <span className="tabular-nums text-ok">−{inr(groupDisc)}</span>
            </div>
          ) : (
            <p className="text-sm text-ink-muted">No group discount on your own cart. <Link to="/group" className="font-bold text-brand-dark">Start a group order</Link> to unlock 5% for two people, or 10% for three to four.</p>
          )}
          {sum.passDiscount > 0 && <div className="flex justify-between text-sm"><span>Campus Pass ({'5'}% off covered dishes)</span><span className="tabular-nums text-ok">−{inr(sum.passDiscount)}</span></div>}
          {sum.jhundDiscount > 0 && <div className="flex justify-between text-sm"><span>🎁 {JHUND_NAME} ({run?.label} {GATE_NAME})</span><span className="tabular-nums text-ok">−{inr(sum.jhundDiscount)}</span></div>}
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
          {sum.martFeeSaved > 0 && <div className="flex justify-between text-sm font-bold text-violet-700"><span>Ek Bag saved you on delivery</span><span className="tabular-nums">{inr(sum.martFeeSaved)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-lg font-black"><span>To pay</span><span className="tabular-nums">{inr(sum.total)}</span></div>
          <AllInBadge />
          {useGroupOrder && <p className="text-xs text-ink-muted">Split across members: about {inr(Math.round(sum.total / members))} each, before rounding.</p>}
          {notes && <p className="text-xs text-ink-muted">Notes for the rider: {notes}</p>}
        </Card>

        <OffersPanel restaurant={restaurant} lines={lines} deliveryFee={RULES.deliveryFee} solo={!useGroupOrder} appliedCode={couponResult?.ok ? couponResult.coupon.code : null} />

        <Card className="space-y-4 p-5">
          <div>
            <h2 className="font-extrabold">When should it reach your gate?</h2>
            <p className="text-sm text-ink-muted">Ride a {GATE_NAME} and your order goes out with the others for that meal in one rider trip. Every option is checked against your gate closing time.</p>
          </div>
          <GateTimeField />
          {(asapGate.state === 'tight' || asapGate.state === 'closed') && safeRun && runKey === null && (
            <button type="button" onClick={() => setRunKey(safeRun.key)} className="w-full rounded-2xl border border-brand/40 bg-brand-soft px-4 py-3 text-left text-sm font-bold">
              Delivering now may miss your gate. Switch to the {safeRun.label} {GATE_NAME}{safeRun.today ? '' : ' tomorrow'} at {clockIST(safeRun.dropStart)}? It is safe for your gate.
            </button>
          )}
          <div role="radiogroup" aria-label="Delivery time" className="grid gap-2 sm:grid-cols-2">
            <button type="button" role="radio" aria-checked={runKey === null} onClick={() => setRunKey(null)} className={`rounded-2xl border-2 p-3 text-left transition ${runKey === null ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white hover:border-brand/60'}`}>
              <p className="font-extrabold">⚡ As soon as it is ready</p>
              <p className="text-sm text-ink-muted">Around {clockIST(arrivalWindow(now, restaurant?.etaMinutes ?? 30, RULES.windowMinutes).start)}</p>
              <p className="mt-1"><span className="inline-block rounded-full bg-black/5 px-2 py-0.5 text-[11px] font-extrabold text-ink-muted">Pick a window to save up to ₹30</span></p>
              <p className="mt-1 text-xs font-bold">{asapGate.state === 'unset' ? 'Add your gate time to check' : asapGate.state === 'safe' ? '✅ Safe for your gate' : asapGate.state === 'tight' ? '⚠️ Tight for your gate' : '⛔ Gate will be closed'}</p>
            </button>
            {runs.map((r) => {
              const g = gateCheck(r.dropStart, r.dropEnd, gateClose);
              const n = openingRunCount(campusForRuns, r.key) + (joined[r.key] ?? 0);
              const on = runKey === r.key;
              return (
                <button key={r.key} type="button" role="radio" aria-checked={on} disabled={g.state === 'closed'} onClick={() => setRunKey(r.key)} className={`rounded-2xl border-2 p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${on ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white hover:border-brand/60'}`}>
                  <p className="font-extrabold">{r.emoji} {r.label} {GATE_NAME}{r.today ? '' : ' · tomorrow'}</p>
                  <p className="text-sm text-ink-muted">At your gate {clockIST(r.dropStart)}–{clockIST(r.dropEnd)} · order within {untilLabel(r.cutoffAt, now)}</p>
                  <p className="mt-1"><JhundChip orders={n} subtotal={subtotal} /></p>
                  <p className="mt-1 text-xs font-bold">{g.state === 'unset' ? `${n} orders on this run` : g.state === 'safe' ? `✅ Safe · ${n} orders on this run` : g.state === 'tight' ? `⚠️ Tight · ${n} orders on this run` : '⛔ Gate closed by then'}</p>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-ink-muted">Order counts on a run start from an illustrative number and grow as students join.</p>
        </Card>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="space-y-3 border-brand/30 p-5">
          <div className="flex items-center justify-between"><h2 className="font-extrabold">Arrival commitment</h2><Pill tone="brand">{windowMin}-min window</Pill></div>
          <p className="text-2xl font-black tabular-nums">{clock(window.start)} – {clock(window.end)}</p>
          <p className="text-sm text-ink-muted">Arrives in this window, or a {inr(RULES.lateCreditAmount)} credit is added to your wallet automatically. No ticket needed.</p>
          <GateBadge check={gate} />
        </Card>
        <WahiBillCard summary={sum} foodAfterDiscounts={Math.max(0, subtotal - sum.couponDiscount - sum.groupDiscount - sum.passDiscount - sum.jhundDiscount)} mart={mart} />
        <Card className="space-y-3 p-5">
          <p className="text-sm font-bold text-brand-dark">{cheese('checkout', Math.floor(now / 20000))}</p>
          <p className="text-sm text-ink-muted">Pay {inr(sum.total)} to place this order. Payment is simulated in this build, so no money is taken.</p>
          <Button className="w-full" onClick={place} disabled={busy || gate.state === 'closed'}>{busy ? 'Placing…' : `Place order · ${inr(sum.total)}`}</Button>
          {gate.state === 'closed' && <p role="alert" className="text-sm font-bold text-late">Your gate will be closed. Choose a later {GATE_NAME} or an earlier time above.</p>}
          {!useGroupOrder && <Button variant="ghost" className="w-full" onClick={() => clearCart()}>Clear cart</Button>}
          {!useGroupOrder && <Link to="/cart" className="block text-center text-sm font-bold text-brand-dark">Edit cart</Link>}
        </Card>
      </aside>
    </div>
  );
}
