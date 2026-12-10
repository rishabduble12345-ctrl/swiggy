import { useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PILOT_BASELINE, creditCostPer100, formatClock, inr, projectPilot, type PilotAssumptions } from '../lib/logic';
import { Card, Pill, SectionTitle, Stat } from '../components/ui';
import { useStore } from '../store';

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export default function Pilot() {
  const [a, setA] = useState<PilotAssumptions>({ discountPercent: 10, cutoffHour: 20.5, windowMinutes: 30, creditAmount: 50 });
  const orders = useStore((s) => s.orders);
  const p = useMemo(() => projectPilot(PILOT_BASELINE, a), [a]);

  const creditCost = creditCostPer100(p.onTimeRate, a.creditAmount);
  const baselineCreditCost = creditCostPer100(PILOT_BASELINE.onTimeRate, 50);

  const rows: Array<{ key: string; pain: string; base: number; proj: number; fmt: (x: number) => string; goodUp: boolean; fixed?: boolean }> = [
    { key: 'On-time arrival rate', pain: 'Late or unreliable delivery', base: PILOT_BASELINE.onTimeRate, proj: p.onTimeRate, fmt: pct, goodUp: true },
    { key: 'Group-order share', pain: 'Students share food', base: PILOT_BASELINE.groupShare, proj: p.groupShare, fmt: pct, goodUp: true },
    { key: 'Cook-to-order conversion', pain: 'Cooking is a real substitute', base: PILOT_BASELINE.cookToOrder, proj: p.cookToOrder, fmt: pct, goodUp: true },
    { key: 'Average order size (₹)', pain: 'Discount threshold', base: PILOT_BASELINE.avgOrder, proj: p.avgOrder, fmt: (x: number) => `₹${Math.round(x)}`, goodUp: true },
    { key: 'Refund rate', pain: 'Unpaid refunds', base: PILOT_BASELINE.refundRate, proj: p.refundRate, fmt: pct, goodUp: false },
    { key: 'Support contacts per 100 orders', pain: 'Support fails when it matters', base: PILOT_BASELINE.supportPer100, proj: p.supportPer100, fmt: (x: number) => x.toFixed(1), goodUp: false },
    { key: 'Share of orders from top-rated restaurants', pain: 'Ranking favours partners', base: PILOT_BASELINE.topRatedShare, proj: p.topRatedShare, fmt: pct, goodUp: true, fixed: true },
    { key: 'Price gap per dish vs rivals', pain: 'Prices look higher', base: PILOT_BASELINE.priceGap, proj: p.priceGap, fmt: pct, goodUp: false, fixed: true },
  ];

  const chart = [
    { name: 'On-time', base: PILOT_BASELINE.onTimeRate * 100, proj: p.onTimeRate * 100 },
    { name: 'Group share', base: PILOT_BASELINE.groupShare * 100, proj: p.groupShare * 100 },
    { name: 'Cook→order', base: PILOT_BASELINE.cookToOrder * 100, proj: p.cookToOrder * 100 },
  ];

  const slider = (label: string, key: keyof PilotAssumptions, min: number, max: number, step: number, show: (v: number) => string) => (
    <label className="block">
      <span className="flex justify-between text-sm font-bold"><span>{label}</span><span className="tabular-nums">{show(a[key])}</span></span>
      <input type="range" min={min} max={max} step={step} value={a[key]} onChange={(e) => setA((x) => ({ ...x, [key]: Number(e.target.value) }))} className="mt-2 w-full accent-brand" />
    </label>
  );

  return (
    <div className="space-y-8">
      <SectionTitle title="Pilot dashboard" page sub="Projections from the assumptions below, starting from the campus baseline. Not measured results." action={<Pill tone="brand">Projections</Pill>} />

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <Card className="h-fit space-y-5 p-5">
          <h2 className="font-extrabold">Assumptions</h2>
          {slider('Group discount', 'discountPercent', 0, 20, 1, (v) => `${v}%`)}
          {slider('Order cut-off', 'cutoffHour', 18, 22, 0.5, (v) => formatClock(Math.floor(v), v % 1 ? 30 : 0))}
          {slider('Arrival window', 'windowMinutes', 15, 60, 5, (v) => `${v} min`)}
          {slider('Automatic credit', 'creditAmount', 0, 150, 10, (v) => inr(v))}
          <p className="text-xs text-ink-muted">Each slider uses a stated rule in <code>projectPilot</code>. These are projections from assumptions, not measured results.</p>
        </Card>

        <div className="min-w-0 space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <Stat label="Projected on-time rate" value={pct(p.onTimeRate)} hint={`Baseline ${pct(PILOT_BASELINE.onTimeRate)}`} />
            <Stat label="Credits paid per 100 orders" value={inr(creditCost)} hint={`Projection. At ₹50 and the baseline rate it is ${inr(baselineCreditCost)}.`} />
          </div>

          <Card className="p-5">
            <h2 className="font-extrabold">Baseline vs projection</h2>
            <p className="sr-only">On-time arrival {pct(PILOT_BASELINE.onTimeRate)} baseline, {pct(p.onTimeRate)} projected. Group share {pct(PILOT_BASELINE.groupShare)} baseline, {pct(p.groupShare)} projected. Cook to order {pct(PILOT_BASELINE.cookToOrder)} baseline, {pct(p.cookToOrder)} projected.</p>
            <div className="mt-3 h-64" aria-hidden="true">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chart}>
                  <CartesianGrid vertical={false} stroke="#00000010" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} unit="%" />
                  <Tooltip formatter={(v) => `${Number(v).toFixed(1)}%`} />
                  <Bar dataKey="base" name="Baseline" fill="#D0D5DB" radius={6} />
                  <Bar dataKey="proj" name="Projection" radius={6}>
                    {chart.map((_, i) => <Cell key={i} fill="#FC8019" />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">Pilot metrics: baseline and projection</caption>
              <thead className="bg-black/[0.03] text-xs uppercase tracking-wide text-ink-muted">
                <tr><th scope="col" className="p-3">Metric</th><th scope="col" className="p-3">Linked pain point</th><th scope="col" className="p-3 text-right">Baseline</th><th scope="col" className="p-3 text-right">Projection</th></tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {rows.map((r) => {
                  const better = r.goodUp ? r.proj >= r.base : r.proj <= r.base;
                  return (
                    <tr key={r.key}>
                      <th scope="row" className="p-3 font-bold">{r.key}</th>
                      <td className="p-3 text-ink-muted">{r.pain}</td>
                      <td className="p-3 text-right tabular-nums">{r.fmt(r.base)}</td>
                      <td className="p-3 text-right tabular-nums">{r.fixed ? <span className="text-ink-muted">No change modelled</span> : <span className={better ? 'font-bold text-ok' : 'font-bold text-late'}>{r.fmt(r.proj)}</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>

          <p className="text-sm text-ink-muted">Live orders on this device: {orders.length}. Pilot targets will be set after a baseline is measured on campus, as the insights report recommends.</p>
        </div>
      </div>
    </div>
  );
}
