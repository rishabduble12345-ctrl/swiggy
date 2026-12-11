import { useEffect, type ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useStore, cartCount } from '../store';
import { AssistantWidget } from './AssistantWidget';

export function Wordmark() {
  return (
    <Link to="/" className="flex items-baseline gap-2 rounded-lg" aria-label="Swiggy Campus home">
      <span className="font-display text-2xl font-black tracking-tight text-brand">Swiggy</span>
      <span className="font-display text-base font-extrabold text-ink">Campus</span>
    </Link>
  );
}

const tabs = [
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/discover', label: 'Discover', icon: '🔍' },
  { to: '/group', label: 'Group', icon: '👥' },
  { to: '/track', label: 'Track', icon: '🛵' },
  { to: '/assistant', label: 'Zing', icon: '✨' },
  { to: '/support', label: 'Human', icon: '🎧' },
];

const navLinks = [
  { to: '/', label: 'Home' },
  { to: '/discover', label: 'Discover' },
  { to: '/group', label: 'Group order' },
  { to: '/price-check', label: 'Price check' },
  { to: '/help', label: 'Help' },
  { to: '/support', label: '🎧 Talk to a person' },
  { to: '/pilot', label: 'Pilot' },
  { to: '/validate', label: 'Validate' },
  { to: '/insights', label: 'Insights' },
  { to: '/dineout', label: 'Dineout' },
  { to: '/occasions', label: 'Occasions' },
  { to: '/campus-pass', label: 'Campus Pass' },
  { to: '/orders', label: 'Orders' },
  { to: '/profile', label: 'Profile' },
];

export default function Layout({ children }: { children: ReactNode }) {
  const count = useStore((s) => cartCount(s.cart));
  const location = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname]);
  const reduce = useReducedMotion();

  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          <Wordmark />
          <span className="hidden text-sm text-ink-muted md:inline">Delivering to <b className="text-ink">Campus Gate 2</b></span>
          <div className="ml-auto flex items-center gap-2">
            <Link to="/cart" className="relative inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-4 font-bold text-white hover:bg-brand-dark" aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}>
              Cart
              <span className="rounded-full bg-white px-2 text-xs font-extrabold text-brand-dark tabular-nums">{count}</span>
            </Link>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-3" aria-label="Main">
          {navLinks.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => `whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-bold ${n.to === '/support' ? (isActive ? 'bg-brand text-white' : 'border border-brand text-brand-dark hover:bg-brand-soft') : isActive ? 'bg-brand-soft text-brand-dark' : 'text-ink-muted hover:bg-black/5 hover:text-ink'}`}>
              {n.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pb-28 pt-6 md:pb-12">
        <motion.div key={location.pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
          {children}
        </motion.div>
      </main>

      <footer className="mx-auto hidden w-full max-w-6xl px-4 pb-10 text-xs text-ink-muted md:block">
        Built for Swiggy Food for Thought 2.0. Restaurants, prices, ratings and campus names are illustrative. Not affiliated with any restaurant or rival app. <Link to="/photo-credits" className="font-bold underline">Photo credits</Link>
      </footer>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white md:hidden" aria-label="Mobile">
        <div className="grid grid-cols-6 pb-[env(safe-area-inset-bottom,0px)]">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `flex min-h-[56px] flex-col items-center justify-center text-[11px] font-bold ${isActive ? 'text-brand-dark' : 'text-ink-muted'}`}>
              <span className="text-lg leading-none" aria-hidden="true">{t.icon}</span>
              {t.label}
            </NavLink>
          ))}
        </div>
      </nav>
      <AssistantWidget />
    </div>
  );
}
