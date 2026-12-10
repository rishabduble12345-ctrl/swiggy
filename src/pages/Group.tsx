import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { DISHES, RESTAURANTS, RULES, getCampus, listRestaurantsFor } from '../data/repository';
import { useStore } from '../store';
import { api } from '../lib/api';
import { useGroup, type GroupView } from '../lib/useGroup';
import { formatClock, groupDiscount, groupDiscountRate, inr, nextGroupTier, savingsProgress, splitGroup } from '../lib/logic';
import { Button, Card, Pill, Progress, SectionTitle } from '../components/ui';
import { DishThumb } from '../components/Thumb';
import { GroupSkeleton } from '../components/Skeleton';

function fmtTime(ms: number) {
  return new Date(ms).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' }) + ' IST';
}
function countdown(ms: number) {
  if (ms <= 0) return 'Closed';
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

function CreateGroup() {
  const navigate = useNavigate();
  const setGroup = useStore((s) => s.setGroup);
  const memberName = useStore((s) => s.memberName);
  const setMemberName = useStore((s) => s.setMemberName);
  const [host, setHost] = useState(memberName);
  const campusId = useStore((s) => s.campusId);
  const options = [...listRestaurantsFor(campusId)].sort((a, b) => a.name.localeCompare(b.name));
  const [restaurantId, setRestaurantId] = useState(options[0]?.id ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const create = async () => {
    setBusy(true); setErr(null);
    try {
      const res = await api<{ memberId: string; group: GroupView }>('/api/groups', { method: 'POST', body: JSON.stringify({ host, restaurantId }) });
      setMemberName(host);
      setGroup(res.group.id, res.memberId, host);
      navigate(`/group/${res.group.id}`);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <Card className="p-6">
        <h1 className="text-2xl font-black">Start a hostel group order</h1>
        <p className="mt-2 text-ink-muted">Pick one restaurant. Friends join with an invite link, add their own dishes, and the group discount grows as more people join.</p>
        <form className="mt-6 space-y-4" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <label className="block">
            <span className="text-sm font-bold">Your name</span>
            <input value={host} onChange={(e) => setHost(e.target.value)} maxLength={40} required className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
          </label>
          <label className="block">
            <span className="text-sm font-bold">Restaurant that delivers to {getCampus(campusId)?.name ?? "your campus"}</span>
            <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-brand">
              {options.map((r) => <option key={r.id} value={r.id}>{r.name} · ★ {r.rating.toFixed(1)}</option>)}
            </select>
          </label>
          {err && <p role="alert" className="text-sm font-semibold text-late">{err}</p>}
          <Button type="submit" disabled={busy || !host.trim() || !restaurantId}>{busy ? 'Creating…' : 'Create group'}</Button>
        </form>
      </Card>
      <Card className="h-fit p-6">
        <h2 className="font-extrabold">How the group discount works</h2>
        <ul className="mt-3 space-y-2 text-sm text-ink-muted">
          <li>2 people: 5% off</li><li>3–4 people: 10% off</li><li>5 or more: 15% off, capped at {inr(150)}</li>
          <li>Cut-off: {formatClock(RULES.cutoffHour, RULES.cutoffMinute)}. Orders close then.</li>
        </ul>
      </Card>
    </div>
  );
}

function JoinGroup({ id }: { id: string }) {
  const setGroup = useStore((s) => s.setGroup);
  const memberName = useStore((s) => s.memberName);
  const [name, setName] = useState(memberName);
  const [err, setErr] = useState<string | null>(null);
  const join = async () => {
    try {
      const res = await api<{ memberId: string; group: GroupView }>(`/api/groups/${id}/join`, { method: 'POST', body: JSON.stringify({ name }) });
      setGroup(id, res.memberId, name);
    } catch (e) { setErr((e as Error).message); }
  };
  return (
    <Card className="mx-auto max-w-md p-6">
      <h1 className="text-xl font-black">Join this group order</h1>
      <p className="mt-2 text-sm text-ink-muted">Enter your name. You can add your own dishes after you join.</p>
      <form className="mt-4 space-y-3" onSubmit={(e) => { e.preventDefault(); join(); }}>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required aria-label="Your name" className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
        {err && <p role="alert" className="text-sm font-semibold text-late">{err}</p>}
        <Button type="submit" disabled={!name.trim()} className="w-full">Join group</Button>
      </form>
    </Card>
  );
}

function GroupDetail({ id }: { id: string }) {
  const { group, error, refresh } = useGroup(id);
  const memberId = useStore((s) => s.memberId);
  const groupId = useStore((s) => s.groupId);
  const setGroup = useStore((s) => s.setGroup);
  const now = useNow(1000);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!group) {
    return error ? <Card className="p-8 text-center"><p>{error}</p><Link className="mt-3 inline-block font-bold text-brand-dark" to="/group">Start a new group</Link></Card> : <GroupSkeleton />;
  }

  const restaurant = RESTAURANTS.find((r) => r.id === group.restaurantId);
  const dishes = DISHES.filter((d) => d.restaurantId === group.restaurantId);
  const me = group.members.find((m) => m.id === memberId);
  const { subtotal, members } = group.totals;
  const discount = groupDiscount(subtotal, members);
  const closed = now >= group.cutoffAt;
  const tier = nextGroupTier(members);
  const amountOf = (items: Record<string, number>) => Object.entries(items).reduce((sum, [d, q]) => sum + (DISHES.find((x) => x.id === d)?.price ?? 0) * q, 0);
  const shares = splitGroup(group.members.map((m) => amountOf(m.items)), discount);

  const change = async (dishId: string, delta: number) => {
    if (!memberId) return;
    setBusy(dishId); setErr(null);
    try {
      await api(`/api/groups/${id}/items`, { method: 'POST', body: JSON.stringify({ memberId, dishId, delta }) });
      await refresh();
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };

  const copyInvite = async () => {
    const link = `${window.location.origin}/group/${id}`;
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); }
    catch { setErr(`Copy this link: ${link}`); }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Group order · hosted by {group.host}</p>
          <h1 className="mt-1 text-2xl font-black sm:text-3xl">{restaurant?.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={copyInvite}>{copied ? 'Link copied' : 'Copy invite link'}</Button>
          {groupId === id && <Button variant="ghost" onClick={() => setGroup(null, null)}>Leave group</Button>}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="p-5">
          <div className="text-xs font-bold uppercase text-ink-muted">Cut-off in</div>
          <div className={`mt-1 text-3xl font-black tabular-nums ${closed ? 'text-late' : ''}`} aria-live="off">{countdown(group.cutoffAt - now)}</div>
          <p className="mt-1 text-sm text-ink-muted">Orders close at {fmtTime(group.cutoffAt)}.</p>
        </Card>
        <Card className="p-5 md:col-span-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase text-ink-muted">Savings toward ₹{RULES.groupTargetSaving}</div>
            <Pill tone="brand">{members} {members === 1 ? 'person' : 'people'}</Pill>
          </div>
          <div className="mt-3"><Progress value={savingsProgress(discount)} label={`${inr(discount)} saved so far`} /></div>
          <p className="mt-2 text-sm text-ink-muted">
            Subtotal {inr(subtotal)} · {Math.round(groupDiscountRate(members) * 100)}% group discount.
            {tier ? ` Add ${tier.moreMembers} more ${tier.moreMembers === 1 ? 'person' : 'people'} to reach ${Math.round(tier.rate * 100)}%.` : ' Top tier reached.'}
          </p>
        </Card>
      </div>

      {closed && <Card className="border-late/30 bg-red-50 p-4 text-sm font-semibold text-late">This group closed at the cut-off. Items can no longer be changed.</Card>}
      {err && <p role="alert" className="text-sm font-semibold text-late">{err}</p>}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <section aria-label="Menu">
          <SectionTitle title="Add to the group" sub={memberId ? `Adding as ${me?.name ?? 'you'}` : 'Join the group to add dishes.'} />
          <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
            {dishes.map((d) => {
              const mine = me?.items[d.id] ?? 0;
              return (
                <li key={d.id} className="flex items-center gap-3 p-4">
                  <DishThumb dishId={d.id} restaurantId={group.restaurantId} size="sm" />
                  <span className={`h-3.5 w-3.5 shrink-0 rounded-sm border-2 ${d.veg === 'veg' ? 'border-ok' : 'border-late'}`} role="img" aria-label={d.veg === 'veg' ? 'Veg' : 'Non-veg'} />
                  <div className="min-w-0 flex-1"><p className="font-bold">{d.name}</p><p className="text-sm text-ink-muted tabular-nums">{inr(d.price)}</p></div>
                  {memberId && !closed ? (
                    <div className="flex items-center rounded-xl border-2 border-brand" role="group" aria-label={`Your quantity of ${d.name}`}>
                      <button type="button" disabled={busy === d.id || mine === 0} onClick={() => change(d.id, -1)} className="h-11 w-11 font-black text-brand-dark disabled:opacity-30" aria-label="Remove one">−</button>
                      <span className="w-8 text-center font-extrabold tabular-nums" aria-live="polite">{mine}</span>
                      <button type="button" disabled={busy === d.id} onClick={() => change(d.id, 1)} className="h-11 w-11 font-black text-brand-dark" aria-label="Add one">+</button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <aside aria-label="Members and each person's share">
          <SectionTitle title="Members" sub="Each share includes a proportional part of the group discount." />
          <Card className="divide-y divide-black/5">
            {group.members.map((m, i) => {
              const amount = amountOf(m.items);
              const lines = Object.entries(m.items).filter(([, q]) => q > 0).map(([d, q]) => `${q} × ${DISHES.find((x) => x.id === d)?.name ?? d}`);
              return (
                <div key={m.id} className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0">
                    <p className="font-bold">{m.name}{m.id === memberId ? ' (you)' : ''}</p>
                    {lines.length === 0 ? <p className="text-sm text-ink-muted">Nothing added yet</p> : (
                      <ul className="mt-1 space-y-0.5 text-sm text-ink-muted">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-extrabold tabular-nums">{inr(shares[i])}</p>
                    {discount > 0 && amount > 0 && <p className="text-xs text-ink-muted tabular-nums">of {inr(amount)} before discount</p>}
                  </div>
                </div>
              );
            })}
          </Card>
          <Card className="mt-4 p-4">
            <div className="flex justify-between text-sm"><span>Items total</span><span className="tabular-nums">{inr(subtotal)}</span></div>
            <div className="flex justify-between text-sm"><span>Group discount</span><span className="tabular-nums text-ok">−{inr(discount)}</span></div>
            <Link to="/checkout" className="mt-4 block"><Button className="w-full">Go to checkout</Button></Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}

export default function Group() {
  const { id } = useParams();
  const groupId = useStore((s) => s.groupId);
  const memberId = useStore((s) => s.memberId);

  if (!id) {
    if (groupId) return <Navigate to={`/group/${groupId}`} replace />;
    return <CreateGroup />;
  }
  if (groupId !== id || !memberId) return <JoinGroup id={id} />;
  return <GroupDetail id={id} />;
}
