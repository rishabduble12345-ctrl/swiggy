import { useEffect, useId, useRef, useState } from 'react';

import type { SearchItem } from '../lib/searchItems';
export type { SearchItem };

type Recognizer = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: { 0: { transcript: string } }[] }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
};

// Browser speech recognition where available (Chrome, Edge, Safari). Otherwise the box is typed into.
function getRecognizer(): (new () => Recognizer) | null {
  const w = window as unknown as { SpeechRecognition?: new () => Recognizer; webkitSpeechRecognition?: new () => Recognizer };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const isTyping = (el: EventTarget | null) => {
  const t = el as HTMLElement | null;
  return !!t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
};

type Props = {
  value: string;
  onChange: (v: string) => void;
  items: SearchItem[];
  onPick: (restaurantId: string) => void;
  /** Enter pressed with text in the box. */
  onSubmit?: () => void;
  /** Slim version for the header. */
  compact?: boolean;
  hotkey?: boolean;
};

export function SearchBox({ value, onChange, items, onPick, onSubmit, compact = false, hotkey = true }: Props) {
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState('');

  // "/" focuses search from anywhere on the page, unless the user is already typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hotkey && e.key === '/' && !isTyping(e.target)) {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotkey]);

  const startVoice = () => {
    const Recognizer = getRecognizer();
    if (!Recognizer) {
      setVoiceNote('Voice search is not supported in this browser. Type to search instead.');
      return;
    }
    const rec = new Recognizer();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      onChange(e.results[0][0].transcript);
      setVoiceNote('');
    };
    rec.onerror = () => setVoiceNote('Could not hear that. Try again, or type.');
    rec.onend = () => setListening(false);
    setVoiceNote('');
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceNote('Voice search could not start. Type to search instead.');
    }
  };

  const showList = open && value.trim() !== '' && items.length > 0;

  return (
    <div className="relative flex-1 text-ink">
      <div className="flex items-stretch gap-2">
        <label className="relative flex-1"><span aria-hidden="true" className={`pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 ${compact ? 'text-base' : 'text-xl'}`}>🔍</span>
          <span className="sr-only">Search restaurants, cuisines or dishes</span>
          <input
            ref={inputRef}
            type="search"
            value={value}
            onChange={(e) => { onChange(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); if (e.key === 'Enter' && onSubmit && value.trim()) { setOpen(false); onSubmit(); } }}
            placeholder={compact ? 'Search biryani, dosa, cafés…' : 'Search restaurants, cuisines or dishes ( / )'}
            autoComplete="off"
            aria-autocomplete="list"
            aria-expanded={showList}
            aria-controls={listId}
            className={`w-full rounded-full border-2 bg-white pr-4 shadow-[0_8px_30px_rgba(28,28,28,0.12)] ${compact ? 'h-11 border-black/10 pl-11 text-sm shadow-none' : 'border-transparent py-3.5 pl-12 text-base'} outline-none transition placeholder:text-ink/40 focus:border-brand focus:shadow-[0_8px_34px_rgba(252,128,25,0.3)]`}
          />
        </label>
        {!compact && <button
          type="button"
          onClick={startVoice}
          disabled={listening}
          aria-label={listening ? 'Listening' : 'Search by voice'}
          className="min-h-[52px] shrink-0 rounded-full bg-white px-5 text-sm font-extrabold shadow-[0_8px_30px_rgba(28,28,28,0.12)] transition hover:scale-105 disabled:opacity-60"
        >
          {listening ? 'Listening…' : '🎤 Speak'}
        </button>}
      </div>
      {voiceNote && <p className="mt-1 text-sm text-ink-muted" role="status">{voiceNote}</p>}
      {showList && (
        <ul id={listId} role="listbox" className="absolute z-50 mt-2 w-full overflow-hidden rounded-2xl border border-black/10 bg-white shadow-[0_18px_50px_rgba(28,28,28,0.2)]">
          {items.map((it) => (
            <li key={it.key} role="option" aria-selected={false}>
              <button
                type="button"
                // mousedown keeps focus in the input so the list does not close before the click registers
                onMouseDown={(e) => { e.preventDefault(); onPick(it.restaurantId); }}
                className="flex w-full min-h-[52px] items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-brand-soft"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-black/[0.04] text-lg" aria-hidden="true">{it.kind === 'restaurant' ? '🏪' : '🍽️'}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-bold"><span className="truncate">{it.label}</span>{it.veg !== undefined && <span className={`inline-block h-3 w-3 shrink-0 rounded-sm border-2 ${it.veg ? 'border-green-600' : 'border-red-600'}`} aria-label={it.veg ? 'Veg' : 'Non-veg'} />}</span>
                  <span className="block truncate text-sm text-ink-muted">{it.sub}</span>
                </span>
                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-black ${it.rating >= 4.4 ? 'bg-ok text-white' : 'bg-black/[0.06] text-ink'}`} aria-label={`Rated ${it.rating.toFixed(1)}`}>★ {it.rating.toFixed(1)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
