import { useMemo, useRef, useState, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { getCampus } from '../data/repository';
import { imageUrl } from '../data/images';
import { FoodImage } from '../components/FoodImage';
import { MAP_H, MAP_W, SPOTS, nearestSpot, spotInfo } from '../lib/foodmap';
import { dayKey } from '../lib/pass';
import { Card, Pill, SectionTitle } from '../components/ui';
import { CITIES, LANDMARKS, type Landmark } from '../data/landmarks';
import { distanceKm, landmarksIn, nearestLandmark, project, searchLandmarks, type Pt } from '../lib/geo';
import { FOODS } from '../lib/foodfinder';
import { inr } from '../lib/logic';

function CampusMap() {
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

const FOOD_LABEL = new Map(FOODS.map((f) => [f.id, f.label]));
const MAX_NEAR_KM = 60;

function CityExplorer() {
  const [landmark, setLandmark] = useState<Landmark>(LANDMARKS[0]);
  const [you, setYou] = useState<Pt | null>(null);
  const [note, setNote] = useState('');
  const [q, setQ] = useState('');
  const [locating, setLocating] = useState(false);
  const city = landmark.city;
  const inCity = useMemo(() => landmarksIn(city), [city]);
  const youHere = you && distanceKm(you, nearestLandmark(you).landmark) <= MAX_NEAR_KM ? you : null;
  const pts = useMemo(() => project(inCity, youHere && nearestLandmark(youHere).landmark.city === city ? youHere : null), [inCity, youHere, city]);
  const results = searchLandmarks(q);
  const km = youHere ? distanceKm(youHere, landmark) : null;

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
          <button type="button" onClick={locate} disabled={locating} className="min-h-[44px] rounded-full bg-brand px-5 font-extrabold text-white disabled:opacity-60">{locating ? 'Finding you…' : '📍 Use my location'}</button>
          <label className="text-sm font-bold">City
            <select value={city} onChange={(e) => setLandmark(landmarksIn(e.target.value)[0])} className="ml-2 min-h-[44px] rounded-xl border border-black/10 bg-white px-3 font-normal">
              {CITIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
          <div className="relative min-w-[200px] flex-1">
            <input aria-label="Search a place" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a place, e.g. Victoria Memorial" className="min-h-[44px] w-full rounded-xl border border-black/10 px-4 outline-none focus:border-brand" />
            {results.length > 0 && (
              <ul className="absolute z-20 mt-1 w-full rounded-xl border border-black/10 bg-white p-1 shadow-lg">
                {results.map((l) => <li key={l.id}><button type="button" onClick={() => { setLandmark(l); setQ(''); }} className="block min-h-[40px] w-full rounded-lg px-3 text-left text-sm hover:bg-brand-soft"><b>{l.name}</b> <span className="text-ink-muted">· {l.city}</span></button></li>)}
              </ul>
            )}
          </div>
        </div>
        {note && <p role="status" className="text-sm font-bold text-brand-dark">{note}</p>}
        <p className="text-xs text-ink-muted">Your location stays in your browser. It is only used to find the nearest place and is never sent to us or saved.</p>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-start">
        <div className="relative w-full overflow-hidden rounded-2xl border border-black/10 bg-[#F4EFE6] shadow-card" style={{ aspectRatio: '4 / 3' }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`Schematic map of ${city} landmarks. Use the place buttons to choose one.`}>
            {[20, 40, 60, 80].map((v) => <g key={v}><line x1={v} y1="0" x2={v} y2="100" stroke="#fff" strokeWidth="0.8" /><line x1="0" y1={v} x2="100" y2={v} stroke="#fff" strokeWidth="0.8" /></g>)}
            {inCity.map((l, i) => l.id !== landmark.id && <line key={l.id} x1={pts.items[inCity.indexOf(landmark)].x} y1={pts.items[inCity.indexOf(landmark)].y} x2={pts.items[i].x} y2={pts.items[i].y} stroke="#E5DCCB" strokeWidth="0.5" strokeDasharray="1.5 1.5" />)}
          </svg>
          {inCity.map((l, i) => (
            <button key={l.id} type="button" onClick={() => setLandmark(l)} aria-pressed={l.id === landmark.id} aria-label={`${l.name}: ${l.blurb}`}
              className={`absolute max-w-[40%] -translate-x-1/2 -translate-y-full truncate rounded-full px-2 py-1 text-[10px] font-extrabold shadow-md sm:text-xs ${l.id === landmark.id ? 'z-10 bg-brand text-white ring-2 ring-white' : 'bg-white text-ink hover:bg-brand-soft'}`}
              style={{ left: `${pts.items[i].x}%`, top: `${pts.items[i].y}%` }}>📍 {l.name}</button>
          ))}
          {pts.you && <span role="img" aria-label="You are here" className="absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-blue-500 shadow-[0_0_0_6px_rgba(59,130,246,0.25)]" style={{ left: `${pts.you.x}%`, top: `${pts.you.y}%` }} />}
          <p className="absolute bottom-1 right-2 text-[10px] text-ink-muted">Schematic, not to scale</p>
        </div>

        <Card className="space-y-4 p-4" aria-live="polite">
          <div>
            <h2 className="text-xl font-extrabold">{landmark.name}</h2>
            <p className="text-sm text-ink-muted">{landmark.city} · {landmark.blurb}{km !== null && ` · ${km < 1 ? 'under 1' : km.toFixed(1)} km from you`}</p>
          </div>
          <div>
            <p className="mb-2 text-sm font-extrabold">Famous to eat around here</p>
            <ul className="space-y-2">
              {landmark.foods.map((f) => (
                <li key={f.name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 p-2 text-sm">
                  <span className="font-bold">🔥 {f.name}</span>
                  <Link to={`/snap?food=${f.food}`} className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-extrabold text-brand-dark hover:ring-2 hover:ring-brand">Get {FOOD_LABEL.get(f.food)?.toLowerCase()} on campus →</Link>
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
        </Card>
      </div>
    </div>
  );
}

export default function FoodMap() {
  const [mode, setMode] = useState<'city' | 'campus'>('city');
  const tab = (m: 'city' | 'campus', label: string) => (
    <button type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${mode === m ? 'bg-brand text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{label}</button>
  );
  return (
    <div className="space-y-5">
      <SectionTitle page title="🗺️ Food map" sub={mode === 'city' ? 'Going somewhere? See the famous places near you and what to eat there. Places and foods are a hand-picked guide, shown on a simple schematic map.' : 'Tap anywhere around campus to see what is famous and trending. Illustrated from our sample campus data.'} />
      <div role="tablist" aria-label="Map type" className="flex gap-2">{tab('city', '🌆 Around the city')}{tab('campus', '🎓 Around campus')}</div>
      {mode === 'city' ? <CityExplorer /> : <CampusMap />}
    </div>
  );
}
