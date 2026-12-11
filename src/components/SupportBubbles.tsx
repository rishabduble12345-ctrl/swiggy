import { useEffect, useRef } from 'react';
import type { Msg } from '../lib/supportApi';

const time = (at: number) => new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** A chat transcript. `me` is whose messages sit on the right. */
export default function SupportBubbles({ messages, me, label }: { messages: Msg[]; me: 'student' | 'executive'; label: string }) {
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest' }); }, [messages.length]);
  return (
    <div role="log" aria-live="polite" aria-label={label} className="max-h-[50vh] min-h-[220px] space-y-3 overflow-y-auto rounded-xl bg-black/[0.03] p-3">
      {messages.map((m) => m.from === 'system' ? (
        <p key={m.id} className="mx-auto max-w-[90%] rounded-lg bg-black/5 px-3 py-1.5 text-center text-xs text-ink-muted">{m.text}</p>
      ) : (
        <div key={m.id} className={`flex ${m.from === me ? 'justify-end' : 'justify-start'}`}>
          <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${m.from === me ? 'rounded-br-sm bg-brand text-white' : 'rounded-bl-sm bg-white shadow-card'}`}>
            <p className="whitespace-pre-wrap break-words">{m.text}</p>
            <p className={`mt-1 text-[10px] ${m.from === me ? 'text-white/80' : 'text-ink-muted'}`}>{m.from === 'executive' ? 'Customer team' : 'You'} · {time(m.at)}</p>
          </div>
        </div>
      ))}
      <div ref={end} />
    </div>
  );
}
