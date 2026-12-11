import { FoodImage } from './FoodImage';
import { imageUrl } from '../data/images';
import { Link } from 'react-router-dom';
import type { Restaurant } from '../data/repository';
import { whyThisRank } from '../lib/logic';
import type { Deal } from '../lib/deals';
import { DealChips } from './JugaadPanel';

export default function RestaurantCard({ r, showWhy = true, deal, pinned = false }: { r: Restaurant; showWhy?: boolean; deal?: Deal; pinned?: boolean }) {
  return (
    <Link to={`/restaurant/${r.id}`} className={`group block overflow-hidden rounded-3xl border bg-white ${pinned ? 'border-brand ring-2 ring-brand/30' : 'border-black/5'} shadow-card lift focus-visible:outline-brand`}>
      <div className="relative overflow-hidden">
        <FoodImage src={imageUrl('restaurants', r.id)} alt={r.name} colors={r.colors} className="h-40 transition-transform duration-500 group-hover:scale-105" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/70 to-transparent" aria-hidden="true" />
        <span className={`absolute left-3 top-3 rounded-full px-2.5 py-1 text-xs font-black shadow ${r.rating >= 4.4 ? 'bg-ok text-white' : 'bg-white text-ink'}`}>★ {r.rating.toFixed(1)}</span>
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs font-extrabold text-ink shadow backdrop-blur">⏱ {r.etaMinutes} min</span>
        {r.offer && <span className="absolute bottom-3 left-3 right-3 truncate text-sm font-extrabold text-white drop-shadow">🏷️ {r.offer}</span>}
      </div>
      <div className="space-y-1.5 p-4">
        <h3 className="text-base font-extrabold leading-tight">{r.name}</h3>
        <p className="text-sm text-ink-muted">{r.cuisine} · {'₹'.repeat(r.priceBand)} · {r.ratingCount.toLocaleString('en-IN')} ratings</p>
        {deal && <DealChips deal={deal} />}
        {showWhy && <p className="text-xs text-ink-muted">{whyThisRank(r)}</p>}
      </div>
    </Link>
  );
}
