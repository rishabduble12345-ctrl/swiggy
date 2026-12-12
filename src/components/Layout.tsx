import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ASSISTANT_NAME, CHARTS_NAME, GATE_NAME, GOALS_NAME, MAP_NAME, TIFFIN_NAME } from '../lib/brand';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useStore, cartCount } from '../store';
import { CAMPUSES, getCampus, listRestaurantsFor } from '../data/repository';
import { buildSearchItems } from '../lib/searchItems';
import { dueAt } from '../lib/tracking';
import { SearchBox } from './SearchBox';
import { AssistantWidget } from './AssistantWidget';
import { VoiceMode } from './VoiceMode';
import { markGesture } from '../lib/voice/session';
import { VOICE_NAME } from '../lib/brand';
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
    <label className={`relative inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-black/10 bg-white/90 px-4 text-left shadow-sm transition hover:border-brand hover:shadow-md ${className}`}>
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
  { to: '/', label: 'Home', icon: '🏠' },
  { to: '/discover', label: 'Discover', icon: '🔍' },
  { to: '/charts', label: CHARTS_NAME, icon: '📊' },
  { to: '/gate-run', label: GATE_NAME, icon: '🚪', badge: 'Save' },
  { to: '/snap', label: 'Snap & Eat', icon: '📸' },
  { to: '/map', label: MAP_NAME, icon: '🗺️' },
  { to: '/aura', label: GOALS_NAME, icon: '🏆' },
  { to: '/tiffin', label: TIFFIN_NAME, icon: '🍱' },
  { to: '/group', label: 'Group order', icon: '👥' },
];
const moreLinks = [
  { to: '/orders', label: '🧾 Orders' },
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

/** A top-bar link whose highlight pill slides to the active page. */
function TopLink({ to, label, icon, badge }: { to: string; label: string; icon: string; badge?: string }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  // Keep the active tab in view when the strip scrolls sideways (phones).
  useEffect(() => {
    const el = ref.current;
    if (el && el.getAttribute('aria-current') === 'page') el.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [pathname]);
  return (
    <NavLink ref={ref} to={to} end={to === '/'} className={({ isActive }) => `nav-link group relative flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-extrabold transition-[color,background-color,transform] duration-200 active:scale-95 ${isActive ? 'text-white' : 'text-ink/70 hover:bg-white hover:text-ink hover:shadow-sm'}`}>
      {({ isActive }) => (
        <>
          {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-gradient-to-r from-[#FF9A3D] to-[#EE6A0C] shadow-[0_6px_18px_rgba(252,128,25,0.45)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
          <span className={`relative text-base transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-125 group-hover:-rotate-6 ${isActive ? 'nav-pop' : ''}`} aria-hidden="true">{icon}</span>
          <span className="relative">{label}</span>
          {badge && !isActive && <span className="relative -ml-0.5 rounded-full bg-orange-500 px-1.5 py-px text-[9px] font-black uppercase leading-4 text-white">{badge}</span>}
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
        className={`whitespace-nowrap rounded-full px-3 py-2 text-[13px] font-extrabold transition-[color,background-color,transform] duration-200 active:scale-95 ${active ? 'bg-brand-soft text-brand-dark' : 'text-ink/70 hover:bg-white hover:text-ink hover:shadow-sm'}`}>More <span className={`inline-block transition-transform duration-200 ${open ? 'rotate-180' : ''}`}>▾</span></button>
      <AnimatePresence>
        {open && (
          <motion.ul initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            style={{ transformOrigin: 'top right' }} className="absolute right-0 top-full z-40 mt-2 w-52 rounded-2xl border border-black/10 bg-white p-2 shadow-xl">
            {moreLinks.map((n, i) => (
              <motion.li key={n.to} initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.02 * i }}>
                <NavLink to={n.to} className={({ isActive }) => `block rounded-xl px-3 py-2 text-sm font-bold transition active:scale-[0.98] ${isActive ? 'bg-brand-soft text-brand-dark' : 'hover:translate-x-0.5 hover:bg-brand-soft/60'}`}>{n.label}</NavLink>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Header search: type here on any page, pick a suggestion, or press Enter to see all matches in Discover. */
function HeaderSearch({ mobile = false }: { mobile?: boolean }) {
  const [q, setQ] = useState('');
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const campusId = useStore((s) => s.campusId);
  const scope = useMemo(() => listRestaurantsFor(campusId), [campusId]);
  const items = useMemo(() => buildSearchItems(scope, q), [scope, q]);
  useEffect(() => { if (pathname === '/discover') setQ(''); }, [pathname]);
  return (
    <div className={mobile ? 'w-full' : 'mx-auto hidden w-full max-w-md md:block'}>
      <SearchBox compact hotkey={!mobile && pathname !== '/discover'} value={q} onChange={setQ} items={items}
        onPick={(id) => { setQ(''); navigate(`/restaurant/${id}`); }}
        onSubmit={() => { const t = q.trim(); setQ(''); navigate(`/discover?q=${encodeURIComponent(t)}`); }} />
    </div>
  );
}

/** The cart button. It gives a small bump whenever the count changes. */
function CartButton({ count, compact = false }: { count: number; compact?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <Link to="/cart" className={`btn-primary relative inline-flex items-center gap-2 rounded-full font-extrabold text-white transition ${compact ? 'min-h-[40px] px-4 text-sm' : 'min-h-[44px] px-5'}`} aria-label={`Cart, ${count} ${count === 1 ? 'item' : 'items'}`}>
      <span aria-hidden="true">🛒</span> Cart
      <motion.span key={count} initial={reduce ? false : { scale: 1.6 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }} className="rounded-full bg-white px-2 text-xs font-extrabold text-brand-dark tabular-nums">{count}</motion.span>
    </Link>
  );
}

/** Switches the whole page to voice only mode: a talking assistant with big photo cards, no clutter. */
function VoiceToggle({ className = '' }: { className?: string }) {
  const on = useStore((s) => s.voiceOnly);
  const setVoice = useStore((s) => s.setVoice);
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={`${VOICE_NAME}: voice only mode`} onClick={() => { markGesture(); setVoice({ voiceOnly: !on }); }}
      className={`group inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-2 px-3 text-sm font-extrabold transition active:scale-95 ${on ? 'border-violet-600 bg-violet-600 text-white' : 'border-violet-200 bg-violet-50 text-violet-700 hover:border-violet-400'} ${className}`}>
      <span aria-hidden="true">🎙️</span><span>Voice only</span>
      <span className={`relative h-5 w-9 rounded-full transition ${on ? 'bg-white/40' : 'bg-violet-200'}`} aria-hidden="true"><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>
    </button>
  );
}

export default function Layout({ children }: { children: ReactNode }) {
  const count = useStore((s) => cartCount(s.cart));
  const location = useLocation();
  useEffect(() => { window.scrollTo({ top: 0 }); }, [location.pathname]);
  const reduce = useReducedMotion();
  // No live courier feed here, so an order is marked arrived once its live estimate is reached, even if Track is not open.
  const setArrival = useStore((st) => st.setArrival);
  useEffect(() => {
    const tick = () => { const n = Date.now(); for (const o of useStore.getState().orders) if (o.arrivedAt === null) { const due = dueAt(o, n).due; if (n >= due) setArrival(o.id, due); } };
    tick(); const t = setInterval(tick, 20000); return () => clearInterval(t);
  }, [setArrival]);
  const voiceOnly = useStore((s) => s.voiceOnly);
  if (voiceOnly) return <VoiceMode />;
  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">Skip to content</a>
      {/* The header never changes size or style while you scroll, so nothing in it can flicker. */}
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-4">
        <div className="mx-auto max-w-7xl rounded-[1.75rem] border border-black/5 bg-white shadow-[0_10px_30px_rgba(28,28,28,0.12)]">
          <div>
            <div>
              <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <Wordmark />
                <HeaderSearch />

                <div className="ml-auto flex items-center gap-2 md:ml-0">
                  <VoiceToggle className="hidden sm:inline-flex" />
                  <CampusChip className="hidden sm:inline-flex" />
                  <CartButton count={count} />
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-2 px-4 pb-2 md:hidden">
            <HeaderSearch mobile />
            <div className="flex gap-2 sm:hidden"><VoiceToggle /><CampusChip className="min-w-0 flex-1" /></div>
          </div>
          <nav className="flex items-center gap-1 px-2 pb-2 sm:px-3 md:pt-1" aria-label="Main">
            <div className="flex min-w-0 flex-1 items-center rounded-full bg-black/[0.04] p-1 md:justify-center">
              <div className="-my-2 flex min-w-0 gap-0.5 overflow-x-auto px-1 py-2 [scrollbar-width:none]">
                {mainLinks.map((n) => <TopLink key={n.to} {...n} />)}
              </div>
              <MoreMenu />
            </div>
          </nav>
        </div>
      </header>

      {!reduce && <motion.div key={`bar-${location.pathname}`} aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] origin-left bg-gradient-to-r from-brand via-amber-300 to-brand" initial={{ scaleX: 0, opacity: 1 }} animate={{ scaleX: 1, opacity: 0 }} transition={{ scaleX: { duration: 0.45, ease: 'easeOut' }, opacity: { duration: 0.35, delay: 0.4 } }} />}

      <main id="main" className="mx-auto w-full max-w-7xl min-w-0 flex-1 px-4 pb-32 pt-6 md:pb-12">
        <motion.div key={location.pathname} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25, ease: 'easeOut' }}>
          {children}
        </motion.div>
      </main>

      <footer className="mx-auto hidden w-full max-w-7xl px-4 pb-10 text-xs text-ink-muted md:block">
        Built for Swiggy Food for Thought 2.0. Restaurants, prices, ratings and campus names are illustrative. Not affiliated with any restaurant or rival app. <Link to="/photo-credits" className="font-bold underline">Photo credits</Link>
      </footer>

      <nav className="fixed inset-x-3 bottom-3 z-30 md:hidden" aria-label="Mobile">
        <div className="glass grid grid-cols-5 rounded-[1.75rem] border border-white/70 p-1.5 shadow-[0_12px_36px_rgba(28,28,28,0.2)] pb-[max(0.375rem,env(safe-area-inset-bottom,0px))]">
          {tabs.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `relative flex min-h-[52px] flex-col items-center justify-center rounded-2xl text-[11px] font-extrabold transition-colors ${isActive ? 'text-white' : 'text-ink-muted'}`}>
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="dock-pill" className="absolute inset-0 rounded-2xl bg-gradient-to-br from-[#FF9A3D] to-[#EE6A0C] shadow-[0_6px_16px_rgba(252,128,25,0.45)]" transition={{ type: 'spring', stiffness: 420, damping: 32 }} />}
                  <span className="relative text-lg leading-none" aria-hidden="true">{t.icon}</span>
                  <span className="relative">{t.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
      <SaathBeacon />
      <AssistantWidget />
    </div>
  );
}
