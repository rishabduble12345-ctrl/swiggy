import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DISHES } from '../data/repository';
import { imageUrl } from '../data/images';
import type { Restaurant } from '../data/types';
import { MODES, VIBE_NAME, VIBE_TAGLINE, modeById, modeDishes, type ModeId } from '../lib/modes';
import { inr } from '../lib/logic';
import { FoodImage } from './FoodImage';

/**
 * Vibe Switch on Discover. One button opens the modes (Gourmet, Eat healthy, Jain, Vegan and more). Picking one sets the
 * filter for you and lists the dishes that fit, so you do not have to know which filters to tick.
 */
export default function VibeSwitch({ mode, onChange, restaurants, scope }: { mode: ModeId | null; onChange: (m: ModeId | null) => void; restaurants: Restaurant[]; scope: Restaurant[] }) {
  const [open, setOpen] = useState(false);
  const [all, setAll] = useState(false);
  const active = modeById(mode);
  useEffect(() => setAll(false), [mode]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const counts = useMemo(() => new Map(MODES.map((m) => [m.id, modeDishes(m, scope, DISHES).length])), [scope]);
  const dishes = useMemo(() => (active ? modeDishes(active, restaurants, DISHES) : []), [active, restaurants]);
  const shown = all ? dishes : dishes.slice(0, 8);
  const places = new Set(dishes.map((x) => x.r.id)).size;

  return (
    <section aria-label={VIBE_NAME} className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" aria-expanded={open} aria-controls="vibe-panel" onClick={() => setOpen((o) => !o)}
          className={`group inline-flex min-h-[52px] items-center gap-3 rounded-2xl px-5 font-extrabold shadow-card transition active:scale-95 ${active ? 'bg-ink text-white' : 'bg-white ring-1 ring-black/5 hover:-translate-y-0.5 hover:ring-brand'}`}>
          <span className="text-2xl transition group-hover:rotate-12" aria-hidden="true">{active ? active.emoji : '🎛️'}</span>
          <span className="text-left leading-tight">
            <span className="block text-base">{VIBE_NAME}</span>
            <span className={`block text-xs font-bold ${active ? 'text-white/70' : 'text-ink-muted'}`}>{active ? `${active.name} is on` : 'Gourmet, Jain, Vegan, Eat healthy…'}</span>
          </span>
          <span className={`text-sm transition ${open ? 'rotate-180' : ''}`} aria-hidden="true">▾</span>
        </button>
        {active && (
          <button type="button" onClick={() => { onChange(null); setOpen(false); }} className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-sm font-extrabold transition hover:border-brand active:scale-95">✕ Switch off</button>
        )}
      </div>

      {open && (
        <div id="vibe-panel" className="zing-pop rounded-3xl border border-black/5 bg-white p-4 shadow-card sm:p-5">
          <p className="text-sm text-ink-muted">{VIBE_TAGLINE}</p>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {MODES.map((m) => {
              const on = m.id === mode;
              const n = counts.get(m.id) ?? 0;
              return (
                <li key={m.id}>
                  <button type="button" aria-pressed={on} disabled={n === 0} onClick={() => { onChange(on ? null : m.id); setOpen(false); }}
                    className={`flex h-full min-h-[96px] w-full flex-col items-start gap-1 rounded-2xl border p-3 text-left transition active:scale-95 disabled:opacity-40 ${on ? 'border-transparent bg-gradient-to-br from-[#FF9A3D] to-[#EE6A0C] text-white shadow-[0_10px_24px_rgba(252,128,25,0.35)]' : 'border-black/10 bg-brand-soft/30 hover:-translate-y-0.5 hover:border-brand hover:shadow-md'}`}>
                    <span className="text-3xl" aria-hidden="true">{m.emoji}</span>
                    <span className="font-extrabold leading-tight">{m.name}</span>
                    <span className={`text-xs font-bold ${on ? 'text-white/85' : 'text-ink-muted'}`}>{m.blurb} · {n} dishes</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {active && (
        <div className="space-y-3 rounded-3xl border border-black/5 bg-white p-4 shadow-card sm:p-5" aria-live="polite">
          <div>
            <h2 className="flex items-center gap-2 font-display text-xl font-black"><span aria-hidden="true">{active.emoji}</span>{active.name} mode</h2>
            <p className="mt-1 text-sm text-ink-muted">{active.note}</p>
            <p className="mt-1 text-xs font-bold text-ink-muted">{dishes.length} dishes at {places} {places === 1 ? 'restaurant' : 'restaurants'} fit. The restaurants below are only the ones that have them.</p>
          </div>
          {dishes.length === 0 ? (
            <p className="rounded-2xl bg-brand-soft/50 p-4 text-sm font-bold">Nothing fits this mode with your other filters. Clear a filter, or switch the mode off.</p>
          ) : (
            <>
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {shown.map(({ dish, r }) => (
                  <li key={dish.id}>
                    <Link to={`/restaurant/${r.id}`} className="flex h-full items-center gap-3 rounded-2xl border border-black/5 bg-white p-2 pr-3 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md">
                      <FoodImage src={imageUrl('dishes', dish.id)} alt="" colors={r.colors} className="h-16 w-16 shrink-0 rounded-xl" />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-sm font-extrabold leading-tight">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-sm border ${dish.veg === 'veg' ? 'border-green-600 bg-green-500' : 'border-red-700 bg-red-500'}`} aria-label={dish.veg === 'veg' ? 'Veg' : 'Non-veg'} role="img" />
                          <span className="truncate">{dish.name}</span>
                        </span>
                        <span className="block truncate text-xs text-ink-muted">{r.name} · ★ {r.rating.toFixed(1)} · {r.etaMinutes} min</span>
                        <span className="block text-sm font-black tabular-nums">{inr(dish.price)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              {dishes.length > 8 && (
                <button type="button" onClick={() => setAll((a) => !a)} className="min-h-[44px] rounded-full border border-brand px-5 text-sm font-extrabold text-brand-dark hover:bg-brand-soft">
                  {all ? 'Show fewer' : `Show all ${dishes.length} dishes`}
                </button>
              )}
            </>
          )}
          <p className="text-xs text-ink-muted">Modes read the dish names and the listed details. They are a guide, not a certificate. Please confirm with the kitchen for allergies and religious needs.</p>
        </div>
      )}
    </section>
  );
}
