import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CAFES, DISHES } from '../data/repository';
import { useStore, cartTotal, type CartLine } from '../store';
import { api } from '../lib/api';
import { cookOrOrderNudge } from '../lib/nudge';
import { bookingFee } from '../lib/dineout';
import { inr } from '../lib/logic';
import { applyProposal, type ApplyDeps, type ApplyResult } from '../lib/agent/apply';
import { detectLang, type Lang } from '../lib/agent/i18n';
import type { AgentContext, AgentResponse, Proposal, TraceStep } from '../lib/agent/types';
import { Button, Card, Pill, SectionTitle } from '../components/ui';
import { useToast } from '../components/Toast';

type Entry =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; response: AgentResponse; proposalState: Record<number, { status: 'open' | 'done' | 'cancelled'; message?: string }> };

const SpeechRecognitionCtor = (): (new () => any) | null => {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;
};

export default function Assistant() {
  const navigate = useNavigate();
  const toast = useToast();
  const store = useStore();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [showSteps, setShowSteps] = useState<Record<number, boolean>>({});
  const [lastLang, setLastLang] = useState<Lang>('en');
  const nextId = useRef(1);
  const recognition = useRef<any>(null);
  const voiceSupported = SpeechRecognitionCtor() !== null;

  const nudge = cookOrOrderNudge(new Date(), store.examWeek);
  const showNudge = nudge !== null && !store.dismissed[nudge.key];

  const deps = useMemo<ApplyDeps>(() => ({
    now: Date.now(),
    addDish: (restaurantId, dishId, qty) => {
      const dish = DISHES.find((d) => d.id === dishId);
      if (!dish || dish.restaurantId !== restaurantId) return false;
      const current = Object.values(useStore.getState().cart);
      if (current.some((l) => l.restaurantId && l.restaurantId !== restaurantId)) return false;
      for (let i = 0; i < qty; i += 1) {
        useStore.getState().addToCart({ id: dish.id, dishId: dish.id, name: dish.name, price: dish.price, restaurantId });
      }
      return true;
    },
    applyCoupon: (code) => useStore.getState().applyCoupon(code),
    createGroup: async (restaurantId, host) => {
      const res = await api<{ memberId: string; group: { id: string } }>('/api/groups', {
        method: 'POST',
        body: JSON.stringify({ host, restaurantId }),
      });
      useStore.getState().setGroup(res.group.id, res.memberId, host);
    },
    addToGroup: async (groupId, dishId, qty) => {
      const memberId = useStore.getState().memberId;
      if (!memberId) throw new Error('Join a group first.');
      await api(`/api/groups/${groupId}/items`, { method: 'POST', body: JSON.stringify({ memberId, dishId, delta: qty }) });
    },
    findOrder: (id) => useStore.getState().orders.find((o) => o.id === id),
    fileCredit: (orderId, amount) => useStore.getState().fileCredit(orderId, amount),
    addHelpCase: (c) => useStore.getState().addHelpCase(c),
    addBooking: (b) => useStore.getState().addBooking(b),
    cafeName: (id) => CAFES.find((c) => c.id === id)?.name ?? id,
    bookingFee: bookingFee(true),
    navigate: (href) => navigate(href),
  }), [navigate]);

  /** Builds the context the assistant sees from the store. Nothing here is a secret. */
  const contextFromStore = (): AgentContext => {
    const s = useStore.getState();
    const lines = Object.values(s.cart) as CartLine[];
    return {
      now: Date.now(),
      campusId: s.campusId,
      memberName: s.memberName,
      cart: {
        restaurantId: lines.find((l) => l.restaurantId)?.restaurantId ?? null,
        lines: lines.map((l) => ({ dishId: l.dishId, name: l.name, qty: l.qty, price: l.price })),
        subtotal: cartTotal(s.cart),
      },
      orders: s.orders.map((o) => ({
        id: o.id, placedAt: o.placedAt, etaMinutes: o.etaMinutes, windowMinutes: o.windowMinutes, total: o.total,
        discount: o.discount, deliveryFee: o.deliveryFee, restaurantName: o.restaurantName,
        items: o.items, arrivedAt: o.arrivedAt, credited: o.credited, creditFiled: o.creditFiled,
      })),
      memory: s.memory,
      examWeek: s.examWeek,
      groupId: s.groupId,
      memberId: s.memberId,
    };
  };

  const ask = async (message: string) => {
    const clean = message.trim();
    if (!clean || busy) return;
    const userId = nextId.current++;
    setEntries((e) => [...e, { id: userId, role: 'user', text: clean }]);
    setText('');
    setBusy(true);
    try {
      const response = await api<AgentResponse>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: clean, context: contextFromStore() }),
      });
      setLastLang(response.lang);
      const id = nextId.current++;
      setEntries((e) => [...e, { id, role: 'assistant', response, proposalState: {} }]);
      if (speak) say(response.reply, response.lang);
    } catch (err) {
      const id = nextId.current++;
      const response: AgentResponse = {
        reply: err instanceof Error ? err.message : 'The assistant could not answer. Try again.',
        lang: detectLang(clean), mode: 'rules', fallback: false, trace: [], proposals: [],
      };
      setEntries((e) => [...e, { id, role: 'assistant', response, proposalState: {} }]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (entryId: number, index: number, p: Proposal) => {
    const lang = lastLang;
    let result: ApplyResult;
    try {
      result = await applyProposal(p, deps, lang);
    } catch (err) {
      result = { ok: false, message: err instanceof Error ? err.message : 'That did not go through.' };
    }
    setEntries((list) => list.map((en) => (en.id === entryId && en.role === 'assistant'
      ? { ...en, proposalState: { ...en.proposalState, [index]: { status: 'done', message: result.message } } }
      : en)));
    toast(result.message, result.ok ? 'ok' : 'error');
    return result;
  };

  const cancel = (entryId: number, index: number) => {
    setEntries((list) => list.map((en) => (en.id === entryId && en.role === 'assistant'
      ? { ...en, proposalState: { ...en.proposalState, [index]: { status: 'cancelled', message: 'Cancelled. Nothing changed.' } } }
      : en)));
  };

  const say = (t: string, lang: Lang) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(u);
  };

  const toggleVoice = () => {
    const Ctor = SpeechRecognitionCtor();
    if (!Ctor) return;
    if (listening) { recognition.current?.stop(); return; }
    const r = new Ctor();
    r.lang = lastLang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e: any) => { const said = e.results?.[0]?.[0]?.transcript ?? ''; if (said) ask(said); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  };

  useEffect(() => () => { recognition.current?.abort?.(); window.speechSynthesis?.cancel?.(); }, []);

  const submit = (e: FormEvent) => { e.preventDefault(); ask(text); };

  const suggestions = ['Find biryani near me', 'Add 2 items from my favourite restaurant', 'Where is my order?', 'Should I cook or order for 4?', 'बिरयानी खोजो'];

  return (
    <div className="space-y-6">
      <SectionTitle
        title="Assistant"
        page
        sub="Ask in English or Hindi. It looks things up with tools, and asks you to confirm any change before it happens."
      />

      {showNudge && nudge && (
        <Card role="status" className="flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-brand-soft/60 p-4">
          <p className="min-w-0 font-bold">{nudge.body}</p>
          <div className="flex gap-2">
            <Button onClick={() => ask('Should I cook or order for 4?')}>Ask about it</Button>
            <Button variant="ghost" onClick={() => store.dismiss(nudge.key)} aria-label="Dismiss this suggestion">Dismiss</Button>
          </div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <section aria-label="Conversation" className="flex min-h-[420px] flex-col rounded-2xl border border-black/5 bg-white shadow-card">
          <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
            {entries.length === 0 && (
              <div className="space-y-3">
                <p className="text-sm text-ink-muted">Try one of these:</p>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((s) => (
                    <button key={s} type="button" onClick={() => ask(s)} className="min-h-[44px] rounded-full border border-black/10 bg-white px-4 text-sm font-bold hover:border-brand">{s}</button>
                  ))}
                </div>
              </div>
            )}
            {entries.map((en) => en.role === 'user' ? (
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
                    <button type="button" onClick={() => say(en.response.reply, en.response.lang)} className="font-bold text-brand-dark underline">Read aloud</button>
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
                          <Button onClick={() => confirm(en.id, i, p)}>Confirm</Button>
                          <Button variant="ghost" onClick={() => cancel(en.id, i)}>Cancel</Button>
                        </div>
                      ) : (
                        <p role="status" className={`text-sm font-semibold ${st.status === 'done' ? 'text-ok' : 'text-ink-muted'}`}>{st.message}</p>
                      )}
                    </Card>
                  );
                })}
              </div>
            ))}
            {busy && <p className="text-sm text-ink-muted" role="status">Thinking…</p>}
          </div>

          <form onSubmit={submit} className="flex gap-2 border-t border-black/5 p-3">
            <label className="sr-only" htmlFor="assistant-input">Message</label>
            <input
              id="assistant-input"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={500}
              placeholder="Ask in English or Hindi"
              className="min-h-[44px] min-w-0 flex-1 rounded-xl border border-black/10 px-4 outline-none focus:border-brand"
            />
            <button
              type="button"
              onClick={toggleVoice}
              disabled={!voiceSupported}
              aria-pressed={listening}
              aria-label={listening ? 'Stop listening' : 'Speak your message'}
              title={voiceSupported ? '' : 'Voice input needs a browser with speech recognition. Type instead.'}
              className={`min-h-[44px] rounded-xl border px-3 font-bold disabled:opacity-40 ${listening ? 'border-brand bg-brand-soft' : 'border-black/10 bg-white'}`}
            >
              {listening ? 'Listening' : 'Mic'}
            </button>
            <Button type="submit" disabled={busy || !text.trim()}>Send</Button>
          </form>
        </section>

        <aside className="space-y-4">
          <Card className="space-y-3 p-4">
            <h2 className="font-extrabold">Replies</h2>
            <label className="flex min-h-[44px] items-center gap-3 text-sm font-bold">
              <input type="checkbox" checked={speak} onChange={(e) => setSpeak(e.target.checked)} className="h-5 w-5 accent-brand" />
              Read replies aloud
            </label>
            <p className="text-xs text-ink-muted">Replies follow the language you write or say in: Hindi for Devanagari, English otherwise.</p>
            {!voiceSupported && <p className="text-xs text-ink-muted">Voice input is not available in this browser. Typing works everywhere.</p>}
          </Card>

          <Card className="space-y-3 p-4">
            <h2 className="font-extrabold">Memory</h2>
            <p className="text-sm">Diet: <b>{store.memory.diet === 'veg' ? 'Vegetarian only' : 'Any food'}</b></p>
            <p className="text-sm">Budget per person: <b>{store.memory.budget ? `up to ${inr(store.memory.budget)}` : 'no limit'}</b></p>
            <p className="text-xs text-ink-muted">Stored on this device. Change them in Profile.</p>
            <Button variant="outline" onClick={() => store.forgetMe()}>Forget me</Button>
          </Card>

          <Card className="space-y-2 p-4">
            <h2 className="font-extrabold">What it can do</h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
              <li>Find restaurants and menus</li>
              <li>Build a cart and apply campus codes</li>
              <li>Start or join a group order</li>
              <li>Check arrivals and record claims</li>
              <li>Book Dineout tables</li>
              <li>Compare prices and suggest cook-or-order</li>
            </ul>
          </Card>
        </aside>
      </div>
    </div>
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

