import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { WRAP_NAME, computeWrap, sampleOrders, type Period, type Wrap } from '../lib/wrapped';
import { SectionTitle } from '../components/ui';

type Slide = { bg: string; node: ReactNode };
const SLIDE_MS = 6000;

const Big = ({ children }: { children: ReactNode }) => <p className="font-display text-5xl font-black leading-[1.05] tracking-tight">{children}</p>;
const Small = ({ children }: { children: ReactNode }) => <p className="text-base font-bold text-white/85">{children}</p>;
const Emoji = ({ children }: { children: string }) => <p className="wrap-pop text-7xl" aria-hidden="true">{children}</p>;

function slidesFor(w: Wrap): Slide[] {
  const chai = Math.max(0, Math.round(w.saved / 20));
  return [
    { bg: 'from-[#FC8019] via-[#FF5E62] to-[#7B2FF7]', node: <><Emoji>✨</Emoji><Small>{w.label}</Small><Big>Your {WRAP_NAME} is here.</Big><Small>Let's see how you ate.</Small></> },
    { bg: 'from-[#7B2FF7] to-[#2D1B69]', node: <><Small>You ordered</Small><p className="wrap-pop font-display text-8xl font-black leading-none">{w.orders}</p><Big>time{w.orders === 1 ? '' : 's'}.</Big><Small>{w.daysBetween ? `That's a meal from us every ${w.daysBetween} day${w.daysBetween === 1 ? '' : 's'}.` : 'And you are just getting started.'}</Small></> },
    { bg: 'from-[#11998E] to-[#38EF7D]/60', node: <><Emoji>🏆</Emoji><Small>Your campus favourite</Small><Big>{w.topRestaurant?.name}</Big><Small>{w.topRestaurant?.orders} order{w.topRestaurant?.orders === 1 ? '' : 's'} · {w.restaurants} place{w.restaurants === 1 ? '' : 's'} tried</Small></> },
    { bg: 'from-[#F7971E] to-[#FFD200]/70', node: <><Emoji>{w.topFood?.emoji ?? '🍽️'}</Emoji><Small>Your most-ordered dish</Small><Big>{w.topDish?.name}</Big><Small>{w.topDish?.qty} plate{w.topDish?.qty === 1 ? '' : 's'}{w.topFood ? ` · you are a ${w.topFood.label.toLowerCase()} person` : ''}</Small></> },
    { bg: 'from-[#0F2027] via-[#203A43] to-[#2C5364]', node: <><Emoji>{w.peak?.emoji ?? '🍴'}</Emoji><Small>Your food clock</Small><Big>{w.peak?.label}</Big><Small>Most orders around {w.peak ? `${((w.peak.hour + 11) % 12) + 1}${w.peak.hour < 12 ? ' am' : ' pm'}` : ''}. {w.favDay} is your day.{w.lateNight ? ` ${w.lateNight} after 11 pm.` : ''}</Small></> },
    { bg: 'from-[#FC466B] to-[#3F5EFB]', node: <><Emoji>💸</Emoji><Small>You spent {inr(w.spend)} and saved</Small><p className="wrap-pop font-display text-7xl font-black leading-none">{inr(w.saved)}</p><Small>{chai > 0 ? `That's about ${chai} cutting chai.` : 'Try a coupon next time.'}{w.credits ? ` Plus ${inr(w.credits)} late credits.` : ''}</Small></> },
    { bg: 'from-[#8E2DE2] to-[#FC8019]', node: <><Emoji>{w.persona.emoji}</Emoji><Small>This {w.label === 'All time' ? 'whole stretch' : 'month'} you were</Small><Big>{w.persona.title}</Big><Small>{w.persona.line}</Small></> },
  ];
}

/** Draws the share card to a PNG, all on the student's device. */
function drawCard(w: Wrap): string {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 1080, 1350); bg.addColorStop(0, '#FC8019'); bg.addColorStop(0.55, '#FF5E62'); bg.addColorStop(1, '#7B2FF7');
  g.fillStyle = bg; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(950, 160, 260, 0, 7); g.fill(); g.beginPath(); g.arc(80, 1250, 300, 0, 7); g.fill();
  g.fillStyle = '#fff'; g.textAlign = 'left';
  g.font = '800 44px sans-serif'; g.fillText(`Swiggy Campus · ${WRAP_NAME}`, 80, 120);
  g.font = '700 38px sans-serif'; g.globalAlpha = 0.85; g.fillText(w.label, 80, 175); g.globalAlpha = 1;
  g.font = '120px sans-serif'; g.fillText(w.persona.emoji, 80, 340);
  g.font = '900 84px sans-serif'; g.fillText(w.persona.title, 80, 450);
  g.font = '600 40px sans-serif'; g.fillText(w.persona.line, 80, 510);
  const rows: [string, string][] = [['Orders', String(w.orders)], ['Top spot', w.topRestaurant?.name ?? '-'], ['Top dish', w.topDish?.name ?? '-'], ['Food clock', w.peak?.label ?? '-'], ['Saved', inr(w.saved)]];
  rows.forEach(([k, v], i) => {
    const y = 640 + i * 120;
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(80, y - 60, 920, 96, 28); g.fill();
    g.fillStyle = '#fff'; g.font = '700 34px sans-serif'; g.fillText(k, 112, y); g.font = '900 40px sans-serif'; g.textAlign = 'right'; g.fillText(v.length > 24 ? `${v.slice(0, 23)}…` : v, 968, y); g.textAlign = 'left';
  });
  g.font = '700 32px sans-serif'; g.globalAlpha = 0.85; g.fillText('Sample campus data · made on my device', 80, 1280); g.globalAlpha = 1;
  return c.toDataURL('image/png');
}

export default function Wrapped() {
  const orders = useStore((s) => s.orders);
  const [period, setPeriod] = useState<Period>('month');
  const real = useMemo(() => computeWrap(orders, period), [orders, period]);
  const sample = real.empty;
  const w = useMemo(() => (sample ? computeWrap(sampleOrders(), 'all') : real), [sample, real]);
  const slides = useMemo(() => slidesFor(w), [w]);
  const total = slides.length + 1; // last is the share card
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const go = useCallback((n: number) => setI(Math.max(0, Math.min(total - 1, n))), [total]);
  useEffect(() => setI(0), [period, sample]);
  useEffect(() => {
    if (paused || reduce.current || i >= total - 1) return;
    const t = window.setTimeout(() => setI((n) => Math.min(total - 1, n + 1)), SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [i, paused, total]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(i + 1); if (e.key === 'ArrowLeft') go(i - 1); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [i, go]);

  const last = i === total - 1;
  const save = () => { const a = document.createElement('a'); a.href = drawCard(w); a.download = 'swaad-wrap.png'; a.click(); };
  const share = async () => {
    const text = `My ${WRAP_NAME}: ${w.persona.title} ${w.persona.emoji}. ${w.orders} orders, saved ${inr(w.saved)}.`;
    try { if (navigator.share) await navigator.share({ title: WRAP_NAME, text }); else await navigator.clipboard.writeText(text); } catch { /* cancelled */ }
  };

  return (
    <div className="space-y-5">
      <SectionTitle page title={`✨ ${WRAP_NAME}`} sub="Your food story, made on your device from your own orders. Tap right for next, left to go back." />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Period">
        {(['month', 'all'] as Period[]).map((p) => <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${period === p ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{p === 'month' ? 'This month' : 'All time'}</button>)}
        {sample && <span role="status" className="rounded-full bg-brand-soft px-3 py-1.5 text-sm font-bold text-brand-dark">Sample recap. <Link to="/discover" className="underline">Place an order</Link> to get yours.</span>}
      </div>

      <div className="mx-auto w-full max-w-[400px]">
        <div className={`relative flex aspect-[9/16] max-h-[78dvh] flex-col justify-between overflow-hidden rounded-[2rem] bg-gradient-to-br p-6 text-white shadow-2xl ${last ? 'from-[#FC8019] via-[#FF5E62] to-[#7B2FF7]' : slides[i].bg}`}
          onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" aria-hidden="true" />
          <div className="absolute -bottom-20 -left-12 h-64 w-64 rounded-full bg-white/10" aria-hidden="true" />
          <div className="relative z-10 flex gap-1" aria-hidden="true">
            {Array.from({ length: total }, (_, n) => <span key={n} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30"><span className="block h-full bg-white" style={{ width: n < i ? '100%' : n === i ? (reduce.current || paused ? '100%' : undefined) : '0%', animation: n === i && !reduce.current && !last ? `wrap-bar ${SLIDE_MS}ms linear forwards` : undefined, animationPlayState: paused ? 'paused' : 'running' }} /></span>)}
          </div>
          <div key={i} className="wrap-in pointer-events-none relative z-20 flex flex-1 flex-col justify-center gap-4" aria-live="polite">
            {!last ? slides[i].node : (
              <>
                <Emoji>{w.persona.emoji}</Emoji>
                <Big>{w.persona.title}</Big>
                <ul className="space-y-1.5 text-sm font-bold">
                  <li className="rounded-xl bg-white/15 px-3 py-2">🛵 {w.orders} orders · {inr(w.spend)}</li>
                  <li className="rounded-xl bg-white/15 px-3 py-2">🏆 {w.topRestaurant?.name}</li>
                  <li className="rounded-xl bg-white/15 px-3 py-2">{w.topFood?.emoji ?? '🍽️'} {w.topDish?.name}</li>
                  <li className="rounded-xl bg-white/15 px-3 py-2">💸 Saved {inr(w.saved)}</li>
                </ul>
                <div className="pointer-events-auto flex flex-wrap gap-2">
                  <button type="button" onClick={save} className="min-h-[44px] rounded-full bg-white px-4 text-sm font-extrabold text-brand-dark">⬇ Save card</button>
                  <button type="button" onClick={() => void share()} className="min-h-[44px] rounded-full bg-white/20 px-4 text-sm font-extrabold">Share</button>
                  <button type="button" onClick={() => go(0)} className="min-h-[44px] rounded-full bg-white/20 px-4 text-sm font-extrabold">Replay</button>
                </div>
              </>
            )}
          </div>
          <p className="relative z-10 text-center text-[11px] font-bold text-white/70">{i + 1} / {total} · {sample ? 'Sample data' : w.label}</p>
          {!last && <button type="button" aria-label="Next" onClick={() => go(i + 1)} className="absolute inset-y-0 right-0 z-10 w-2/3 cursor-pointer" />}
          {i > 0 && <button type="button" aria-label="Previous" onClick={() => go(i - 1)} className="absolute inset-y-0 left-0 z-10 w-1/3 cursor-pointer" />}
        </div>
      </div>
    </div>
  );
}
