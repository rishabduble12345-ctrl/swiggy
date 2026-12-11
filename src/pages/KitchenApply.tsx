import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, SectionTitle } from '../components/ui';
import { CAMPUSES } from '../data/repository';

type Form = { kitchen: string; owner: string; phone: string; area: string; campus: string; meals: string[]; veg: 'veg' | 'both'; pricePerMeal: string; capacity: string; note: string };
const empty = (campus: string): Form => ({ kitchen: '', owner: '', phone: '', area: '', campus, meals: [], veg: 'both', pricePerMeal: '', capacity: '', note: '' });

/** Small kitchens and tiffin makers ask to sell to students on monthly plans. */
export default function KitchenApply() {
  const list = CAMPUSES;
  const [f, setF] = useState<Form>(empty(list[0]?.name ?? ''));
  const [state, setState] = useState<{ kind: 'idle' | 'busy' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const field = 'mt-1 min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm';
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState({ kind: 'busy' });
    try {
      const res = await fetch('/api/kitchens/applications', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...f, pricePerMeal: Number(f.pricePerMeal), capacity: Number(f.capacity) }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Try again.');
      setState({ kind: 'done', msg: data.id });
    } catch (err) { setState({ kind: 'error', msg: (err as Error).message }); }
  };
  if (state.kind === 'done') return (
    <Card className="mx-auto max-w-xl space-y-3 p-8 text-center"><p className="text-4xl" aria-hidden="true">🙌</p><h1 className="text-xl font-black">Thanks, we have your details</h1>
      <p className="text-sm text-ink-muted">Reference {state.msg}. Our team will call you on the number you gave to talk about slots, prices and tasting.</p><Link to="/tiffin" className="font-bold text-brand-dark underline">Back to Tiffin plans</Link></Card>
  );
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <SectionTitle page title="Sell to students" sub="Run a small cloud kitchen or tiffin service near a campus? Offer monthly plans in fixed time slots and get regular hostel orders." />
      <form onSubmit={send} className="space-y-4 rounded-2xl border border-black/5 bg-white p-5 shadow-card" aria-label="Kitchen application">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-bold">Kitchen name<input className={field} value={f.kitchen} onChange={(e) => set('kitchen', e.target.value)} maxLength={60} required /></label>
          <label className="text-sm font-bold">Your name<input className={field} value={f.owner} onChange={(e) => set('owner', e.target.value)} maxLength={60} required /></label>
          <label className="text-sm font-bold">Phone<input className={field} inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} maxLength={20} required /></label>
          <label className="text-sm font-bold">Where is the kitchen?<input className={field} value={f.area} onChange={(e) => set('area', e.target.value)} maxLength={80} required /></label>
          <label className="text-sm font-bold">Campus you want to serve<select className={field} value={f.campus} onChange={(e) => set('campus', e.target.value)}>{list.map((c) => <option key={c.id}>{c.name}</option>)}</select></label>
          <label className="text-sm font-bold">Food type<select className={field} value={f.veg} onChange={(e) => set('veg', e.target.value as 'veg' | 'both')}><option value="both">Veg and non-veg</option><option value="veg">Pure veg</option></select></label>
          <label className="text-sm font-bold">Price per meal (₹)<input className={field} type="number" min={30} max={500} value={f.pricePerMeal} onChange={(e) => set('pricePerMeal', e.target.value)} required /></label>
          <label className="text-sm font-bold">Meals you can make a day<input className={field} type="number" min={5} max={500} value={f.capacity} onChange={(e) => set('capacity', e.target.value)} required /></label>
        </div>
        <fieldset><legend className="text-sm font-bold">Meals you can serve</legend>
          <div className="mt-1 flex flex-wrap gap-2">{['breakfast', 'lunch', 'dinner'].map((m) => { const on = f.meals.includes(m); return (
            <button key={m} type="button" aria-pressed={on} onClick={() => set('meals', on ? f.meals.filter((x) => x !== m) : [...f.meals, m])} className={`min-h-[44px] rounded-full border px-4 text-sm font-bold capitalize ${on ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 hover:border-brand'}`}>{m}</button>); })}</div></fieldset>
        <label className="block text-sm font-bold">Anything else we should know?<textarea className={`${field} py-2`} rows={3} maxLength={400} value={f.note} onChange={(e) => set('note', e.target.value)} /></label>
        {state.kind === 'error' && <p role="alert" className="text-sm font-bold text-late">{state.msg}</p>}
        <Button type="submit" disabled={state.kind === 'busy'}>{state.kind === 'busy' ? 'Sending…' : 'Send my details'}</Button>
        <p className="text-xs text-ink-muted">We only use these details to contact you about selling on Swiggy Campus.</p>
      </form>
    </div>
  );
}
