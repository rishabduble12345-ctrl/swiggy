import GoalsPanel from './GoalsPanel';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ASSISTANT_NAME, ASSISTANT_TAGLINE, GOALS_NAME } from '../lib/brand';
import { Link } from 'react-router-dom';
import type { AgentCard, TraceStep } from '../lib/agent/types';
import { describeStep } from '../lib/agent/steps';
import { inr } from '../lib/logic';
import MoodPanel from './MoodPanel';
import { Button, Card, Pill } from './ui';
import { useAssistant } from './AssistantProvider';
import { RestaurantThumb, DishThumb } from './Thumb';
import { ZingAvatar, ZingTyping } from './ZingAvatar';

type Props = {
  inputId: string;
  suggestions: string[];
  intro?: string;
  className?: string;
};

/** Messages, proposal cards and the input row. Used by the Assistant page and the floating widget. */
export function ChatPanel(props: Props) {
  const a = useAssistant();
  const tab = (m: 'chat' | 'mood' | 'goals', label: string) => (
    <button type="button" role="tab" aria-selected={a.mode === m} onClick={() => a.setMode(m)}
      className={`min-h-[40px] flex-1 rounded-full px-3 text-sm font-extrabold transition ${a.mode === m ? 'bg-ink text-white shadow-md' : 'text-ink-muted hover:bg-black/5 hover:text-ink'}`}>{label}</button>
  );
  return (
    <div className={`flex min-h-0 flex-col ${props.className ?? ''}`}>
      <div role="tablist" aria-label="Assistant mode" className="mx-3 mb-2 flex gap-1 rounded-full bg-black/[0.05] p-1">
        {tab('chat', '💬 Chat')}{tab('mood', '🤔 Kya khaun?')}{tab('goals', `🏆 ${GOALS_NAME}`)}
      </div>
      {a.mode === 'mood' ? <MoodPanel className="min-h-0 flex-1" /> : a.mode === 'goals' ? <GoalsPanel className="min-h-0 flex-1" /> : <ChatBody {...props} className="min-h-0 flex-1" />}
    </div>
  );
}

function ChatBody({ inputId, suggestions, intro = 'Try one of these:', className = '' }: Props) {
  const a = useAssistant();
  const [showSteps, setShowSteps] = useState<Record<number, boolean>>({});
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => { endRef.current?.scrollIntoView?.({ block: 'end' }); }, [a.entries.length, a.busy]);

  const submit = (e: FormEvent) => { e.preventDefault(); void a.ask(a.text); };

  return (
    <section aria-label="Conversation" className={`flex flex-col ${className}`}>
      <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {a.entries.length === 0 && (
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <ZingAvatar size={44} />
              <div>
                <p className="font-extrabold leading-tight">Hey, I'm {ASSISTANT_NAME}.</p>
                <p className="text-sm text-ink-muted">{ASSISTANT_TAGLINE}.</p>
              </div>
            </div>
            <p className="text-sm text-ink-muted">{intro}</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => void a.ask(s)} className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-left text-sm font-bold transition hover:-translate-y-0.5 hover:border-brand hover:bg-brand-soft hover:shadow-md active:scale-95">{s}</button>
              ))}
            </div>
          </div>
        )}
        {a.entries.map((en) => en.role === 'user' ? (
          <div key={en.id} className="zing-pop ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-gradient-to-br from-[#FF9A3D] to-[#EE6A0C] px-4 py-2.5 text-white shadow-[0_6px_16px_rgba(252,128,25,0.3)]">{en.text}</div>
        ) : (
          <div key={en.id} className="zing-pop flex max-w-[96%] items-start gap-2">
            <ZingAvatar size={28} />
            <div className="min-w-0 flex-1 space-y-3">
            <div className="rounded-2xl rounded-bl-sm bg-black/[0.04] px-4 py-3">
              <p className="whitespace-pre-line">{en.response.reply}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <Pill tone={en.response.mode === 'model' ? 'brand' : 'neutral'}>{en.response.mode === 'model' ? 'Language model' : 'Rule-based (offline)'}</Pill>
                {en.response.fallback && <Pill tone="late">Model unavailable, rules used</Pill>}
                {en.response.trace.length > 0 && (
                  <button type="button" aria-expanded={!!showSteps[en.id]} onClick={() => setShowSteps((s) => ({ ...s, [en.id]: !s[en.id] }))} className="font-bold text-brand-dark underline">
                    {showSteps[en.id] ? 'Hide' : 'How I got this'}{showSteps[en.id] ? '' : ` (${en.response.trace.length})`}
                  </button>
                )}
                <button type="button" onClick={() => a.say(en.response.reply, en.response.lang)} className="font-bold text-brand-dark underline">Read aloud</button>
              </div>
              {showSteps[en.id] && <TraceList trace={en.response.trace} />}
            </div>
            {en.response.cards && en.response.cards.length > 0 && <Cards cards={en.response.cards} />}
            {en.response.proposals.map((p, i) => {
              const st = en.proposalState[i];
              return (
                <Card key={i} className="space-y-3 p-4" aria-label="Proposed change">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Needs your confirmation</p>
                  <p className="font-bold">{p.summary}</p>
                  {!st || st.status === 'open' ? (
                    <div className="flex flex-wrap gap-2">
                      <Button onClick={() => void a.confirm(en.id, i, p)}>Confirm</Button>
                      <Button variant="ghost" onClick={() => a.cancel(en.id, i)}>Cancel</Button>
                    </div>
                  ) : (
                    <p role="status" className={`text-sm font-semibold ${st.status === 'done' ? 'text-ok' : 'text-ink-muted'}`}>{st.message}</p>
                  )}
                </Card>
              );
            })}
            </div>
          </div>
        ))}
        {a.busy && <ZingTyping />}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="flex gap-2 border-t border-black/5 p-3">
        <label className="sr-only" htmlFor={inputId}>Message</label>
        <input
          id={inputId}
          value={a.text}
          onChange={(e) => a.setText(e.target.value)}
          maxLength={500}
          placeholder="Ask in English or Hindi"
          className="min-h-[46px] min-w-0 flex-1 rounded-full border border-black/10 bg-white px-5 outline-none"
        />
        <button
          type="button"
          onClick={a.toggleVoice}
          disabled={!a.voiceSupported}
          aria-pressed={a.listening}
          aria-label={a.listening ? 'Stop listening' : 'Speak your message'}
          title={a.voiceSupported ? '' : 'Voice input needs a browser with speech recognition. Type instead.'}
          className={`min-h-[46px] rounded-full border px-4 font-bold transition disabled:opacity-40 ${a.listening ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white hover:border-brand'}`}
        >
          {a.listening ? 'Listening' : '🎤'}
        </button>
        <Button type="submit" disabled={a.busy || !a.text.trim()}>Send</Button>
      </form>
    </section>
  );
}

function Cards({ cards }: { cards: AgentCard[] }) {
  const a = useAssistant();
  const restaurants = cards.filter((c): c is Extract<AgentCard, { kind: 'restaurant' }> => c.kind === 'restaurant');
  const dishes = cards.filter((c): c is Extract<AgentCard, { kind: 'dish' }> => c.kind === 'dish');
  return (
    <div className="space-y-2">
      {restaurants.length > 0 && (
        <ul className="space-y-2" aria-label="Restaurants">
          {restaurants.map((r) => (
            <li key={r.id}>
              <Link to={`/restaurant/${r.id}`} onClick={() => a.setOpen(false)} className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white p-2 pr-3 hover:border-brand">
                <RestaurantThumb restaurantId={r.id} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{r.name}</span>
                  <span className="block truncate text-xs text-ink-muted">{r.cuisine} · ★ {r.rating.toFixed(1)} · {r.etaMinutes} min</span>
                </span>
                <span className="text-sm font-bold text-brand-dark" aria-hidden="true">Open</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {dishes.length > 0 && (
        <ul className="space-y-2" aria-label="Dishes">
          {dishes.map((d) => (
            <li key={d.id}>
              <Link to={`/restaurant/${d.restaurantId}`} onClick={() => a.setOpen(false)} className="flex items-center gap-3 rounded-2xl border border-black/10 bg-white p-2 pr-3 hover:border-brand">
                <DishThumb dishId={d.id} restaurantId={d.restaurantId} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{d.name}</span>
                  <span className="block text-xs text-ink-muted">{d.veg ? 'Veg' : 'Non-veg'}</span>
                </span>
                <span className="font-bold tabular-nums">{inr(d.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TraceList({ trace }: { trace: TraceStep[] }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="mt-3 border-t border-black/5 pt-3 text-sm">
      <ol className="space-y-2" aria-label={`What ${ASSISTANT_NAME} did`}>
        {trace.map((s) => {
          const v = describeStep(s);
          return (
            <li key={s.n} className="flex items-start gap-2">
              <span aria-hidden="true" className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-xs font-black text-white ${v.ok ? 'bg-ok' : 'bg-late'}`}>{v.ok ? '✓' : '!'}</span>
              <span><b>{v.label}</b>{v.detail ? <span className="text-ink-muted"> · {v.detail}</span> : null}</span>
            </li>
          );
        })}
      </ol>
      <button type="button" aria-expanded={raw} onClick={() => setRaw((x) => !x)} className="mt-2 text-xs font-bold text-ink-muted underline">
        {raw ? 'Hide technical details' : 'Technical details'}
      </button>
      {raw && (
        <ol className="mt-2 space-y-2 text-xs" aria-label="Technical details">
          {trace.map((s) => (
            <li key={s.n} className="rounded-lg bg-white p-2">
              <p className="font-mono font-bold">{s.n}. {s.tool}</p>
              <p className="break-all font-mono text-ink-muted">input: {JSON.stringify(s.input)}</p>
              <p className="break-all font-mono text-ink-muted">result: {s.output}</p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
