import { GOALS_NAME } from '../lib/brand';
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
      <div>
        <p className="text-sm font-bold text-ink-muted">{greeting(now.getHours())}{name ? `, ${name}` : ''}. Ordering to {campus.name}, {campus.deliveryPoint}.</p>
        <h1 className="mt-1 text-3xl font-black leading-tight sm:text-4xl">What are we having tonight?</h1>
      </div>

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

      <Link to="/shabaash" className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-gradient-to-r from-brand to-[#E8590C] p-5 text-white shadow-card">
        <span className="min-w-0"><span className="block text-xs font-bold uppercase tracking-wide text-white/90">📣 We cheer for every goal</span><span className="block text-xl font-black">{GOALS_NAME}: bet on yourself</span><span className="block text-sm text-white/95">Pledge a run, a score or a win. Prove it and earn a reward on your next order.</span></span>
        <span className="rounded-full bg-white px-4 py-2 text-sm font-extrabold text-brand-dark">Set a goal →</span>
      </Link>

      <section aria-labelledby="categories-title">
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
      </section>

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
