import { Link } from 'react-router-dom';
import { useStore } from '../store';
import { ActiveGoal } from './GoalCards';
import { GOALS_NAME, GOALS_TAGLINE } from '../lib/brand';
import { openRewards, stats, statusNow } from '../lib/goals';

/** The goals toggle inside the assistant: quick view of what is running and a way to close it. */
export default function GoalsPanel({ className = '' }: { className?: string }) {
  const goals = useStore((s) => s.goals ?? []);
  const active = goals.filter((g) => statusNow(g) === 'active');
  const st = stats(goals);
  const rewards = openRewards(goals);
  return (
    <div className={`space-y-3 overflow-y-auto p-4 ${className}`}>
      <div className="rounded-2xl bg-gradient-to-br from-brand to-[#E8590C] p-4 text-white">
        <p className="text-lg font-black">🏆 {GOALS_NAME}</p>
        <p className="text-sm text-white/95">{GOALS_TAGLINE}</p>
        <p className="mt-2 text-xs">{st.won} won · {st.streak} win streak · {rewards.length} reward{rewards.length === 1 ? '' : 's'} ready</p>
      </div>
      {active.length === 0 ? <p className="text-sm text-ink-muted">No goal running. Pledge one and get a reward when you pull it off.</p>
        : <ul className="space-y-3">{active.map((g) => <ActiveGoal key={g.id} goal={g} compact />)}</ul>}
      <Link to="/shabaash" className="inline-flex min-h-[44px] items-center rounded-full bg-ink px-5 text-sm font-extrabold text-white">{active.length ? 'Open' : 'Set a goal on'} {GOALS_NAME} →</Link>
    </div>
  );
}
