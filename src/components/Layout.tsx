import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ASSISTANT_NAME, GOALS_NAME, MAP_NAME, TIFFIN_NAME } from '../lib/brand';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useStore, cartCount } from '../store';
import { CAMPUSES, getCampus } from '../data/repository';
import { AssistantWidget } from './AssistantWidget';
import SaathBeacon from './SaathBeacon';

export function Wordmark() {
  return (
    <Link to="/" className="flex shrink-0 items-baseline gap-1.5 rounded-lg" aria-label="Swiggy Campus home">
      <span className="font-display text-[1.7rem] font-black leading-none tracking-tight text-brand">Swiggy</span>
      <span className="rounded-md bg-ink px-1.5 py-0.5 font-display text-lg font-extrabold leading-none tracking-wide text-white">Campus</span>
    </Link>
  );
}

/** Where we deliver. Sits on the right, and doubles as the campus switcher. */
function CampusChip({ className = '' }: { className?: string }) {
  const campusId = useStore((s) => s.campusId);
  const setCampus = useStore((s) => s.setCampus);
  const campus = getCampus(campusId) ?? CAMPUSES[0];
  return (
    <label className={`relative inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-black/10 bg-white px-3 text-left shadow-sm hover:border-brand ${className}`}>
      <span aria-hidden="true" className="text-lg">📍</span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-muted">Delivering to</span>
        <span className="block truncate text-sm font-extrabold">{campus.name} <span className="hidden font-bold text-ink-muted sm:inline">· {campus.deliveryPoint}</span> <span aria-hidden="true" className="text-xs">▾</span></span>
      </span>
      <select aria-label="Change campus" value={campus.id} onChange={(e) => setCampus(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {CAMPUSES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}

const tabs = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/discover', label: 'Discover', icon: '🔍' },
  { to: '/group', label: 'Group', icon: '👥' },
  { to: '/track', label: 'Track', icon: '🛵' },
  { to: '/assistant', label: ASSISTANT_NAME, icon: '✨' },
];

const mainLinks = [
  { to: '/', label: 'Home' },
  { to: '/discover', label: 'Discover' },
  { to: '/group', label: 'Group order' },
  { to: '/snap', label: '📸 Snap & Eat' },
  { to: '/map', label: `🗺️ ${MAP_NAME}` },
  { to: '/aura', label: `🏆 ${GOALS_NAME}` },
  { to: '/tiffin', label: `🍱 ${TIFFIN_NAME}` },
  { to: '/orders', label: 'Orders' },
];
const moreLinks = [
  { to: '/wrapped', label: '✨ Swaad Wrap' },
  { to: '/help', label: 'Help' },
  { to: '/price-check', label: 'Price check' },
  { to: '/dineout', label: 'Dineout' },
  { to: '/occasions', label: 'Occasions' },
  { to: '/campus-pass', label: 'Campus Pass' },
  { to: '/profile', label: 'Profile' },
  { to: '/pilot', label: 'Pilot' },
  { to: '/validate', label: 'Validate' },
  { to: '/insights', label: 'Insights' },
];

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `relative whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold transition-colors ${isActive ? 'text-brand-dark' : 'text-ink-muted hover:bg-black/5 hover:text-ink'}`;

/** A top-bar link whose highlight pill slides to the active page. */
function TopLink({ to, label }: { to: string; label: string }) {
  return (
    <NavLink to={to} end={to === '/'} className={linkCls}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-brand-soft shadow-[inset_0_0_0_1px_rgba(252,128,25,0.25)]" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
          <span className="relative">{label}</span>
        </>
      )}
    </NavLink>
  );
}

/** Less-used pages live under "More" so the top bar stays short. */
function MoreMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown); document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const active = moreLinks.some((m) => pathname.startsWith(m.to));
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-expanded={open} aria-haspopup="true" onClick={() => setOpen(!open)}
        className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold ${active ? 'bg-brand-soft text-brand-dark' : 'text-ink-muted hover:bg-black/5 hover:text-ink'}`}>More ▾</button>
      {open && (
        <ul className="absolute right-0 top-full z-40 mt-2 w-48 rounded-2xl border border-black/10 bg-white p-2 shadow-xl">
          {moreLinks.map((n) => (
            <li key={n.to}><NavLink to={n.to} className={({ isActive }) => `block rounded-xl px-3 py-2 text-sm font-bold ${isActive ? 'bg-brand-soft text-brand-dark' : 'hover:bg-black/5'}`}>{n.label}</NavLink></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const count = useStore((s) => cartCount(s.cart));
  const location = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname]);
  const reduce = useReducedMotion();

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="glass sticky top-0 z-30 border-b border-black/5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
          <Wordmark />
          <div className="ml-auto flex items-center gap-2">
            <CampusChip className="hidden sm:inline-flex" />
            <Link to="/cart" className="btn-primary relative inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 font-bold text-white transition" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
              Cart
              <span className="rounded-full bg-white px-2 text-xs font-extrabold text-brand-dark tabular-nums">{count}</span>
            </Link>
          </div>
        </div>
        <div className="mx-auto max-w-7xl px-4 pb-2 sm:hidden"><CampusChip className="w-full" /></div>
        <nav className="mx-auto flex max-w-7xl items-center gap-1 px-4 pb-3" aria-label="Main">
          <div className="flex min-w-0 gap-1 overflow-x-auto">
            {mainLinks.map((n) => <TopLink key={n.to} to={n.to} label={n.label} />)}
          </div>
          <MoreMenu />
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pb-28 pt-6 md:pb-12">
        <motion.div key={location.pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
          {children}
        </motion.div>
      </main>

      <footer className="mx-auto hidden w-full max-w-7xl px-4 pb-10 text-xs text-ink-muted md:block">
        Built for Swiggy Food for Thought 2.0. Restaurants, prices, ratings and campus names are illustrative. Not affiliated with any restaurant or rival app. <Link to="/photo-credits" className="font-bold underline">Photo credits</Link>
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-5 pb-[env(safe-area-inset-bottom,0px)]">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center text-[11px] font-bold ${isActive ? 'text-brand-dark' : 'text-ink-muted'}`}>
              <span className="text-lg leading-none" aria-hidden="true">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <SaathBeacon />
      <AssistantWidget />
    </div>
  );
}
