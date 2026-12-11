import { MAP_NAME } from '../lib/brand';
import { Link } from 'react-router-dom';

const ACTIONS = [
  { to: '/support', icon: '🎧', label: 'Talk to a person', hint: 'Real customer team' },
  { to: '/snap', icon: '📸', label: 'Snap & Eat', hint: 'Find food from a photo' },
  { to: '/map', icon: '🗺️', label: MAP_NAME, hint: 'What is hot near you' },
];

/** Things Zing can hand you to, shown inside the assistant so nothing crowds the top bar. */
export default function ZingActions({ onGo }: { onGo?: () => void }) {
  return (
    <nav aria-label="More ways to get help" className="grid grid-cols-3 gap-2 bg-gradient-to-b from-brand-soft to-white p-2.5">
      {ACTIONS.map((a) => (
        <Link key={a.to} to={a.to} onClick={onGo} title={a.hint}
          className="flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-2xl bg-white px-1 py-2 text-center text-[11px] font-extrabold leading-tight text-brand-dark shadow-[0_4px_14px_rgba(252,128,25,0.14)] transition hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgba(252,128,25,0.28)] active:scale-95">
          <span className="text-xl" aria-hidden="true">{a.icon}</span>{a.label}
        </Link>
      ))}
    </nav>
  );
}
