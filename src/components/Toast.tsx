// Short confirmations that appear at the bottom of the screen and clear themselves.
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

type Tone = 'ok' | 'info' | 'error';
type ToastItem = { id: number; message: string; tone: Tone };
type Push = (message: string, tone?: Tone) => void;

const ToastContext = createContext<Push>(() => {});
const MAX = 3;
const LIFETIME_MS = 3500;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const push = useCallback<Push>((message, tone = 'ok') => {
    const id = nextId.current++;
    setItems((list) => [...list.slice(-(MAX - 1)), { id, message, tone }]);
    window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), LIFETIME_MS);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-40 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite" role="status">
        {items.map((t) => (
          <div
            key={t.id}
            className={`toast-in pointer-events-auto flex max-w-md items-center gap-2.5 rounded-full py-2.5 pl-3 pr-5 text-sm font-extrabold text-white shadow-[0_14px_36px_rgba(28,28,28,0.3)] ring-1 ring-white/20 ${t.tone === 'error' ? 'bg-late' : t.tone === 'info' ? 'bg-ink' : 'bg-gradient-to-r from-[#1E8E3E] to-[#2FB457]'}`}
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/25 text-xs" aria-hidden="true">{t.tone === 'error' ? '!' : t.tone === 'info' ? 'i' : '✓'}</span>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): Push {
  return useContext(ToastContext);
}
