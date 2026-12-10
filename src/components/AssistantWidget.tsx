import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ChatPanel } from './ChatPanel';
import { useAssistant } from './AssistantProvider';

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
          aria-label="Campus assistant"
          className="fixed bottom-[9.5rem] right-4 z-40 flex h-[min(70dvh,560px)] w-[min(calc(100vw-2rem),400px)] flex-col overflow-hidden rounded-2xl border border-black/10 bg-white shadow-2xl md:bottom-24"
        >
          <header className="flex items-center justify-between gap-2 bg-brand px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="font-extrabold leading-tight">Campus assistant</p>
              <p className="text-xs text-white/90">Ask in English or Hindi. You confirm every change.</p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Link to="/assistant" onClick={() => a.setOpen(false)} className="rounded-lg px-2 py-2 text-xs font-bold underline hover:bg-white/10">Full page</Link>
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
      <button
        type="button"
        onClick={() => a.setOpen(!a.open)}
        aria-expanded={a.open}
        aria-label={a.open ? 'Close campus assistant' : 'Open campus assistant'}
        className="fixed bottom-[4.75rem] right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-white shadow-lg ring-4 ring-white transition hover:scale-105 hover:bg-brand-dark md:bottom-6"
      >
        {a.open ? (
          <span aria-hidden="true" className="text-3xl leading-none">×</span>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12Z" />
            <path d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01" strokeWidth="3" />
          </svg>
        )}
      </button>
    </>
  );
}
