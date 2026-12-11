import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { GATE_NAME, GATE_TAGLINE } from '../lib/brand';
import { clockIST, gateCheck, openRuns, untilLabel } from '../lib/gate';
import { openingRunCount, runApi } from '../lib/runApi';
import { GateBadge, GateTimeField } from '../components/GateBits';
import { Button, Card } from '../components/ui';

const STEPS = [
  ['🚪', 'Tell us your gate time', 'When does your hostel or campus gate close? Saved on this device.'],
  ['⏰', 'Pick a run at checkout', 'Breakfast, brunch, lunch or dinner. Each has a cutoff and one drop time.'],
  ['🛵', 'One rider, one trip', 'Everyone on the run is delivered together, so the rider is at your gate on time.'],
];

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
        <p className="mt-2 max-w-2xl text-white/85">Many campuses shut the gate at night. Tell us when yours closes and every delivery is checked against it. Orders for the same meal are clubbed into one rider trip, so there is one drop at the gate instead of ten.</p>
      </section>

      <div className="grid gap-3 sm:grid-cols-3">
        {STEPS.map(([icon, title, body], i) => (
          <Card key={title} className="p-4"><p className="text-3xl" aria-hidden="true">{icon}</p><p className="mt-2 font-extrabold">{i + 1}. {title}</p><p className="text-sm text-ink-muted">{body}</p></Card>
        ))}
      </div>

      <Card className="p-5"><GateTimeField /></Card>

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
