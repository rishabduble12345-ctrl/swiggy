import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { inviteMessage } from '../lib/pass';
import { CAMPUSES, getCampus, getRestaurant, listRestaurantsFor } from '../data/repository';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { dayKey, passStatus } from '../lib/pass';
import { Button, Card, Pill, SectionTitle, Stat } from '../components/ui';

function ReferralCard({ code, campusName }: { code: string; campusName: string }) {
  const [note, setNote] = useState('');
  // Persist the code on first view: zustand only writes storage on a state change, so a
  // code that was never written would be regenerated on the next load.
  useEffect(() => { useStore.setState({ referralCode: code }); }, [code]);
  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(done);
    } catch {
      setNote('Copying is blocked in this browser. Select the text and copy it by hand.');
    }
  };
  return (
    <Card className="space-y-4 p-5" aria-labelledby="referral-title">
      <div>
        <h2 id="referral-title" className="font-extrabold">Invite a hostel mate</h2>
        <p className="mt-1 text-sm text-ink-muted">Share your code. It is random and does not show who you are.</p>
      </div>
      <p className="rounded-xl bg-brand-soft px-4 py-3 font-mono text-lg font-black tracking-widest text-brand-dark" aria-label={`Your invite code is ${code.split('').join(' ')}`}>{code}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => copy(code, 'Code copied.')}>Copy code</Button>
        <Button variant="outline" onClick={() => copy(inviteMessage(code, campusName), 'Invite message copied. Paste it into your hostel group.')}>Copy invite message</Button>
      </div>
      <p className="text-sm text-ink-muted" aria-live="polite">{note}</p>
      <p className="text-xs text-ink-muted">This build does not track invites or credit any reward for them.</p>
    </Card>
  );
}

export default function Profile() {
  const referralCode = useStore((s) => s.referralCode);
  const memberName = useStore((s) => s.memberName);
  const setMemberName = useStore((s) => s.setMemberName);
  const wallet = useStore((s) => s.wallet);
  const orders = useStore((s) => s.orders);
  const groupId = useStore((s) => s.groupId);
  const setGroup = useStore((s) => s.setGroup);
  const hostel = useStore((s) => s.hostel);
  const setHostel = useStore((s) => s.setHostel);
  const campusId = useStore((s) => s.campusId);
  const setCampus = useStore((s) => s.setCampus);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  const favourites = useStore((s) => s.favourites);
  const toggleFavourite = useStore((s) => s.toggleFavourite);
  const campusRestaurantIds = new Set(listRestaurantsFor(campusId).map((r) => r.id));
  const passChoices = useStore((s) => s.passChoices);
  const pass = passStatus(campusId, passChoices, dayKey(new Date()));
  const memory = useStore((s) => s.memory);
  const setMemory = useStore((s) => s.setMemory);
  const forgetMe = useStore((s) => s.forgetMe);
  const delivered = orders.filter((o) => o.arrivedAt !== null).length;
  const tier = orders.length >= 10 ? 'Gold' : orders.length >= 4 ? 'Silver' : 'Bronze';

  return (
    <div className="space-y-6">
      <SectionTitle title="Profile" page sub="Your campus address, wallet and order history. Stored on this device." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Wallet credits" value={inr(wallet)} hint="Automatic credits for late orders" />
        <Stat label="Loyalty tier" value={tier} hint="Bronze under 4 orders, Silver 4–9, Gold 10+" />
        <Stat label="Orders" value={String(orders.length)} hint={`${delivered} with a recorded arrival`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4 p-5">
          <h2 className="font-extrabold">Campus address</h2>
          <label className="block">
            <span className="text-sm font-bold">Campus</span>
            <select
              value={campusId}
              onChange={(e) => setCampus(e.target.value)}
              className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-brand"
            >
              {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="text-sm font-bold">Your name</span>
            <input value={memberName} onChange={(e) => setMemberName(e.target.value)} maxLength={40} className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
          </label>
          <label className="block">
            <span className="text-sm font-bold">Hostel</span>
            <select value={hostel} onChange={(e) => setHostel(e.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-brand">
              <option value="">Choose a hostel</option>
              {campus.hostels.map((h) => <option key={h}>{h}</option>)}
              <option>Day scholar</option>
            </select>
          </label>
          <p className="text-sm text-ink-muted">Delivering to <b className="text-ink">{campus.deliveryPoint}</b>, {campus.name}. Restaurants on Discover are the ones that deliver here.</p>
          {groupId && <Button variant="outline" onClick={() => setGroup(null, null)}>Leave current group order</Button>}
        </Card>
        <Card className="space-y-5 p-5 lg:col-span-2" aria-labelledby="prefs-title">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 id="prefs-title" className="font-extrabold">Preferences</h2>
              <p className="mt-1 text-sm text-ink-muted">Used to suggest dishes and restaurants. Stored only on this device.</p>
            </div>
            <Button variant="ghost" onClick={() => { forgetMe(); setMemberName(''); setHostel(''); }}>Forget me</Button>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">Diet</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Diet">
              {([['any', 'Any food'], ['veg', 'Vegetarian only']] as const).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={memory.diet === id}
                  onClick={() => setMemory({ diet: id })}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${memory.diet === id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="text-sm font-bold">Budget per person</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Budget per person">
              {([[null, 'No limit'], [200, 'Up to ₹200'], [300, 'Up to ₹300'], [500, 'Up to ₹500']] as const).map(([value, label]) => (
                <button
                  key={label}
                  type="button"
                  role="radio"
                  aria-checked={memory.budget === value}
                  onClick={() => setMemory({ budget: value })}
                  className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${memory.budget === value ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-ink-muted">"Forget me" clears these preferences, your name and your hostel on this device. Order history and wallet are kept.</p>
        </Card>
        <Card className="space-y-4 p-5" aria-labelledby="pass-title">
          <div>
            <h2 id="pass-title" className="font-extrabold">Campus Pass</h2>
            <p className="mt-1 text-sm text-ink-muted">Pilot campuses get free delivery. Choose to order on a late night and your streak grows.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={pass.pilot ? 'ok' : 'neutral'}>{pass.pilot ? 'Pilot campus: free delivery' : 'Not a pilot campus yet'}</Pill>
            {pass.badge && <Pill tone="brand">{pass.badge.label}</Pill>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Streak" value={`${pass.streak} day${pass.streak === 1 ? '' : 's'}`} hint={pass.nextBadge ? `Next badge: ${pass.nextBadge.label} at ${pass.nextBadge.min} days` : 'Top badge earned'} />
            <Stat label="Order choices" value={String(passChoices.length)} hint="Days you chose a group order over cooking" />
          </div>
        </Card>
        <ReferralCard code={referralCode} campusName={campus.name} />
        <Card className="p-5" aria-labelledby="fav-title">
          <h2 id="fav-title" className="font-extrabold">Favourites</h2>
          {favourites.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">No favourites yet. Open a restaurant and tap "Save to favourites".</p>
          ) : (
            <ul className="mt-3 divide-y divide-black/5">
              {favourites.map((id) => {
                const r = getRestaurant(id);
                if (!r) return null;
                const delivers = campusRestaurantIds.has(id);
                return (
                  <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div className="min-w-0">
                      <Link to={`/restaurant/${id}`} className="font-bold hover:text-brand-dark">{r.name}</Link>
                      <p className="text-ink-muted">{r.cuisine} · ★ {r.rating.toFixed(1)}</p>
                      {!delivers && <p className="text-xs font-bold text-late">Does not deliver to {campus.name} yet</p>}
                    </div>
                    <Button variant="ghost" onClick={() => toggleFavourite(id)} aria-label={`Remove ${r.name} from favourites`}>Remove</Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="font-extrabold">Order history</h2>
          {orders.length === 0 ? (
            <p className="mt-3 text-sm text-ink-muted">No orders yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-black/5">
              {orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-bold">{o.restaurantName}</p>
                    <p className="text-ink-muted">{o.id} · {new Date(o.placedAt).toLocaleDateString('en-IN')}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold tabular-nums">{inr(o.total)}</p>
                    {o.creditFiled && <Pill tone="ok">Credit {inr(o.credited)}</Pill>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
