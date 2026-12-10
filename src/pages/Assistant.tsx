import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore, findItem } from '../store';
import { api } from '../lib/api';
import { Button, Card, Pill } from '../components/ui';

type Proposal = { id: string; type: 'add_to_cart' | 'file_credit' | 'navigate'; label: string; payload: Record<string, any> };
type Trace = { tool: string; input: unknown; output: unknown };
type Msg = { from: 'me' | 'bot'; text: string; proposals?: Proposal[] };
type Reply = { reply: string; trace: Trace[]; proposals: Proposal[]; mode: 'model' | 'rules' };

const PROMPTS = [
  'Am I getting a late credit?',
  'What do I save if 3 of us order?',
  'Compare prices on campus',
  'Find me biryani',
  'Open the survey',
];

export default function Assistant() {
  const navigate = useNavigate();
  const orders = useStore((s) => s.orders);
  const addToCart = useStore((s) => s.addToCart);
  const fileCredit = useStore((s) => s.fileCredit);
  const [msgs, setMsgs] = useState<Msg[]>([{ from: 'bot', text: 'I can plan group orders, check a late delivery, compare prices, find dishes, and open pages. I only change your cart or wallet after you confirm.' }]);
  const [trace, setTrace] = useState<Trace[]>([]);
  const [mode, setMode] = useState<Reply['mode'] | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [resolved, setResolved] = useState<Record<string, 'done' | 'dismissed'>>({});

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;
    setMsgs((m) => [...m, { from: 'me', text: message }]);
    setInput('');
    setBusy(true);
    try {
      const res = await api<Reply>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({
          message,
          orders: orders.slice(0, 20).map((o) => ({ id: o.id, placedAt: o.placedAt, etaMinutes: o.etaMinutes, windowMinutes: o.windowMinutes, total: o.total, arrivedAt: o.arrivedAt, creditFiled: o.creditFiled })),
        }),
      });
      setTrace(res.trace);
      setMode(res.mode);
      setMsgs((m) => [...m, { from: 'bot', text: res.reply, proposals: res.proposals }]);
    } catch (e) {
      setMsgs((m) => [...m, { from: 'bot', text: (e as Error).message }]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = (p: Proposal) => {
    if (p.type === 'add_to_cart') {
      const item = findItem(p.payload.dishId);
      if (item) {
        let ok = true;
        for (let i = 0; i < p.payload.qty; i++) {
          ok = addToCart({ id: p.payload.dishId, dishId: p.payload.dishId, name: item.name, price: item.price, restaurantId: item.restaurantId }) && ok;
        }
        if (!ok) setMsgs((m) => [...m, { from: 'bot', text: 'Your cart already has dishes from another restaurant. Clear it on the cart page first.' }]);
      }
    } else if (p.type === 'file_credit') {
      fileCredit(p.payload.orderId, p.payload.amount);
    } else if (p.type === 'navigate') {
      navigate(p.payload.path);
    }
    setResolved((r) => ({ ...r, [p.id]: 'done' }));
  };

  const onSubmit = (e: FormEvent) => { e.preventDefault(); send(input); };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <section aria-labelledby="chat-h" className="flex min-h-[70vh] flex-col overflow-hidden rounded-2xl border border-black/5 bg-white shadow-card">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-black/5 p-4">
          <h1 id="chat-h" className="text-lg font-black">Campus assistant</h1>
          {mode && <Pill tone={mode === 'model' ? 'ok' : 'neutral'}>{mode === 'model' ? 'AI model' : 'Rule-based planner'}</Pill>}
        </header>
        <div className="flex-1 space-y-4 overflow-y-auto p-4" role="log" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i} className={`flex flex-col ${m.from === 'me' ? 'items-end' : 'items-start'}`}>
              <div className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.from === 'me' ? 'bg-brand text-white' : 'bg-black/[0.04]'}`}>{m.text}</div>
              {m.proposals?.map((p) => (
                <Card key={p.id} className="mt-2 max-w-[85%] p-3">
                  <p className="text-sm font-bold">{p.label}</p>
                  {resolved[p.id] ? (
                    <p className="mt-2 text-xs font-semibold text-ok">{resolved[p.id] === 'done' ? 'Confirmed' : 'Dismissed'}</p>
                  ) : (
                    <div className="mt-2 flex gap-2">
                      <Button className="!py-1.5" onClick={() => confirm(p)}>Confirm</Button>
                      <Button variant="ghost" className="!py-1.5" onClick={() => setResolved((r) => ({ ...r, [p.id]: 'dismissed' }))}>Dismiss</Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          ))}
          {busy && <p className="text-sm text-ink-muted" aria-live="polite">Working through the tools…</p>}
        </div>
        <div className="border-t border-black/5 p-4">
          <div className="mb-3 flex flex-wrap gap-2">
            {PROMPTS.map((p) => (
              <button key={p} type="button" onClick={() => send(p)} disabled={busy} className="min-h-[36px] rounded-full border border-black/10 px-3 text-xs font-bold hover:bg-brand-soft disabled:opacity-50">{p}</button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="flex gap-2">
            <label className="flex-1">
              <span className="sr-only">Ask the assistant</span>
              <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Ask about food, group savings, late deliveries…" className="w-full rounded-xl border border-black/10 px-4 py-3 outline-none focus:border-brand" />
            </label>
            <Button type="submit" disabled={busy || !input.trim()}>Send</Button>
          </form>
        </div>
      </section>

      <aside aria-labelledby="trace-h" className="h-fit rounded-2xl border border-black/5 bg-white p-4 shadow-card lg:sticky lg:top-28">
        <h2 id="trace-h" className="font-extrabold">Agent trace</h2>
        <p className="mt-1 text-xs text-ink-muted">Each tool call and its result, in order.</p>
        {trace.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">Ask a question to see the tools it uses.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {trace.map((t, i) => (
              <li key={i} className="rounded-xl bg-black/[0.03] p-3 text-xs">
                <p className="font-black text-brand-dark">{i + 1}. {t.tool}</p>
                <pre className="mt-1 overflow-x-auto whitespace-pre-wrap break-all text-ink-muted">{JSON.stringify(t.input)}</pre>
                <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all">{JSON.stringify(t.output, null, 1)}</pre>
              </li>
            ))}
          </ol>
        )}
      </aside>
    </div>
  );
}
