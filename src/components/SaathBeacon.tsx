import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { getRestaurant } from '../data/repository';
import { saathApi, type SaathSignal } from '../lib/saathApi';
import { SAATH_NAME } from '../lib/brand';
import { useToast } from './Toast';

const POLL_MS = 8000;
const SEEN = new Set<string>();

/** Listens for neighbour pings on this campus and shows a banner when one is worth a look. In-app only: nothing is pushed to a phone. */
export default function SaathBeacon() {
  const navigate = useNavigate();
  const toast = useToast();
  const campusId = useStore((s) => s.campusId);
  const mode = useStore((s) => s.saathMode);
  const cart = useStore((s) => s.cart);
  const mine = useStore((s) => s.mySaath);
  const setGroup = useStore((s) => s.setGroup);
  const [shown, setShown] = useState<SaathSignal | null>(null);
  const [busy, setBusy] = useState(false);
  const cartRestaurant = Object.values(cart).find((l) => l.restaurantId)?.restaurantId;
  const cartDishes = new Set(Object.values(cart).map((l) => l.dishId));
  const latest = useRef({ mode, cartRestaurant, mine });
  latest.current = { mode, cartRestaurant, mine };

  useEffect(() => {
    if (mode === 'off') { setShown(null); return; }
    let live = true;
    const tick = async () => {
      if (document.hidden) return;
      try {
        const { signals } = await saathApi.list(campusId);
        if (!live) return;
        const { mode: m, cartRestaurant: cr, mine: me } = latest.current;
        const next = signals.find((s) => !SEEN.has(s.id) && s.id !== me?.id && (m === 'all' || s.restaurantId === cr));
        if (next) { SEEN.add(next.id); setShown(next); }
      } catch { /* try again next time */ }
    };
    void tick();
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => { live = false; window.clearInterval(id); };
  }, [campusId, mode]);

  if (!shown) return null;
  const r = getRestaurant(shown.restaurantId);
  const same = shown.restaurantId === cartRestaurant;
  const overlap = same ? shown.dishes.filter((d) => cartDishes.has(d.id)) : [];

  const join = async () => {
    setBusy(true);
    try {
      const j = await saathApi.join(shown.id);
      if (same) for (const l of Object.values(cart)) if (l.restaurantId === shown.restaurantId) await saathApi.addItem(j.groupId, j.memberId, l.dishId, l.qty).catch(() => {});
      setGroup(j.groupId, j.memberId);
      toast(`You joined as ${j.alias}.`, 'ok');
      setShown(null); navigate(`/group/${j.groupId}`);
    } catch (e) { toast((e as Error).message, 'error'); setShown(null); } finally { setBusy(false); }
  };

  return (
    <div role="alert" className="saath-in fixed inset-x-3 top-3 z-50 mx-auto max-w-md overflow-hidden rounded-2xl border border-white/30 bg-gradient-to-r from-[#7B2FF7] to-[#FC8019] p-4 text-white shadow-2xl">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-white/80">🔔 {SAATH_NAME}</p>
      <p className="mt-1 font-bold"><b>{shown.alias}</b> is ordering from {r?.name}{overlap.length > 0 ? `, and has ${overlap.map((d) => d.name).join(', ')} like you` : shown.dishes.length ? ` (${shown.dishes.map((d) => d.name).join(', ')})` : ''}.</p>
      <p className="text-sm text-white/90">Club orders to unlock the group discount and split delivery. They only see your nickname.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => void join()} disabled={busy} className="min-h-[44px] rounded-full bg-white px-4 text-sm font-extrabold text-brand-dark disabled:opacity-60">{busy ? 'Joining…' : 'Club with them'}</button>
        <button type="button" onClick={() => setShown(null)} className="min-h-[44px] rounded-full bg-white/20 px-4 text-sm font-extrabold">Not now</button>
        <button type="button" onClick={() => { useStore.getState().setSaathMode('off'); setShown(null); }} className="min-h-[44px] rounded-full px-3 text-xs font-bold underline">Mute pings</button>
      </div>
    </div>
  );
}
