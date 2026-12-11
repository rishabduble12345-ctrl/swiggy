import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChatPanel } from './ChatPanel';
import { useAssistant } from './AssistantProvider';
import { ZingAvatar } from './ZingAvatar';

/** Starter questions that match the page the student is on. Each one is something the agent has a tool for. */
export function suggestionsFor(pathname: string): string[] {
  if (pathname.startsWith('/cart') || pathname.startsWith('/checkout')) {
    return ['Apply code FREEDELIVERY', 'How much would a group of 4 save?', 'Place my order'];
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
  return ['Find biryani near me', 'Should I cook or order for 4?', 'Where is my order?', 'How do your prices compare with rivals?', 'बिरयानी खोजो'];
}

export function AssistantWidget() {
  const a = useAssistant();
  const { pathname } = useLocation();
  const panelRef = useRef<HTMLDivElement>(null);
  const hidden = pathname.startsWith('/assistant');
  const [teaser, setTeaser] = useState(false);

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
          aria-label="Zing, the campus assistant"
          className="zing-pop fixed bottom-[9.5rem] right-4 z-40 flex h-[min(70dvh,560px)] w-[min(calc(100vw-2rem),400px)] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-2xl md:bottom-24"
        >
          <header className="flex items-center justify-between gap-2 bg-gradient-to-r from-brand to-brand-dark px-4 py-3 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="rounded-full bg-white/95 p-0.5"><ZingAvatar size={38} /></span>
              <div className="min-w-0">
                <p className="flex items-center gap-2 font-display text-lg font-black leading-tight">Zing <span className="inline-flex items-center gap-1 text-[11px] font-bold text-white/90"><span className="h-2 w-2 rounded-full bg-green-300" aria-hidden="true" />online</span></p>
                <p className="truncate text-xs text-white/90">Your campus food sidekick</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Link to="/support" onClick={() => a.setOpen(false)} aria-label="Talk to a person" className="rounded-full bg-white px-3 py-2 text-xs font-extrabold text-brand-dark hover:bg-brand-soft">🎧 <span className="hidden sm:inline">Talk to a person</span><span className="sm:hidden">Human</span></Link>
              <Link to="/assistant" onClick={() => a.setOpen(false)} className="hidden rounded-lg px-2 py-2 text-xs font-bold underline hover:bg-white/10 sm:block">Full page</Link>
              <button type="button" onClick={() => a.setOpen(false)} aria-label="Close assistant" className="flex h-9 w-9 items-center justify-center rounded-lg text-xl font-bold hover:bg-white/10">×</button>
            </div>
          </header>
          <ChatPanel
            inputId="widget-input"
            suggestions={suggestionsFor(pathname)}
            intro="Hi! Stuck on something? Ask me, or try one of these:"
            className="min-h-0 flex-1"
          />
        </div>
      )}
      {teaser && !a.open && (
        <div className="zing-pop fixed bottom-[4.9rem] right-20 z-40 flex max-w-[220px] items-start gap-2 rounded-2xl rounded-br-sm bg-white px-4 py-3 text-sm font-bold shadow-xl ring-1 ring-black/5 md:bottom-8" role="status">
          <span>Hungry or stuck? Ask Zing.</span>
          <button type="button" onClick={() => setTeaser(false)} aria-label="Dismiss" className="-mr-1 text-ink-muted hover:text-ink">×</button>
        </div>
      )}
      <button
        type="button"
        onClick={() => a.setOpen(!a.open)}
        aria-expanded={a.open}
        aria-label={a.open ? 'Close Zing, the campus assistant' : 'Open Zing, the campus assistant'}
        className={`fixed bottom-[4.75rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-lg ring-2 ring-brand transition hover:scale-105 md:bottom-6`}
      >
        {a.open ? <span aria-hidden="true" className="text-3xl font-bold leading-none text-brand-dark">×</span> : <span className="zing-bob inline-flex"><ZingAvatar size={52} pulse /></span>}
      </button>
    </>
  );
}
