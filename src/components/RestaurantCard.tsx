import { FoodImage } from './FoodImage';
import { imageUrl } from '../data/images';
import { Link } from 'react-router-dom';
import type { Restaurant } from '../data/repository';
import { whyThisRank } from '../lib/logic';
import { Pill } from './ui';
import type { Deal } from '../lib/deals';
import { DealChips } from './JugaadPanel';

export default function RestaurantCard({ r, showWhy = true, deal, pinned = false }: { r: Restaurant; showWhy?: boolean; deal?: Deal; pinned?: boolean }) {
  return (
    <Link to={`/restaurant/${r.id}`} className={`group block overflow-hidden rounded-2xl border bg-white ${pinned ? 'border-brand ring-2 ring-brand/30' : 'border-black/5'} shadow-card transition hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-brand`}>
      <FoodImage src={imageUrl('restaurants', r.id)} alt={r.name} colors={r.colors} className="h-32" />
      <div className="space-y-1.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-base font-extrabold leading-tight">{r.name}</h3>
          <Pill tone={r.rating >= 4.4 ? 'ok' : 'neutral'}>★ {r.rating.toFixed(1)}</Pill>
        </div>
        <p className="text-sm text-ink-muted">{r.cuisine} · {'₹'.repeat(r.priceBand)}</p>
        <p className="text-sm text-ink-muted">{r.etaMinutes} min · {r.ratingCount.toLocaleString('en-IN')} ratings</p>
        <p className="text-sm font-bold text-brand-dark">{r.offer}</p>
        {deal && <DealChips deal={deal} />}
        {showWhy && <p className="text-xs text-ink-muted">{whyThisRank(r)}</p>}
      </div>
    </Link>
  );
}
