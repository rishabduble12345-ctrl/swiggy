import { CAMPUS } from '../data/repository';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { Button, Card, Pill, SectionTitle, Stat } from '../components/ui';

export default function Profile() {
  const memberName = useStore((s) => s.memberName);
  const setMemberName = useStore((s) => s.setMemberName);
  const wallet = useStore((s) => s.wallet);
  const orders = useStore((s) => s.orders);
  const groupId = useStore((s) => s.groupId);
  const setGroup = useStore((s) => s.setGroup);
  const hostel = useStore((s) => s.hostel);
  const setHostel = useStore((s) => s.setHostel);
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
            <span className="text-sm font-bold">Your name</span>
            <input value={memberName} onChange={(e) => setMemberName(e.target.value)} maxLength={40} className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
          </label>
          <label className="block">
            <span className="text-sm font-bold">Hostel</span>
            <select value={hostel} onChange={(e) => setHostel(e.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-brand">
              {CAMPUS.hostels.map((h) => <option key={h}>{h}</option>)}
              <option>Day scholar</option>
            </select>
          </label>
          <p className="text-sm text-ink-muted">Delivering to <b className="text-ink">{CAMPUS.deliveryPoint}</b>, {CAMPUS.name}.</p>
          {groupId && <Button variant="outline" onClick={() => setGroup(null, null)}>Leave current group order</Button>}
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
