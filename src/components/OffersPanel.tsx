import { Link } from 'react-router-dom';
import type { Restaurant } from '../data/types';
import { useStore } from '../store';
import { COUPONS, couponEligibility, type Coupon } from '../lib/cart';
import { PASS_NAME, PASS_RULES, passBenefit, type PassLine } from '../lib/membership';
import { inr } from '../lib/logic';
import { Button, Card } from './ui';

/**
 * Says plainly which codes work at this restaurant, which do not and why, and what Campus Pass does for this basket.
 * Used on the menu (no basket yet), in the cart and at checkout.
 */
export function OffersPanel({
  restaurant, lines = [], deliveryFee = 25, solo = true, appliedCode, onApply, extra = [],
}: {
  restaurant: Restaurant | undefined;
  lines?: PassLine[];
  deliveryFee?: number;
  solo?: boolean;
  appliedCode?: string | null;
  onApply?: (code: string) => void;
  extra?: Coupon[];
}) {
  const member = useStore((s) => s.passMember);
  const setMember = useStore((s) => s.setPassMember);
  const subtotal = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const hasBasket = lines.length > 0;
  const pass = passBenefit(restaurant, lines, deliveryFee, solo);

  return (
    <Card className="space-y-4 p-5" aria-label="Offers and membership">
      <div>
        <h2 className="font-extrabold">Offers {restaurant ? `at ${restaurant.name}` : 'for this order'}</h2>
        <p className="text-sm text-ink-muted">What works here and what does not, before you try it.</p>
      </div>

      <ul className="space-y-2">
        {[...COUPONS, ...extra].map((c) => {
          const fit = couponEligibility(c, restaurant);
          const short = fit.eligible && hasBasket && subtotal < c.minSubtotal;
          const state = !fit.eligible ? 'no' : short ? 'short' : 'ok';
          const applied = appliedCode?.toUpperCase() === c.code;
          return (
            <li key={c.code} className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 ${state === 'ok' ? 'border-green-200 bg-green-50/60' : state === 'short' ? 'border-amber-200 bg-amber-50/60' : 'border-red-200 bg-red-50/60'}`}>
              <span className="text-xl" aria-hidden="true">{state === 'ok' ? '✅' : state === 'short' ? '⏳' : '🚫'}</span>
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-extrabold">{c.code} <span className="font-normal text-ink-muted">· {c.label}</span></p>
                <p className="text-sm">{state === 'no' ? <><b>Not valid here.</b> {fit.reason}</> : state === 'short' ? <>Works here. Add {inr(c.minSubtotal - subtotal)} more to use it.</> : <>{fit.reason} {c.scope?.rule ? `Rule: ${c.scope.rule}` : ''}</>}</p>
              </div>
              {onApply && state === 'ok' && (applied ? <span className="rounded-full bg-green-600 px-3 py-1 text-xs font-extrabold text-white">Applied</span> : <Button variant="outline" onClick={() => onApply(c.code)}>Apply</Button>)}
            </li>
          );
        })}
      </ul>

      <div className={`rounded-2xl border p-4 ${member ? 'border-brand/40 bg-brand-soft/60' : 'border-black/10 bg-black/[0.03]'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-extrabold">🎟️ {PASS_NAME}{member ? ' · you are a member' : ''}</p>
          <Link to="/campus-pass" className="text-sm font-bold text-brand-dark underline">Every rule</Link>
        </div>
        {!pass.covered ? (
          <p className="mt-1 text-sm"><b>Not covered here.</b> {pass.coverReason}</p>
        ) : (
          <ul className="mt-2 space-y-1 text-sm">
            <li>🛵 {pass.deliveryNote}</li>
            <li>💸 {PASS_RULES.itemPct}% off covered dishes, up to {inr(PASS_RULES.itemCap)} an order{hasBasket && solo ? <>. <b>{member ? 'You save' : 'You would save'} {inr(pass.itemDiscount)} on this basket.</b></> : '.'}{!solo ? ' Group orders use the group discount instead.' : ''}</li>
            {pass.left.length > 0 && (
              <li className="text-ink-muted">Left out of the item discount: {pass.left.map((x) => `${x.line.name} (${inr(x.line.price)})`).join(', ')}. Dishes under {inr(PASS_RULES.minDishPrice)} are add-ons.</li>
            )}
          </ul>
        )}
        {!member && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Button onClick={() => setMember(true)}>Join {PASS_NAME}, free in the pilot</Button>
            {hasBasket && pass.worth > 0 && <span className="text-sm font-bold">Worth {inr(pass.worth)} on this basket</span>}
          </div>
        )}
        {member && hasBasket && pass.worth > 0 && <p className="mt-2 text-sm font-extrabold text-green-800">Your pass is saving {inr(pass.worth)} on this order.</p>}
      </div>
    </Card>
  );
}
