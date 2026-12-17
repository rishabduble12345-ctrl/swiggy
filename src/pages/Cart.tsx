import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { TOGETHER_NAME, TOGETHER_TAGLINE } from '../lib/brand';
import { itemTimeLabel } from '../lib/saath';
import { mixedBreakdown, placeAllOrders } from '../lib/voice/order';
import SaathCard from '../components/SaathCard';
import { getRestaurant, RULES } from '../data/repository';
import { useStore } from '../store';
import { PILOT_CAMPUS_IDS } from '../lib/pass';
import { rewardCoupon, openRewards } from '../lib/goals';
import { COUPONS, evaluateCoupon, freeDeliveryNote, summarise, TIP_OPTIONS } from '../lib/cart';
import { inr } from '../lib/logic';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { DishThumb } from '../components/Thumb';
import { OffersPanel } from '../components/OffersPanel';
import { passBenefit } from '../lib/membership';
import { cheese } from '../lib/cheese';
import { GATE_NAME, JHUND_NAME } from '../lib/brand';
import { JHUND_MAX, JHUND_MIN_SUBTOTAL } from '../lib/jhund';
import { AllInBadge, EkBagCard, WahiBillCard } from '../components/BillBits';
import { useBag } from '../lib/useBag';
import { orderValue } from '../lib/bag';

export default function Cart() {
  const cart = useStore((s) => s.cart);
  const coupon = useStore((s) => s.coupon);
  const tip = useStore((s) => s.tip);
  const cutlery = useStore((s) => s.cutlery);
  const instructions = useStore((s) => s.instructions);
  const setQty = useStore((s) => s.setQty);
  const applyCoupon = useStore((s) => s.applyCoupon);
  const setTip = useStore((s) => s.setTip);
  const setCutlery = useStore((s) => s.setCutlery);
  const setInstructions = useStore((s) => s.setInstructions);
  const clearCart = useStore((s) => s.clearCart);
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const lines = Object.values(cart);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const goals = useStore((s) => s.goals ?? []);
  const personal = openRewards(goals).map(rewardCoupon);
  const campusId = useStore((s) => s.campusId);
  const member = useStore((s) => s.passMember);
  const pilotFree = PILOT_CAMPUS_IDS.includes(campusId);
  const restaurantId = lines.find((l) => l.restaurantId)?.restaurantId;
  const restaurant = restaurantId ? getRestaurant(restaurantId) : undefined;
  const couponResult = evaluateCoupon(coupon, subtotal, personal, restaurant);
  const pass = passBenefit(restaurant, lines, RULES.deliveryFee);
  const { picked, lines: mart, sub: martSub } = useBag();
  const summary = summarise(subtotal, { coupon: couponResult, tip, passFreeDelivery: pilotFree || (member && pass.freeDelivery), passDiscount: member ? pass.itemDiscount : 0, martSubtotal: martSub });

  if (lines.length === 0) {
    return (
      <Card className="mx-auto max-w-md p-8 text-center">
        <h1 className="text-xl font-black">Your cart is empty</h1>
        <p className="mt-2 text-ink-muted">Add dishes from any restaurants. They all go in one cart.</p>
        <Link to="/discover" className="mt-4 inline-block"><Button>Browse restaurants</Button></Link>
      </Card>
    );
  }

  if (new Set(lines.map((l) => l.restaurantId)).size > 1) return <MixedCart />;

  const apply = () => {
    const c = code.trim().toUpperCase();
    if (!c) return;
    const result = evaluateCoupon(c, subtotal, personal, restaurant);
    if (result && !result.ok) { setError(result.reason); return; }
    applyCoupon(c);
    setCode('');
    setError('');
  };

  const afterDiscounts = Math.max(0, subtotal - summary.couponDiscount - summary.passDiscount);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-6">
        <div>
          <SectionTitle title="Your cart" page sub="Everything you add lives in one cart." />
          {restaurant && (
            <p className="-mt-2 text-sm">From <Link className="font-bold text-brand-dark" to={`/restaurant/${restaurant.id}`}>{restaurant.name}</Link></p>
          )}
        </div>

        <Card className="divide-y divide-black/5">
          {lines.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="flex min-w-0 basis-full items-center gap-3 sm:basis-0 sm:flex-1">
                <DishThumb dishId={l.dishId} restaurantId={l.restaurantId} />
                <div className="min-w-0">
                  <p className="font-bold">{l.name}</p>
                  {l.optionText && <p className="text-sm text-ink-muted">{l.optionText}</p>}
                  <p className="text-sm tabular-nums text-ink-muted">{inr(l.price)} each</p>
                  {restaurant && <p className="text-xs font-bold text-brand-dark">⏱ Arrives in ~{restaurant.etaMinutes} min</p>}
                </div>
              </div>
              <div className="flex items-center rounded-xl border-2 border-brand" role="group" aria-label={`Quantity of ${l.name}`}>
                <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => setQty(l.id, l.qty - 1)} aria-label={`Remove one ${l.name}`}>−</button>
                <span className="w-8 text-center font-extrabold tabular-nums" aria-live="polite">{l.qty}</span>
                <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => setQty(l.id, l.qty + 1)} aria-label={`Add one ${l.name}`}>+</button>
              </div>
              <p className="w-20 text-right font-bold tabular-nums">{inr(l.price * l.qty)}</p>
              <button type="button" onClick={() => setQty(l.id, 0)} className="min-h-[44px] text-sm font-bold text-late underline">Remove</button>
            </div>
          ))}
          {picked.map((o) => (
            <div key={o.id} className="flex items-center justify-between gap-3 bg-violet-50/70 p-4">
              <span className="flex min-w-0 items-center gap-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white text-2xl" aria-hidden="true">🛍️</span><span className="min-w-0"><span className="block font-bold">Instamart: {o.title}</span><span className="text-xs font-bold text-violet-700">Order #{o.id} · clubbed with Ek Bag</span></span></span>
              <span className="font-bold tabular-nums">{inr(orderValue(o))}</span>
            </div>
          ))}
        </Card>

        <EkBagCard summary={summary} />

        <OffersPanel restaurant={restaurant} lines={lines} deliveryFee={RULES.deliveryFee} appliedCode={coupon} extra={personal} onApply={(c) => { applyCoupon(c); setError(''); }} />


        <Card className="space-y-3 p-5">
          <h2 className="font-extrabold">Campus codes</h2>
          <div className="flex flex-wrap gap-2">
            <label className="min-w-[180px] flex-1">
              <span className="sr-only">Campus code</span>
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }}
                placeholder="Enter a code"
                autoCapitalize="characters"
                className="min-h-[44px] w-full rounded-xl border border-black/10 px-3 text-base uppercase outline-none focus:border-brand"
              />
            </label>
            <Button variant="outline" onClick={apply}>Apply</Button>
          </div>
          {error && <p className="text-sm font-bold text-late" role="alert">{error}</p>}
          {coupon && couponResult?.ok && (
            <p className="flex flex-wrap items-center gap-2 text-sm">
              <Pill tone="ok">{couponResult.coupon.code} applied</Pill>
              <span className="text-ink-muted">{couponResult.coupon.label}</span>
              <button type="button" onClick={() => applyCoupon(null)} className="font-bold text-brand-dark underline">Remove</button>
            </p>
          )}
          {coupon && couponResult && !couponResult.ok && (
            <p className="text-sm text-ink-muted">{couponResult.reason} The code is not applied.</p>
          )}
          {personal.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-bold text-ink-muted">Your Aura rewards</p>
              <div className="flex flex-wrap gap-2">{personal.map((c) => (
                <button key={c.code} type="button" onClick={() => { applyCoupon(c.code); setError(''); }} className="min-h-[40px] rounded-full border border-brand bg-brand-soft px-3 text-sm font-bold text-brand-dark">🏆 {c.code} · ₹{c.value} off</button>
              ))}</div>
            </div>
          )}
          <p className="text-xs text-ink-muted">Try: {COUPONS.map((c) => c.code).join(', ')}. One code at a time.</p>
        </Card>

        <Card className="space-y-4 p-5">
          <div>
            <p className="mb-2 font-extrabold">Tip for the delivery partner</p>
            <div className="flex flex-wrap gap-2">
              {TIP_OPTIONS.map((t) => (
                <button key={t} type="button" aria-pressed={tip === t} onClick={() => setTip(t)} className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${tip === t ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white'}`}>
                  {t === 0 ? 'No tip' : inr(t)}
                </button>
              ))}
            </div>
          </div>
          <label className="flex min-h-[44px] items-center gap-3 font-bold">
            <input type="checkbox" checked={cutlery} onChange={(e) => setCutlery(e.target.checked)} className="h-5 w-5 accent-brand" />
            Add cutlery
          </label>
          <label className="block">
            <span className="mb-1 block font-extrabold">Delivery instructions <span className="font-normal text-ink-muted">({instructions.length}/140)</span></span>
            <textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              maxLength={140}
              rows={2}
              placeholder="Gate, hostel floor, or a landmark"
              className="w-full rounded-xl border border-black/10 p-3 text-base outline-none focus:border-brand"
            />
          </label>
        </Card>
        {restaurantId && <SaathCard restaurantId={restaurantId} />}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-28 lg:h-fit">
        <Card className="space-y-2 p-5">
          <h2 className="font-extrabold">Savings and total</h2>
          <div className="flex justify-between text-sm"><span>Items total</span><span className="tabular-nums">{inr(subtotal)}</span></div>
          {summary.martSubtotal > 0 && <div className="flex justify-between text-sm"><span>🛍️ Instamart items (Ek Bag)</span><span className="tabular-nums">{inr(summary.martSubtotal)}</span></div>}
          {summary.couponDiscount > 0 && (
            <div className="flex justify-between text-sm text-ok"><span>{couponResult?.ok && couponResult.coupon.code}</span><span className="tabular-nums">−{inr(summary.couponDiscount)}</span></div>
          )}
          {summary.passDiscount > 0 && <div className="flex justify-between text-sm text-ok"><span>Campus Pass</span><span className="tabular-nums">−{inr(summary.passDiscount)}</span></div>}
          <div className="flex justify-between text-sm">
            <span>Delivery fee{member && pass.freeDelivery && !pilotFree ? ' (Campus Pass)' : ''}</span>
            <span className="tabular-nums">{summary.deliveryFee === 0 ? 'Free' : inr(summary.deliveryFee)}</span>
          </div>
          <p className="text-xs text-ink-muted">{pilotFree ? 'Free delivery with Campus Pass on pilot campuses.' : `${freeDeliveryNote(afterDiscounts)} Free delivery from ${inr(RULES.freeDeliveryAbove)}.`}</p>
          {summary.tip > 0 && <div className="flex justify-between text-sm"><span>Tip</span><span className="tabular-nums">{inr(summary.tip)}</span></div>}
          <div className="mt-2 flex justify-between border-t border-black/10 pt-3 text-lg font-black"><span>To pay</span><span className="tabular-nums">{inr(summary.total)}</span></div>
          <AllInBadge className="mt-2" />
          <p className="pt-2 text-xs font-bold text-brand-dark">{cheese('cart', Math.floor(Date.now() / 20000))}</p>
          <p className="pt-2 text-xs text-ink-muted">Want a group discount? Start a group order from the Group page. Group discounts and campus codes do not stack.</p>
        </Card>
        <Link to="/checkout" className="group block rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 transition hover:-translate-y-0.5 hover:shadow-card">
          <p className="font-extrabold">🎁 {JHUND_NAME}: up to {inr(JHUND_MAX)} off</p>
          <p className="text-sm text-ink-muted">Pick a {GATE_NAME} window at checkout. The fuller the run, the bigger the discount. Needs {inr(JHUND_MIN_SUBTOTAL)} of food. <span className="font-extrabold text-orange-700">Choose a window →</span></p>
        </Link>
        <WahiBillCard summary={summary} foodAfterDiscounts={Math.max(0, subtotal - summary.couponDiscount - summary.passDiscount)} mart={mart} />
        <Card className="space-y-3 p-5">
          <Link to="/checkout"><Button className="w-full">Continue to checkout</Button></Link>
          <Button variant="ghost" className="w-full" onClick={() => clearCart()}>Empty cart</Button>
        </Card>
      </aside>
    </div>
  );
}

/** A cart with dishes from several restaurants (built by voice). One cart, one confirmation, one delivery per restaurant. */
function MixedCart() {
  const cart = useStore((s) => s.cart);
  const setQty = useStore((s) => s.setQty);
  const clearCart = useStore((s) => s.clearCart);
  const setTogether = useStore((s) => s.setTogether);
  useStore((s) => s.together);
  const navigate = useNavigate();
  const b = mixedBreakdown();
  const plan = b.plan;
  void cart;
  const place = () => { const ids = placeAllOrders('Ordered from one cart.'); if (ids.length) navigate('/orders'); };
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
      <div className="min-w-0 space-y-4">
        <SectionTitle title="Your cart" page sub={`One cart, ${b.parts.length} restaurants. Each restaurant is delivered on its own.`} />
        {plan.offer && (
          <Card className={`space-y-2 border-2 p-4 transition ${b.together ? 'border-emerald-300 bg-emerald-50/60' : 'border-black/10'}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-display text-lg font-black"><span aria-hidden="true">🤝</span>{TOGETHER_NAME}</p>
                <p className="text-sm text-ink-muted">{TOGETHER_TAGLINE}</p>
              </div>
              <button type="button" role="switch" aria-checked={b.together} aria-label={`${TOGETHER_NAME}: deliver everything together`} onClick={() => setTogether(!b.together)}
                className={`relative h-8 w-14 shrink-0 rounded-full transition ${b.together ? 'bg-emerald-500' : 'bg-black/20'}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${b.together ? 'left-7' : 'left-1'}`} />
              </button>
            </div>
            <ul className="space-y-1 text-sm">
              {plan.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{i.name}</span><span className="shrink-0 font-bold tabular-nums">{b.together ? `~${i.arriveIn} min` : `~${i.eta} min`}</span></li>
              ))}
            </ul>
            <p className="text-xs font-bold text-ink-muted">{b.together
              ? `Everything arrives together in about ${plan.arriveIn} min. ${plan.items.filter((i) => i.holdMin > 0).map((i) => `${i.name} starts ${i.holdMin} min later`).join(', ')}, so nothing sits and gets cold.`
              : `Off: the nearer order arrives about ${plan.gap} min before the other.`}</p>
          </Card>
        )}
        {b.parts.map((p) => (
          <Card key={p.id ?? 'x'} className="divide-y divide-black/5">
            <p className="flex items-center justify-between bg-brand-soft/40 px-4 py-3 font-extrabold">{p.id ? <Link to={`/restaurant/${p.id}`} className="text-brand-dark">{p.name}</Link> : p.name}<span className="tabular-nums">{inr(p.subtotal)}</span></p>
            {p.lines.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center gap-3 p-4">
                <p className="min-w-0 flex-1 font-bold">{l.name}<span className="block text-sm font-normal text-ink-muted">{inr(l.price)} each</span><span className="block text-xs font-bold text-brand-dark">⏱ {itemTimeLabel(p.eta, plan, p.id ?? '')}</span></p>
                <div className="flex items-center rounded-xl border-2 border-brand" role="group" aria-label={`Quantity of ${l.name}`}>
                  <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => setQty(l.id, l.qty - 1)} aria-label={`Remove one ${l.name}`}>−</button>
                  <span className="w-8 text-center font-extrabold tabular-nums">{l.qty}</span>
                  <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => setQty(l.id, l.qty + 1)} aria-label={`Add one ${l.name}`}>+</button>
                </div>
                <p className="w-20 text-right font-bold tabular-nums">{inr(l.price * l.qty)}</p>
              </div>
            ))}
          </Card>
        ))}
        <button type="button" onClick={clearCart} className="min-h-[44px] text-sm font-bold text-late underline">Empty the cart</button>
      </div>
      <aside className="space-y-3 self-start lg:sticky lg:top-24">
        <Card className="space-y-2 p-5">
          <p className="font-extrabold">Bill, all taxes in</p>
          {b.parts.map((p) => <div key={p.id ?? 'x'} className="flex justify-between text-sm"><span>{p.name}{p.deliveryFee ? ` (delivery ${inr(p.deliveryFee)})` : ' (free delivery)'}</span><span className="tabular-nums">{inr(p.total)}</span></div>)}
          <p className="flex justify-between border-t border-black/10 pt-2 text-lg font-black"><span>To pay</span><span className="tabular-nums">{inr(b.total)}</span></p>
          <Button className="w-full" onClick={place}>Place {b.parts.length} orders</Button>
          <p className="text-xs text-ink-muted">Payment is simulated. Codes, Campus Pass and Gate Runs are set in voice mode or by ordering one restaurant at a time.</p>
        </Card>
      </aside>
    </div>
  );
}
