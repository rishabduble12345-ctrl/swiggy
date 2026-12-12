import { ASSISTANT_NAME, CHARTS_NAME, GATE_NAME, GOALS_NAME, MAP_NAME, TIFFIN_NAME } from '../lib/brand';
import { Reveal, Spot } from '../components/fx';
import { useAssistant } from '../components/AssistantProvider';
import { balance, dayStreak } from '../lib/aura';
import { todayIST } from '../lib/tiffin';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { BANNERS, CATEGORIES, CAMPUSES, RESTAURANTS, getCampus, listRestaurantsFor } from '../data/repository';
import { imageUrl } from '../data/images';
import { useStore } from '../store';
import { rankRestaurants, inr } from '../lib/logic';
import { cookOrOrderNudge, greeting } from '../lib/nudge';
import { dayKey } from '../lib/pass';
import RestaurantCard from '../components/RestaurantCard';
import { FoodImage } from '../components/FoodImage';
import { Button, Card, SectionTitle } from '../components/ui';

function BannerCarousel() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (paused || reduce) return;
    const t = setInterval(() => setI((n) => (n + 1) % BANNERS.length), 6000);
    return () => clearInterval(t);
  }, [paused, reduce]);
  const b = BANNERS[i];
  const step = (d: number) => setI((n) => (n + d + BANNERS.length) % BANNERS.length);
  return (
    <section
      aria-roledescription="carousel"
      aria-label="Campus banners"
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <motion.div key={b.id} initial={{ opacity: 0.2 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
        <Link to={b.href} className="relative block overflow-hidden rounded-3xl shadow-card">
          <FoodImage src={imageUrl('banners', b.id)} alt="" colors={b.colors} className="h-56 w-full sm:h-72" eager />
          <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/30 to-transparent p-5 text-white sm:p-8">
            <h2 className="max-w-xl text-2xl font-black leading-tight sm:text-4xl">{b.title}</h2>
            <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-base">{b.body}</p>
          </div>
        </Link>
      </motion.div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex gap-2" role="group" aria-label="Choose a banner">
          {BANNERS.map((x, n) => (
            <button
              key={x.id}
              type="button"
              aria-label={`Show banner ${n + 1}: ${x.title}`}
              aria-current={n === i}
              onClick={() => setI(n)}
              className={`h-3 rounded-full transition-all ${n === i ? 'w-8 bg-brand' : 'w-3 bg-black/20'}`}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => step(-1)} aria-label="Previous banner" className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black">‹</button>
          <button type="button" onClick={() => step(1)} aria-label="Next banner" className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black">›</button>
        </div>
      </div>
    </section>
  );
}


type TileProps = { to?: string; onClick?: () => void; emoji: string; title: string; body: string; tone: string; span?: string; variant?: 'tall' | 'wide' | 'small'; tag?: string };

function Tile({ to, onClick, emoji, title, body, tone, span = '', variant = 'small', tag }: TileProps) {
  const big = variant === 'tall';
  const wide = variant === 'wide';
  const inner = (
    <>
      <span className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 rounded-full bg-white/15 blur-2xl transition-all duration-500 group-hover:scale-125 group-hover:bg-white/25" aria-hidden="true" />
      <span className={`pointer-events-none absolute -bottom-4 -right-2 select-none opacity-[0.14] transition-transform duration-500 group-hover:rotate-6 group-hover:scale-110 ${big ? 'text-[11rem]' : 'text-8xl'}`} aria-hidden="true">{emoji}</span>
      <span className={`relative grid shrink-0 place-items-center rounded-2xl bg-white/20 shadow-inner ring-1 ring-white/30 backdrop-blur transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110 ${big ? 'h-20 w-20 text-5xl' : 'h-14 w-14 text-3xl'}`} aria-hidden="true">{emoji}</span>
      <span className={`relative block ${wide ? '' : 'mt-auto'}`}>
        {tag && <span className="mb-1 inline-block rounded-full bg-white/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider">{tag}</span>}
        <span className={`block font-display font-black leading-tight ${big ? 'text-4xl' : 'text-xl'}`}>{title}</span>
        <span className={`mt-1 block text-white/90 ${big ? 'max-w-sm text-base' : 'text-sm'}`}>{body}</span>
      </span>
      <span className="absolute bottom-4 right-4 grid h-8 w-8 place-items-center rounded-full bg-white text-sm font-black text-ink opacity-0 shadow-lg transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 translate-x-2" aria-hidden="true">→</span>
    </>
  );
  const cls = `group lift relative isolate flex h-full w-full overflow-hidden rounded-[1.75rem] p-5 text-left text-white shadow-card ${wide ? 'min-h-[120px] items-center gap-4' : 'min-h-[168px] flex-col gap-3'} ${big ? 'min-h-[280px] sm:p-7' : ''} ${tone}`;
  return <Spot className={`rounded-[1.75rem] ${span}`}>{to ? <Link to={to} className={cls}>{inner}</Link> : <button type="button" onClick={onClick} className={cls}>{inner}</button>}</Spot>;
}

/** The extra features as a grid of tiles. */
function Bento() {
  const log = useStore((s) => s.auraLog ?? []);
  const days = useStore((s) => s.gameDays ?? []);
  const a = useAssistant();
  const streak = dayStreak(days, todayIST());
  return (
    <Reveal>
      <section aria-labelledby="bento-title">
        <SectionTitle title="More than ordering" sub="Games, rewards and campus tools made for you." />
        <h2 id="bento-title" className="sr-only">Features</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Tile variant="tall" span="col-span-2 lg:col-span-3 lg:row-span-2" to="/aura" emoji="🏆" title={GOALS_NAME} tag={streak ? `${streak}-day streak 🔥` : 'Win rewards'} body={`${balance(log)} Aura. Daily food games, healthy streaks and head-to-head challenges.`} tone="bg-gradient-to-br from-[#FF9A3D] via-[#F76B1C] to-[#B93A0B]" />
          <Tile variant="wide" span="col-span-2 lg:col-span-3" to="/charts" emoji="📊" title={CHARTS_NAME} tag="Trust beats ads" body="Upvote dishes. Order what campus trusts." tone="bg-gradient-to-br from-violet-600 via-indigo-700 to-indigo-950" />
          <Tile variant="wide" span="col-span-2 lg:col-span-3" to="/gate-run" emoji="🚪" title={GATE_NAME} tag="Up to ₹30 off" body="One rider per meal, checked against your gate time. Order in the window, win Jhund Bonus." tone="bg-gradient-to-br from-teal-500 via-emerald-700 to-teal-950" />
          <Tile span="lg:col-span-2" to="/snap" emoji="📸" title="Snap & Eat" body="Photo a dish, find who sells it." tone="bg-gradient-to-br from-fuchsia-500 to-purple-800" />
          <Tile span="lg:col-span-2" onClick={() => { a.setMode('mood'); a.setOpen(true); }} emoji="🤔" title="Kya khaun?" body={`Tell ${ASSISTANT_NAME} your mood.`} tone="bg-gradient-to-br from-sky-500 to-indigo-800" />
          <Tile span="lg:col-span-2" to="/map" emoji="🗺️" title={MAP_NAME} body="What is famous near you." tone="bg-gradient-to-br from-emerald-500 to-teal-800" />
          <Tile span="lg:col-span-2" to="/tiffin" emoji="🍱" title={TIFFIN_NAME} body="Monthly meals by time slot." tone="bg-gradient-to-br from-amber-500 to-orange-800" />
          <Tile span="lg:col-span-2" to="/wrapped" emoji="✨" title="Swaad Wrap" body="Your food year, story style." tone="bg-gradient-to-br from-rose-500 to-pink-800" />
          <Tile span="lg:col-span-2" to="/dineout" emoji="🥂" title="Dineout" body="Book a table, fill your passport." tone="bg-gradient-to-br from-slate-600 to-slate-950" />
        </div>
      </section>
    </Reveal>
  );
}

export default function Home() {
  const campusId = useStore((s) => s.campusId);
  const examWeek = useStore((s) => s.examWeek);
  const dismissed = useStore((s) => s.dismissed);
  const dismiss = useStore((s) => s.dismiss);
  const recordPassChoice = useStore((s) => s.recordPassChoice);
  const orders = useStore((s) => s.orders);
  const name = useStore((s) => s.memberName);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  const now = new Date();
  const nudge = cookOrOrderNudge(now, examWeek);
  const showNudge = nudge && !dismissed[nudge.key];

  const picks = useMemo(
    () => rankRestaurants(listRestaurantsFor(campusId).filter((r) => r.campusPick), 'top').slice(0, 6),
    [campusId],
  );

  // Recent restaurants, newest order first, no duplicates.
  const again = useMemo(() => {
    const seen = new Set<string>();
    const out: typeof RESTAURANTS = [];
    for (const o of orders) {
      const r = RESTAURANTS.find((x) => x.name === o.restaurantName || x.id === o.restaurantId);
      if (r && !seen.has(r.id)) { seen.add(r.id); out.push(r); }
      if (out.length === 3) break;
    }
    return out;
  }, [orders]);

  return (
    <div className="space-y-8">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-[#1C1C1C] p-6 text-white shadow-card sm:p-10" aria-label="Welcome">
        <div className="blob-a pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full bg-brand/60 blur-3xl" aria-hidden="true" />
        <div className="blob-b pointer-events-none absolute -bottom-28 right-10 h-80 w-80 rounded-full bg-amber-400/40 blur-3xl" aria-hidden="true" />
        <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-60" aria-hidden="true" />
        <span className="floaty pointer-events-none absolute right-[8%] top-[14%] hidden text-6xl sm:block" style={{ '--r': '-8deg' } as React.CSSProperties} aria-hidden="true">🍜</span>
        <span className="floaty pointer-events-none absolute right-[22%] top-[52%] hidden text-5xl [animation-delay:1.2s] sm:block" style={{ '--r': '10deg' } as React.CSSProperties} aria-hidden="true">🍕</span>
        <span className="floaty pointer-events-none absolute right-[4%] bottom-[10%] hidden text-5xl [animation-delay:2.4s] md:block" style={{ '--r': '-4deg' } as React.CSSProperties} aria-hidden="true">🥤</span>
        <p className="text-sm font-bold text-white/80">{greeting(now.getHours())}{name ? `, ${name}` : ''}. Ordering to {campus.name}, {campus.deliveryPoint}.</p>
        <h1 className="mt-2 max-w-2xl text-4xl font-black leading-[1.05] sm:text-6xl">What are we <span className="shimmer-text">having tonight?</span></h1>
        <p className="mt-3 max-w-xl text-white/80">Hostel-friendly food, group savings, daily games and rewards. All in one campus app.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/discover" className="btn-primary inline-flex min-h-[48px] items-center rounded-full px-6 font-extrabold text-white">Browse restaurants →</Link>
          <Link to="/aura" className="inline-flex min-h-[48px] items-center rounded-full border border-white/30 bg-white/10 px-6 font-extrabold text-white backdrop-blur transition hover:bg-white/20">Play for {GOALS_NAME}</Link>
        </div>
      </section>

      <BannerCarousel />

      {showNudge && nudge && (
        <Card role="status" className="flex flex-wrap items-center justify-between gap-4 border-brand/30 bg-brand-soft/60 p-5">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wide text-brand-dark">{nudge.title} · Cook or order?</p>
            <p className="mt-1 font-bold">{nudge.body}</p>
          </div>
          <div className="flex gap-2">
            <Link to={nudge.href} onClick={() => recordPassChoice(dayKey(now))}><Button>Start a group order</Button></Link>
            <Button variant="ghost" onClick={() => dismiss(nudge.key)} aria-label="Dismiss this suggestion">Not now</Button>
          </div>
        </Card>
      )}

      <Bento />

      <Reveal><section aria-labelledby="categories-title">
        <SectionTitle title="Browse by craving" sub="Tap a tile to see matching restaurants." />
        <h2 id="categories-title" className="sr-only">Categories</h2>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <Link to={c.href} className="group block overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
                <FoodImage src={imageUrl('categories', c.id)} alt={c.name} colors={c.colors} className="h-24 w-full sm:h-28" />
                <span className="block px-3 py-2 text-sm font-bold group-hover:text-brand-dark">{c.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section></Reveal>

      <section aria-labelledby="picks-title">
        <SectionTitle title="Campus Picks" sub={`Restaurants that deliver to ${campus.name}, ranked by rating and reviews.`} action={<Link className="font-bold text-brand-dark" to="/discover?picks=1">See all</Link>} />
        <h2 id="picks-title" className="sr-only">Campus Picks</h2>
        {picks.length === 0 ? (
          <Card className="p-6 text-center text-ink-muted">No Campus Picks for this campus yet. <Link className="font-bold text-brand-dark" to="/discover">Browse all restaurants</Link>.</Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {picks.map((r) => <RestaurantCard key={r.id} r={r} />)}
          </div>
        )}
      </section>

      {again.length > 0 && (
        <section aria-labelledby="again-title">
          <SectionTitle title="Order again" sub="From places you have ordered from before." />
          <h2 id="again-title" className="sr-only">Order again</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {again.map((r) => <RestaurantCard key={r.id} r={r} />)}
          </div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col justify-between gap-4 p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Campus Pass</p>
            <h2 className="mt-1 text-xl font-black">Free delivery on pilot campuses</h2>
            <p className="mt-2 text-sm text-ink-muted">Streak badges for cooking or ordering on purpose, and a referral card for your hostel.</p>
          </div>
          <Link to="/campus-pass"><Button variant="outline">See Campus Pass</Button></Link>
        </Card>
        <Card className="flex flex-col justify-between gap-4 p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Campus supply</p>
            <h2 className="mt-1 text-xl font-black">{CAMPUSES.length} campuses, one cut-off</h2>
            <p className="mt-2 text-sm text-ink-muted">Group orders close at 8:30 pm by default. Every order shows its arrival window before you pay. Average order on the sample dataset: {inr(480)}.</p>
          </div>
          <Link to="/group"><Button variant="outline">Start a group order</Button></Link>
        </Card>
      </div>
    </div>
  );
}
