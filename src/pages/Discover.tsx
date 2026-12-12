import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DISHES, RESTAURANTS, getCampus, listRestaurantsFor, CAMPUSES } from '../data/repository';
import {
  DEFAULT_FILTERS, PAGE_SIZE, SORTS, activeFilterCount, applyFilters, filtersToParams,
  paramsToFilters, sortRestaurants, suggest, windowPage, type CostFilter, type DeliveryLimit, type Filters, type SortId,
} from '../lib/browse';
import { useStore } from '../store';
import JugaadPanel from '../components/JugaadPanel';
import { DEAL_FEATURE_NAME, rankDeals } from '../lib/deals';
import RestaurantCard from '../components/RestaurantCard';
import { SearchBox } from '../components/SearchBox';
import { buildSearchItems } from '../lib/searchItems';
import { Card } from '../components/ui';
import VibeSwitch from '../components/VibeSwitch';

const COST: { id: CostFilter; label: string }[] = [
  { id: 'any', label: 'Any' },
  { id: 'under300', label: 'Under ₹300' },
  { id: '300to600', label: '₹300–600' },
  { id: 'over600', label: 'Over ₹600' },
];
const TIME: { id: DeliveryLimit; label: string }[] = [
  { id: 0, label: 'Any time' },
  { id: 20, label: 'Within 20 min' },
  { id: 30, label: 'Within 30 min' },
  { id: 40, label: 'Within 40 min' },
];
const EMOJI: Record<string, string> = { Asian: '🥢', BBQ: '🍖', Bakery: '🥐', Beverages: '🥤', Biryani: '🍛', Burgers: '🍔', Cafe: '☕', Chaat: '🥙', Chinese: '🥡', Continental: '🍽️', Desserts: '🍰', 'Fast food': '🍟', Gujarati: '🫓', Healthy: '🥗', Italian: '🍝', Juice: '🧃', Kathi: '🌯', Mughlai: '🍢', 'North Indian': '🍲', Pizza: '🍕', Salads: '🥬', Sandwiches: '🥪', 'South Indian': '🥘', Snacks: '🍿', Tea: '🍵', Thali: '🍱' };
const cuisineEmoji = (c: string) => EMOJI[c] ?? '🍴';
const NAME_OF = new Map(RESTAURANTS.map((r) => [r.id, r.name]));

function Quick({ on, onClick, icon, children }: { on: boolean; onClick: () => void; icon: string; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-extrabold transition active:scale-95 ${on ? 'border-transparent bg-ink text-white shadow-lg' : 'border-black/10 bg-white hover:-translate-y-0.5 hover:border-brand hover:shadow-md'}`}>
      <span aria-hidden="true">{icon}</span>{children}
    </button>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`min-h-[44px] rounded-full border px-4 text-sm font-bold transition active:scale-95 ${on ? 'border-transparent bg-gradient-to-r from-[#FF9A3D] to-[#EE6A0C] text-white shadow-[0_6px_16px_rgba(252,128,25,0.35)]' : 'border-black/10 bg-white hover:-translate-y-0.5 hover:border-brand hover:shadow-md'}`}
    >
      {children}
    </button>
  );
}

export default function Discover() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { filters, sort } = useMemo(() => paramsToFilters(params), [params]);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [more, setMore] = useState(false);
  const paramKey = params.toString();

  // Restaurants that deliver to the selected campus only.
  const campusId = useStore((s) => s.campusId);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  const scope = useMemo(() => listRestaurantsFor(campusId), [campusId]);
  const allCuisines = useMemo(() => Array.from(new Set(scope.flatMap((r) => r.cuisines))).sort(), [scope]);

  // Back on a new filter set starts again from the first page.
  useEffect(() => setShown(PAGE_SIZE), [paramKey, campusId]);

  const update = (next: Partial<Filters>, nextSort: SortId = sort) => {
    setParams(filtersToParams({ ...filters, ...next }, nextSort), { replace: true });
  };
  const clearAll = () => setParams(filtersToParams(DEFAULT_FILTERS, 'top'), { replace: true });
  const toggleCuisine = (c: string) =>
    update({ cuisines: filters.cuisines.includes(c) ? filters.cuisines.filter((x) => x !== c) : [...filters.cuisines, c] });

  const deals = useStore((s) => s.deals);
  const setDeals = useStore((s) => s.setDeals);
  const dealOn = deals.on;
  const filtered = useMemo(() => applyFilters(scope, filters, DISHES), [scope, filters]);
  // With the deal feature on, restaurants outside the student's ranges drop out and the best deal is pinned on top.
  const ranked = useMemo(() => (dealOn ? rankDeals(filtered, deals) : []), [dealOn, filtered, deals]);
  const dealOf = useMemo(() => new Map(ranked.map((x) => [x.r.id, x.deal])), [ranked]);
  const sorted = useMemo(() => {
    if (!dealOn) return sortRestaurants(filtered, sort);
    if (sort === 'deal') return ranked.map((x) => x.r);
    return sortRestaurants(ranked.map((x) => x.r), sort);
  }, [dealOn, filtered, ranked, sort]);
  const pick = dealOn && ranked.length ? ranked[0] : null;
  const matched = pick ? sorted.filter((r) => r.id !== pick.r.id) : sorted;
  const matchedTotal = matched.length + (pick ? 1 : 0);
  const view = windowPage(matched, shown);
  const active = activeFilterCount(filters);

  const items = useMemo(() => buildSearchItems(scope, filters.query), [scope, filters.query]);

  // Supply health: how many campus restaurants can reach the campus within 40 minutes.
  const reachable = scope.filter((r) => r.etaMinutes <= 40).length;
  const health = reachable >= 4 ? { tone: 'ok' as const, label: 'Healthy' } : reachable >= 2 ? { tone: 'brand' as const, label: 'Thin' } : { tone: 'late' as const, label: 'Low' };

  return (
    <div className="space-y-6">
      <section className="relative isolate z-20 rounded-[2rem] bg-gradient-to-br from-[#FF9A3D] via-[#FC8019] to-[#D9480F] p-6 text-white shadow-card sm:p-9" aria-label="Find food">
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-[2rem]" aria-hidden="true">
        <div className="blob-a pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-white/25 blur-3xl" aria-hidden="true" />
        <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-50" aria-hidden="true" />
        <span className="floaty pointer-events-none absolute right-[6%] top-[12%] hidden text-6xl md:block" style={{ '--r': '8deg' } as React.CSSProperties} aria-hidden="true">🍔</span>
        <span className="floaty pointer-events-none absolute right-[18%] bottom-[14%] hidden text-5xl [animation-delay:1.5s] md:block" style={{ '--r': '-10deg' } as React.CSSProperties} aria-hidden="true">🍛</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold uppercase tracking-wide">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-3 py-1"><span className={`h-2 w-2 animate-pulse rounded-full ${health.tone === 'late' ? 'bg-red-300' : 'bg-green-300'}`} aria-hidden="true" />{health.label} supply to {campus.deliveryPoint}</span>
          <span className="rounded-full bg-black/20 px-3 py-1">{reachable} of {scope.length} restaurants arrive in 40 min or less</span>
        </div>
        <h1 className="mt-3 max-w-xl font-display text-4xl font-black leading-[1.05] sm:text-5xl">What are you <span className="rounded-xl bg-white px-2 text-brand-dark">craving?</span></h1>
        <p className="mt-2 max-w-xl text-white/90">{scope.length} fictional restaurants deliver to {campus.name}. Search, filter and sort. Filters stay in the address bar, so you can share the link. Group orders need at least four.</p>
        <div className="mt-5 max-w-2xl">
          <SearchBox value={filters.query} onChange={(q) => update({ query: q })} items={items} onPick={(id) => navigate(`/restaurant/${id}`)} />
        </div>
      </section>

      <VibeSwitch mode={filters.mode} onChange={(m) => update({ mode: m })} restaurants={filtered} scope={scope} />

      <section aria-label="Quick cuisines" className="-mt-2">
        <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none]">
          {allCuisines.slice(0, 14).map((c) => {
            const on = filters.cuisines.includes(c);
            return (
              <button key={c} type="button" aria-pressed={on} onClick={() => toggleCuisine(c)} className={`flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition active:scale-95 ${on ? 'border-transparent bg-ink text-white shadow-lg' : 'border-black/5 bg-white shadow-card hover:-translate-y-0.5 hover:border-brand'}`}>
                <span className="text-xl" aria-hidden="true">{cuisineEmoji(c)}</span>{c}
              </button>
            );
          })}
        </div>
      </section>

      <div className="space-y-6">
      <section aria-label="Filters and sort" className="space-y-3 rounded-3xl border border-black/5 bg-white p-3 shadow-card sm:p-4">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Quick filters">
          <Quick on={filters.vegOnly} onClick={() => update({ vegOnly: !filters.vegOnly })} icon="🟢">Veg options</Quick>
          <Quick on={filters.rating4} onClick={() => update({ rating4: !filters.rating4 })} icon="⭐">Rated 4.0+</Quick>
          <Quick on={filters.offersOnly} onClick={() => update({ offersOnly: !filters.offersOnly })} icon="🏷️">Has an offer</Quick>
          <Quick on={filters.campusPicksOnly} onClick={() => update({ campusPicksOnly: !filters.campusPicksOnly })} icon="📍">Campus Picks</Quick>
          <Quick on={filters.maxMinutes === 30} onClick={() => update({ maxMinutes: filters.maxMinutes === 30 ? 0 : 30 })} icon="⚡">Within 30 min</Quick>
          <button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="ml-auto inline-flex min-h-[44px] items-center gap-2 rounded-full border border-black/10 bg-white px-4 text-sm font-extrabold transition hover:border-brand active:scale-95">
            <span aria-hidden="true">🎚️</span> More filters{active > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-[11px] text-white">{active}</span>}
            <span aria-hidden="true" className={`transition-transform duration-300 ${more ? 'rotate-180' : ''}`}>▾</span>
          </button>
        </div>

        <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${more ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
          <div className="min-h-0 overflow-hidden">
            <div className="space-y-4 rounded-2xl bg-black/[0.025] p-4" role="group" aria-label="More filters">
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Cuisine (pick one or more)</p>
                <div className="flex flex-wrap gap-2">
                  {allCuisines.map((c) => <Chip key={c} on={filters.cuisines.includes(c)} onClick={() => toggleCuisine(c)}>{c}</Chip>)}
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Cost for two</p>
                  <div className="flex flex-wrap gap-2">
                    {COST.map((c) => <Chip key={c.id} on={filters.cost === c.id} onClick={() => update({ cost: c.id })}>{c.label}</Chip>)}
                  </div>
                </div>
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-muted">Delivery time</p>
                  <div className="flex flex-wrap gap-2">
                    {TIME.map((t) => <Chip key={t.id} on={filters.maxMinutes === t.id} onClick={() => update({ maxMinutes: t.id })}>{t.label}</Chip>)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-black/5 pt-3">
          <span className="text-xs font-bold uppercase tracking-wide text-ink-muted">Sort</span>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Sort">
            {SORTS.map((x) => <Chip key={x.id} on={sort === x.id} onClick={() => { if (x.id === 'deal') setDeals({ on: true }); update({}, x.id); }}>{x.label}</Chip>)}
          </div>
          {active > 0 && (
            <button type="button" onClick={clearAll} className="ml-auto min-h-[44px] rounded-full px-4 text-sm font-bold text-brand-dark underline">
              Clear {active} filter{active === 1 ? '' : 's'}
            </button>
          )}
        </div>
      </section>

      <div className="min-w-0 space-y-6">
      <JugaadPanel
        s={deals}
        set={(d) => {
          setDeals(d);
          if (d.on === false && sort === 'deal') update({}, 'top');
        }}
        matchedCount={matchedTotal}
        hasPick={!!pick}
      />

      {pick && (
        <section aria-label={`Top pick from ${DEAL_FEATURE_NAME}`} className="space-y-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-brand-dark">Top pick for you right now</h2>
          <div className="grid gap-4 md:grid-cols-[minmax(0,360px)_1fr]">
            <RestaurantCard r={pick.r} deal={pick.deal} showWhy={false} pinned />
            <Card className="space-y-2 p-4">
              <p className="font-extrabold">Why {pick.r.name} is on top</p>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {pick.deal.reasons.map((x) => <li key={x}>{x}</li>)}
                <li>Total saving about ₹{pick.deal.totalSaving} on a ₹{pick.deal.basket} order, so you pay about ₹{pick.deal.payable}.</li>
              </ul>
              <p className="text-xs text-ink-muted">Based on today's campus coupons and the offer listed on each restaurant. The coupon applies in your cart.</p>
            </Card>
          </div>
        </section>
      )}

      <p className="text-sm text-ink-muted" aria-live="polite">
        Showing {view.items.length + (pick ? 1 : 0)} of {matchedTotal} matching restaurants
        {matchedTotal !== scope.length && ` (out of ${scope.length})`}.
      </p>

      {matchedTotal === 0 ? (
        <Card className="space-y-3 p-8 text-center">
          <p className="font-bold">No restaurants match these filters.</p>
          <p className="text-sm text-ink-muted">Try removing a filter, or search for a cuisine such as "South Indian".</p>
          <button type="button" onClick={clearAll} className="min-h-[44px] rounded-full bg-brand px-5 font-bold text-white">Clear all filters</button>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {view.items.map((r, i) => <div key={r.id} className="card-in" style={{ animationDelay: `${Math.min(i, 11) * 45}ms` }}><RestaurantCard r={r} deal={dealOf.get(r.id)} /></div>)}
          </div>
          {view.hasMore && (
            <div className="flex justify-center">
              <button type="button" onClick={() => setShown((n) => n + PAGE_SIZE)} className="min-h-[44px] rounded-full border border-brand px-6 font-bold text-brand-dark hover:bg-brand-soft">
                Load {Math.min(PAGE_SIZE, view.total - view.items.length)} more
              </button>
            </div>
          )}
        </>
      )}
      </div>
      </div>
    </div>
  );
}
