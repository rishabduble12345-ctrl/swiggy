import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../store';
import { Button, Card, Pill } from '../ui';
import { useToast } from '../Toast';
import { RESTAURANTS } from '../../data/repository';
import { HABITS, HEALTHY_MIN, TARGETS, flagProgress, isHealthyDay, isHealthyRestaurant, targetInfo, type FlagGoal } from '../../lib/greenflag';
import { makeReward, rewardsInLastWeek, MAX_REWARDS_PER_WEEK, type Goal } from '../../lib/goals';
import { addDays, todayIST } from '../../lib/tiffin';

const healthyIds = new Set(RESTAURANTS.filter((r) => isHealthyRestaurant(r.cuisines)).map((r) => r.id));
const healthyNames = new Set(RESTAURANTS.filter((r) => isHealthyRestaurant(r.cuisines)).map((r) => r.name));

/** Healthy-eating streak: tick today's habits, keep the streak, reach the target, earn a reward. */
export default function GreenFlag() {
  const today = todayIST();
  const flagDays = useStore((s) => s.flagDays ?? {});
  const goal = useStore((s) => s.flagGoal);
  const setDay = useStore((s) => s.setFlagDay);
  const setGoal = useStore((s) => s.setFlagGoal);
  const orders = useStore((s) => s.orders);
  const goals = useStore((s) => s.goals ?? []);
  const addGoal = useStore((s) => s.addGoal);
  const addAura = useStore((s) => s.addAura);
  const toast = useToast();
  const autoVeg = useMemo(() => orders.some((o) => todayIST(o.placedAt) === today && ((o.restaurantId && healthyIds.has(o.restaurantId)) || healthyNames.has(o.restaurantName))), [orders, today]);
  const [ticked, setTicked] = useState<string[]>([]);
  const mine = flagDays[today];
  const habits = new Set([...ticked, ...(autoVeg ? ['veg'] : [])]);
  const prog = goal && goal.status === 'active' ? flagProgress(goal, flagDays, today) : null;
  const target = goal ? targetInfo(goal.target) : null;

  const finishIfDone = (g: FlagGoal, days: typeof flagDays) => {
    const p = flagProgress(g, days, today);
    if (g.status !== 'active') return;
    if (p.done) {
      const t = targetInfo(g.target);
      const capped = rewardsInLastWeek(goals) >= MAX_REWARDS_PER_WEEK;
      const gid = `F${g.id}`;
      const entry: Goal = { id: gid, kind: 'streak', title: `Green Flag: ${g.target} healthy days in a row`, target: g.target, tier: t.tier, createdAt: g.createdAt, deadline: today, status: 'won', achieved: g.target, proof: null, completedAt: Date.now(), reward: capped ? null : makeReward(gid, t.tier), note: capped ? `You already earned ${MAX_REWARDS_PER_WEEK} rewards this week.` : '' };
      addGoal(entry); addAura(t.aura, `Green Flag ${g.target}-day streak`);
      setGoal({ ...g, status: 'done', reward: !capped });
      toast(capped ? `Streak complete! +${t.aura} Aura. Reward limit for this week reached.` : `Streak complete! +${t.aura} Aura and a ₹ reward.`, 'ok');
    } else if (p.broken) setGoal({ ...g, status: 'failed' });
  };

  const checkIn = () => {
    const list = [...habits];
    const healthy = isHealthyDay(list);
    const next = { ...flagDays, [today]: { habits: list, healthy } };
    setDay(today, { habits: list, healthy });
    if (healthy) { addAura(20, 'Healthy day'); toast('Green flag! +20 Aura', 'ok'); } else toast(`Logged. You need ${HEALTHY_MIN} habits for a healthy day.`, 'info');
    if (goal) finishIfDone(goal, next);
  };
  const start = (days: 3 | 5 | 7) => setGoal({ id: Math.random().toString(36).slice(2, 8), target: days, startedOn: today, createdAt: Date.now(), status: 'active' });

  // Settle a streak that has already broken (a missed day) the next time the tab opens.
  if (goal && goal.status === 'active' && prog?.broken) queueMicrotask(() => finishIfDone(goal, flagDays));

  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  return (
    <div className="space-y-4">
      <Card className="space-y-3 p-4 sm:p-5">
        <div><h3 className="text-lg font-black">🥗 Green Flag</h3><p className="text-sm text-ink-muted">Eat well, keep the streak, earn rewards. A day is healthy when you tick {HEALTHY_MIN} of 4 habits.</p></div>
        {!goal || goal.status !== 'active' ? (
          <div className="space-y-3">
            {goal?.status === 'done' && <p className="rounded-xl bg-green-50 p-3 text-sm font-bold text-ok">Last streak completed. Nice! Start another?</p>}
            {goal?.status === 'failed' && <p className="rounded-xl bg-red-50 p-3 text-sm font-bold text-late">That streak broke. No stress, start a fresh one.</p>}
            <p className="text-sm font-bold">Pick a streak goal</p>
            <div className="grid gap-2 sm:grid-cols-3">
              {TARGETS.map((t) => (
                <button key={t.days} type="button" onClick={() => start(t.days)} className="min-h-[64px] rounded-xl border-2 border-black/10 bg-white p-3 text-left hover:border-brand">
                  <b>{t.days} days in a row</b><span className="block text-xs text-ink-muted">+{t.aura} Aura and a ₹{t.tier === 'chill' ? 30 : t.tier === 'solid' ? 60 : 100} reward</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="font-bold">{prog?.streak ?? 0} of {goal.target} healthy days <Pill tone="brand">{target && `+${target.aura} Aura at the end`}</Pill></p>
            <div className="h-3 overflow-hidden rounded-full bg-black/10" role="progressbar" aria-label="Streak progress" aria-valuemin={0} aria-valuemax={goal.target} aria-valuenow={prog?.streak ?? 0}><div className="h-full rounded-full bg-ok transition-all" style={{ width: `${((prog?.streak ?? 0) / goal.target) * 100}%` }} /></div>
            <p className="text-xs text-ink-muted">Check in every day. Missing a day or an unhealthy day breaks the streak.</p>
          </div>
        )}
      </Card>

      <Card className="space-y-3 p-4 sm:p-5">
        <h3 className="font-black">Today’s check-in</h3>
        {mine ? (
          <p className="font-bold">{mine.healthy ? '🟢 Green flag today. Nicely done!' : '🟡 Logged for today. Tomorrow is a fresh start.'} <span className="font-normal text-ink-muted">({mine.habits.length} of 4 habits)</span></p>
        ) : (
          <>
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Habits">
              {HABITS.map((h) => {
                const auto = h.id === 'veg' && autoVeg, on = habits.has(h.id);
                return (
                  <button key={h.id} type="button" aria-pressed={on} disabled={auto} onClick={() => setTicked((t) => (t.includes(h.id) ? t.filter((x) => x !== h.id) : [...t, h.id]))} className={`flex min-h-[56px] items-center gap-3 rounded-xl border-2 p-3 text-left text-sm font-bold ${on ? 'border-ok bg-green-50' : 'border-black/10 bg-white hover:border-brand'}`}>
                    <span className="text-2xl" aria-hidden="true">{h.emoji}</span><span>{h.label}{auto && <span className="block text-xs font-normal text-ok">Ticked from your Healthy order today</span>}</span>
                  </button>
                );
              })}
            </div>
            <Button onClick={checkIn} disabled={habits.size === 0}>Save today ({habits.size}/4)</Button>
            <p className="text-xs text-ink-muted">You can only check in for today, and it cannot be changed after. Habits are self-reported, so be honest. <Link className="font-bold text-brand-dark underline" to="/discover?cuisine=Healthy">Find a healthy meal</Link>.</p>
          </>
        )}
        <div className="flex gap-1.5" aria-label="Last 7 days">
          {last7.map((d) => { const x = flagDays[d]; return <span key={d} title={d} className={`grid h-9 w-9 place-items-center rounded-lg text-sm ${x ? (x.healthy ? 'bg-ok text-white' : 'bg-amber-300') : 'bg-black/5 text-ink-muted'}`}>{new Date(`${d}T00:00:00Z`).getUTCDate()}</span>; })}
        </div>
      </Card>
    </div>
  );
}
