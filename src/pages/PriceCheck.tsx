import { PRICE_CHECK } from '../data/repository';
import { inr } from '../lib/logic';
import { Card, Pill, SectionTitle, Stat } from '../components/ui';

export default function PriceCheck() {
  const rows = PRICE_CHECK.dishes.map((d) => {
    const cheapest = Math.min(d.rivalA, d.rivalB, d.rivalC);
    return { ...d, cheapest, gap: d.ours - cheapest };
  });
  const avgGap = Math.round(rows.reduce((s, r) => s + r.gap, 0) / rows.length);
  const above = rows.filter((r) => r.gap > 0).length;
  const totalOurs = rows.reduce((s, r) => s + r.ours, 0);
  const totalCheapest = rows.reduce((s, r) => s + r.cheapest, 0);

  return (
    <div className="min-w-0 space-y-6">
      <SectionTitle title="Campus price check" page sub="Eight common dishes, compared with three anonymised rivals (Rival A, B, C). Gap is ours minus the cheapest rival, per dish." />
      <Card className="border-brand/30 bg-brand-soft/60 p-4 text-sm"><b>{PRICE_CHECK.note}</b> Labelled campus sample data. Real market prices need a live feed, which we will add once access is granted.</Card>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Dishes above cheapest rival" value={`${above} of ${rows.length}`} />
        <Stat label="Average gap per dish" value={`${avgGap >= 0 ? '+' : ''}${inr(avgGap)}`} hint="Positive means we cost more" />
        <Stat label="Basket total" value={inr(totalOurs)} hint={`Cheapest-rival basket: ${inr(totalCheapest)}`} />
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <caption className="sr-only">Price comparison for eight dishes</caption>
          <thead className="bg-black/[0.03] text-xs uppercase tracking-wide text-ink-muted">
            <tr>
              <th scope="col" className="p-3">Dish</th>
              <th scope="col" className="p-3 text-right">Swiggy Campus</th>
              <th scope="col" className="p-3 text-right">Rival A</th>
              <th scope="col" className="p-3 text-right">Rival B</th>
              <th scope="col" className="p-3 text-right">Rival C</th>
              <th scope="col" className="p-3 text-right">Gap</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((r) => (
              <tr key={r.dish}>
                <th scope="row" className="p-3 font-bold">{r.dish}</th>
                <td className="p-3 text-right tabular-nums">{inr(r.ours)}</td>
                <td className="p-3 text-right tabular-nums">{inr(r.rivalA)}</td>
                <td className="p-3 text-right tabular-nums">{inr(r.rivalB)}</td>
                <td className="p-3 text-right tabular-nums">{inr(r.rivalC)}</td>
                <td className="p-3 text-right"><Pill tone={r.gap > 0 ? 'late' : 'ok'}>{r.gap > 0 ? '+' : ''}{inr(r.gap)}</Pill></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <p className="text-sm text-ink-muted">Why this matters: both interviewees compare prices first, so a visible gap changes platform choice more than new features do.</p>
    </div>
  );
}
