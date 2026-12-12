import { useEffect, useRef, useState } from 'react';
import { ASSISTANT_NAME, ASSISTANT_TAGLINE } from '../lib/brand';
import { Link, useLocation } from 'react-router-dom';
import { ChatPanel } from './ChatPanel';
import { useAssistant } from './AssistantProvider';
import ZingActions from './ZingActions';
import { ZingAvatar } from './ZingAvatar';
import { useStore, cartCount as cartCount_ } from '../store';
import { markGesture } from '../lib/voice/session';
import { bubbleLine } from '../lib/cheese';

/** Starter questions that match the page the student is on. Each one is something the agent has a tool for. */
export function suggestionsFor(pathname: string): string[] {
  if (pathname.startsWith('/cart') || pathname.startsWith('/checkout')) {
    return ['Which codes work at this restaurant?', 'What does Campus Pass give me?', 'How much would a group of 4 save?', 'Place my order'];
  }
  if (pathname.startsWith('/track') || pathname.startsWith('/orders') || pathname.startsWith('/help')) {
    return ['Where is my order?', 'My order is late, can I get credit?', 'An item was missing, I want a refund'];
  }
  if (pathname.startsWith('/dineout')) {
    return ['Book a table', 'Find biryani near me', 'Should I cook or order for 4?'];
  }
  if (pathname.startsWith('/group')) {
    return ['Start a group order', 'How much would a group of 5 save?', 'Where is my order?'];
  }
  return ['Find biryani near me', 'What does Campus Pass give me?', 'Should I cook or order for 4?', 'Where is my order?', 'How do your prices compare with rivals?', 'बिरयानी खोजो'];
}

export function AssistantWidget() {
  const a = useAssistant();
  const { pathname } = useLocation();
  const panelRef = useRef<HTMLDivElement>(null);
  const hidden = pathname.startsWith('/assistant');
  const [teaser, setTeaser] = useState(false);
  const cartCount = useStore((st) => cartCount_(st.cart));
  const member = useStore((st) => st.passMember);
  const setVoice = useStore((st) => st.setVoice);
  const [line, setLine] = useState(`Hungry or stuck? Ask ${ASSISTANT_NAME}.`);
  const [tick, setTick] = useState(0);
  const live = useRef({ path: pathname, cartCount, member, open: a.open });
  live.current = { path: pathname, cartCount, member, open: a.open };

  // Every 15 seconds Bhukkad sends a cheesy line, like a food app notification. It shows as a bubble when the chat is
  // closed and as a strip inside the chat when it is open.
  useEffect(() => {
    if (hidden) return;
    const id = setInterval(() => setTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, [hidden]);
  useEffect(() => {
    if (tick === 0 || hidden) return;
    const c = live.current;
    const hourIST = new Date(Date.now() + 5.5 * 3600_000).getUTCHours();
    setLine(bubbleLine({ tick, hourIST, cartCount: c.cartCount, member: c.member, path: c.path }));
    if (c.open) return;
    setTeaser(true);
    const h = setTimeout(() => setTeaser(false), 8000);
    return () => clearTimeout(h);
  }, [tick, hidden]);

  // A small hello bubble, once per visit, a few seconds after the page loads.
  useEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem('zing-teaser') === '1'; } catch { /* storage can be blocked */ }
    if (seen || hidden) return;
    const show = setTimeout(() => { setTeaser(true); try { sessionStorage.setItem('zing-teaser', '1'); } catch { /* ignore */ } }, 3500);
    const hide = setTimeout(() => setTeaser(false), 12000);
    return () => { clearTimeout(show); clearTimeout(hide); };
  }, [hidden]);
  useEffect(() => { if (a.open) setTeaser(false); }, [a.open]);

  useEffect(() => {
    if (!a.open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') a.setOpen(false); };
    window.addEventListener('keydown', onKey);
    panelRef.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => window.removeEventListener('keydown', onKey);
  }, [a.open]);

  if (hidden) return null;

  return (
    <>
      {a.open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label={`${ASSISTANT_NAME}, the campus assistant`}
          className="zing-pop fixed bottom-[9.5rem] right-4 z-40 flex h-[min(78dvh,660px)] w-[min(calc(100vw-2rem),420px)] flex-col overflow-hidden rounded-[1.75rem] border border-white/60 bg-white shadow-[0_30px_80px_rgba(28,28,28,0.35)] ring-1 ring-black/5 md:bottom-24"
        >
          <header className="relative flex flex-wrap items-center justify-between gap-x-2 gap-y-3 overflow-hidden bg-gradient-to-br from-[#FF9A3D] via-[#FC8019] to-[#D9480F] px-4 py-4 text-white"><span className="blob-a pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/25 blur-2xl" aria-hidden="true" /><span className="dot-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />
            <div className="relative flex min-w-0 items-center gap-3">
              <span className="rounded-full bg-white/95 p-0.5 shadow-lg"><ZingAvatar size={38} /></span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-display text-lg font-black leading-tight">{ASSISTANT_NAME} <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white/90"><span className="h-2 w-2 rounded-full bg-green-300" aria-hidden="true" />online</span></p>
                <p className="truncate text-xs text-white/90">{ASSISTANT_TAGLINE}</p>
              </div>
            </div>
            <div className="relative order-3 flex w-full items-center gap-2">
              <button type="button" onClick={() => { markGesture(); a.setOpen(false); setVoice({ voiceOnly: true }); }} className="whitespace-nowrap rounded-full bg-white px-3.5 py-2 text-xs font-extrabold text-brand-dark shadow transition hover:scale-105 active:scale-95">🎙️ Voice only</button>
              <Link to="/assistant" onClick={() => a.setOpen(false)} className="whitespace-nowrap rounded-full bg-white/20 px-3.5 py-2 text-xs font-extrabold backdrop-blur transition hover:bg-white/30">Full page</Link>
              <button type="button" onClick={() => a.setOpen(false)} aria-label="Close assistant" className="ml-auto flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-xl font-bold backdrop-blur transition hover:rotate-90 hover:bg-white/30">×</button>
            </div>
          </header>
          <p key={line} aria-live="off" className="toast-in mx-3 mt-3 rounded-2xl bg-brand-soft px-3 py-2 text-sm font-bold text-brand-dark">💬 {line}</p>
          <ZingActions onGo={() => a.setOpen(false)} />
          <ChatPanel
            inputId="widget-input"
            suggestions={suggestionsFor(pathname)}
            intro="Hi! Stuck on something? Ask me, or try one of these:"
            className="min-h-0 flex-1"
          />
        </div>
      )}
      {teaser && !a.open && (
        <div key={line} className="zing-pop fixed bottom-[5.6rem] right-4 z-40 flex max-w-[250px] items-start gap-2 rounded-2xl rounded-br-sm bg-white px-4 py-3 text-sm font-bold shadow-[0_14px_40px_rgba(28,28,28,0.22)] ring-1 ring-black/5 md:bottom-24" aria-live="off">
          <button type="button" onClick={() => { setTeaser(false); a.setOpen(true); }} className="text-left">{line}</button>
          <button type="button" onClick={() => setTeaser(false)} aria-label="Dismiss" className="-mr-1 text-ink-muted hover:text-ink">×</button>
        </div>
      )}
      <button
        type="button"
        onClick={() => a.setOpen(!a.open)}
        aria-expanded={a.open}
        aria-label={a.open ? `Close ${ASSISTANT_NAME}, the campus assistant` : `Open ${ASSISTANT_NAME}, the campus assistant`}
        className="group fixed bottom-[5.75rem] right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-gradient-to-r from-[#FF9A3D] to-[#EE6A0C] pl-1.5 pr-5 font-extrabold text-white shadow-[0_12px_32px_rgba(252,128,25,0.55)] ring-2 ring-white transition hover:scale-105 active:scale-95 md:bottom-6"
      >
        {a.open
          ? <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center text-3xl font-bold leading-none">×</span>
          : <span className="zing-bob inline-flex rounded-full bg-white"><ZingAvatar size={44} pulse /></span>}
        <span className="hidden sm:inline">{a.open ? 'Close' : `Ask ${ASSISTANT_NAME}`}</span>
      </button>
    </>
  );
}
