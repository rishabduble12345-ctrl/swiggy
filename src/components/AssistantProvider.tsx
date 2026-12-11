import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { CAFES, DISHES } from '../data/repository';
import { useStore, cartTotal, type CartLine } from '../store';
import { api } from '../lib/api';
import { bookingFee } from '../lib/dineout';
import { applyProposal, type ApplyDeps, type ApplyResult } from '../lib/agent/apply';
import { detectLang, type Lang } from '../lib/agent/i18n';
import type { AgentContext, AgentResponse, Proposal } from '../lib/agent/types';
import { useToast } from './Toast';

export type ProposalState = { status: 'open' | 'done' | 'cancelled'; message?: string };
export type Entry =
  | { id: number; role: 'user'; text: string }
  | { id: number; role: 'assistant'; response: AgentResponse; proposalState: Record<number, ProposalState> };

const SpeechRecognitionCtor = (): (new () => any) | null => {
  if (typeof window === 'undefined') return null;
  return (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition ?? null;
};

export type AssistantApi = {
  entries: Entry[];
  text: string;
  setText: (t: string) => void;
  busy: boolean;
  listening: boolean;
  speak: boolean;
  setSpeak: (v: boolean) => void;
  voiceSupported: boolean;
  open: boolean;
  setOpen: (v: boolean) => void;
  mode: 'chat' | 'mood' | 'goals';
  setMode: (m: 'chat' | 'mood' | 'goals') => void;
  ask: (message: string) => Promise<void>;
  confirm: (entryId: number, index: number, p: Proposal) => Promise<ApplyResult>;
  cancel: (entryId: number, index: number) => void;
  say: (t: string, lang: Lang) => void;
  toggleVoice: () => void;
};

const Ctx = createContext<AssistantApi | null>(null);

export function useAssistant(): AssistantApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAssistant must be used inside AssistantProvider');
  return v;
}

/** Builds the context the assistant sees from the store. Nothing here is a secret. */
function contextFromStore(): AgentContext {
  const s = useStore.getState();
  const lines = Object.values(s.cart) as CartLine[];
  return {
    now: Date.now(),
    campusId: s.campusId,
    memberName: s.memberName,
    passMember: s.passMember,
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
}

/** One conversation shared by the floating widget and the full Assistant page. */
export function AssistantProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speak, setSpeak] = useState(false);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'chat' | 'mood' | 'goals'>('chat');
  const [lastLang, setLastLang] = useState<Lang>('en');
  const nextId = useRef(1);
  const recognition = useRef<any>(null);
  const voiceSupported = SpeechRecognitionCtor() !== null;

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

  const say = (t: string, lang: Lang) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(t);
    u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    window.speechSynthesis.speak(u);
  };

  const ask = async (message: string) => {
    const clean = message.trim();
    if (!clean || busy) return;
    setEntries((e) => [...e, { id: nextId.current++, role: 'user', text: clean }]);
    setText('');
    setBusy(true);
    try {
      const response = await api<AgentResponse>('/api/assistant', {
        method: 'POST',
        body: JSON.stringify({ message: clean, context: contextFromStore() }),
      });
      setLastLang(response.lang);
      setEntries((e) => [...e, { id: nextId.current++, role: 'assistant', response, proposalState: {} }]);
      if (speak) say(response.reply, response.lang);
    } catch (err) {
      const response: AgentResponse = {
        reply: err instanceof Error ? err.message : 'The assistant could not answer. Try again.',
        lang: detectLang(clean), mode: 'rules', fallback: false, trace: [], proposals: [],
      };
      setEntries((e) => [...e, { id: nextId.current++, role: 'assistant', response, proposalState: {} }]);
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (entryId: number, index: number, p: Proposal) => {
    let result: ApplyResult;
    try {
      result = await applyProposal(p, deps, lastLang);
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

  const toggleVoice = () => {
    const Ctor = SpeechRecognitionCtor();
    if (!Ctor) return;
    if (listening) { recognition.current?.stop(); return; }
    const r = new Ctor();
    r.lang = lastLang === 'hi' ? 'hi-IN' : 'en-IN';
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e: any) => { const said = e.results?.[0]?.[0]?.transcript ?? ''; if (said) void ask(said); };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recognition.current = r;
    setListening(true);
    r.start();
  };

  useEffect(() => () => { recognition.current?.abort?.(); window.speechSynthesis?.cancel?.(); }, []);

  const value: AssistantApi = {
    entries, text, setText, busy, listening, speak, setSpeak, voiceSupported, open, setOpen, mode, setMode,
    ask, confirm, cancel, say, toggleVoice,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
