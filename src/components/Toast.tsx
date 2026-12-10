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
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite" role="status">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto max-w-md rounded-xl px-4 py-3 text-sm font-bold text-white shadow-card ${t.tone === 'error' ? 'bg-late' : t.tone === 'info' ? 'bg-ink' : 'bg-ok'}`}
          >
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
