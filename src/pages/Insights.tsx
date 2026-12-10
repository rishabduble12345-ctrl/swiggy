import { Link } from 'react-router-dom';
import { INSIGHTS, PAIN_POINTS, OPEN_QUESTIONS, REPORT_LIMITS } from '../data/insights';
import { Card, Pill, SectionTitle } from '../components/ui';

export default function Insights() {
  return (
    <div className="space-y-8">
      <section>
        <p className="text-sm font-bold uppercase tracking-wide text-brand-dark">The campus story</p>
        <h1 className="mt-1 text-3xl font-black sm:text-4xl">What students told us, and what we still need to test</h1>
        <p className="mt-3 max-w-3xl text-ink-muted">Based on two student interviews and public Reddit threads (Dec 5, 2026). Every feature traces to a pain point below.</p>
        <Card className="mt-5 border-brand/40 bg-brand-soft/60 p-4 text-sm"><b>Hypothesis to validate.</b> {REPORT_LIMITS}</Card>
      </section>

      <section aria-label="Pain points, ranked">
        <SectionTitle title="Pain points, ranked" sub="Ranked by how often the sources raised them. This is not a validated survey." />
        <div className="space-y-3">
          {PAIN_POINTS.map((p) => (
            <Card key={p.rank} className="grid gap-3 p-5 md:grid-cols-[auto_1fr_1fr_auto] md:items-start">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-brand text-sm font-black text-white">{p.rank}</span>
              <div>
                <h3 className="font-extrabold">{p.pain}</h3>
                <p className="mt-1 text-sm text-ink-muted">{p.evidence}</p>
                <div className="mt-2"><Pill tone="brand">Evidence: {p.strength}</Pill></div>
              </div>
              <p className="text-sm"><b>How the app answers:</b> {p.answer}</p>
              <Link to={p.page} className="whitespace-nowrap text-sm font-bold text-brand-dark">See it →</Link>
            </Card>
          ))}
        </div>
      </section>

      <section aria-label="Ten insights">
        <SectionTitle title="Ten insights" sub="What the evidence says, and what it means for Swiggy." />
        <div className="grid gap-4 md:grid-cols-2">
          {INSIGHTS.map((i) => (
            <Card key={i.n} className="p-5">
              <p className="text-xs font-black text-brand-dark">Insight {i.n}</p>
              <h3 className="mt-1 font-extrabold">{i.title}</h3>
              <p className="mt-2 text-sm text-ink-muted">{i.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <section aria-label="Open questions and next steps">
        <SectionTitle title="Open questions and next steps" />
        <Card className="p-5">
          <ul className="space-y-3">
            {OPEN_QUESTIONS.map((q) => (
              <li key={q} className="flex gap-3 text-sm"><span className="mt-1 h-4 w-4 shrink-0 rounded border-2 border-brand" aria-hidden="true" /><span>{q}</span></li>
            ))}
          </ul>
          <p className="mt-5 text-sm"><Link to="/validate" className="font-bold text-brand-dark">Answer the on-campus survey →</Link></p>
        </Card>
      </section>
    </div>
  );
}
