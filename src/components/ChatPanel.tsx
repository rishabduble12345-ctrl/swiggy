import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { TraceStep } from '../lib/agent/types';
import { Button, Card, Pill } from './ui';
import { useAssistant } from './AssistantProvider';

type Props = {
  inputId: string;
  suggestions: string[];
  intro?: string;
  className?: string;
};

/** Messages, proposal cards and the input row. Used by the Assistant page and the floating widget. */
export function ChatPanel({ inputId, suggestions, intro = 'Try one of these:', className = '' }: Props) {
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
            <p className="text-sm text-ink-muted">{intro}</p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <button key={s} type="button" onClick={() => void a.ask(s)} className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-left text-sm font-bold hover:border-brand">{s}</button>
              ))}
            </div>
          </div>
        )}
        {a.entries.map((en) => en.role === 'user' ? (
          <div key={en.id} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-4 py-2 text-white">{en.text}</div>
        ) : (
          <div key={en.id} className="max-w-[92%] space-y-3">
            <div className="rounded-2xl rounded-bl-sm bg-black/[0.04] px-4 py-3">
              <p className="whitespace-pre-line">{en.response.reply}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <Pill tone={en.response.mode === 'model' ? 'brand' : 'neutral'}>{en.response.mode === 'model' ? 'Language model' : 'Rule-based (offline)'}</Pill>
                {en.response.fallback && <Pill tone="late">Model unavailable, rules used</Pill>}
                {en.response.trace.length > 0 && (
                  <button type="button" aria-expanded={!!showSteps[en.id]} onClick={() => setShowSteps((s) => ({ ...s, [en.id]: !s[en.id] }))} className="font-bold text-brand-dark underline">
                    {showSteps[en.id] ? 'Hide' : 'Show'} steps ({en.response.trace.length})
                  </button>
                )}
                <button type="button" onClick={() => a.say(en.response.reply, en.response.lang)} className="font-bold text-brand-dark underline">Read aloud</button>
              </div>
              {showSteps[en.id] && <TraceList trace={en.response.trace} />}
            </div>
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
        ))}
        {a.busy && <p className="text-sm text-ink-muted" role="status">Thinking…</p>}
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
          className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-black/10 px-4 outline-none focus:border-brand"
        />
        <button
          type="button"
          onClick={a.toggleVoice}
          disabled={!a.voiceSupported}
          aria-pressed={a.listening}
          aria-label={a.listening ? 'Stop listening' : 'Speak your message'}
          title={a.voiceSupported ? '' : 'Voice input needs a browser with speech recognition. Type instead.'}
          className={`min-h-[44px] rounded-xl border px-3 font-bold disabled:opacity-40 ${a.listening ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white'}`}
        >
          {a.listening ? 'Listening' : 'Mic'}
        </button>
        <Button type="submit" disabled={a.busy || !a.text.trim()}>Send</Button>
      </form>
    </section>
  );
}

function TraceList({ trace }: { trace: TraceStep[] }) {
  return (
    <ol className="mt-3 space-y-2 border-t border-black/5 pt-3 text-xs" aria-label="Agent steps">
      {trace.map((s) => (
        <li key={s.n} className="rounded-lg bg-white p-2">
          <p className="font-mono font-bold">{s.n}. {s.tool} <span className={s.ok ? 'text-ok' : 'text-late'}>{s.ok ? 'ok' : 'error'}</span></p>
          <p className="break-all font-mono text-ink-muted">input: {JSON.stringify(s.input)}</p>
          <p className="break-all font-mono text-ink-muted">result: {s.output}</p>
        </li>
      ))}
    </ol>
  );
}
