import { JHUND_TIERS, jhundBonus, jhundLine } from '../lib/jhund';

/** The reward ladder for a run: how full it is, which steps are unlocked, and what is next. */
export function JhundLadder({ orders, compact = false }: { orders: number; compact?: boolean }) {
  const top = JHUND_TIERS[JHUND_TIERS.length - 1].orders;
  const pct = Math.min(100, Math.round((orders / top) * 100));
  const s = jhundBonus(orders, 1000);
  return (
    <div>
      <div className="relative pt-1" role="progressbar" aria-valuenow={Math.min(orders, top)} aria-valuemin={0} aria-valuemax={top} aria-label={`${orders} orders on this run. ${jhundLine(orders)}`}>
        <div className="h-2.5 overflow-hidden rounded-full bg-black/10"><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700" style={{ width: `${pct}%` }} /></div>
        {JHUND_TIERS.map((t, i) => (
          <span key={t.orders} className={`absolute top-[-1px] grid h-5 w-5 -translate-x-1/2 place-items-center rounded-full border-2 text-[9px] font-black transition-colors ${i <= s.tier ? 'border-orange-500 bg-orange-500 text-white' : 'border-black/15 bg-white text-ink-muted'}`} style={{ left: `${(t.orders / top) * 100}%` }} aria-hidden="true">{i <= s.tier ? '✓' : ''}</span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] font-extrabold text-ink-muted" aria-hidden="true">
        <span>{orders} orders</span>
        {JHUND_TIERS.map((t, i) => <span key={t.orders} className={i <= s.tier ? 'text-orange-600' : ''}>₹{t.off} off</span>)}
      </div>
      {!compact && <p className="mt-1 text-sm font-bold text-orange-700">{jhundLine(orders)}</p>}
    </div>
  );
}

/** Short chip for a run option: what it saves this basket right now. */
export function JhundChip({ orders, subtotal }: { orders: number; subtotal: number }) {
  const s = jhundBonus(orders, subtotal);
  if (s.off > 0) return <span className="inline-block rounded-full bg-orange-500 px-2 py-0.5 text-[11px] font-black text-white">🎁 −₹{s.off} Jhund Bonus</span>;
  if (s.unlocked > 0 && s.short > 0) return <span className="inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">Add ₹{s.short} for ₹{s.unlocked} off</span>;
  if (s.next) return <span className="inline-block rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-extrabold text-orange-700">{s.next.need} more orders → ₹{s.next.off} off</span>;
  return null;
}
