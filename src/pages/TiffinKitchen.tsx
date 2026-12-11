import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useStore } from '../store';
import { MEAL_EMOJI, MEAL_LABEL, getKitchen, type TiffinPlan } from '../data/tiffin';
import { getCampus } from '../data/repository';
import { MONTHLY_DISCOUNT_PCT, addDays, quote, seatsLeft, slotLabel, todayIST } from '../lib/tiffin';
import { inr } from '../lib/logic';
import { Button, Card, Pill } from '../components/ui';
import { useToast } from '../components/Toast';

function Subscribe({ kitchenId, plan }: { kitchenId: string; plan: TiffinPlan }) {
  const nav = useNavigate();
  const toast = useToast();
  const campusId = useStore((s) => s.campusId);
  const subs = useStore((s) => s.tiffinSubs ?? []);
  const add = useStore((s) => s.addTiffin);
  const campus = getCampus(campusId);
  const hostels = campus?.hostels ?? [];
  const tomorrow = addDays(todayIST(), 1);
  const [slot, setSlot] = useState(plan.slots[0]);
  const [start, setStart] = useState(tomorrow);
  const [hostel, setHostel] = useState(hostels[0] ?? '');
  const own = (sl: string) => subs.filter((x) => x.status === 'active' && x.planId === plan.id && x.slot === sl).length;
  const q = useMemo(() => quote(plan, start, plan.days), [plan, start]);
  const left = seatsLeft(plan, slot, own(slot));
  const field = 'min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm';
  const submit = () => {
    if (left <= 0) return toast('That slot is full. Pick another time.', 'error');
    if (start < tomorrow) return toast('Plans start from tomorrow.', 'error');
    add({ kitchenId, planId: plan.id, slot, startDate: start, days: plan.days, hostel, campusId, total: q.total });
    toast('Plan started. See it under My plans.', 'ok');
    nav('/tiffin?tab=mine');
  };
  return (
    <div className="mt-4 space-y-3 rounded-xl bg-surface p-4">
      <p className="text-sm font-extrabold">Choose your time slot</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={`Time slot for ${plan.name}`}>
        {plan.slots.map((sl) => {
          const n = seatsLeft(plan, sl, own(sl));
          return (
            <button key={sl} type="button" role="radio" aria-checked={slot === sl} disabled={n <= 0} onClick={() => setSlot(sl)}
              className={`min-h-[56px] rounded-xl border px-3 py-2 text-left text-sm disabled:opacity-40 ${slot === sl ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white hover:border-brand'}`}>
              <span className="block font-extrabold">{slotLabel(sl)}</span>
              <span className={`text-xs ${n <= 5 ? 'font-bold text-late' : 'text-ink-muted'}`}>{n <= 0 ? 'Full' : `${n} seats left`}</span>
            </button>
          );
        })}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">Start date<input type="date" className={field} min={tomorrow} value={start} onChange={(e) => setStart(e.target.value || tomorrow)} /></label>
        <label className="text-sm font-bold">Deliver to<select className={field} value={hostel} onChange={(e) => setHostel(e.target.value)}>{hostels.map((h) => <option key={h}>{h}</option>)}{!hostels.length && <option>Campus gate</option>}</select></label>
      </div>
      <dl className="space-y-1 rounded-xl bg-white p-3 text-sm" aria-label="Price">
        <div className="flex justify-between"><dt>{q.meals} meals × {inr(plan.pricePerMeal)}</dt><dd>{inr(q.gross)}</dd></div>
        <div className="flex justify-between text-ok"><dt>Monthly plan saving ({MONTHLY_DISCOUNT_PCT}%)</dt><dd>-{inr(q.discount)}</dd></div>
        <div className="flex justify-between border-t border-black/5 pt-1 text-base font-black"><dt>30-day total</dt><dd>{inr(q.total)} <span className="text-xs font-normal text-ink-muted">({inr(q.perMeal)} a meal)</span></dd></div>
      </dl>
      <p className="text-xs text-ink-muted">No payment is taken on this site yet. Starting a plan saves your slot on this device, and the kitchen confirms with you before the first delivery.</p>
      <Button onClick={submit} disabled={left <= 0}>Start my plan</Button>
    </div>
  );
}

export default function TiffinKitchen() {
  const { id } = useParams();
  const k = id ? getKitchen(id) : undefined;
  const [open, setOpen] = useState<string | null>(k?.plans[0]?.id ?? null);
  if (!k) return <Card className="space-y-3 p-8 text-center"><p className="font-bold">We could not find that kitchen.</p><Link to="/tiffin" className="font-bold text-brand-dark underline">Back to Tiffin plans</Link></Card>;
  return (
    <div className="space-y-5">
      <Link to="/tiffin" className="text-sm font-bold text-brand-dark">← All kitchens</Link>
      <div className="flex items-center gap-4 rounded-2xl p-5 text-white" style={{ background: `linear-gradient(120deg, ${k.colors[0]}, ${k.colors[1]})` }}>
        <span className="text-5xl" aria-hidden="true">{k.emoji}</span>
        <div><h1 className="text-2xl font-black">{k.name}</h1><p className="text-white/90">{k.tagline} · {k.area}</p><p className="mt-1 text-sm">★ {k.rating.toFixed(1)} · {k.ratingCount.toLocaleString('en-IN')} ratings · since {k.since}</p></div>
      </div>
      <div className="space-y-3">
        {k.plans.map((p) => (
          <Card key={p.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><h2 className="text-lg font-black">{MEAL_EMOJI[p.meal]} {MEAL_LABEL[p.meal]} · {p.name}</h2>
                <p className="text-sm text-ink-muted">{p.includes.join(', ')} · {p.days === 'mon-sat' ? 'Monday to Saturday' : 'Every day'}</p></div>
              <div className="flex items-center gap-2"><Pill tone={p.veg ? 'ok' : 'late'}>{p.veg ? 'Veg' : 'Non-veg days'}</Pill><b>{inr(p.pricePerMeal)}</b><span className="text-sm text-ink-muted">a meal</span></div>
            </div>
            {open === p.id ? <Subscribe kitchenId={k.id} plan={p} /> : <Button className="mt-3" variant="outline" onClick={() => setOpen(p.id)}>Pick a slot</Button>}
          </Card>
        ))}
      </div>
    </div>
  );
}
