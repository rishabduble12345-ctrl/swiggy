import { Link } from 'react-router-dom';
import { useStore } from '../../store';
import { Button, Card, Pill } from '../ui';
import { useToast } from '../Toast';
import { CAFES, RESTAURANTS } from '../../data/repository';
import { KIND_LABEL, MILESTONES, claimId, nextMilestone, uniqueCount, type PassportKind } from '../../lib/explorer';
import { makeReward, tierInfo, type Goal } from '../../lib/goals';

const nameToId = new Map(RESTAURANTS.map((r) => [r.name, r.id]));

function Passport({ kind, visited, total, hint, link }: { kind: PassportKind; visited: string[]; total: number; hint: string; link: { to: string; label: string } }) {
  const goals = useStore((s) => s.goals ?? []);
  const addGoal = useStore((s) => s.addGoal);
  const addAura = useStore((s) => s.addAura);
  const toast = useToast();
  const count = visited.length;
  const next = nextMilestone(kind, count);
  const claim = (at: number) => {
    const m = MILESTONES[kind].find((x) => x.at === at)!;
    const id = claimId(kind, at);
    if (goals.some((g) => g.id === id)) return;
    const g: Goal = { id, kind: 'custom', title: `${KIND_LABEL[kind]}: ${m.label}`, target: at, tier: m.tier, createdAt: Date.now() - 3600_000, deadline: new Date().toISOString().slice(0, 10), status: 'won', achieved: count, proof: null, completedAt: Date.now(), reward: makeReward(id, m.tier), note: '' };
    addGoal(g); addAura(m.aura, `${KIND_LABEL[kind]}: ${m.label}`);
    toast(`${m.label}! +${m.aura} Aura and a ₹${tierInfo(m.tier).value} reward`, 'ok');
  };
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-black">{kind === 'food' ? '🍽️' : '🥂'} {KIND_LABEL[kind]}</h3><Pill tone="brand">{count} of {total} explored</Pill></div>
      <p className="text-sm text-ink-muted">{hint}</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {MILESTONES[kind].map((m) => {
          const got = count >= m.at, claimed = goals.some((g) => g.id === claimId(kind, m.at));
          return (
            <div key={m.at} className={`space-y-2 rounded-xl border-2 p-3 ${got ? 'border-brand bg-brand-soft' : 'border-black/10'}`}>
              <p className="font-black">{m.at} places</p>
              <p className="text-xs text-ink-muted">{m.label} · +{m.aura} Aura · ₹{tierInfo(m.tier).value} off</p>
              {claimed ? <Pill tone="ok">Claimed</Pill> : got ? <Button onClick={() => claim(m.at)}>Claim</Button> : <p className="text-xs font-bold">{m.at - count} more to go</p>}
            </div>
          );
        })}
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label={`${KIND_LABEL[kind]} progress`} aria-valuemin={0} aria-valuemax={10} aria-valuenow={Math.min(10, count)}><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.min(100, count * 10)}%` }} /></div>
      <p className="text-sm">{next ? <>Next: <b>{next.label}</b> at {next.at}. </> : <b>You finished the passport. Legend. </b>}<Link className="font-bold text-brand-dark underline" to={link.to}>{link.label}</Link></p>
    </Card>
  );
}

/** Restaurant Explorer and Dineout Explorer, counted from real orders and table bookings. */
export default function Explorer() {
  const orders = useStore((s) => s.orders);
  const bookings = useStore((s) => s.bookings);
  const food = [...new Set(orders.map((o) => o.restaurantId ?? nameToId.get(o.restaurantName)).filter(Boolean) as string[])];
  const dine = [...new Set(bookings.map((b) => b.cafeId))];
  return (
    <div className="space-y-4">
      <Passport kind="food" visited={food} total={RESTAURANTS.length} hint="Every different restaurant you order from gets a stamp. Counted automatically from your orders." link={{ to: '/discover', label: 'Find a new restaurant' }} />
      <Passport kind="dineout" visited={dine} total={CAFES.length} hint={`Book tables at ${CAFES.length} different cafés to fill your passport. Counted automatically from your bookings.`} link={{ to: '/dineout', label: 'Book a table' }} />
      <p className="text-xs text-ink-muted">Stamps come from orders and bookings made on this device, so they cannot be faked. {uniqueCount([...food, ...dine])} places so far.</p>
    </div>
  );
}
