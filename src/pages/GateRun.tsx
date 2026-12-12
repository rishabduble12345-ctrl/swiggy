import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useStore } from '../store';
import { GATE_NAME, GATE_TAGLINE, JHUND_NAME, JHUND_TAGLINE } from '../lib/brand';
import { JHUND_MAX, JHUND_MIN_SUBTOTAL, JHUND_TIERS } from '../lib/jhund';
import { JhundLadder } from '../components/JhundBits';
import { clockIST, gateCheck, openRuns, untilLabel } from '../lib/gate';
import { openingRunCount, runApi } from '../lib/runApi';
import { GateBadge, GateTimeField } from '../components/GateBits';
import { Button, Card } from '../components/ui';
import { dropApi } from '../lib/dropApi';

const STEPS = [
  ['🚪', 'Tell us your gate time', 'When does your hostel or campus gate close? Saved on this device.'],
  ['⏰', 'Pick a run at checkout', 'Breakfast, brunch, lunch or dinner. Each has a cutoff and one drop time.'],
  ['🛵', 'One rider, one trip', 'Everyone on the run is delivered together, so the rider is at your gate on time.'],
];

/** Hostel Drops: a wing orders together for one run. The host opens a drop and shares the link. */
function HostelDrops({ runs, now }: { runs: ReturnType<typeof openRuns>; now: number }) {
  const navigate = useNavigate();
  const campusId = useStore((s) => s.campusId);
  const dropWing = useStore((s) => s.dropWing ?? '');
  const dropNick = useStore((s) => s.dropNick ?? '');
  const myDrops = useStore((s) => s.myDrops ?? {});
  const rememberDrop = useStore((s) => s.rememberDrop);
  const [wing, setWing] = useState(dropWing);
  const [nick, setNick] = useState(dropNick);
  const [runKey, setRunKey] = useState((runs.find((r) => r.id === 'dinner') ?? runs[0])?.key ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const next = runs.find((r) => r.id === 'dinner') ?? runs[0];
  const chosen = runs.find((r) => r.key === runKey) ?? runs[0];
  const create = async () => {
    setBusy(true); setErr(null);
    try { const r = await dropApi.create({ nickname: nick, wing, campus: campusId, runKey: chosen.key }); rememberDrop(r.drop.id, r.memberId, wing, nick); navigate(`/drop/${r.drop.id}`); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const mine = Object.keys(myDrops);
  return (
    <section aria-labelledby="drops-title" className="space-y-3">
      <Card className="relative overflow-hidden border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-5">
        {next && <p className="inline-flex flex-wrap items-center gap-2 rounded-full bg-emerald-600 px-4 py-1.5 text-sm font-extrabold text-white">{next.emoji} {next.label} drop {clockIST(next.dropStart)} · order by {clockIST(next.cutoffAt)}<span className="rounded-full bg-white/20 px-2 text-xs">in {untilLabel(next.cutoffAt, now)}</span></p>}
        <h2 id="drops-title" className="mt-3 text-2xl font-black">Hostel drop: order with your wing</h2>
        <ol className="mt-2 grid gap-1 text-sm text-ink-muted sm:grid-cols-2">
          <li>1. Open a drop for your wing and share the link in your hostel group.</li>
          <li>2. Mates add their own items on their own phones. Everyone sees each person's share.</li>
          <li>3. Everyone pays their own share before the cut-off. The cart then locks.</li>
          <li>4. Each kitchen gets one batch sheet with a prep deadline.</li>
          <li>5. The rider drops at the gate table in the drop window.</li>
          <li>6. Collect with your QR within 10 minutes. More than 15 minutes late? You get ₹50 back automatically, with the reason.</li>
        </ol>
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" onSubmit={(e) => { e.preventDefault(); create(); }}>
          <label className="block text-sm font-bold">Hostel wing<input value={wing} onChange={(e) => setWing(e.target.value)} maxLength={30} required placeholder="e.g. Block B, 3rd floor" className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 font-normal outline-none focus:border-brand" /></label>
          <label className="block text-sm font-bold">Your nickname<input value={nick} onChange={(e) => setNick(e.target.value)} maxLength={24} required placeholder="Mates see this" className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 font-normal outline-none focus:border-brand" /></label>
          <label className="block text-sm font-bold">Run
            <select value={chosen?.key ?? ''} onChange={(e) => setRunKey(e.target.value)} className="mt-1 w-full rounded-xl border border-black/10 bg-white px-4 py-3 font-normal outline-none focus:border-brand">
              {runs.map((r) => <option key={r.key} value={r.key}>{r.label}{r.today ? '' : ' (tomorrow)'} · {clockIST(r.dropStart)}</option>)}
            </select>
          </label>
          <Button type="submit" disabled={busy || !wing.trim() || !nick.trim()}>{busy ? 'Opening…' : 'Open a drop'}</Button>
        </form>
        {err && <p role="alert" className="mt-2 text-sm font-semibold text-late">{err}</p>}
        {mine.length > 0 && <p className="mt-3 text-sm">Your drops: {mine.slice(-3).map((id) => <Link key={id} to={`/drop/${id}`} className="mr-3 font-extrabold text-brand-dark underline">Drop {id.slice(0, 4)}</Link>)}</p>}
      </Card>
    </section>
  );
}

export default function GateRun() {
  const campusId = useStore((s) => s.campusId);
  const gateClose = useStore((s) => s.gateClose);
  const [now, setNow] = useState(Date.now());
  const [joined, setJoined] = useState<Record<string, number>>({});
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const runs = openRuns(now, 6);
  const keys = runs.map((r) => r.key).join(',');
  useEffect(() => { runApi.counts(campusId, keys.split(',')).then(setJoined).catch(() => {}); }, [campusId, keys]);

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#1E1B4B] p-6 text-white shadow-card sm:p-9">
        <div className="blob-a pointer-events-none absolute -right-10 -top-16 h-60 w-60 rounded-full bg-emerald-300/30 blur-3xl" aria-hidden="true" />
        <div className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-40" aria-hidden="true" />
        <span className="floaty pointer-events-none absolute right-[8%] top-[18%] hidden text-6xl md:block" aria-hidden="true">🛵</span>
        <p className="text-xs font-extrabold uppercase tracking-widest text-white/70">🚪 Gate timing, sorted</p>
        <h1 className="mt-1 font-display text-4xl font-black sm:text-5xl">{GATE_NAME}</h1>
        <p className="mt-1 text-lg font-bold text-emerald-300">{GATE_TAGLINE}</p>
        <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-orange-500 px-4 py-1.5 text-sm font-black text-white shadow-lg">🎁 {JHUND_NAME}: up to ₹{JHUND_MAX} off when you order in the window</p>
        <p className="mt-2 max-w-2xl text-white/85">Many campuses shut the gate at night. Tell us when yours closes and every delivery is checked against it. Orders for the same meal are clubbed into one rider trip, so there is one drop at the gate instead of ten.</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(([icon, title, body], i) => (
          <Card key={title} className="p-4"><p className="text-3xl" aria-hidden="true">{icon}</p><p className="mt-2 font-extrabold">{i + 1}. {title}</p><p className="text-sm text-ink-muted">{body}</p></Card>
        ))}
      </div>

      <Card className="relative overflow-hidden border-orange-200 bg-gradient-to-br from-orange-50 via-white to-amber-50 p-5">
        <span className="pointer-events-none absolute -right-4 -top-4 text-8xl opacity-10" aria-hidden="true">🎁</span>
        <p className="text-xs font-extrabold uppercase tracking-widest text-orange-600">New reward</p>
        <h2 className="font-display text-2xl font-black">{JHUND_NAME}</h2>
        <p className="font-bold text-orange-700">{JHUND_TAGLINE}</p>
        <p className="mt-1 max-w-2xl text-sm text-ink-muted">One rider trip for many orders costs far less per order than many trips, so we share the saving with you. Every order on a run gets the discount the run has unlocked: {JHUND_TIERS.map((t) => `₹${t.off} off at ${t.orders} orders`).join(', ')}. Needs ₹{JHUND_MIN_SUBTOTAL} of food. It stacks with campus codes and Campus Pass, and your join helps unlock it for everyone.</p>
      </Card>

      <Card className="p-5"><GateTimeField /></Card>

      <HostelDrops runs={runs} now={now} />

      <section aria-labelledby="runs-title" className="space-y-3">
        <h2 id="runs-title" className="text-xl font-black">Next runs</h2>
        <ul className="grid gap-3 md:grid-cols-2">
          {runs.map((r, i) => {
            const g = gateCheck(r.dropStart, r.dropEnd, gateClose);
            const n = openingRunCount(campusId, r.key) + (joined[r.key] ?? 0);
            return (
              <li key={r.key} className="card-in" style={{ animationDelay: `${i * 50}ms` }}>
                <Card className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-lg font-black"><span aria-hidden="true">{r.emoji}</span> {r.label}{r.today ? '' : ' · tomorrow'}</p>
                      <p className="text-sm text-ink-muted">At your gate {clockIST(r.dropStart)}–{clockIST(r.dropEnd)}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-extrabold text-brand-dark">Orders close in {untilLabel(r.cutoffAt, now)}</span>
                  </div>
                  <p className="text-sm font-bold">👥 {n} orders on this run</p>
                  <JhundLadder orders={n} />
                  <GateBadge check={g} compact />
                </Card>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-ink-muted">Order counts start from an illustrative number and grow as students join a run.</p>
      </section>

      <div className="text-center"><Link to="/discover"><Button>Pick food, then choose a run at checkout</Button></Link></div>
    </div>
  );
}
