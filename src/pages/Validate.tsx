import { useState, type FormEvent } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useStore, type SurveyResponse } from '../store';
import { Button, Card, SectionTitle, Stat } from '../components/ui';

const QUESTIONS: { key: keyof Omit<SurveyResponse, 'id' | 'at'>; label: string; options: string[] }[] = [
  { key: 'living', label: 'Where do you live?', options: ['Hostel', 'Day scholar', 'Off-campus flat'] },
  { key: 'orderFrequency', label: 'How often do you order food delivery?', options: ['Less than twice a month', 'Weekly', 'Several times a week'] },
  { key: 'cookOrOrder', label: 'When you are deciding whether to cook, what usually happens?', options: ['I cook', 'I order', 'It depends on time or money'] },
  { key: 'discountThreshold', label: 'What discount would change your decision to order?', options: ['₹50', '₹100', '₹150 or more', 'None'] },
  { key: 'windowPreference', label: 'Would you choose a guaranteed 30-minute arrival window with an automatic credit if it is late?', options: ['Yes, even if it costs a little more', 'Only if the price is the same', 'No, I prefer the cheapest option'] },
];

const COLORS = ['#FC8019', '#FFB067', '#E26B0A', '#FFD9B3'];

export default function Validate() {
  const survey = useStore((s) => s.survey);
  const addSurvey = useStore((s) => s.addSurvey);
  const [answers, setAnswers] = useState<Partial<Record<keyof Omit<SurveyResponse, 'id' | 'at'>, string>>>({});
  const [done, setDone] = useState(false);

  const complete = QUESTIONS.every((q) => answers[q.key]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!complete) return;
    addSurvey({
      orderFrequency: answers.orderFrequency!, cookOrOrder: answers.cookOrOrder!, discountThreshold: answers.discountThreshold!,
      windowPreference: answers.windowPreference!, living: answers.living!,
    });
    setAnswers({});
    setDone(true);
    setTimeout(() => setDone(false), 3000);
  };

  const target = 40; // illustrative sample target, not a statistical threshold

  return (
    <div className="space-y-8">
      <SectionTitle title="On-campus validation" page sub="Five questions taken from the open questions in the insights report. Responses are saved on this device and charted live." />
      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Responses on this device" value={String(survey.length)} hint={`Illustrative target: ${target} for a first read`} />
        <Stat label="Status" value={survey.length >= target ? 'Ready to read' : 'Not yet validated'} hint="Demand is only validated once the on-campus sample is large enough" />
        <Stat label="Hypothesis" value="Group ordering" hint="Still to be tested" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <Card className="p-6">
          <form onSubmit={submit} className="space-y-6">
            {QUESTIONS.map((q) => (
              <fieldset key={q.key}>
                <legend className="font-extrabold">{q.label}</legend>
                <div className="mt-2 flex flex-col gap-2">
                  {q.options.map((o) => (
                    <label key={o} className={`flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 ${answers[q.key] === o ? 'border-brand bg-brand-soft' : 'border-black/10'}`}>
                      <input type="radio" name={q.key} value={o} checked={answers[q.key] === o} onChange={() => setAnswers((a) => ({ ...a, [q.key]: o }))} className="accent-brand" />
                      <span>{o}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={!complete}>Submit answers</Button>
              {!complete && <span className="text-sm text-ink-muted">Answer all five to submit.</span>}
              {done && <span role="status" className="text-sm font-bold text-ok">Thanks. Saved.</span>}
            </div>
          </form>
        </Card>

        <div className="space-y-4">
          {survey.length === 0 ? (
            <Card className="p-8 text-center text-ink-muted">Charts appear here after the first response.</Card>
          ) : (
            QUESTIONS.map((q) => {
              const counts = q.options.map((o) => ({ name: o, count: survey.filter((r) => r[q.key] === o).length }));
              return (
                <Card key={q.key} className="p-4">
                  <h3 className="text-sm font-extrabold">{q.label}</h3>
                  <p className="sr-only">{counts.map((c) => `${c.name}: ${c.count}`).join('. ')}.</p>
                  <div className="h-44 w-full" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={counts} layout="vertical" margin={{ left: 8, right: 16 }}>
                        <CartesianGrid horizontal={false} stroke="#00000010" />
                        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" radius={6}>
                          {counts.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
