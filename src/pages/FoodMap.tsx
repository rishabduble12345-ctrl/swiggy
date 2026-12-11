import { MAP_NAME } from '../lib/brand';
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
import { CITIES, LANDMARKS, type Landmark } from '../data/landmarks';
import { distanceKm, landmarksIn, nearestLandmark, project, searchLandmarks, type Pt } from '../lib/geo';
import { FOODS, emojiFor } from '../lib/foodfinder';

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

/** Soft illustrated backdrop: water, parks, blocks and roads. The seed makes each place look different. */
function Backdrop({ seed }: { seed: string }) {
  const h = hash(seed);
  const wx = 55 + (h % 30), wy = 10 + ((h >> 3) % 60);
  const roads = [0, 1, 2, 3].map((i) => { const y = 15 + i * 22 + ((h >> (i * 3)) % 7); return `M-5 ${y} C 25 ${y - 9}, 60 ${y + 9}, 105 ${y - 3}`; });
  const roadsV = [0, 1, 2].map((i) => { const x = 20 + i * 30 + ((h >> (i * 4)) % 8); return `M${x} -5 C ${x + 9} 30, ${x - 9} 65, ${x + 3} 105`; });
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id={`bg-${seed}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFF6EA" /><stop offset="1" stopColor="#FCE7D0" /></linearGradient>
        <pattern id={`dots-${seed}`} width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="0.25" fill="#E7C9A3" opacity="0.6" /></pattern>
      </defs>
      <rect width="100" height="100" fill={`url(#bg-${seed})`} />
      <rect width="100" height="100" fill={`url(#dots-${seed})`} />
      <ellipse cx={wx} cy={wy} rx="22" ry="11" fill="#BFE3F5" opacity="0.9" transform={`rotate(${(h % 40) - 20} ${wx} ${wy})`} />
      <ellipse cx={wx + 6} cy={wy + 3} rx="12" ry="5" fill="#A5D8F0" opacity="0.7" />
      <rect x={6 + (h % 8)} y="6" width="20" height="16" rx="6" fill="#CFEAC4" />
      <rect x={60 - (h % 10)} y="68" width="26" height="18" rx="8" fill="#CFEAC4" />
      {roads.map((d) => <path key={d} d={d} stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />)}
      {roadsV.map((d) => <path key={d} d={d} stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />)}
      {roads.map((d) => <path key={`c${d}`} d={d} stroke="#F3D9B8" strokeWidth="0.35" strokeDasharray="1.4 1.4" fill="none" />)}
      {Array.from({ length: 34 }, (_, i) => <rect key={i} x={4 + (i % 12) * 8 + ((h >> (i % 9)) % 3)} y={4 + Math.floor(i / 12) * 30 + ((h >> (i % 7)) % 9)} width="3.4" height="2.6" rx="0.6" fill="#EBD3B2" opacity="0.75" />)}
    </svg>
  );
}

function Compass() {
  return <div className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[11px] font-black shadow" aria-hidden="true"><span className="-mt-3 text-brand">N</span><span className="absolute h-3 w-0.5 rounded bg-brand" /></div>;
}

type PinProps = { x: number; y: number; emoji: string; label: string; selected: boolean; onClick: () => void; aria: string };
function Pin({ x, y, emoji, label, selected, onClick, aria }: PinProps) {
  return (
    <button type="button" onClick={(e) => { e.stopPropagation(); onClick(); }} aria-pressed={selected} aria-label={aria}
      className={`group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center ${selected ? 'z-20' : 'z-10 hover:z-20'}`} style={{ left: `${x}%`, top: `${y}%` }}>
      {selected && <span aria-hidden="true" className="map-ring absolute top-0 h-11 w-11 rounded-full bg-brand/40" />}
      <span className={`relative flex items-center justify-center rounded-full border-2 border-white text-lg shadow-lg transition ${selected ? 'h-11 w-11 bg-brand text-xl' : 'h-9 w-9 bg-white group-hover:scale-110'}`}>{emoji}</span>
      <span className={`mt-1 max-w-[7.5rem] truncate rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow sm:text-xs ${selected ? 'bg-ink text-white' : 'bg-white/95 text-ink'}`}>{label}</span>
    </button>
  );
}

function CampusMap() {
  const campusId = useStore((s) => s.campusId);
  const campus = getCampus(campusId);
  const box = useRef<HTMLDivElement>(null);
  const [spotId, setSpotId] = useState('library');
  const [tap, setTap] = useState<{ x: number; y: number } | null>(null);
  const today = dayKey(new Date());
  const all = useMemo(() => SPOTS.map((s) => spotInfo(s.id, campusId, today)!), [campusId, today]);
  const info = all.find((i) => i.spot.id === spotId) ?? all[0];

  const onMap = (e: MouseEvent) => {
    const b = box.current!.getBoundingClientRect();
    const x = ((e.clientX - b.left) / b.width) * MAP_W, y = ((e.clientY - b.top) / b.height) * MAP_H;
    setTap({ x: (x / MAP_W) * 100, y: (y / MAP_H) * 100 });
    setSpotId(nearestSpot(x, y).spot.id);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <div ref={box} onClick={onMap} className="relative w-full cursor-crosshair select-none overflow-hidden rounded-3xl border border-black/10 shadow-card" style={{ aspectRatio: `${MAP_W} / ${MAP_H}` }}>
        <Backdrop seed={`campus-${campusId}`} />
        <Compass />
        {tap && <span aria-hidden="true" className="map-ring absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-brand" style={{ left: `${tap.x}%`, top: `${tap.y}%` }} />}
        {all.map((i) => (
          <Pin key={i.spot.id} x={(i.spot.x / MAP_W) * 100} y={(i.spot.y / MAP_H) * 100} emoji={i.trending[0] ? emojiFor(i.trending[0].id) : '📍'} label={i.spot.name}
            selected={i.spot.id === spotId} onClick={() => { setSpotId(i.spot.id); setTap(null); }} aria={`${i.spot.name}: ${i.spot.vibe}`} />
        ))}
        <p className="absolute bottom-2 left-3 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-ink-muted">Tap anywhere · illustrated map of {campus?.name}</p>
      </div>

      <Card className="overflow-hidden" aria-live="polite">
        <div className="bg-gradient-to-r from-brand to-brand-dark p-4 text-white">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-white/80">Around you</p>
          <h2 className="text-2xl font-black">{info.spot.name}</h2>
          <p className="text-sm text-white/90">{info.spot.vibe} · {info.restaurants.length} places</p>
        </div>
        <div className="space-y-4 p-4">
          {info.restaurants.length === 0 ? <p className="text-sm text-ink-muted">Nothing delivers from this corner to {campus?.name} yet. Tap another spot.</p> : (
            <>
              {info.famous && (
                <Link to={`/restaurant/${info.famous.r.id}`} className="flex gap-3 rounded-2xl border border-black/5 bg-brand-soft/40 p-2 hover:border-brand">
                  <FoodImage src={imageUrl('restaurants', info.famous.r.id)} alt="" colors={info.famous.r.colors} className="h-16 w-20 shrink-0 rounded-xl" />
                  <div className="min-w-0 text-sm">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-brand-dark">⭐ Famous here</p>
                    <p className="truncate font-extrabold">{info.famous.r.name}</p>
                    <p className="truncate text-ink-muted">{info.famous.dish ? `Try ${info.famous.dish.name} · ${inr(info.famous.dish.price)}` : info.famous.r.cuisine}</p>
                  </div>
                </Link>
              )}
              <div>
                <p className="mb-2 text-sm font-extrabold">Trending today</p>
                <div className="flex flex-wrap gap-2">
                  {info.trending.map((t, i) => <Link key={t.id} to={`/snap?food=${t.id}`} className="inline-flex min-h-[40px] items-center gap-1 rounded-full bg-brand-soft px-3 text-sm font-bold text-brand-dark hover:ring-2 hover:ring-brand">{emojiFor(t.id)} #{i + 1} {t.label}</Link>)}
                </div>
              </div>
              {info.offers.length > 0 && (
                <div>
                  <p className="mb-2 text-sm font-extrabold">Offers going on</p>
                  <ul className="space-y-1.5 text-sm">
                    {info.offers.map((r) => <li key={r.id}><Link to={`/restaurant/${r.id}`} className="font-bold hover:underline">{r.name}</Link> <Pill tone="brand">{r.offer}</Pill></li>)}
                  </ul>
                </div>
              )}
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

const MAX_NEAR_KM = 60;

function CityExplorer() {
  const [landmark, setLandmark] = useState<Landmark>(LANDMARKS[0]);
  const [you, setYou] = useState<Pt | null>(null);
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [locating, setLocating] = useState(false);
  const city = landmark.city;
  const inCity = useMemo(() => landmarksIn(city), [city]);
  const youHere = you && nearestLandmark(you).landmark.city === city ? you : null;
  const pts = useMemo(() => project(inCity, youHere), [inCity, youHere]);
  const sel = pts.items[inCity.findIndex((l) => l.id === landmark.id)];
  const results = searchLandmarks(q);
  const km = you ? distanceKm(you, landmark) : null;
  const foodLabel = new Map(FOODS.map((f) => [f.id, f.label]));

  const locate = () => {
    if (!('geolocation' in navigator)) { setNote('Your browser cannot share location. Pick a place below.'); return; }
    setLocating(true); setNote('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        const near = nearestLandmark(here);
        setLocating(false);
        if (near.km > MAX_NEAR_KM) { setNote(`We do not have landmarks within ${MAX_NEAR_KM} km of you yet. Pick a city below to explore.`); setYou(null); return; }
        setYou(here); setLandmark(near.landmark);
        setNote(`You are about ${near.km < 1 ? 'under 1' : near.km.toFixed(1)} km from ${near.landmark.name}.`);
      },
      () => { setLocating(false); setNote('Location is off, so pick a city or search for a place instead.'); },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={locate} disabled={locating} className="min-h-[44px] rounded-full bg-brand px-5 font-extrabold text-white shadow-md hover:bg-brand-dark disabled:opacity-60">{locating ? 'Finding you…' : '📍 Use my location'}</button>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="City">
            {CITIES.map((c) => <button key={c} type="button" aria-pressed={c === city} onClick={() => setLandmark(landmarksIn(c)[0])} className={`min-h-[40px] rounded-full border px-3 text-sm font-bold ${c === city ? 'border-ink bg-ink text-white' : 'border-black/10 bg-white hover:border-brand'}`}>{c}</button>)}
          </div>
          <div className="relative min-w-[200px] flex-1">
            <input aria-label="Search a place" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a place, e.g. Victoria Memorial" className="min-h-[44px] w-full rounded-xl border border-black/10 px-4 outline-none focus:border-brand" />
            {results.length > 0 && (
              <ul className="absolute z-30 mt-1 w-full rounded-xl border border-black/10 bg-white p-1 shadow-lg">
                {results.map((l) => <li key={l.id}><button type="button" onClick={() => { setLandmark(l); setQ(''); }} className="block min-h-[40px] w-full rounded-lg px-3 text-left text-sm hover:bg-brand-soft"><b>{l.name}</b> <span className="text-ink-muted">· {l.city}</span></button></li>)}
              </ul>
            )}
          </div>
        </div>
        {note && <p role="status" className="text-sm font-bold text-brand-dark">{note}</p>}
        <p className="text-xs text-ink-muted">Your location stays in your browser. It is only used to find the nearest place and is never sent to us or saved.</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
        <div className="relative w-full overflow-hidden rounded-3xl border border-black/10 shadow-card" style={{ aspectRatio: '4 / 3' }} role="group" aria-label={`Schematic map of ${city} landmarks`}>
          <Backdrop seed={city} />
          <Compass />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
            {pts.you && sel && <line x1={pts.you.x} y1={pts.you.y} x2={sel.x} y2={sel.y} stroke="#FC8019" strokeWidth="0.7" strokeDasharray="1.6 1.2" strokeLinecap="round" />}
          </svg>
          {inCity.map((l, i) => (
            <Pin key={l.id} x={pts.items[i].x} y={pts.items[i].y} emoji={emojiFor(l.foods[0].food)} label={l.name} selected={l.id === landmark.id} onClick={() => setLandmark(l)} aria={`${l.name}: ${l.blurb}`} />
          ))}
          {pts.you && (
            <span role="img" aria-label="You are here" className="absolute z-30 h-4 w-4 -translate-x-1/2 -translate-y-1/2" style={{ left: `${pts.you.x}%`, top: `${pts.you.y}%` }}>
              <span aria-hidden="true" className="map-ring absolute inset-0 rounded-full bg-blue-500/40" />
              <span className="absolute inset-0 rounded-full border-2 border-white bg-blue-500 shadow" />
            </span>
          )}
          <p className="absolute bottom-2 left-3 rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-ink-muted">Schematic, not to scale</p>
        </div>

        <Card className="overflow-hidden" aria-live="polite">
          <div className="bg-gradient-to-r from-brand to-brand-dark p-4 text-white">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-white/80">{landmark.city}{km !== null && ` · ${km < 1 ? 'under 1' : km.toFixed(1)} km from you`}</p>
            <h2 className="text-2xl font-black">{landmark.name}</h2>
            <p className="text-sm text-white/90">{landmark.blurb}</p>
          </div>
          <div className="space-y-4 p-4">
            <div>
              <p className="mb-2 text-sm font-extrabold">Famous to eat around here</p>
              <ul className="space-y-2">
                {landmark.foods.map((f) => (
                  <li key={f.name} className="flex items-center gap-3 rounded-2xl border border-black/5 bg-brand-soft/40 p-2">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-2xl shadow-sm" aria-hidden="true">{emojiFor(f.food)}</span>
                    <span className="min-w-0 flex-1 text-sm font-extrabold">{f.name}</span>
                    <Link to={`/snap?food=${f.food}`} className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-brand-dark shadow-sm hover:ring-2 hover:ring-brand">Get {foodLabel.get(f.food)?.toLowerCase()} on campus →</Link>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <p className="mb-2 text-sm font-extrabold">Other places in {city}</p>
              <div className="flex flex-wrap gap-2">
                {inCity.filter((l) => l.id !== landmark.id).map((l) => <button key={l.id} type="button" onClick={() => setLandmark(l)} className="min-h-[40px] rounded-full border border-black/10 px-3 text-sm font-bold hover:border-brand">{l.name}</button>)}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

export default function FoodMap() {
  const [mode, setMode] = useState<'city' | 'campus'>('city');
  const tab = (m: 'city' | 'campus', label: string) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${mode === m ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{label}</button>
  );
  return (
    <div className="space-y-5">
      <SectionTitle page title={`🗺️ ${MAP_NAME}`} sub={mode === 'city' ? 'Going somewhere? See the famous places near you and what to eat there. Places and foods are a hand-picked guide on a simple schematic map.' : 'Tap anywhere around campus to see what is famous and trending. Illustrated from our sample campus data.'} />
      <div role="tablist" aria-label="Map type" className="flex gap-2">{tab('city', '🌆 Around the city')}{tab('campus', '🎓 Around campus')}</div>
      {mode === 'city' ? <CityExplorer /> : <CampusMap />}
    </div>
  );
}
