import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { getCampus } from '../data/repository';
import { imageUrl } from '../data/images';
import { FoodImage } from '../components/FoodImage';
import { MAP_H, MAP_W, SPOTS, nearestSpot, spotInfo } from '../lib/foodmap';
import { dayKey } from '../lib/pass';
import { Card, Pill, SectionTitle } from '../components/ui';
import { inr } from '../lib/logic';

export default function FoodMap() {
  const campusId = useStore((s) => s.campusId);
  const campus = getCampus(campusId);
  const box = useRef<HTMLDivElement>(null);
  const [spotId, setSpotId] = useState('library');
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null);
  const today = dayKey(new Date());
  const info = useMemo(() => spotInfo(spotId, campusId, today), [spotId, campusId, today]);

  const onMap = (e: MouseEvent) => {
    const b = box.current!.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * MAP_W, y = ((e.clientY - b.top) / b.height) * MAP_H;
    setTap({ x, y });
    setSpotId(nearestSpot(x, y).spot.id);
  };

  return (
    <div className="space-y-6">
      <SectionTitle page title="🗺️ Food map" sub={`Tap anywhere around ${campus?.name ?? 'campus'} to see what is famous and trending there. The map is an illustration built from our sample campus data.`} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <div ref={box} onClick={onMap} className="relative w-full cursor-crosshair select-none overflow-hidden rounded-2xl border border-black/10 shadow-card" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
          <svg viewBox={`0 0 ${MAP_W} ${MAP_H}`} className="absolute inset-0 h-full w-full" role="img" aria-label="Illustrated campus map with eight food spots. Use the spot buttons to choose one.">
            <rect width={MAP_W} height={MAP_H} fill="#F4EFE6" />
            <ellipse cx="72" cy="22" rx="16" ry="7" fill="#BFE3F5" />
            <rect x="4" y="4" width="18" height="14" rx="3" fill="#CDE8C4" />
            <rect x="60" y="40" width="22" height="14" rx="3" fill="#CDE8C4" />
            {[[0, 24, 100, 24], [0, 42, 100, 42], [36, 0, 36, 62], [66, 0, 66, 62], [8, 0, 30, 62]].map(([a, b, c, d], i) => <line key={i} x1={a} y1={b} x2={c} y2={d} stroke="#fff" strokeWidth="2.4" />)}
            {Array.from({ length: 30 }, (_, i) => <rect key={i} x={6 + (i % 10) * 9.4} y={8 + Math.floor(i / 10) * 17} width="5" height="4" rx="0.8" fill="#E5DCCB" />)}
            {tap && <circle cx={tap.x} cy={tap.y} r="1.6" fill="#FC8019" stroke="#fff" strokeWidth="0.6" />}
          </svg>
          {SPOTS.map((s) => (
            <button key={s.id} type="button" onClick={(e) => { e.stopPropagation(); setSpotId(s.id); setTap({ x: s.x, y: s.y }); }}
              aria-label={`${s.name}: ${s.vibe}`} aria-pressed={spotId === s.id}
              className={`absolute -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-extrabold shadow-md sm:text-xs ${spotId === s.id ? 'z-10 bg-brand text-white ring-2 ring-white' : 'bg-white text-ink hover:bg-brand-soft'}`}
              style={{ left: `${(s.x / MAP_W) * 100}%`, top: `${(s.y / MAP_H) * 100}%` }}>
              📍 {s.name}
            </button>
          ))}
        </div>

        {info && (
          <Card className="space-y-4 p-4" aria-live="polite">
            <div>
              <h2 className="text-xl font-extrabold">{info.spot.name}</h2>
              <p className="text-sm text-ink-muted">{info.spot.vibe} · {info.restaurants.length} places</p>
            </div>
            {info.restaurants.length === 0 ? <p className="text-sm text-ink-muted">Nothing delivers from this corner to {campus?.name} yet. Tap another spot.</p> : (
              <>
                {info.famous && (
                  <Link to={`/restaurant/${info.famous.r.id}`} className="flex gap-3 rounded-xl border border-black/5 p-2 hover:border-brand">
                    <FoodImage src={imageUrl('restaurants', info.famous.r.id)} alt="" colors={info.famous.r.colors} className="h-16 w-20 shrink-0 rounded-lg" />
                    <div className="min-w-0 text-sm">
                      <p className="text-[11px] font-extrabold uppercase tracking-wide text-brand-dark">Famous here</p>
                      <p className="truncate font-extrabold">{info.famous.r.name}</p>
                      <p className="truncate text-ink-muted">{info.famous.dish ? `Try ${info.famous.dish.name} · ${inr(info.famous.dish.price)}` : info.famous.r.cuisine}</p>
                    </div>
                  </Link>
                )}
                <div>
                  <p className="mb-2 text-sm font-extrabold">Trending today</p>
                  <div className="flex flex-wrap gap-2">
                    {info.trending.map((t, i) => <Link key={t.id} to={`/snap?food=${t.id}`} className="inline-flex min-h-[40px] items-center rounded-full bg-brand-soft px-3 text-sm font-bold text-brand-dark hover:ring-2 hover:ring-brand">🔥 {i + 1}. {t.label}</Link>)}
                  </div>
                </div>
                {info.offers.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-extrabold">Offers going on</p>
                    <ul className="space-y-1 text-sm">
                      {info.offers.map((r) => <li key={r.id}><Link to={`/restaurant/${r.id}`} className="font-bold hover:underline">{r.name}</Link> <Pill tone="brand">{r.offer}</Pill></li>)}
                    </ul>
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
