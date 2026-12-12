import qrcode from 'qrcode-generator';
import { useMemo } from 'react';
import type { Phase } from '../lib/drop';

/** A QR code drawn locally from the pickup code. Nothing leaves the device. */
export function PickupQr({ text, label }: { text: string; label: string }) {
  const svg = useMemo(() => { const q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); }, [text]);
  return <div role="img" aria-label={label} className="mx-auto h-44 w-44 rounded-2xl bg-white p-2 shadow-card [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />;
}

export const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
export const hms = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

const STEPS: { id: Phase; label: string; icon: string }[] = [
  { id: 'open', label: 'Add & pay', icon: '🛒' },
  { id: 'preparing', label: 'Kitchens cook', icon: '👩‍🍳' },
  { id: 'onway', label: 'Rider on the way', icon: '🛵' },
  { id: 'atgate', label: 'Collect at gate', icon: '🚪' },
];
/** Where the drop is right now, as a row of steps. */
export function DropStepper({ phase }: { phase: Phase }) {
  const at = phase === 'closed' ? 4 : STEPS.findIndex((s) => s.id === phase);
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Drop progress">
      {STEPS.map((s, i) => (
        <li key={s.id} aria-current={i === at ? 'step' : undefined} className={`rounded-2xl border p-2 text-center text-xs font-extrabold transition-colors sm:text-sm ${i < at ? 'border-ok/30 bg-green-50 text-ok' : i === at ? 'border-transparent bg-gradient-to-br from-[#FF9A3D] to-[#EE6A0C] text-white shadow-[0_6px_18px_rgba(252,128,25,0.4)]' : 'border-black/5 bg-white text-ink/50'}`}>
          <span className="block text-xl" aria-hidden="true">{i < at ? '✅' : s.icon}</span>{s.label}
        </li>
      ))}
    </ol>
  );
}
