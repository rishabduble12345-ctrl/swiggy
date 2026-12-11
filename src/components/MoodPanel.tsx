import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { suggestFood, type MoodResult } from '../lib/mood';
import { inr } from '../lib/logic';
import { DishThumb } from './Thumb';
import { useAssistant } from './AssistantProvider';

const EXAMPLES = [
  'Kuch spicy khana hai',
  'Not very hungry, something sweet but light and not too sugary',
  'Pata nahi kya khaun, surprise me',
  'Veg under ₹150, something filling',
  'कुछ ठंडा पीना है',
];

/** "Kya khaun?": say your mood in your own words and get the best dish at each matching restaurant. */
export default function MoodPanel({ className = '' }: { className?: string }) {
  const campusId = useStore((s) => s.campusId);
  const a = useAssistant();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState('');
  const [res, setRes] = useState<MoodResult | null>(null);

  const go = (t: string) => {
    const q = t.trim();
    if (!q) return;
    setAsked(q); setRes(suggestFood(q, campusId, 8)); setText('');
  };
  const submit = (e: FormEvent) => { e.preventDefault(); go(text); };

  return (
    <section aria-label="Kya khaun? food picker" className={`flex flex-col ${className}`}>
      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {!res ? (
          <div className="space-y-3">
            <p className="font-extrabold">Confused what to eat? Just tell me how you feel.</p>
            <p className="text-sm text-ink-muted">Hungry or not, sweet or spicy, light or heavy, veg, budget. English, Hindi or Hinglish all work.</p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((x) => <button key={x} type="button" onClick={() => go(x)} className="min-h-[40px] rounded-full border border-brand/40 bg-white px-3 text-left text-sm font-bold text-brand-dark hover:bg-brand-soft">{x}</button>)}
            </div>
          </div>
        ) : (
          <>
            <p className="ml-auto max-w-[90%] rounded-2xl rounded-br-sm bg-brand px-3 py-2 text-sm text-white">{asked}</p>
            <div className="space-y-2">
              {res.chips.length > 0 && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs"><span className="font-bold text-ink-muted">I understood:</span>{res.chips.map((c) => <span key={c} className="rounded-full bg-brand-soft px-2 py-0.5 font-bold text-brand-dark">{c}</span>)}</p>
              )}
              {res.relaxed && <p className="rounded-lg bg-black/5 p-2 text-xs">{res.relaxed}</p>}
              {res.picks.length === 0 ? <p className="text-sm">Nothing on your campus matches that. Try changing one thing, like the budget.</p> : (
                <ol className="space-y-2" aria-label="Suggestions, best first">
                  {res.picks.map((s, i) => (
                    <li key={s.dish.id}>
                      <Link to={`/restaurant/${s.r.id}`} onClick={() => a.setOpen(false)} className={`flex items-center gap-3 rounded-2xl border bg-white p-2 pr-3 hover:border-brand ${i === 0 ? 'border-brand ring-2 ring-brand/20' : 'border-black/10'}`}>
                        <DishThumb dishId={s.dish.id} restaurantId={s.r.id} size="sm" />
                        <span className="min-w-0 flex-1">
                          {i === 0 && <span className="block text-[10px] font-extrabold uppercase tracking-wide text-brand-dark">Best for you right now</span>}
                          <span className="block truncate font-bold">{s.dish.name}</span>
                          <span className="block truncate text-xs text-ink-muted">{s.r.name} · ★ {s.r.rating.toFixed(1)} · {s.r.etaMinutes} min</span>
                          {s.why.length > 0 && <span className="mt-0.5 block text-xs font-bold text-ok">{s.why.join(' · ')}</span>}
                        </span>
                        <span className="text-right"><span className="block font-bold tabular-nums">{inr(s.dish.price)}</span>{s.saving > 0 && <span className="block text-[11px] font-bold text-ok">Save {inr(s.saving)}</span>}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              )}
              <button type="button" onClick={() => setRes(null)} className="min-h-[40px] rounded-full px-3 text-sm font-bold text-brand-dark underline">Try a different mood</button>
            </div>
          </>
        )}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-black/5 p-3">
        <input aria-label="Describe your mood" value={text} onChange={(e) => setText(e.target.value)} maxLength={300} placeholder="e.g. kuch meetha, par heavy nahi" className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-black/10 px-4 outline-none focus:border-brand" />
        <button type="submit" disabled={!text.trim()} className="min-h-[44px] rounded-xl bg-brand px-4 font-bold text-white disabled:opacity-50">Pick for me</button>
      </form>
    </section>
  );
}
