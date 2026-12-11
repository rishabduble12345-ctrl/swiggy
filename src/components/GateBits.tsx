import { useState } from 'react';
import { useStore } from '../store';
import { gateCheck, hmLabel, isGateTime, type GateCheck } from '../lib/gate';

const TONE: Record<GateCheck['state'], string> = {
  unset: 'border-black/10 bg-black/[0.03] text-ink',
  safe: 'border-green-300 bg-green-50 text-green-900',
  tight: 'border-amber-300 bg-amber-50 text-amber-900',
  closed: 'border-red-300 bg-red-50 text-red-900',
};
const ICON: Record<GateCheck['state'], string> = { unset: '🚪', safe: '✅', tight: '⚠️', closed: '⛔' };

/** The verdict for one delivery window against the student's gate. */
export function GateBadge({ check, compact = false }: { check: GateCheck; compact?: boolean }) {
  return (
    <div role="status" className={`rounded-2xl border px-3 py-2 ${TONE[check.state]}`}>
      <p className="text-sm font-extrabold"><span aria-hidden="true">{ICON[check.state]}</span> {check.headline}</p>
      {!compact && <p className="mt-0.5 text-xs opacity-90">{check.detail}</p>}
    </div>
  );
}

/** "My gate closes at" field. Saved on this device. */
export function GateTimeField({ className = '' }: { className?: string }) {
  const gate = useStore((s) => s.gateClose);
  const setGate = useStore((s) => s.setGateClose);
  const [bad, setBad] = useState(false);
  return (
    <div className={className}>
      <label className="block text-sm font-extrabold" htmlFor="gate-time">🚪 My gate closes at</label>
      <div className="mt-1 flex items-center gap-2">
        <input
          id="gate-time" type="time" value={gate ?? ''}
          onChange={(e) => { const v = e.target.value; if (v === '') { setGate(null); setBad(false); } else if (isGateTime(v)) { setGate(v); setBad(false); } else setBad(true); }}
          className="min-h-[44px] rounded-xl border border-black/15 bg-white px-3 text-base font-bold outline-none focus:border-brand"
        />
        {gate && <button type="button" onClick={() => setGate(null)} className="min-h-[44px] rounded-full px-3 text-sm font-bold text-ink-muted hover:text-ink">Clear</button>}
      </div>
      {gate && <p className="mt-1 text-xs text-ink-muted">Saved: {hmLabel(gate)}. We check each delivery against it.</p>}
      {bad && <p role="alert" className="mt-1 text-xs font-bold text-late">Enter a time like 23:00.</p>}
    </div>
  );
}

export { gateCheck };
