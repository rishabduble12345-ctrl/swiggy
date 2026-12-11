import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useStore } from '../store';
import { Button, Card, Pill } from './ui';
import { useToast } from './Toast';
import { duelApi, type DuelPreview, type DuelView } from '../lib/duelApi';
import { KINDS, MAX_REWARDS_PER_WEEK, TIERS, kindInfo, makeReward, rewardsInLastWeek, tierInfo, type Goal, type GoalKind, type Tier } from '../lib/goals';
import { addDays, todayIST } from '../lib/tiffin';

const DUEL_KINDS: GoalKind[] = ['run', 'exam', 'study', 'streak'];
const HINTS: Record<string, string> = { run: 'Who runs more this week?', exam: 'Who scores higher in the quiz?', study: 'Who studies more hours?', streak: 'Who keeps the habit longer?' };
const field = 'mt-1 min-h-[44px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm';
const mins = (s: number) => (s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} sec`);

function useDuelViews() {
  const mine = useStore((s) => s.duels ?? []);
  const [views, setViews] = useState<Record<string, DuelView | 'gone'>>({});
  const load = useCallback(async () => {
    const out: Record<string, DuelView | 'gone'> = {};
    await Promise.all(mine.map(async (d) => { try { out[d.code] = (await duelApi.get(d.code, d.token)).duel; } catch { out[d.code] = 'gone'; } }));
    setViews(out);
  }, [mine]);
  useEffect(() => {
    void load();
    const id = window.setInterval(() => { if (document.visibilityState === 'visible') void load(); }, 6000);
    return () => window.clearInterval(id);
  }, [load]);
  return { mine, views, reload: load };
}

function DuelCard({ code, token, view, reload }: { code: string; token: string; view: DuelView | 'gone' | undefined; reload: () => Promise<void> }) {
  const toast = useToast();
  const goals = useStore((s) => s.goals ?? []);
  const addGoal = useStore((s) => s.addGoal);
  const removeDuel = useStore((s) => s.removeDuel);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!view) return <li className="rounded-2xl border border-black/5 bg-white p-4 text-sm text-ink-muted">Loading challenge {code}…</li>;
  if (view === 'gone') return (
    <li className="flex items-center justify-between gap-2 rounded-2xl border border-black/5 bg-white p-4 text-sm"><span>Challenge <b>{code}</b> is no longer available.</span><Button variant="ghost" onClick={() => removeDuel(code)}>Remove</Button></li>
  );
  const d = view;
  const info = kindInfo(d.kind);
  const claimed = goals.some((g) => g.id === `D${d.code}`);
  const act = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true); setError('');
    try { await fn(); await reload(); if (ok) toast(ok, 'ok'); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const claim = () => {
    const capped = rewardsInLastWeek(goals) >= MAX_REWARDS_PER_WEEK;
    const id = `D${d.code}`;
    const g: Goal = { id, kind: d.kind, title: `Duel: ${d.title}`, target: 0, tier: d.tier, createdAt: Date.now() - 3600_000, deadline: d.deadline, status: 'won', achieved: d.me.result ?? 0, proof: null, completedAt: Date.now(), reward: capped ? null : makeReward(id, d.tier), note: capped ? `You already earned ${MAX_REWARDS_PER_WEEK} rewards this week.` : '' };
    addGoal(g);
    toast(capped ? 'Win logged. Reward limit for this week reached.' : `Aura +${d.rewardValue}! Your ₹${d.rewardValue} reward is unlocked.`, 'ok');
  };
  const pill = { open: ['Waiting for opponent', 'neutral'], live: ['Live', 'brand'], ended: ['Result in', 'ok'], disputed: ['Disputed', 'late'], expired: ['Expired', 'late'], cancelled: ['Cancelled', 'neutral'] }[d.status] as [string, 'neutral' | 'brand' | 'ok' | 'late'];
  const link = `${window.location.origin}/aura?tab=duels&join=${d.code}`;
  return (
    <li className="space-y-3 rounded-2xl border border-black/5 bg-white p-4 shadow-card">
      <div className="flex items-start gap-3">
        <span className="text-3xl" aria-hidden="true">{info.emoji}</span>
        <div className="min-w-0 flex-1"><p className="font-black">{d.title}</p><p className="text-sm text-ink-muted">{info.label} · higher number wins · ₹{d.rewardValue} off for the winner · by {d.deadline}</p></div>
        <Pill tone={pill[1]}>{pill[0]}</Pill>
      </div>
      <p className="text-sm">You are <b>{d.me.alias}</b>{d.them ? <> vs <b>{d.them.alias}</b></> : null}</p>

      {d.status === 'open' && (
        <div className="space-y-2 rounded-xl bg-surface p-3 text-sm">
          <p>Share this code with your friend: <code className="rounded bg-brand-soft px-2 py-1 text-base font-black tracking-widest">{d.code}</code></p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => { void navigator.clipboard?.writeText(link).then(() => toast('Invite link copied.', 'ok'), () => toast(link, 'info')); }}>Copy invite link</Button>
            <Button variant="ghost" onClick={() => act(async () => { await duelApi.cancel(d.code, token); removeDuel(d.code); }, 'Challenge cancelled.')}>Cancel</Button>
          </div>
        </div>
      )}

      {d.status === 'live' && (
        d.me.result === null ? (
          <div className="space-y-2 rounded-xl bg-surface p-3">
            <label className="block text-sm font-bold">Your result ({info.unit})
              <input className={field} type="number" inputMode="decimal" min={0} max={info.max} step="any" value={value} onChange={(e) => setValue(e.target.value)} />
            </label>
            <Button disabled={busy || value === ''} onClick={() => act(() => duelApi.result(d.code, token, Number(value)), 'Result locked in.')}>Submit my result</Button>
            <p className="text-xs text-ink-muted">You cannot change it after you submit. {d.them?.submitted ? `${d.them.alias} has already submitted.` : 'Your opponent cannot see your number until they submit theirs.'}</p>
          </div>
        ) : <p className="rounded-xl bg-surface p-3 text-sm">You submitted <b>{d.me.result} {info.unit}</b>. Waiting for {d.them?.alias} to submit. {d.them?.submitted ? 'They have submitted too, refresh in a moment.' : ''}</p>
      )}

      {(d.status === 'ended' || d.status === 'disputed') && (
        <div className="space-y-2 rounded-xl bg-surface p-3 text-sm">
          <p className="font-bold">{d.me.alias}: {d.me.result} {info.unit} · {d.them?.alias}: {d.them?.result} {info.unit}</p>
          {d.status === 'disputed' && <p className="font-bold text-late">The result was disputed, so there is no prize this time.</p>}
          {d.winner === 'tie' && <p className="font-bold">It is a tie. No winner, no prize. Rematch?</p>}
          {d.status === 'ended' && d.winner === 'me' && (
            claimed ? <p className="font-bold text-ok">You won and claimed it. Check your reward in the cart. 🏆</p>
              : d.claimable ? <Button onClick={claim}>Claim my ₹{d.rewardValue} reward 🏆</Button>
              : <p>You won! Your reward opens once {d.them?.alias} confirms, or in {mins(d.secondsToClaim)} if they do not respond.</p>
          )}
          {d.status === 'ended' && d.winner === 'them' && (
            <>
              <p>{d.them?.alias} won this round. Good game!</p>
              {d.canConfirm && <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy} onClick={() => act(() => duelApi.confirm(d.code, token), 'Confirmed. Good game!')}>GG, fair result</Button>{d.canDispute && <Button variant="ghost" disabled={busy} onClick={() => act(() => duelApi.dispute(d.code, token), 'Dispute sent.')}>Dispute</Button>}</div>}
            </>
          )}
        </div>
      )}
      {d.status === 'expired' && <p className="text-sm text-ink-muted">The deadline passed before both results were in. No winner.</p>}
      {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
      {['expired', 'cancelled', 'disputed'].includes(d.status) || (d.status === 'ended' && (d.winner !== 'me' || claimed)) ? <Button variant="ghost" onClick={() => removeDuel(d.code)}>Clear</Button> : null}
    </li>
  );
}

/** Head-to-head challenges: create one, join with a code, submit results, claim the prize. */
export default function Duels() {
  const [params] = useSearchParams();
  const toast = useToast();
  const addDuel = useStore((s) => s.addDuel);
  const { mine, views, reload } = useDuelViews();
  const today = todayIST();
  const [kind, setKind] = useState<GoalKind>('run');
  const [title, setTitle] = useState('');
  const [deadline, setDeadline] = useState(addDays(today, 3));
  const [tier, setTier] = useState<Tier>('solid');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState(params.get('join') ?? '');
  const [prev, setPrev] = useState<DuelPreview | null>(null);
  const [joinError, setJoinError] = useState('');

  const create = async () => {
    setError(''); setBusy(true);
    try {
      const r = await duelApi.create({ kind, title: title || HINTS[kind], deadline, tier });
      addDuel({ code: r.duel.code, token: r.token }); setTitle(''); toast('Challenge created. Share the code!', 'ok'); await reload();
    } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const look = useCallback(async (c: string) => {
    setJoinError(''); setPrev(null);
    if (c.trim().length < 6) return;
    try { setPrev((await duelApi.preview(c.trim())).duel); } catch (e) { setJoinError((e as Error).message); }
  }, []);
  useEffect(() => { if (params.get('join')) void look(params.get('join')!); }, [params, look]);
  const join = async () => {
    if (!prev) return;
    if (mine.some((m) => m.code === prev.code)) return setJoinError('You are already in this challenge.');
    setBusy(true);
    try { const r = await duelApi.join(prev.code); addDuel({ code: prev.code, token: r.token }); setPrev(null); setCode(''); toast('Challenge accepted. Game on!', 'ok'); await reload(); }
    catch (e) { setJoinError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-lg font-black">⚔️ Challenge a friend</h2>
          <div role="radiogroup" aria-label="Challenge type" className="flex flex-wrap gap-2">
            {KINDS.filter((k) => DUEL_KINDS.includes(k.id)).map((k) => (
              <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} onClick={() => setKind(k.id)} className={`min-h-[44px] rounded-full border px-4 text-sm font-bold ${kind === k.id ? 'border-brand bg-brand-soft text-brand-dark' : 'border-black/10 hover:border-brand'}`}>{k.emoji} {k.label}</button>
            ))}
          </div>
          <label className="block text-sm font-bold">Challenge name<input className={field} value={title} maxLength={60} placeholder={HINTS[kind]} onChange={(e) => setTitle(e.target.value)} /></label>
          <label className="block text-sm font-bold">Ends on<input className={field} type="date" min={today} max={addDays(today, 14)} value={deadline} onChange={(e) => setDeadline(e.target.value || today)} /></label>
          <div role="radiogroup" aria-label="Prize" className="grid gap-2 sm:grid-cols-3">
            {TIERS.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={tier === t.id} onClick={() => setTier(t.id)} className={`min-h-[56px] rounded-xl border p-2 text-left text-sm ${tier === t.id ? 'border-brand bg-brand-soft' : 'border-black/10 hover:border-brand'}`}><b>₹{tierInfo(t.id).value} off</b><span className="block text-xs text-ink-muted">for the winner</span></button>
            ))}
          </div>
          {error && <p role="alert" className="text-sm font-bold text-late">{error}</p>}
          <Button onClick={create} disabled={busy}>Create challenge</Button>
        </Card>
        <Card className="space-y-3 p-4 sm:p-5">
          <h2 className="text-lg font-black">🤝 Got a code?</h2>
          <label className="block text-sm font-bold">Challenge code<input className={`${field} uppercase tracking-widest`} value={code} maxLength={6} autoCapitalize="characters" onChange={(e) => { setCode(e.target.value.toUpperCase()); void look(e.target.value); }} placeholder="e.g. K7M2QX" /></label>
          {joinError && <p role="alert" className="text-sm font-bold text-late">{joinError}</p>}
          {prev && (
            <div className="space-y-2 rounded-xl bg-surface p-3 text-sm">
              <p className="font-black">{kindInfo(prev.kind).emoji} {prev.title}</p>
              <p className="text-ink-muted">From {prev.creatorAlias} · higher {kindInfo(prev.kind).label.toLowerCase()} wins · ₹{prev.rewardValue} off for the winner · ends {prev.deadline}</p>
              {prev.joinable ? <Button disabled={busy} onClick={join}>Accept the challenge</Button> : <p className="font-bold text-late">This challenge is not open any more.</p>}
            </div>
          )}
          <p className="text-xs text-ink-muted">You and your opponent only see each other’s made-up nickname, never a name, hostel or phone number.</p>
        </Card>
      </div>

      <section aria-labelledby="duels-title" className="space-y-3">
        <h2 id="duels-title" className="text-lg font-black">Your challenges ({mine.length})</h2>
        {mine.length === 0 ? <Card className="p-6 text-center text-sm text-ink-muted">No challenges yet. Create one and send the code to a friend.</Card>
          : <ul className="grid gap-3 lg:grid-cols-2">{mine.map((m) => <DuelCard key={m.code} code={m.code} token={m.token} view={views[m.code]} reload={reload} />)}</ul>}
        <p className="text-xs text-ink-muted">Results are self-reported. The loser can confirm or dispute, and a dispute cancels the prize. The prize is a coupon that works at any restaurant. Swiggy Campus never holds, tracks or moves money between friends, so keep these challenges friendly. Rewards count towards the {MAX_REWARDS_PER_WEEK} a week limit.</p>
      </section>
    </div>
  );
}
