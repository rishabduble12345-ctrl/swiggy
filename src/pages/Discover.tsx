import { useMemo, useState } from 'react';
import { RESTAURANTS } from '../data/repository';
import { rankRestaurants, type RankSort } from '../lib/logic';
import RestaurantCard from '../components/RestaurantCard';
import { Card, Pill, SectionTitle } from '../components/ui';
import { CAMPUS } from '../data/repository';

const sorts: { id: RankSort; label: string }[] = [
  { id: 'top', label: 'Top rated' },
  { id: 'eta', label: 'Fastest arrival' },
  { id: 'price', label: 'Lowest price' },
];

export default function Discover() {
  const [q, setQ] = useState('');
  const [veg, setVeg] = useState(false);
  const [sort, setSort] = useState<RankSort>('top');

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const filtered = RESTAURANTS.filter(
      (r) => (!term || r.name.toLowerCase().includes(term) || r.cuisine.toLowerCase().includes(term)) && (!veg || r.veg),
    );
    return rankRestaurants(filtered, sort);
  }, [q, veg, sort]);

  // Supply health: how many restaurants can reach the campus within 40 minutes.
  const reachable = RESTAURANTS.filter((r) => r.etaMinutes <= 40).length;
  const health = reachable >= 4 ? { tone: 'ok' as const, label: 'Healthy' } : reachable >= 2 ? { tone: 'brand' as const, label: 'Thin' } : { tone: 'late' as const, label: 'Low' };

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <div className="text-xs font-bold uppercase tracking-wide text-ink-muted">Campus supply to {CAMPUS.deliveryPoint}</div>
          <div className="mt-1 text-sm"><b>{reachable}</b> restaurants reach campus within 40 minutes. Group orders need at least four.</div>
        </div>
        <Pill tone={health.tone}>{health.label} supply</Pill>
      </Card>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <label className="flex-1">
          <span className="sr-only">Search restaurants or cuisines</span>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search restaurants or cuisines"
            className="w-full rounded-xl border border-black/10 bg-white px-4 py-3 text-base outline-none focus:border-brand"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filters">
          <button
            type="button"
            aria-pressed={veg}
            onClick={() => setVeg((v) => !v)}
            className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${veg ? 'border-ok bg-green-50 text-ok' : 'border-black/10 bg-white'}`}
          >
            Veg options
          </button>
          {sorts.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
              className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${sort === s.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white'}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <SectionTitle title="Discover restaurants" page sub={`${list.length} restaurants · ranked by rating, then by number of reviews. Each card explains its rank.`} />
      {list.length === 0 ? (
        <Card className="p-8 text-center text-ink-muted">No restaurants match. Try another search or clear the veg filter.</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((r) => <RestaurantCard key={r.id} r={r} />)}
        </div>
      )}
    </div>
  );
}
