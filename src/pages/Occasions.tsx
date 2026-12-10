import { useState } from 'react';
import { Link } from 'react-router-dom';
import { OCCASIONS } from '../data/repository';
import { imageUrl } from '../data/images';
import { useStore } from '../store';
import { inr } from '../lib/logic';
import { MAX_PEOPLE, MIN_PEOPLE, sharedBudget } from '../lib/occasions';
import { FoodImage } from '../components/FoodImage';
import { Button, Card, Pill, SectionTitle, Stat } from '../components/ui';

export default function Occasions() {
  const examWeek = useStore((s) => s.examWeek);
  const setExamWeek = useStore((s) => s.setExamWeek);
  const [people, setPeople] = useState(4);
  const [budgetText, setBudgetText] = useState('600');
  const total = Number(budgetText);
  const budgetValid = budgetText.trim() !== '' && Number.isFinite(total) && total >= 0;
  const plan = sharedBudget(budgetValid ? total : 0, people);

  return (
    <div className="space-y-8">
      <SectionTitle
        title="Occasions"
        page
        sub="Exam weeks, birthdays, fest nights and hostel dinners. Pick one, share one budget, and see the saving before you pay."
      />

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="min-w-0">
          <h2 className="font-extrabold">Exam-week mode</h2>
          <p className="mt-1 text-sm text-ink-muted">
            When on, late-night group savings are shown on Home, and the cook-or-order suggestion appears all day.
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={examWeek}
          onClick={() => setExamWeek(!examWeek)}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition ${examWeek ? 'bg-brand' : 'bg-black/20'}`}
        >
          <span className="sr-only">Exam-week mode</span>
          <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition ${examWeek ? 'translate-x-7' : 'translate-x-1'}`} />
        </button>
      </Card>
      <p className="text-sm font-bold" aria-live="polite">{examWeek ? 'Exam-week mode is on.' : 'Exam-week mode is off.'}</p>

      <section aria-labelledby="occasions-title">
        <h2 id="occasions-title" className="sr-only">Occasions</h2>
        <ul className="grid gap-4 md:grid-cols-2">
          {OCCASIONS.map((o) => (
            <li key={o.id}>
              <Card className="h-full overflow-hidden">
                <FoodImage src={imageUrl('occasions', o.id)} alt={o.title} colors={o.colors} className="h-44 w-full" />
                <div className="space-y-2 p-5">
                  <h3 className="text-lg font-black">{o.title}</h3>
                  <p className="text-sm text-ink-muted">{o.body}</p>
                  <p className="text-sm"><b>Suggestion:</b> {o.suggestion}</p>
                  <Link to={o.href}><Button variant="outline">Plan this</Button></Link>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="budget-title" className="space-y-4">
        <div>
          <h2 id="budget-title" className="text-xl font-black">Shared budget</h2>
          <p className="mt-1 text-sm text-ink-muted">Enter what the group wants to spend. The group saving uses the same rule as the group order page.</p>
        </div>
        <Card className="grid gap-5 p-5 md:grid-cols-2">
          <div className="space-y-3">
            <p className="text-sm font-bold">People</p>
            <div className="flex items-center gap-3">
              <button type="button" aria-label="Remove one person" disabled={people <= MIN_PEOPLE} onClick={() => setPeople((n) => Math.max(MIN_PEOPLE, n - 1))} className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black disabled:opacity-40">−</button>
              <span className="w-10 text-center text-lg font-black tabular-nums" aria-live="polite">{plan.people}</span>
              <button type="button" aria-label="Add one person" disabled={people >= MAX_PEOPLE} onClick={() => setPeople((n) => Math.min(MAX_PEOPLE, n + 1))} className="grid h-11 w-11 place-items-center rounded-full border border-black/10 bg-white font-black disabled:opacity-40">+</button>
            </div>
            <label className="block">
              <span className="text-sm font-bold">Group budget (₹)</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={50}
                value={budgetText}
                onChange={(e) => setBudgetText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand"
              />
            </label>
            {!budgetValid && <p role="alert" className="text-sm font-bold text-late">Enter a budget of ₹0 or more.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3 content-start">
            <Stat label="Group saving" value={inr(plan.saving)} hint={`${Math.round(plan.rate * 100)}% for ${plan.people} people, capped`} />
            <Stat label="Payable" value={inr(plan.payable)} hint="Budget after the saving" />
            <Stat label="Per person" value={inr(plan.perPerson)} hint="Rounded up" />
            <div className="flex items-end"><Link to="/group" className="w-full"><Button className="w-full">Start a group order</Button></Link></div>
          </div>
        </Card>
        <p className="text-sm text-ink-muted">
          <Pill>Sample numbers</Pill> These are calculated from the budget you enter. Delivery and tips are not included.
        </p>
      </section>
    </div>
  );
}
