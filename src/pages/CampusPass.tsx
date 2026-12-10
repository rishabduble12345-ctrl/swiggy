import { Link } from 'react-router-dom';
import { CAMPUSES, getCampus } from '../data/repository';
import { useStore } from '../store';
import { dayKey, BADGES, passStatus } from '../lib/pass';
import { ReferralCard } from '../components/ReferralCard';
import { Button, Card, Pill, Progress, SectionTitle, Stat } from '../components/ui';

export default function CampusPass() {
  const campusId = useStore((s) => s.campusId);
  const passChoices = useStore((s) => s.passChoices);
  const referralCode = useStore((s) => s.referralCode);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  const pass = passStatus(campusId, passChoices, dayKey(new Date()));
  const progress = pass.nextBadge ? pass.streak / pass.nextBadge.min : 1;

  return (
    <div className="space-y-8">
      <SectionTitle
        title="Campus Pass"
        page
        sub="Free delivery on pilot campuses, and streak badges for choosing a group order over cooking. Everything here is stored on this device."
      />

      <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
        <Card className="space-y-5 p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Your campus</p>
            <h2 className="mt-1 text-xl font-black">{campus.name}</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              <Pill tone={pass.pilot ? 'ok' : 'neutral'}>{pass.pilot ? 'Pilot campus' : 'Not in the pilot yet'}</Pill>
              {pass.badge && <Pill tone="brand">{pass.badge.label}</Pill>}
            </div>
          </div>
          <p className="text-sm text-ink-muted">
            {pass.pilot
              ? 'Delivery is free on your campus. The waiver shows in your cart and at checkout.'
              : 'Delivery fees apply on this campus. Switch campus in Profile to see the pilot rules.'}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Stat label="Streak" value={`${pass.streak} day${pass.streak === 1 ? '' : 's'}`} hint="Consecutive days ending today or yesterday" />
            <Stat label="Choices recorded" value={String(passChoices.length)} hint="Days you picked a group order" />
          </div>
          <div>
            {pass.nextBadge ? (
              <Progress value={progress} label={`Progress to ${pass.nextBadge.label}`} />
            ) : (
              <p className="text-sm font-bold">Top badge reached. Keep the streak going.</p>
            )}
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="space-y-3 p-6">
            <h2 className="font-extrabold">Streak badges</h2>
            <p className="text-sm text-ink-muted">A choice is recorded when you start a group order from the Home suggestion. Miss a day and the streak restarts.</p>
            <ul className="space-y-2">
              {BADGES.map((b) => {
                const earned = pass.streak >= b.min;
                return (
                  <li key={b.label} className="flex items-center justify-between gap-3 rounded-xl border border-black/5 px-4 py-3">
                    <span className="font-bold">{b.label}</span>
                    <Pill tone={earned ? 'ok' : 'neutral'}>{earned ? 'Earned' : `${b.min} days`}</Pill>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Card className="space-y-3 p-6">
            <h2 className="font-extrabold">Pilot campuses</h2>
            <ul className="divide-y divide-black/5 text-sm">
              {CAMPUSES.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 py-2">
                  <span className={c.id === campusId ? 'font-bold' : ''}>{c.name}{c.id === campusId ? ' (yours)' : ''}</span>
                  <Pill tone={pass.pilot && c.id === campusId ? 'ok' : 'neutral'}>{c.id === 'lakeview' || c.id === 'maple-hill' ? 'Pilot' : 'Not yet'}</Pill>
                </li>
              ))}
            </ul>
            <p className="text-xs text-ink-muted">Pilot campuses are a fictional setting for illustration.</p>
          </Card>
        </div>
      </div>

      <ReferralCard code={referralCode} campusName={campus.name} />

      <p className="text-sm text-ink-muted">
        Want to change your campus or preferences? <Link className="font-bold text-brand-dark" to="/profile">Open Profile</Link>.
        <span className="ml-2"><Link to="/group"><Button variant="outline">Start a group order</Button></Link></span>
      </p>
    </div>
  );
}
