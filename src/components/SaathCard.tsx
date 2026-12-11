import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { getRestaurant } from '../data/repository';
import { saathApi, type SaathSignal } from '../lib/saathApi';
import { SAATH_NAME } from '../lib/brand';
import { useToast } from './Toast';
import { Button, Card } from './ui';

/** Club your order with a neighbour on the same campus, using nicknames only. */
export default function SaathCard({ restaurantId }: { restaurantId: string }) {
  const navigate = useNavigate();
  const toast = useToast();
  const campusId = useStore((s) => s.campusId);
  const cart = useStore((s) => s.cart);
  const mode = useStore((s) => s.saathMode);
  const setMode = useStore((s) => s.setSaathMode);
  const mine = useStore((s) => s.mySaath);
  const setMine = useStore((s) => s.setMySaath);
  const setGroup = useStore((s) => s.setGroup);
  const [others, setOthers] = useState<SaathSignal[]>([]);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const restaurant = getRestaurant(restaurantId);
  const live = mine && mine.restaurantId === restaurantId && mine.until > now ? mine : null;

  const refresh = useCallback(async () => {
    try { setOthers((await saathApi.list(campusId, restaurantId)).signals.filter((s) => s.id !== mine?.id)); } catch { /* try again next time */ }
    setNow(Date.now());
  }, [campusId, restaurantId, mine?.id]);
  useEffect(() => {
    void refresh();
    const id = window.setInterval(() => { if (!document.hidden) void refresh(); }, 6000);
    return () => window.clearInterval(id);
  }, [refresh]);

  const pushCart = async (groupId: string, memberId: string) => {
    for (const l of Object.values(cart)) if (l.restaurantId === restaurantId) await saathApi.addItem(groupId, memberId, l.dishId, l.qty).catch(() => {});
  };

  const ping = async () => {
    setBusy(true);
    try {
      const dishIds = Object.values(cart).filter((l) => l.restaurantId === restaurantId).map((l) => l.dishId);
      const r = await saathApi.create(campusId, restaurantId, dishIds);
      await pushCart(r.signal.groupId, r.memberId);
      setGroup(r.signal.groupId, r.memberId);
      setMine({ id: r.signal.id, groupId: r.signal.groupId, memberId: r.memberId, alias: r.alias, restaurantId, until: Date.now() + r.signal.secondsLeft * 1000 });
      toast(`Pinged your campus as ${r.alias}.`, 'ok');
    } catch (e) { toast((e as Error).message, 'error'); } finally { setBusy(false); }
  };
  const join = async (s: SaathSignal) => {
    setBusy(true);
    try {
      const r = await saathApi.join(s.id);
      await pushCart(r.groupId, r.memberId);
      setGroup(r.groupId, r.memberId);
      toast(`You joined ${s.alias}'s order as ${r.alias}.`, 'ok');
      navigate(`/group/${r.groupId}`);
    } catch (e) { toast((e as Error).message, 'error'); void refresh(); } finally { setBusy(false); }
  };
  const cancel = async () => {
    if (!live) return;
    await saathApi.cancel(live.id, live.memberId).catch(() => {});
    setMine(null); toast('Ping cancelled.', 'info');
  };

  return (
    <Card className="overflow-hidden border-brand/30">
      <div className="bg-gradient-to-r from-[#7B2FF7] to-[#FC8019] p-4 text-white">
        <h2 className="flex items-center gap-2 text-lg font-black"><span aria-hidden="true">🤝</span>{SAATH_NAME}</h2>
        <p className="text-sm text-white/90">Ordering from {restaurant?.name}? Club with a neighbour on campus to unlock group savings and split the delivery fee.</p>
      </div>
      <div className="space-y-3 p-4">
        {live ? (
          <div className="space-y-2" aria-live="polite">
            <p className="text-sm font-bold">You are live as <span className="rounded-full bg-brand-soft px-2 py-0.5 text-brand-dark">{live.alias}</span>. Neighbours who also want {restaurant?.name} will see your ping for about {Math.max(1, Math.round((live.until - now) / 60000))} min.</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => navigate(`/group/${live.groupId}`)}>Open our group order</Button>
              <Button variant="outline" onClick={() => void cancel()}>Cancel ping</Button>
            </div>
          </div>
        ) : (
          <Button onClick={() => void ping()} disabled={busy}>{busy ? 'Pinging…' : '📣 Ping my campus'}</Button>
        )}

        {others.length > 0 && (
          <div className="space-y-2" aria-live="polite">
            <p className="text-sm font-extrabold">Neighbours ordering from here right now</p>
            <ul className="space-y-2">
              {others.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-black/5 bg-brand-soft/40 p-2 text-sm">
                  <span><b>{s.alias}</b>{s.dishes.length > 0 && <span className="text-ink-muted"> · {s.dishes.map((d) => d.name).join(', ')}</span>}{s.joined > 0 && <span className="text-ink-muted"> · {s.joined} joined</span>}</span>
                  <Button onClick={() => void join(s)} disabled={busy} className="!min-h-[40px] !py-1.5">Club with them</Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 border-t border-black/5 pt-3 text-sm">
          <label className="font-bold" htmlFor="saath-mode">Pings for me</label>
          <select id="saath-mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="min-h-[40px] rounded-xl border border-black/10 bg-white px-3">
            <option value="match">Only my restaurant</option>
            <option value="all">All neighbours</option>
            <option value="off">Off</option>
          </select>
        </div>
        <p className="text-xs text-ink-muted">Privacy: neighbours only ever see a made-up nickname, the restaurant and the dishes. Never your name, hostel, phone or account. Pings vanish after 15 minutes and you can cancel any time.</p>
      </div>
    </Card>
  );
}
