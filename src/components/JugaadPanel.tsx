import { useState } from 'react';
import {
  DEAL_FEATURE_NAME, DEAL_FEATURE_TAGLINE, DEFAULT_DEALS, PRESETS, applyPreset, type Deal, type DealSettings,
} from '../lib/deals';
import { inr } from '../lib/logic';

function Range({ label, unit, lo, hi, min, max, step, onChange, fmt }: {
  label: string; unit: string; lo: number; hi: number; min: number; max: number; step: number;
  onChange: (lo: number, hi: number) => void; fmt?: (n: number) => string;
}) {
  const f = fmt ?? ((n: number) => `${n}${unit}`);
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-bold">{label}: <span className="text-brand-dark">{f(lo)} to {f(hi)}</span></legend>
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs text-ink-muted">Min
          <input type="range" aria-label={`${label} minimum`} className="mt-1 h-8 w-full accent-brand" min={min} max={max} step={step} value={lo}
            onChange={(e) => onChange(Math.min(Number(e.target.value), hi), hi)} />
        </label>
        <label className="text-xs text-ink-muted">Max
          <input type="range" aria-label={`${label} maximum`} className="mt-1 h-8 w-full accent-brand" min={min} max={max} step={step} value={hi}
            onChange={(e) => onChange(lo, Math.max(Number(e.target.value), lo))} />
        </label>
      </div>
    </fieldset>
  );
}

function Weight({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="block text-sm font-bold">{label}: <span className="text-brand-dark">{value}</span>
      <input type="range" aria-label={`${label} importance`} className="mt-1 h-8 w-full accent-brand" min={0} max={100} step={5} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export default function JugaadPanel({ s, set, matchedCount, hasPick }: { s: DealSettings; set: (d: Partial<DealSettings>) => void; matchedCount: number; hasPick: boolean }) {
  const [open, setOpen] = useState(false);
  const custom = (d: Partial<DealSettings>) => set({ ...d, preset: 'custom' });
  return (
    <section aria-label={DEAL_FEATURE_NAME} className="overflow-hidden rounded-2xl border border-brand/30 bg-gradient-to-r from-brand-soft to-white p-4 shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><span aria-hidden="true">⚡</span>{DEAL_FEATURE_NAME}<span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-extrabold uppercase text-white">Built in</span></h2>
          <p className="text-sm text-ink-muted">{DEAL_FEATURE_TAGLINE} We work out the best coupon, today's offer and the rating for each restaurant, and put the winner on top.</p>
        </div>
        <button type="button" role="switch" aria-checked={s.on} onClick={() => set({ on: !s.on })}
          className={`min-h-[44px] rounded-full px-5 font-extrabold ${s.on ? 'bg-brand text-white' : 'border border-brand bg-white text-brand-dark'}`}>
          {s.on ? `${DEAL_FEATURE_NAME} is on` : `Turn on ${DEAL_FEATURE_NAME}`}
        </button>
      </div>

      {s.on && (
        <div className="mt-4 space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="What matters most">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" aria-pressed={s.preset === p.id} onClick={() => set(applyPreset(s, p.id))} title={p.hint}
                className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${s.preset === p.id ? 'border-brand bg-brand text-white' : 'border-black/10 bg-white hover:border-brand'}`}>
                {p.label}
              </button>
            ))}
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-sm font-bold hover:border-brand">
              {open ? 'Hide my settings' : 'Customise'}
            </button>
          </div>
          <p className="text-sm text-ink-muted" aria-live="polite">
            {matchedCount === 0 ? 'No restaurant fits these ranges. Widen them in Customise.' : hasPick ? `Showing ${matchedCount} restaurants that fit your ranges.` : ''}
          </p>

          {open && (
            <div className="grid gap-5 rounded-xl bg-white p-4 md:grid-cols-2">
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Your ranges</p>
                <Range label="Rating" unit="★" lo={s.ratingMin} hi={s.ratingMax} min={0} max={5} step={0.1} fmt={(n) => `${n.toFixed(1)}★`} onChange={(a, b) => custom({ ratingMin: a, ratingMax: b })} />
                <Range label="Coupon saving" unit="" lo={s.couponMin} hi={s.couponMax} min={0} max={300} step={10} fmt={inr} onChange={(a, b) => custom({ couponMin: a, couponMax: b })} />
                <Range label="Total discount" unit="%" lo={s.discountMin} hi={s.discountMax} min={0} max={60} step={1} onChange={(a, b) => custom({ discountMin: a, discountMax: b })} />
              </div>
              <div className="space-y-4">
                <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">How much each thing counts</p>
                <Weight label="Low price" value={s.wPrice} onChange={(n) => custom({ wPrice: n })} />
                <Weight label="High rating" value={s.wRating} onChange={(n) => custom({ wRating: n })} />
                <Weight label="Big savings" value={s.wSaving} onChange={(n) => custom({ wSaving: n })} />
                <label className="block text-sm font-bold">Order size to compare: <span className="text-brand-dark">{s.basket ? inr(s.basket) : 'typical for each place'}</span>
                  <input type="range" aria-label="Order size" className="mt-1 h-8 w-full accent-brand" min={0} max={1000} step={50} value={s.basket} onChange={(e) => custom({ basket: Number(e.target.value) })} />
                </label>
                <label className="block text-sm font-bold">Friends ordering together: <span className="text-brand-dark">{s.friends}</span>
                  <input type="range" aria-label="Friends ordering" className="mt-1 h-8 w-full accent-brand" min={1} max={6} step={1} value={s.friends} onChange={(e) => custom({ friends: Number(e.target.value) })} />
                </label>
                <button type="button" onClick={() => set({ ...DEFAULT_DEALS, on: true })} className="min-h-[44px] rounded-full px-4 text-sm font-bold text-brand-dark underline">Reset my settings</button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export function DealChips({ deal }: { deal: Deal }) {
  return (
    <div className="flex flex-wrap gap-1.5" aria-label={`${DEAL_FEATURE_NAME} summary`}>
      {deal.totalSaving > 0 && <span className="rounded-full bg-ok/10 px-2 py-0.5 text-xs font-extrabold text-ok">Save {inr(deal.totalSaving)}</span>}
      {deal.couponCode && deal.couponSaving > 0 && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand-dark">{deal.couponCode}</span>}
      <span className="rounded-full bg-black/5 px-2 py-0.5 text-xs font-bold">Pay about {inr(deal.payable)}</span>
    </div>
  );
}
