import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { DISHES, RESTAURANTS, RULES } from '../data/repository';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { FoodImage } from '../components/FoodImage';
import { imageUrl } from '../data/images';
import { Button, Card, Pill } from '../components/ui';

export default function Restaurant() {
  const { id } = useParams();
  const r = RESTAURANTS.find((x) => x.id === id);
  const dishes = DISHES.filter((d) => d.restaurantId === id);
  const [vegOnly, setVegOnly] = useState(false);
  const cart = useStore((s) => s.cart);
  const addToCart = useStore((s) => s.addToCart);
  const setQty = useStore((s) => s.setQty);

  if (!r) {
    return <Card className="p-8 text-center">Restaurant not found. <Link className="font-bold text-brand-dark" to="/discover">Browse restaurants</Link></Card>;
  }

  const shown = dishes.filter((d) => !vegOnly || d.veg === 'veg');
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="relative">
          <FoodImage src={imageUrl('restaurants', r.id)} alt={r.name} colors={r.colors} className="h-56 w-full sm:h-72" eager />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-5 text-white">
            <h1 className="text-2xl font-black sm:text-3xl">{r.name}</h1>
            <p className="text-white/90">{r.cuisine} · {'₹'.repeat(r.priceBand)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 p-4">
          <Pill tone="ok">★ {r.rating.toFixed(1)} · {r.ratingCount.toLocaleString('en-IN')} ratings</Pill>
          <Pill>{r.etaMinutes} min to campus</Pill>
          <Pill tone="brand">{r.offer}</Pill>
        </div>
      </Card>

      <Card className="flex flex-col gap-2 border-brand/30 bg-brand-soft/60 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm"><b>Delivery window promise:</b> arrives within {RULES.windowMinutes} minutes of the estimated time. If it doesn't, a {inr(RULES.lateCreditAmount)} credit is added to your wallet automatically.</p>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-extrabold">Menu</h2>
        <button type="button" aria-pressed={vegOnly} onClick={() => setVegOnly((v) => !v)} className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${vegOnly ? 'border-ok bg-green-50 text-ok' : 'border-black/10 bg-white'}`}>
          Veg only
        </button>
      </div>

      <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
        {shown.map((d) => {
          const qty = cart[d.id]?.qty ?? 0;
          return (
            <li key={d.id} className="flex items-center gap-4 p-4">
              <span className={`h-3.5 w-3.5 shrink-0 rounded-sm border-2 ${d.veg === 'veg' ? 'border-ok' : 'border-late'}`} role="img" aria-label={d.veg === 'veg' ? 'Veg' : 'Non-veg'} />
              <FoodImage src={imageUrl('dishes', d.id)} alt={d.name} colors={r.colors} className="h-14 w-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1">
                <p className="font-bold">{d.name}</p>
                <p className="text-sm text-ink-muted tabular-nums">{inr(d.price)}</p>
              </div>
              {qty === 0 ? (
                <Button variant="outline" onClick={() => addToCart(d.id, d.name, d.price, d.restaurantId)} aria-label={`Add ${d.name}`}>Add</Button>
              ) : (
                <div className="flex items-center rounded-xl border-2 border-brand" role="group" aria-label={`Quantity of ${d.name}`}>
                  <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => setQty(d.id, qty - 1)} aria-label="Remove one">−</button>
                  <span className="w-8 text-center font-extrabold tabular-nums" aria-live="polite">{qty}</span>
                  <button type="button" className="h-11 w-11 font-black text-brand-dark" onClick={() => addToCart(d.id, d.name, d.price, d.restaurantId)} aria-label="Add one">+</button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length === 0 && <p className="text-ink-muted">No veg dishes at this restaurant.</p>}
    </div>
  );
}
