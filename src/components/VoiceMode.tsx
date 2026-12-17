import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DISHES, getRestaurant } from '../data/repository';
import { imageUrl } from '../data/images';
import { useStore, cartCount, cartTotal } from '../store';
import { VOICE_NAME, VOICE_TAGLINE } from '../lib/brand';
import { inr } from '../lib/logic';
import { greeting, respond, type Option, type Turn, type VState } from '../lib/voice/flow';
import { itemTimeLabel } from '../lib/saath';
import { TOGETHER_NAME } from '../lib/brand';
import { applyActions, cartPlan, createVoiceGroup, getRunKey, makeCtx, refreshRunCounts } from '../lib/voice/order';
import { canSpeak, getRecognizer, hadGesture, markGesture } from '../lib/voice/session';
import { FoodImage } from './FoodImage';

type Status = 'idle' | 'listening' | 'thinking' | 'speaking';
const dishLookup = (id: string) => DISHES.find((d) => d.id === id);

/**
 * Voice only mode. The whole page becomes one talking assistant: say what you want, hear a short list of options, see
 * them as big photo cards, pick by voice or by tapping twice, and confirm. Everything is large and spaced out so a
 * stray touch cannot place an order; nothing is placed without a clear "yes".
 */
export function VoiceMode() {
  const navigate = useNavigate();
  const speakOn = useStore((s) => s.voiceSpeak);
  const hands = useStore((s) => s.voiceHands);
  const setVoice = useStore((s) => s.setVoice);
  const count = useStore((s) => cartCount(s.cart));
  const total = useStore((s) => cartTotal(s.cart));
  const cartMap = useStore((s) => s.cart);
  const setQty = useStore((s) => s.setQty);
  const [cartOpen, setCartOpen] = useState(false);
  const [started, setStarted] = useState(hadGesture());
  const [status, setStatus] = useState<Status>('idle');
  const [vstate, setVstate] = useState<VState>({ step: 'idle' });
  const [turn, setTurn] = useState<Turn>(() => greeting(makeCtx()));
  const [heard, setHeard] = useState('');
  const [note, setNote] = useState('');
  const [typed, setTyped] = useState('');
  const [picked, setPicked] = useState<string | null>(null);
  const [placed, setPlaced] = useState<{ id: string; say: string; count?: number } | null>(null);
  const rec = useRef<ReturnType<NonNullable<ReturnType<typeof getRecognizer>> extends new () => infer R ? () => R : never> | null>(null);
  const retries = useRef(0);
  const live = useRef({ vstate, speakOn, hands, picked, turn });
  live.current = { vstate, speakOn, hands, picked, turn };
  const Recognizer = useMemo(() => getRecognizer(), []);

  const stopListening = useCallback(() => { try { rec.current?.abort(); } catch { /* already stopped */ } rec.current = null; }, []);
  const stopSpeaking = useCallback(() => { if (canSpeak()) window.speechSynthesis.cancel(); }, []);

  const listen = useCallback(() => {
    if (!Recognizer) { setNote('This browser cannot listen. Type below instead.'); setStatus('idle'); return; }
    stopSpeaking(); stopListening();
    const r = new Recognizer();
    r.lang = 'en-IN'; r.interimResults = true; r.continuous = false; r.maxAlternatives = 1;
    let got = false;
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      const text = res[0].transcript;
      setHeard(text);
      if (res.isFinal) { got = true; retries.current = 0; handle(text); }
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') setNote('The microphone is blocked. Allow it in your browser, or type below.');
      else if (e.error !== 'no-speech' && e.error !== 'aborted') setNote('I could not hear that. Tap the mic and try again, or type.');
    };
    r.onend = () => {
      if (rec.current !== r) return;
      rec.current = null;
      if (got) return;
      setStatus('idle');
      // Hands-free: if nothing was said, try once or twice more, then wait for a tap.
      if (live.current.hands && retries.current < 2 && !note) { retries.current += 1; setTimeout(() => { if (!rec.current) listen(); }, 400); }
    };
    rec.current = r; setHeard(''); setNote(''); setStatus('listening');
    try { r.start(); } catch { setStatus('idle'); setNote('The microphone could not start. Tap it again, or type.'); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Recognizer, stopListening, stopSpeaking]);

  const speak = useCallback((text: string) => {
    stopListening();
    if (!live.current.speakOn || !canSpeak()) { setStatus('idle'); if (live.current.hands) setTimeout(listen, 300); return; }
    stopSpeaking();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-IN'; u.rate = 1.03;
    u.onstart = () => setStatus('speaking');
    u.onend = () => { setStatus('idle'); if (live.current.hands && hadGesture()) setTimeout(listen, 250); };
    u.onerror = () => setStatus('idle');
    window.speechSynthesis.speak(u);
  }, [listen, stopListening, stopSpeaking]);

  function handle(raw: string) {
    let text = raw.trim();
    if (!text) return;
    setStatus('thinking'); setHeard(text); setPicked(null);
    const { vstate: vs, picked: pk, turn: cur } = live.current;
    // "yes" after a single tap on an option chooses that option.
    if (pk && /^(yes|yeah|haan|ok|okay|sure|this one|that one)\b/i.test(text)) {
      const i = cur.options.findIndex((o) => o.key === pk);
      if (i >= 0) text = String(i + 1);
    }
    const t = respond(vs, text, makeCtx());
    const res = applyActions(t.actions, dishLookup);
    if (res.exit) { stopListening(); stopSpeaking(); setVoice({ voiceOnly: false }); return; }
    if (res.go) { stopListening(); speak(t.say); setTurn(t); window.setTimeout(() => { stopSpeaking(); setVoice({ voiceOnly: false }); navigate(res.go!); }, 1400); return; }
    const grp = t.actions.find((a) => a.type === 'group');
    if (grp && grp.type === 'group') {
      setTurn(t); setVstate(t.state); speak(t.say);
      createVoiceGroup(grp.restaurantId, useStore.getState().memberName)
        .then((id) => window.setTimeout(() => { stopSpeaking(); setVoice({ voiceOnly: false }); navigate(`/group/${id}`); }, 1800))
        .catch(() => { const m = 'I could not start the group order right now. Try again in a moment.'; setTurn({ ...t, say: m, state: { step: 'idle' } }); setVstate({ step: 'idle' }); speak(m); });
      return;
    }
    if (t.actions.some((a) => a.type === 'place')) {
      if (res.orderId) {
        const placedOrders = (res.orderIds ?? [res.orderId]).map((id) => useStore.getState().orders.find((x) => x.id === id)).filter(Boolean) as { id: string; restaurantName: string }[];
        const many = placedOrders.length > 1;
        const say = many
          ? `Done. ${placedOrders.length} orders placed, one from each restaurant: ${placedOrders.map((o) => o.restaurantName).join(' and ')}. Each is delivered on its own. Say "where is my order" any time, or tell me what else you want.`
          : `Done. Your order is placed. It is number ${res.orderId.replace(/(\d)/g, '$1 ').trim()}${placedOrders[0] ? ` from ${placedOrders[0].restaurantName}` : ''}. Say "where is my order" any time, or tell me what else you want.`;
        setPlaced({ id: res.orderId, say, count: placedOrders.length });
        setVstate({ step: 'idle' }); setTurn({ ...t, say, options: [], hint: 'Say "where is my order", or name a food.', state: { step: 'idle' } });
        speak(say); return;
      }
      const say = 'Your cart is empty, so nothing was placed. Tell me what you would like.';
      setVstate({ step: 'idle' }); setTurn({ ...t, say, options: [], state: { step: 'idle' } }); speak(say); return;
    }
    if (res.blocked) t.say = `${res.blocked} ${t.say}`;
    if (placed && t.options.length) setPlaced(null);
    else if (placed && t.state.step !== 'idle') setPlaced(null);
    setVstate(t.state); setTurn(t); speak(t.say);
  }

  const start = () => { markGesture(); setStarted(true); speak(live.current.turn.say); };

  // First load in voice mode with no tap yet: wait for any tap or the space bar. Otherwise greet straight away.
  useEffect(() => { if (hadGesture()) speak(turn.say); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  useEffect(() => { refreshRunCounts(); const id = window.setInterval(refreshRunCounts, 60000); return () => window.clearInterval(id); }, []);
  useEffect(() => () => { stopListening(); stopSpeaking(); }, [stopListening, stopSpeaking]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.tagName === 'INPUT';
      if (e.key === 'Escape') { setVoice({ voiceOnly: false }); return; }
      if (e.key === ' ' && !typing) { e.preventDefault(); if (!started) start(); else status === 'listening' ? (stopListening(), setStatus('idle')) : listen(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, status, listen, stopListening, setVoice]);

  const tapOption = (o: Option, i: number) => {
    if (picked === o.key) { handle(String(i + 1)); return; }
    setPicked(o.key); stopListening(); speak(`${o.say} Tap it again, or say yes, to choose it.`);
  };
  const orb = () => { if (!started) { start(); return; } if (status === 'listening') { stopListening(); setStatus('idle'); } else if (status === 'speaking') { stopSpeaking(); setStatus('idle'); } else listen(); };

  const confirming = vstate.step === 'confirm';
  const hasOptions = turn.options.length > 0;
  const label = !started ? 'Tap to start' : status === 'listening' ? 'Listening… tap to stop' : status === 'speaking' ? 'Speaking… tap to skip' : status === 'thinking' ? 'One moment…' : 'Tap to talk';
  const big = !hasOptions && !confirming && !placed;

  return (
    <div role="dialog" aria-modal="true" aria-label={`${VOICE_NAME}, voice only mode`} className="fixed inset-0 z-[70] overflow-y-auto bg-[#0f0c1d] text-white">
      <div className="pointer-events-none fixed inset-0" aria-hidden="true">
        <div className="absolute -left-24 -top-24 h-96 w-96 rounded-full bg-violet-600/30 blur-3xl" />
        <div className="absolute -bottom-32 -right-20 h-[28rem] w-[28rem] rounded-full bg-orange-500/30 blur-3xl" />
      </div>
      <div className="relative mx-auto flex min-h-full w-full max-w-2xl flex-col px-4 pb-6 pt-4 sm:px-6">
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setVoice({ voiceOnly: false })} aria-label="Exit voice mode" className="inline-flex min-h-[56px] items-center gap-2 rounded-full bg-white/10 px-5 text-base font-extrabold ring-1 ring-white/15 transition hover:bg-white/20 active:scale-95"><span aria-hidden="true">✕</span> Exit</button>
          <div className="flex gap-2">
            <button type="button" aria-pressed={speakOn} aria-label={speakOn ? 'Reads aloud: on' : 'Reads aloud: off'} title="Read replies aloud" onClick={() => { setVoice({ voiceSpeak: !speakOn }); if (speakOn) stopSpeaking(); }} className={`grid h-14 w-14 place-items-center rounded-full text-2xl ring-1 transition active:scale-95 ${speakOn ? 'bg-white text-ink ring-white' : 'bg-white/10 ring-white/15'}`}>{speakOn ? '🔊' : '🔇'}</button>
            <button type="button" aria-pressed={hands} aria-label={hands ? 'Hands-free: on' : 'Hands-free: off, tap to talk'} title="Hands-free listening" onClick={() => setVoice({ voiceHands: !hands })} className={`grid h-14 w-14 place-items-center rounded-full text-2xl ring-1 transition active:scale-95 ${hands ? 'bg-white text-ink ring-white' : 'bg-white/10 ring-white/15'}`}>{hands ? '🎧' : '👆'}</button>
          </div>
        </div>

        <div className="mt-4 text-center">
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-orange-300/90">{VOICE_NAME}</p>
          <h1 className="sr-only">{VOICE_NAME}, voice only mode</h1>
          <p key={turn.say} className="toast-in mx-auto mt-4 max-w-xl text-2xl font-black leading-snug sm:text-3xl" role="status" aria-live={speakOn ? 'off' : 'polite'}>{shortSay(turn, placed)}</p>
          {heard && <p className="mt-3 text-lg text-white/70">You said: “{heard}”</p>}
          {note && <p role="alert" className="mt-3 text-lg font-bold text-amber-300">{note}</p>}
        </div>

        <div className={`flex flex-col items-center transition-all duration-500 ${big ? 'my-10' : 'my-3'}`}>
          <button type="button" onClick={orb} aria-label={label} autoFocus
            className={`relative grid place-items-center rounded-full bg-gradient-to-br from-[#FF9A3D] via-[#FC8019] to-[#E0457B] shadow-[0_20px_60px_rgba(252,128,25,0.55)] outline-none ring-4 ring-white/20 transition-all duration-500 focus-visible:ring-white active:scale-95 ${big ? 'h-40 w-40' : 'h-16 w-16'}`}>
            {status === 'listening' && <><span className="vo-ring absolute inset-0 rounded-full bg-orange-400" aria-hidden="true" /><span className="vo-ring absolute inset-0 rounded-full bg-orange-400 [animation-delay:0.5s]" aria-hidden="true" /></>}
            {status === 'speaking' ? (
              <span className="relative flex h-10 items-center gap-1.5" aria-hidden="true">{[0, 0.15, 0.3, 0.1, 0.25].map((d, i) => <span key={i} className="vo-bar block h-10 w-1.5 rounded-full bg-white" style={{ animationDelay: `${d}s` }} />)}</span>
            ) : <span className={`relative ${big ? 'text-6xl' : 'text-2xl'}`} aria-hidden="true">🎙️</span>}
          </button>
          <p className={`mt-3 font-bold text-white/80 ${big ? "text-lg" : "text-sm"}`} aria-hidden="true">{label}</p>
          
          {!started && <p className="mt-2 text-center text-base text-white/70">{VOICE_TAGLINE}</p>}
        </div>

        {big && started && (
          <div className="mx-auto flex max-w-xl flex-wrap justify-center gap-2" aria-label="Things to try">
            {(count > 0 ? ['Order again', 'Apply a code', 'Gate Run', 'Club my Instamart orders'] : ['Biryani under 250', 'Jain food', 'Something healthy', 'Vibe switch', 'Order again', 'Club my Instamart orders']).map((c) => (
              <button key={c} type="button" onClick={() => handle(c)} className="min-h-[48px] rounded-full bg-white/10 px-4 text-sm font-extrabold ring-1 ring-white/15 transition hover:bg-white/20 active:scale-95">{c}</button>
            ))}
          </div>
        )}

        {hasOptions && (
          <section aria-label="Options" className="space-y-3">
            <ol className="space-y-3">
              {turn.options.map((o, i) => {
                const r = getRestaurant(o.restaurantId);
                const on = picked === o.key;
                return (
                  <li key={o.key}>
                    <button type="button" onClick={() => tapOption(o, i)} aria-label={`${o.say} ${on ? 'Tap again to choose.' : 'Tap once to hear it, again to choose.'}`}
                      className={`flex min-h-[112px] w-full items-center gap-4 rounded-[1.75rem] p-3 text-left transition active:scale-[0.99] ${on ? 'bg-white text-ink shadow-[0_0_0_3px_#FC8019,0_20px_50px_rgba(252,128,25,0.35)]' : 'bg-white/[0.07] ring-1 ring-white/10 backdrop-blur hover:bg-white/[0.12]'}`}>
                      <span className="relative shrink-0">
                        {o.emoji
                          ? <span className="grid h-24 w-24 place-items-center rounded-[1.25rem] bg-gradient-to-br from-violet-500/40 to-orange-400/40 text-5xl ring-1 ring-white/10" aria-hidden="true">{o.emoji}</span>
                          : <FoodImage src={imageUrl(o.kind === 'dish' ? 'dishes' : 'restaurants', o.kind === 'dish' ? o.dishId! : o.restaurantId)} alt="" colors={r?.colors ?? ['#FF9A3D', '#7C3AED']} className="h-24 w-24 rounded-[1.25rem]" />}
                        <span className="absolute -left-2 -top-2 grid h-8 w-8 place-items-center rounded-full bg-orange-500 text-base font-black text-white shadow-lg ring-2 ring-[#0f0c1d]" aria-hidden="true">{i + 1}</span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xl font-black leading-tight">{o.label}{o.chosen && <span className="ml-2 align-middle rounded-full bg-emerald-500/20 px-2 py-0.5 text-xs font-extrabold text-emerald-300">✓ On</span>}</span>
                        <span className="mt-1.5 flex flex-wrap gap-1.5" aria-hidden="true">
                          {o.sub.split(' · ').map((c, k) => <span key={k} className={`rounded-full px-2.5 py-0.5 text-sm font-bold ${on ? 'bg-black/5 text-ink-muted' : 'bg-white/10 text-white/80'} ${c.startsWith('★') ? (on ? '!bg-amber-100 !text-amber-800' : '!bg-amber-400/20 !text-amber-200') : ''}`}>{c}</span>)}
                        </span>
                        {on && <span className="mt-1.5 block text-sm font-extrabold text-orange-600">Tap again, or say “yes”, to choose</span>}
                      </span>
                      {o.price !== undefined && o.kind === 'dish' && <span className="shrink-0 text-2xl font-black tabular-nums">{inr(o.price)}</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
            <p className="text-center text-sm text-white/50">Say a number, or tap twice to choose.</p>
          </section>
        )}

        {confirming && (
          <section aria-label="Confirm your order" className="space-y-3 rounded-3xl bg-white p-5 text-ink">
            <p className="text-xl font-black">Your order</p>
            <ul className="space-y-1 text-lg">{makeCtx().cart.lines.map((l) => <li key={l.dishId} className="flex justify-between gap-3"><span>{l.qty} × {l.name}</span><span className="tabular-nums">{inr(l.qty * l.price)}</span></li>)}</ul>
            {makeCtx().quote().extras.length > 0 && <ul className="space-y-1 rounded-2xl bg-orange-50 p-3 text-sm font-bold text-orange-900">{makeCtx().quote().extras.map((e) => <li key={e}>• {e[0].toUpperCase() + e.slice(1)}</li>)}</ul>}
            <p className="flex justify-between border-t border-black/10 pt-2 text-2xl font-black"><span>To pay</span><span className="tabular-nums">{inr(makeCtx().quote().total)}</span></p>
            <p className="text-sm text-ink-muted">All taxes included. Nothing is added after this. Payment is simulated in this build.</p>
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <button type="button" onClick={() => handle('yes')} className="min-h-[72px] rounded-2xl bg-ok px-4 text-xl font-black text-white shadow-lg transition active:scale-95">Yes, place order</button>
              <button type="button" onClick={() => handle('no')} className="min-h-[72px] rounded-2xl bg-black/10 px-4 text-xl font-black transition active:scale-95">No, go back</button>
            </div>
          </section>
        )}

        {placed && (
          <section aria-label="Order placed" className="space-y-3 rounded-3xl bg-white p-5 text-ink">
            <p className="text-2xl font-black">✅ Order placed</p>
            <p className="text-lg">{placed.count && placed.count > 1 ? `${placed.count} orders, one per restaurant. Each is delivered on its own.` : `Order ${placed.id}.`} Say “where is my order” for an update.</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => { setVoice({ voiceOnly: false }); navigate(`/track/${placed.id}`); }} className="min-h-[72px] rounded-2xl bg-brand px-4 text-xl font-black text-white transition active:scale-95">Track my order</button>
              <button type="button" onClick={() => { setPlaced(null); handle('help'); }} className="min-h-[72px] rounded-2xl bg-black/10 px-4 text-xl font-black transition active:scale-95">Order something else</button>
            </div>
          </section>
        )}

        {count > 0 && !confirming && !placed && (() => {
          const x = makeCtx();
          const chips = [
            x.couponApplied && x.coupon ? `🏷️ ${x.coupon}` : '',
            x.runKey ? `🚪 ${x.runs.find((r) => r.key === x.runKey)?.label ?? 'Gate'} Gate Run` : '',
            x.bag.some((b) => b.picked) ? `🛍️ ${x.bag.filter((b) => b.picked).length} Instamart clubbed` : '',
            x.passMember ? '⭐ Campus Pass' : '',
          ].filter(Boolean);
          const groups = new Map<string, typeof lines>();
          const lines = Object.values(cartMap);
          const plan = cartPlan();
          for (const l of lines) groups.set(l.restaurantId ?? '', [...(groups.get(l.restaurantId ?? '') ?? []), l]);
          return (
            <div className="mt-5 overflow-hidden rounded-3xl bg-white/[0.08] ring-1 ring-white/15 backdrop-blur">
              <div className="flex items-center gap-3 p-3 pl-4">
                <button type="button" aria-expanded={cartOpen} onClick={() => setCartOpen((o) => !o)} className="flex min-h-[56px] min-w-0 flex-1 items-center gap-2 rounded-2xl text-left">
                  <span className="text-2xl" aria-hidden="true">🛒</span>
                  <span className="min-w-0">
                    <span className="block text-lg font-extrabold leading-tight">{count} {count === 1 ? 'item' : 'items'} · {inr(total)}</span>
                    <span className="block truncate text-xs font-bold text-white/60">{groups.size > 1 ? `${groups.size} restaurants, one cart` : getRestaurant([...groups.keys()][0])?.name ?? 'Your cart'} · tap to {cartOpen ? 'hide' : 'see'}</span>
                  </span>
                </button>
                <button type="button" onClick={() => handle('place order')} className="min-h-[56px] shrink-0 rounded-2xl bg-orange-500 px-5 text-lg font-black text-white shadow-lg transition active:scale-95">Place order</button>
              </div>
              {cartOpen && (
                <div className="space-y-3 border-t border-white/10 p-3">
                  {plan.offer && (
                    <button type="button" role="switch" aria-checked={x.together} onClick={() => handle(x.together ? 'deliver separately' : 'deliver together')} className="flex min-h-[56px] w-full items-center justify-between gap-3 rounded-2xl bg-emerald-500/15 px-4 text-left ring-1 ring-emerald-400/30">
                      <span><span className="block font-extrabold">🤝 {TOGETHER_NAME} {x.together ? 'on' : 'off'}</span><span className="block text-xs font-bold text-white/70">{x.together ? `Arrives together in ~${plan.arriveIn} min` : `Arrives at different times (gap ~${plan.gap} min)`}</span></span>
                      <span className={`relative h-7 w-12 shrink-0 rounded-full ${x.together ? 'bg-emerald-400' : 'bg-white/25'}`} aria-hidden="true"><span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${x.together ? 'left-[22px]' : 'left-0.5'}`} /></span>
                    </button>
                  )}
                  {[...groups.entries()].map(([rid, ls]) => (
                    <div key={rid}>
                      <p className="px-1 pb-1 text-xs font-extrabold uppercase tracking-wide text-orange-300">{getRestaurant(rid)?.name ?? 'Campus order'}</p>
                      <ul className="space-y-1.5">
                        {ls.map((l) => (
                          <li key={l.id} className="flex items-center gap-2 rounded-2xl bg-black/20 p-2 pl-3">
                            <span className="min-w-0 flex-1"><span className="block truncate font-bold">{l.name}</span><span className="block truncate text-xs font-bold text-white/60">⏱ {itemTimeLabel(getRestaurant(rid)?.etaMinutes ?? 30, plan, rid)}</span></span>
                            <button type="button" aria-label={`One less ${l.name}`} onClick={() => setQty(l.id, l.qty - 1)} className="h-12 w-12 rounded-xl bg-white/10 text-2xl font-black active:scale-95">−</button>
                            <span className="w-6 text-center font-black tabular-nums">{l.qty}</span>
                            <button type="button" aria-label={`One more ${l.name}`} onClick={() => setQty(l.id, l.qty + 1)} className="h-12 w-12 rounded-xl bg-white/10 text-2xl font-black active:scale-95">+</button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              {chips.length > 0 && <div className="flex flex-wrap gap-2 border-t border-white/10 px-4 py-3">{chips.map((c) => <span key={c} className="rounded-full bg-white/10 px-3 py-1 text-sm font-bold text-white/85">{c}</span>)}</div>}
            </div>
          );
        })()}

        <form className="mt-auto flex gap-2 pt-6" onSubmit={(e) => { e.preventDefault(); const t = typed; setTyped(''); handle(t); }}>
          <label className="sr-only" htmlFor="vo-type">Type instead of speaking</label>
          <input id="vo-type" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Or type here, like “veg pizza”" autoComplete="off" className="min-h-[56px] min-w-0 flex-1 rounded-2xl border-0 bg-white/10 px-4 text-lg text-white placeholder:text-white/45 outline-none ring-1 ring-white/20 focus:ring-2 focus:ring-orange-400" />
          <button type="submit" disabled={!typed.trim()} className="min-h-[56px] rounded-2xl bg-white px-5 text-lg font-black text-ink transition active:scale-95 disabled:opacity-40">Send</button>
        </form>
        <p className="pt-3 text-center text-xs text-white/45">The mic uses your browser’s speech recognition, which may send audio to its provider. Restaurants and prices are illustrative.</p>
      </div>
    </div>
  );
}

/** The big line on screen: the first sentences of what was said aloud, not the whole list (the cards show that). */
function shortSay(t: Turn, placed: { say: string } | null): string {
  if (placed) return 'Done! Your order is placed.';
  if (t.state.step === 'confirm') return 'Ready to order?';
  if (t.state.step === 'idle' && /^Voice only mode is on/.test(t.say)) return /Your cart has/.test(t.say) ? 'Welcome back. Your cart is waiting.' : 'What are you craving?';
  const plain = t.options.length ? t.say.replace(/Number \d+,.*/s, '') : t.say;
  const sentences = plain.match(/[^.?!]+[.?!]+/g) ?? [plain];
  let out = '';
  for (const x of sentences) { if (out && (out + x).length > 120) break; out += x; }
  return (out || t.say).trim();
}
