import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { Button, Pill } from './ui';
import { useToast } from './Toast';
import { compressImage } from '../lib/image';
import { cheerLine, closeGoal, daysLeft, kindInfo, progressLabel, statusNow, tierInfo, type Goal } from '../lib/goals';

export const dayText = (deadline: string) => { const d = daysLeft(deadline); return d < 0 ? 'proof window open' : d === 0 ? 'due today' : d === 1 ? 'due tomorrow' : `${d} days left`; };

/** One running goal, with the "I did it" proof flow. */
export function ActiveGoal({ goal, compact = false, onWin }: { goal: Goal; compact?: boolean; onWin?: (g: Goal) => void }) {
  const goals = useStore((s) => s.goals ?? []);
  const update = useStore((s) => s.updateGoal);
  const remove = useStore((s) => s.removeGoal);
  const toast = useToast();
  const info = kindInfo(goal.kind);
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [proof, setProof] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    setError('');
    try { setProof(await compressImage(f)); } catch (e) { setError((e as Error).message); }
  };
  const submit = (didIt: boolean) => {
    setError('');
    const achieved = info.yesNo ? (didIt ? 1 : 0) : Number(value);
    if (!info.yesNo && (value === '' || Number.isNaN(achieved))) return setError('Enter the number you reached.');
    setBusy(true);
    const out = closeGoal(goal, achieved, !!proof, goals);
    setBusy(false);
    if (!out.ok) return setError(out.reason);
    const next: Partial<Goal> = { status: out.won ? 'won' : 'missed', achieved, proof: out.won ? proof : null, completedAt: Date.now(), reward: out.reward, note: out.message };
    update(goal.id, next);
    toast(out.message, out.won ? 'ok' : 'info');
    if (out.won) onWin?.({ ...goal, ...next } as Goal);
  };
  const t = tierInfo(goal.tier);
  const field = 'min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm';
  return (
    <li className="space-y-3 rounded-2xl border border-black/5 bg-white p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="text-3xl" aria-hidden="true">{info.emoji}</span>
        <div className="min-w-0 flex-1">
          <p className="font-black">{goal.title}</p>
          <p className="text-sm text-ink-muted">{info.label} · {progressLabel(goal)} · {dayText(goal.deadline)}</p>
        </div>
        <Pill tone="brand">₹{t.value} off</Pill>
      </div>
      {!open ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setOpen(true)}>I did it 🎉</Button>
          {!compact && <Button variant="ghost" onClick={() => { if (window.confirm('Drop this goal?')) remove(goal.id); }}>Drop goal</Button>}
        </div>
      ) : (
        <div className="space-y-3 rounded-xl bg-surface p-3">
          {!info.yesNo && (
            <label className="block text-sm font-bold">How much did you reach? ({info.unit})
              <input className={`${field} mt-1`} type="number" inputMode="decimal" min={0} max={info.max} step="any" value={value} onChange={(e) => setValue(e.target.value)} />
            </label>
          )}
          <div>
            <p className="text-sm font-bold">Proof photo <span className="font-normal text-ink-muted">· {info.proofHint}</span></p>
            <input ref={file} type="file" accept="image/*" className="sr-only" aria-label="Proof photo" onChange={(e) => void pick(e.target.files?.[0])} />
            <div className="mt-1 flex items-center gap-3">
              <Button variant="outline" onClick={() => file.current?.click()}>{proof ? 'Change photo' : 'Add photo'}</Button>
              {proof && <img src={proof} alt="Your proof" className="h-14 w-14 rounded-lg border border-black/10 object-cover" />}
            </div>
            <p className="mt-1 text-xs text-ink-muted">Your photo stays on this device. We do not upload it.</p>
          </div>
          {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => submit(true)} disabled={busy}>{info.yesNo ? 'Claim my win' : 'Submit'}</Button>
            {info.yesNo && <Button variant="outline" onClick={() => submit(false)}>I did not make it</Button>}
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </div>
      )}
    </li>
  );
}

/** A finished goal: win with reward code, or a miss. */
export function DoneGoal({ goal }: { goal: Goal }) {
  const info = kindInfo(goal.kind);
  const st = statusNow(goal);
  const won = st === 'won';
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-black/5 bg-white p-4">
      {goal.proof ? <img src={goal.proof} alt={`Proof for ${goal.title}`} className="h-16 w-16 rounded-xl border border-black/10 object-cover" /> : <span className="grid h-16 w-16 place-items-center rounded-xl bg-surface text-3xl" aria-hidden="true">{info.emoji}</span>}
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <p className="flex flex-wrap items-center gap-2"><b>{goal.title}</b><Pill tone={won ? 'ok' : 'late'}>{won ? 'Won' : st === 'expired' ? 'Expired' : 'Missed'}</Pill></p>
        <p className="text-ink-muted">{cheerLine(goal, won)}</p>
        {won && goal.reward && (
          <p className="font-bold">{goal.reward.usedOn ? <span className="text-ink-muted line-through">{goal.reward.code}</span> : <>🏆 <code className="rounded bg-brand-soft px-1.5 py-0.5">{goal.reward.code}</code> · ₹{goal.reward.value} off ₹{goal.reward.minOrder}+ · <Link className="text-brand-dark underline" to="/cart">Use it in your cart</Link></>}{goal.reward.usedOn && ' · used'}</p>
        )}
        {won && !goal.reward && <p className="text-ink-muted">Win logged. {goal.note}</p>}
      </div>
    </li>
  );
}
