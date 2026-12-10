import { Link } from 'react-router-dom';
import type { Restaurant } from '../data/campus';
import { whyThisRank } from '../lib/logic';
import { Pill } from './ui';

export default function RestaurantCard({ r, showWhy = true }: { r: Restaurant; showWhy?: boolean }) {
  return (
    <Link to={`/restaurant/${r.id}`} className="group block overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-brand">
      <div className="flex h-32 items-center justify-center text-6xl" style={{ background: `linear-gradient(135deg, ${r.colors[0]}, ${r.colors[1]})` }} aria-hidden="true">
        <span className="drop-shadow-sm transition group-hover:scale-110">{r.emoji}</span>
      </div>
      <div className="space-y-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-extrabold leading-tight">{r.name}</h3>
          <Pill tone={r.rating >= 4.4 ? 'ok' : 'neutral'}>★ {r.rating.toFixed(1)}</Pill>
        </div>
        <p className="text-sm text-ink-muted">{r.cuisine} · {'₹'.repeat(r.priceBand)}</p>
        <p className="text-sm text-ink-muted">{r.etaMinutes} min · {r.ratingCount.toLocaleString('en-IN')} ratings</p>
        <p className="text-sm font-bold text-brand-dark">{r.offer}</p>
        {showWhy && <p className="text-xs text-ink-muted">{whyThisRank(r)}</p>}
      </div>
    </Link>
  );
}
