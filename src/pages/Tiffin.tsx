import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useStore, type TiffinSub } from '../store';
import { TIFFIN_NAME } from '../lib/brand';
import { MEAL_EMOJI, MEAL_LABEL, findPlan, kitchensFor, type MealType } from '../data/tiffin';
import { getCampus } from '../data/repository';
import { MONTHLY_DISCOUNT_PCT, SKIP_NOTICE_HOURS, addDays, skipCredit, slotLabel, todayIST, upcoming } from '../lib/tiffin';
import { inr } from '../lib/logic';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { useToast } from '../components/Toast';

const dayLabel = (key: string) => new Date(`${key}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });

function MyPlan({ sub }: { sub: TiffinSub }) {
  const toggle = useStore((s) => s.toggleTiffinSkip);
  const pause = useStore((s) => s.pauseTiffin);
  const cancel = useStore((s) => s.cancelTiffin);
  const toast = useToast();
  const found = findPlan(sub.planId);
  if (!found) return null;
  const { kitchen, plan } = found;
  const next = upcoming(sub, Date.now(), 7);
  const credit = skipCredit(sub, plan);
  const today = todayIST();
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-3 p-4 text-white" style={{ background: `linear-gradient(120deg, ${kitchen.colors[0]}, ${kitchen.colors[1]})` }}>
        <span className="text-3xl" aria-hidden="true">{kitchen.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-black">{kitchen.name}</p>
          <p className="text-sm text-white/90">{plan.name} · {MEAL_LABEL[plan.meal]} · {slotLabel(sub.slot)}</p>
        </div>
        <Pill tone={sub.status === 'cancelled' ? 'late' : sub.pausedUntil && sub.pausedUntil >= today ? 'brand' : 'ok'}>{sub.status === 'cancelled' ? 'Cancelled' : sub.pausedUntil && sub.pausedUntil >= today ? 'Paused' : 'Active'}</Pill>
      </div>
      <div className="space-y-3 p-4">
        <p className="text-sm text-ink-muted">To {sub.hostel || 'campus gate'} · from {dayLabel(sub.startDate)} · {inr(sub.total)} for the month{credit > 0 && <> · <b className="text-ok">{inr(credit)} skip credit</b> off next month</>}</p>
        {sub.status === 'active' && (
          <>
            <ul className="divide-y divide-black/5 rounded-xl border border-black/5" aria-label="Upcoming deliveries">
              {next.length === 0 && <li className="p-3 text-sm text-ink-muted">No more deliveries in this month.</li>}
              {next.map((u) => (
                <li key={u.date} className="flex flex-wrap items-center justify-between gap-2 p-2.5 text-sm">
                  <span className={u.skipped || u.paused ? 'text-ink-muted line-through' : 'font-bold'}>{dayLabel(u.date)}</span>
                  <span className="flex items-center gap-2">
                    {u.paused ? <Pill>Paused</Pill> : u.skipped ? <Pill tone="late">Skipped</Pill> : <Pill tone="ok">On the way</Pill>}
                    {!u.paused && (
                      <button type="button" disabled={!u.skippable && !u.skipped} onClick={() => { toggle(sub.id, u.date); toast(u.skipped ? 'Delivery back on.' : 'Skipped. You will get credit next month.', 'info'); }}
                        title={!u.skippable && !u.skipped ? `Skips need ${SKIP_NOTICE_HOURS} hours' notice` : ''} className="min-h-[36px] rounded-full border border-black/10 px-3 text-xs font-bold hover:border-brand disabled:opacity-40">
                        {u.skipped ? 'Undo' : 'Skip'}
                      </button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-muted">Skip any delivery at least {SKIP_NOTICE_HOURS} hours before the slot starts. Skipped and paused meals come off your next month.</p>
            <div className="flex flex-wrap gap-2">
              {sub.pausedUntil && sub.pausedUntil >= today
                ? <Button variant="outline" onClick={() => { pause(sub.id, null); toast('Plan resumed.', 'ok'); }}>Resume now</Button>
                : [3, 7].map((n) => <Button key={n} variant="outline" onClick={() => { pause(sub.id, addDays(today, n)); toast(`Paused for ${n} days.`, 'info'); }}>Pause {n} days</Button>)}
              <Button variant="ghost" onClick={() => { if (window.confirm('Cancel this plan?')) { cancel(sub.id); toast('Plan cancelled.', 'info'); } }}>Cancel plan</Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}

export default function Tiffin() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'mine' ? 'mine' : 'find';
  const campusId = useStore((s) => s.campusId);
  const subs = useStore((s) => s.tiffinSubs ?? []);
  const campus = getCampus(campusId);
  const [meal, setMeal] = useState<MealType | 'any'>('any');
  const [vegOnly, setVegOnly] = useState(false);
  const kitchens = useMemo(() => kitchensFor(campusId).filter((k) => k.plans.some((p) => (meal === 'any' || p.meal === meal) && (!vegOnly || p.veg))), [campusId, meal, vegOnly]);
  const active = subs.filter((s) => s.status === 'active');
  const chip = (on: boolean, label: string, onClick: () => void) => <button key={label} type="button" aria-pressed={on} onClick={onClick} className={`min-h-[40px] rounded-full border px-4 text-sm font-bold ${on ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}>{label}</button>;
  const tabBtn = (t: 'find' | 'mine', label: string) => <button type="button" role="tab" aria-selected={tab === t} onClick={() => setParams(t === 'mine' ? { tab: 'mine' } : {})} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${tab === t ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{label}</button>;

  return (
    <div className="space-y-6">
      <SectionTitle page title={`🍱 ${TIFFIN_NAME}`} sub={`Monthly meals from small kitchens near ${campus?.name ?? 'campus'}, delivered to your hostel in the time slot you pick. Plans save ${MONTHLY_DISCOUNT_PCT}% over daily prices.`} />
      <div role="tablist" aria-label="Tiffin" className="flex flex-wrap gap-2">{tabBtn('find', 'Find a plan')}{tabBtn('mine', `My plans${active.length ? ` (${active.length})` : ''}`)}
        <Link to="/kitchen" className="ml-auto inline-flex min-h-[44px] items-center rounded-full border border-brand px-4 text-sm font-extrabold text-brand-dark hover:bg-brand-soft">Run a kitchen? Sell to students →</Link></div>

      {tab === 'mine' ? (
        subs.length === 0 ? (
          <Card className="space-y-3 p-8 text-center"><p className="text-4xl" aria-hidden="true">🍱</p><p className="font-bold">No plans yet.</p><p className="text-sm text-ink-muted">Pick a kitchen and a time slot, and your lunch or dinner turns up on its own every day.</p><Button onClick={() => setParams({})}>Find a plan</Button></Card>
        ) : <div className="grid gap-4 lg:grid-cols-2">{subs.map((s) => <MyPlan key={s.id} sub={s} />)}</div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
            {chip(meal === 'any', 'Any meal', () => setMeal('any'))}
            {(['breakfast', 'lunch', 'dinner'] as MealType[]).map((m) => chip(meal === m, `${MEAL_EMOJI[m]} ${MEAL_LABEL[m]}`, () => setMeal(m)))}
            <span className="mx-1 h-6 w-px bg-black/10" aria-hidden="true" />
            {chip(vegOnly, 'Veg only', () => setVegOnly(!vegOnly))}
          </div>
          {kitchens.length === 0 ? <Card className="p-8 text-center text-sm text-ink-muted">No kitchens match. Try another meal.</Card> : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {kitchens.map((k) => {
                const plans = k.plans.filter((p) => (meal === 'any' || p.meal === meal) && (!vegOnly || p.veg));
                const from = Math.min(...plans.map((p) => p.pricePerMeal));
                return (
                  <Link key={k.id} to={`/tiffin/${k.id}`} className="group overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card lift">
                    <div className="flex items-center gap-3 p-4 text-white" style={{ background: `linear-gradient(120deg, ${k.colors[0]}, ${k.colors[1]})` }}>
                      <span className="text-4xl" aria-hidden="true">{k.emoji}</span>
                      <div className="min-w-0"><h2 className="truncate text-lg font-black">{k.name}</h2><p className="truncate text-sm text-white/90">{k.tagline}</p></div>
                    </div>
                    <div className="space-y-2 p-4 text-sm">
                      <p className="flex items-center justify-between"><Pill tone={k.rating >= 4.4 ? 'ok' : 'neutral'}>★ {k.rating.toFixed(1)}</Pill><span className="text-ink-muted">{k.ratingCount.toLocaleString('en-IN')} ratings · since {k.since}</span></p>
                      <p className="text-ink-muted">{[...new Set(plans.map((p) => `${MEAL_EMOJI[p.meal]} ${MEAL_LABEL[p.meal]}`))].join(' · ')} · {k.area}</p>
                      <div className="flex flex-wrap gap-1.5">{k.badges.map((b) => <span key={b} className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand-dark">{b}</span>)}</div>
                      <p className="font-extrabold">From {inr(from)} a meal <span className="font-normal text-ink-muted">· monthly plan saves {MONTHLY_DISCOUNT_PCT}%</span></p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
