import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getRestaurant, listDishes, RULES, type Dish } from '../data/repository';
import { useStore } from '../store';
import { inr, whyThisRank } from '../lib/logic';
import { DEFAULT_CHOICE, describeChoice, lineKey, optionsFor, priceFor, type Choice } from '../lib/cart';
import { FoodImage } from '../components/FoodImage';
import { imageUrl } from '../data/images';
import { Button, Card, Pill } from '../components/ui';
import { useToast } from '../components/Toast';
import { OffersPanel } from '../components/OffersPanel';
import { AllInBadge } from '../components/BillBits';

type Tab = 'all' | 'bestseller' | 'veg' | 'nonveg';
const TABS: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'bestseller', label: 'Bestsellers' },
  { id: 'veg', label: 'Veg' },
  { id: 'nonveg', label: 'Non-veg' },
];

export default function Restaurant() {
  const { id } = useParams();
  const r = getRestaurant(id ?? '');
  const cart = useStore((s) => s.cart);
  const orders = useStore((s) => s.orders);
  const addToCart = useStore((s) => s.addToCart);
  const toast = useToast();
  const clearCart = useStore((s) => s.clearCart);
  const favourites = useStore((s) => s.favourites);
  const toggleFavourite = useStore((s) => s.toggleFavourite);
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [choice, setChoice] = useState<Choice>(DEFAULT_CHOICE);
  const [pending, setPending] = useState<{ dish: Dish; choice: Choice } | null>(null);
  const [notice, setNotice] = useState('');
  const dishes = useMemo(() => (r ? listDishes(r.id) : []), [r]);

  if (!r) {
    return (
      <Card className="p-8 text-center">
        Restaurant not found. <Link className="font-bold text-brand-dark" to="/discover">Browse restaurants</Link>
      </Card>
    );
  }

  // Lines saved before the cart gained dish ids fall back to the line id.
  const lines = Object.values(cart);
  const cartRestaurantId = lines.find((l) => l.restaurantId)?.restaurantId;
  const cartRestaurant = cartRestaurantId ? getRestaurant(cartRestaurantId) : undefined;
  const conflict = Boolean(cartRestaurantId && cartRestaurantId !== r.id);
  const inCart = (dishId: string) => lines.filter((l) => (l.dishId ?? l.id) === dishId).reduce((s, l) => s + l.qty, 0);
  const lastOrder = orders.find((o) => o.restaurantName === r.name);

  const lineFor = (d: Dish, c: Choice) => {
    const menu = optionsFor(d);
    return {
      id: lineKey(d.id, c),
      dishId: d.id,
      name: d.name,
      price: priceFor(d.price, menu, c),
      restaurantId: r.id,
      optionText: describeChoice(menu, c),
    };
  };

  const addDish = (d: Dish, c: Choice) => {
    if (conflict) {
      setPending({ dish: d, choice: c });
      return;
    }
    addToCart(lineFor(d, c));
    toast(`Added ${d.name} to your cart`);
  };

  const repeatLast = () => {
    if (!lastOrder) return;
    if (conflict) {
      setNotice('Your cart has dishes from another restaurant. Clear it first to repeat this order.');
      return;
    }
    let added = 0;
    const missing: string[] = [];
    for (const it of lastOrder.items) {
      const d = dishes.find((x) => x.name === it.name);
      if (!d) { missing.push(it.name); continue; }
      for (let i = 0; i < it.qty; i++) if (addToCart(lineFor(d, DEFAULT_CHOICE))) added++;
    }
    toast(`Added ${added} item${added === 1 ? '' : 's'} from your last order`);
    if (missing.length) setNotice(`No longer on the menu: ${missing.join(', ')}.`);
  };

  const q = query.trim().toLowerCase();
  const shown = dishes.filter((d) => {
    const tabOk = tab === 'all' || (tab === 'bestseller' ? Boolean(d.bestseller) : tab === 'veg' ? d.veg === 'veg' : d.veg === 'nonveg');
    return tabOk && (!q || d.name.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="relative">
          <FoodImage src={imageUrl('restaurants', r.id)} alt={r.name} colors={r.colors} className="h-56 w-full sm:h-72" eager />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 text-white">
            <h1 className="text-2xl font-black sm:text-3xl">{r.name}</h1>
            <p className="text-white/90">{r.cuisine}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Pill tone="ok">★ {r.rating.toFixed(1)} · {r.ratingCount.toLocaleString('en-IN')} ratings</Pill>
          <Pill>Cost for two {inr(r.costForTwo)}</Pill>
          <Pill>{r.etaMinutes} min to campus</Pill>
          <button
            type="button"
            aria-pressed={favourites.includes(r.id)}
            onClick={() => toggleFavourite(r.id)}
            className={`ml-auto min-h-[44px] rounded-full border px-4 text-sm font-bold ${favourites.includes(r.id) ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}
          >
            {favourites.includes(r.id) ? '♥ Saved to favourites' : '♡ Save to favourites'}
          </button>
          {r.offer && <Pill tone="brand">{r.offer}</Pill>}
        </div>
        <p className="px-4 pb-4 text-sm text-ink-muted">Why this rank: {whyThisRank(r)}.</p>
      </Card>

      <OffersPanel restaurant={r} />

      <Card className="border-brand/30 bg-brand-soft/60 p-4">
        <p className="mb-2"><AllInBadge /> <span className="text-sm text-ink-muted">Prices include GST and packing. No platform fee, no surge, nothing added at checkout.</span></p>
        <p className="text-sm"><b>Delivery window promise:</b> arrives within {RULES.windowMinutes} minutes of the estimated time. If it doesn't, a {inr(RULES.lateCreditAmount)} credit is added to your wallet automatically.</p>
      </Card>

      {lastOrder && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm"><b>Last time you ordered here:</b> {lastOrder.items.map((i) => `${i.qty} × ${i.name}`).join(', ')}.</p>
          <Button variant="outline" onClick={repeatLast}>Repeat last order</Button>
        </Card>
      )}

      {conflict && cartRestaurant && (
        <p className="rounded-xl bg-brand-soft/60 p-3 text-sm" role="status">
          Your cart has dishes from <b>{cartRestaurant.name}</b>. You can view it in the <Link className="font-bold text-brand-dark" to="/cart">cart</Link>.
        </p>
      )}

      {pending && (
        <Card role="alertdialog" aria-labelledby="switch-title" className="space-y-3 border-late/40 p-5">
          <h2 id="switch-title" className="font-extrabold">Start a new cart?</h2>
          <p className="text-sm">Your cart has dishes from {cartRestaurant?.name}. You can add {pending.dish.name} to the same cart (each restaurant is delivered on its own), or start a fresh cart.</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { const p = pending; addToCart(lineFor(p.dish, p.choice), true); setPending(null); setNotice(`Added ${p.dish.name} to the same cart.`); }}>Add to the same cart</Button>
            <Button variant="ghost" onClick={() => { const p = pending; clearCart(); addToCart(lineFor(p.dish, p.choice)); setPending(null); setNotice(`Started a new cart with ${p.dish.name}.`); }}>Clear cart and add</Button>
            <Button variant="ghost" onClick={() => setPending(null)}>Keep my cart</Button>
          </div>
        </Card>
      )}

      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap items-center gap-2 bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0" role="tablist" aria-label="Menu categories">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${tab === t.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white'}`}
          >
            {t.label}
          </button>
        ))}
        <label className="ml-auto min-w-[160px] flex-1 sm:flex-none">
          <span className="sr-only">Search this menu</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search this menu"
            className="min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-base outline-none focus:border-brand"
          />
        </label>
      </div>

      {notice && <p className="text-sm font-bold text-ok" role="status" aria-live="polite">{notice}</p>}

      <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
        {shown.map((d) => {
          const menu = optionsFor(d);
          const count = inCart(d.id);
          const open = openId === d.id;
          return (
            <li key={d.id} className="p-4">
              <div className="flex items-center gap-4">
                <FoodImage src={imageUrl('dishes', d.id)} alt={d.name} colors={r.colors} className="h-16 w-16 shrink-0 rounded-xl" />
                <span className={`h-3.5 w-3.5 shrink-0 rounded-sm border-2 ${d.veg === 'veg' ? 'border-ok' : 'border-late'}`} role="img" aria-label={d.veg === 'veg' ? 'Veg' : 'Non-veg'} />
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{d.name} {d.bestseller && <Pill tone="brand">Bestseller</Pill>}</p>
                  <p className="text-sm tabular-nums text-ink-muted">{inr(d.price)} <span className="text-xs font-bold text-ok">all taxes in</span>{count > 0 && ` · ${count} in cart`}</p>
                </div>
                <div className="flex flex-col items-end gap-2">
                  <Button variant="outline" onClick={() => addDish(d, DEFAULT_CHOICE)} aria-label={`Add ${d.name}`}>{count > 0 ? 'Add one' : 'Add'}</Button>
                  <button
                    type="button"
                    onClick={() => { setOpenId(open ? null : d.id); setChoice(DEFAULT_CHOICE); }}
                    aria-expanded={open}
                    className="min-h-[44px] text-sm font-bold text-brand-dark underline"
                  >
                    {open ? 'Close' : 'Customise'}
                  </button>
                </div>
              </div>
              {open && (
                <div className="mt-3 space-y-3 rounded-xl bg-brand-soft/50 p-4">
                  {menu.sizes.length > 1 && (
                    <fieldset>
                      <legend className="text-sm font-bold">Size</legend>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {menu.sizes.map((s) => (
                          <label key={s.id} className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-bold ${choice.size === s.id ? 'border-brand bg-white text-brand-dark' : 'border-black/10 bg-white'}`}>
                            <input type="radio" name={`size-${d.id}`} className="sr-only" checked={choice.size === s.id} onChange={() => setChoice({ ...choice, size: s.id })} />
                            {s.label}{s.extra > 0 && ` (+${inr(s.extra)})`}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  )}
                  <fieldset>
                    <legend className="text-sm font-bold">Add-ons</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {menu.addons.map((a) => {
                        const on = choice.addons.includes(a.id);
                        return (
                          <label key={a.id} className={`inline-flex min-h-[44px] cursor-pointer items-center rounded-full border px-4 text-sm font-bold ${on ? 'border-brand bg-white text-brand-dark' : 'border-black/10 bg-white'}`}>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={on}
                              onChange={() => setChoice({ ...choice, addons: on ? choice.addons.filter((x) => x !== a.id) : [...choice.addons, a.id] })}
                            />
                            {a.label}{a.price > 0 && ` (+${inr(a.price)})`}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="font-black tabular-nums">Total {inr(priceFor(d.price, menu, choice))}</span>
                    <Button onClick={() => { addDish(d, choice); setOpenId(null); setChoice(DEFAULT_CHOICE); }}>Add to cart</Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-ink-muted">No dishes match. Try another category or clear the search.</p>}
    </div>
  );
}
