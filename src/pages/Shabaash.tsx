import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Duels from '../components/Duels';
import { motion, useReducedMotion } from 'framer-motion';
import { useStore } from '../store';
import { Button, Card, SectionTitle } from '../components/ui';
import { ActiveGoal, DoneGoal } from '../components/GoalCards';
import { useToast } from '../components/Toast';
import { GOALS_NAME, GOALS_TAGLINE } from '../lib/brand';
import { KINDS, MAX_ACTIVE, MAX_REWARDS_PER_WEEK, TIERS, kindInfo, stats, statusNow, validateGoal, type Goal, type GoalKind, type Tier } from '../lib/goals';
import { addDays, todayIST } from '../lib/tiffin';

function Confetti() {
  const reduce = useReducedMotion();
  if (reduce) return null;
  const bits = Array.from({ length: 28 }, (_, i) => i);
  const colors = ['#FC8019', '#FFC107', '#2F9E44', '#1C7ED6', '#E64980'];
  return (
    <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
      {bits.map((i) => (
        <motion.span key={i} className="absolute top-1/3 h-3 w-2 rounded-sm" style={{ left: `${(i * 37) % 100}%`, background: colors[i % colors.length] }}
          initial={{ y: 0, opacity: 1, rotate: 0 }} animate={{ y: 420 + (i % 5) * 40, opacity: 0, rotate: 360 + i * 20, x: ((i % 7) - 3) * 30 }} transition={{ duration: 1.6 + (i % 4) * 0.2, ease: 'easeOut' }} />
      ))}
    </div>
  );
}

export default function Shabaash() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'duels' || params.get('join') ? 'duels' : 'solo';
  const goals = useStore((s) => s.goals ?? []);
  const addGoal = useStore((s) => s.addGoal);
  const toast = useToast();
  const [kind, setKind] = useState<GoalKind>('run');
  const [title, setTitle] = useState('');
  const [target, setTarget] = useState('3');
  const [tier, setTier] = useState<Tier>('solid');
  const today = todayIST();
  const [deadline, setDeadline] = useState(today);
  const [error, setError] = useState('');
  const [burst, setBurst] = useState(0);
  const info = kindInfo(kind);
  const st = useMemo(() => stats(goals), [goals]);
  const active = goals.filter((g) => statusNow(g) === 'active');
  const done = goals.filter((g) => statusNow(g) !== 'active');
  const field = 'mt-1 min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm';

  const create = () => {
    setError('');
    const input = { kind, title: title || info.titleHint, target: info.yesNo ? 1 : Number(target), tier, deadline };
    const problem = validateGoal(input, active.length);
    if (problem) return setError(problem);
    const g: Goal = { id: 'G' + Math.random().toString(36).slice(2, 8), ...input, title: input.title.trim(), createdAt: Date.now(), status: 'active' };
    addGoal(g);
    setTitle('');
    toast('Goal locked in. We are cheering already. 📣', 'ok');
  };
  const win = () => setBurst((n) => n + 1);

  return (
    <div className="space-y-6">
      {burst > 0 && <Confetti key={burst} />}
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand to-[#E8590C] p-6 text-white shadow-card sm:p-8">
        <p className="text-sm font-bold uppercase tracking-wide text-white/90">📣 Swiggy cheers for every goal</p>
        <h1 className="mt-1 text-4xl font-black sm:text-5xl">{GOALS_NAME}</h1>
        <p className="mt-1 text-lg font-bold">{GOALS_TAGLINE}</p>
        <p className="mt-3 max-w-xl text-white/95">We do not just deliver food. We celebrate the small wins in your day. Pledge a goal, prove you did it, and your win turns into a reward on your next order.</p>
        <ol className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
          {['Pledge a goal and pick the stretch', 'Go do it. Run, study, compete, win', 'Add proof and unlock a coupon'].map((t, i) => (
            <li key={t} className="flex items-center gap-2 rounded-xl bg-white/15 p-3"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white font-black text-brand-dark">{i + 1}</span>{t}</li>
          ))}
        </ol>
      </div>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" aria-label="Your Shabaash stats">
        {[['Goals won', st.won], ['Win rate', `${st.winRate}%`], ['Win streak', `${st.streak} 🔥`], ['Rewards earned', st.rewards]].map(([k, v]) => (
          <Card key={String(k)} className="p-4 text-center"><dt className="text-xs font-bold uppercase tracking-wide text-ink-muted">{k}</dt><dd className="mt-1 text-2xl font-black">{v}</dd></Card>
        ))}
      </dl>

      <div role="tablist" aria-label="Shabaash mode" className="flex gap-2">
        {([['solo', '🎯 My goals'], ['duels', '⚔️ Head-to-head']] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setParams(id === 'duels' ? { tab: 'duels' } : {})} className={`min-h-[44px] rounded-full px-5 text-sm font-extrabold ${tab === id ? 'bg-ink text-white' : 'border border-black/10 bg-white hover:border-brand'}`}>{label}</button>
        ))}
      </div>

      {tab === 'duels' ? <Duels /> : <>
      <section aria-labelledby="set-title" className="space-y-3">
        <SectionTitle title="Set a goal" sub={`Up to ${MAX_ACTIVE} at a time. Pick it, lock it, then prove it.`} />
        <h2 id="set-title" className="sr-only">Set a goal</h2>
        <Card className="space-y-4 p-4 sm:p-5">
          <div role="radiogroup" aria-label="Goal type" className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => { setKind(k.id); setTarget(k.id === 'exam' ? '80' : k.id === 'run' ? '3' : k.id === 'study' ? '5' : k.id === 'streak' ? '5' : '1'); }}
                className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${kind === k.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 bg-white hover:border-brand'}`}>{k.emoji} {k.label}</button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-bold sm:col-span-2">Your goal<input className={field} value={title} maxLength={60} placeholder={info.titleHint} onChange={(e) => setTitle(e.target.value)} /></label>
            {!info.yesNo && <label className="text-sm font-bold">Target ({info.unit})<input className={field} type="number" inputMode="decimal" min={1} max={info.max} step="any" value={target} onChange={(e) => setTarget(e.target.value)} /></label>}
            <label className="text-sm font-bold">Deadline<input className={field} type="date" min={today} max={addDays(today, 30)} value={deadline} onChange={(e) => setDeadline(e.target.value || today)} /></label>
          </div>
          <div>
            <p className="text-sm font-bold">How big is the stretch?</p>
            <div role="radiogroup" aria-label="Stretch" className="mt-1 grid gap-2 sm:grid-cols-3">
              {TIERS.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={tier === t.id} onClick={() => setTier(t.id)} className={`min-h-[64px] rounded-xl border p-3 text-left ${tier === t.id ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white hover:border-brand'}`}>
                  <span className="block font-extrabold">{t.label} · ₹{t.value} off</span><span className="text-xs text-ink-muted">{t.blurb}. On orders of ₹{t.minOrder}+</span>
                </button>
              ))}
            </div>
          </div>
          {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
          <Button onClick={create}>Lock it in</Button>
          <p className="text-xs text-ink-muted">Goals lock for 30 minutes before you can close them, so nobody can pledge after the fact. Rewards need a proof photo, and you can earn up to {MAX_REWARDS_PER_WEEK} a week. Proof photos stay on this device, and rewards run on honesty. Be real.</p>
        </Card>
      </section>

      <section aria-labelledby="active-title" className="space-y-3">
        <SectionTitle title={`Running now (${active.length})`} />
        <h2 id="active-title" className="sr-only">Running goals</h2>
        {active.length === 0 ? <Card className="p-6 text-center text-sm text-ink-muted">No goal running. Set one above and we will cheer you on.</Card>
          : <ul className="grid gap-3 lg:grid-cols-2">{active.map((g) => <ActiveGoal key={g.id} goal={g} onWin={win} />)}</ul>}
      </section>

      {done.length > 0 && (
        <section aria-labelledby="done-title" className="space-y-3">
          <SectionTitle title="Your wall" sub="Every goal you closed." />
          <h2 id="done-title" className="sr-only">Closed goals</h2>
          <ul className="grid gap-3 lg:grid-cols-2">{done.map((g) => <DoneGoal key={g.id} goal={g} />)}</ul>
        </section>
      )}
      </>}
    </div>
  );
}
