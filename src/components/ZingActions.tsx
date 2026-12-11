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
    <nav aria-label="More ways to get help" className="grid grid-cols-3 gap-2 border-b border-black/5 bg-brand-soft/60 p-2">
      {ACTIONS.map((a) => (
        <Link key={a.to} to={a.to} onClick={onGo} title={a.hint}
          className="flex min-h-[52px] flex-col items-center justify-center rounded-xl bg-white px-1 py-1.5 text-center text-[11px] font-extrabold leading-tight text-brand-dark shadow-sm hover:ring-2 hover:ring-brand">
          <span className="text-base" aria-hidden="true">{a.icon}</span>{a.label}
        </Link>
      ))}
    </nav>
  );
}
