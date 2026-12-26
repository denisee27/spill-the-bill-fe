import { Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ArrowUp, ArrowUpRight, Asterisk, BadgePercent, Bell, Heart, Home, LogOut, MessageSquareMore, Package, Plus, Recycle, Search, Settings, ShieldCheck,
  ShoppingBag, Store, Tag, Truck, User, Wallet, X, LifeBuoy, Zap, PauseCircle,
} from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useAuthModal } from '../providers/AuthModalProvider';
import { useLiveCounts } from '../../shared/hooks/useLiveCounts';
import { useDebounce } from '../../shared/hooks/useDebounce';
import { productApi } from '../../shared/api';
import { Avatar, Button, PageSkeleton } from '../../shared/ui';
import { formatRupiah, mediaUrl } from '../../shared/lib/format';
import { ConfirmModal } from '../../shared/components/ConfirmModal';
import { TermsUpdateModal } from '../../features/legal/TermsUpdateModal';

function Badge({ n }) {
  if (!n) return null;
  return <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full border-2 border-white bg-brand-600 px-1 text-center text-[10px] font-bold leading-[14px] text-white">{n > 99 ? '99+' : n}</span>;
}

function SearchBox({ autoFocus, onDone }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [q, setQ] = useState(() => new URLSearchParams(location.search).get('q') ?? '');
  const [open, setOpen] = useState(false);
  const debounced = useDebounce(q, 250);
  const boxRef = useRef(null);
  const { data: suggestions = [] } = useQuery({ queryKey: ['suggest', debounced], queryFn: () => productApi.suggestions(debounced), enabled: debounced.trim().length >= 2, staleTime: 60_000 });

  useEffect(() => {
    const close = (e) => boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e) => {
    e.preventDefault();
    setOpen(false);
    navigate(q.trim() ? `/browse?q=${encodeURIComponent(q.trim())}` : '/browse');
    onDone?.();
  };

  return (
    <form noValidate ref={boxRef} onSubmit={submit} className="relative w-full" role="search">
      <Search size={18} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-dark-400" />
      <input
        autoFocus={autoFocus}
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        type="search"
        name="q"
        autoComplete="off"
        enterKeyHint="search"
        placeholder="Search for items, brands or styles"
        className="w-full rounded-full border-2 border-dark-100 bg-dark-50 py-2.5 pl-11 pr-4 [&::-webkit-search-cancel-button]:hidden text-sm font-medium placeholder:text-dark-400 focus:border-ink focus:bg-white focus:outline-none"
        aria-label="Search"
      />
      {open && suggestions.length > 0 && debounced.trim().length >= 2 && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-3xl border-2 border-ink bg-white shadow-pop">
          {suggestions.map((s) => (
            <Link key={s.id} to={`/p/${s.slug}`} onClick={() => { setOpen(false); onDone?.(); }} className="flex items-center gap-3 px-4 py-2.5 hover:bg-dark-50">
              {s.image ? <img src={mediaUrl(s.image)} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <span className="h-10 w-10 rounded-xl bg-dark-100" />}
              <span className="min-w-0 flex-1 truncate text-sm font-semibold">{s.name}</span>
              <span className="text-sm font-bold">{formatRupiah(s.price)}</span>
            </Link>
          ))}
          <button type="submit" className="w-full border-t-2 border-dark-100 px-4 py-2.5 text-left text-sm font-semibold text-dark-600 hover:bg-dark-50">
            See all results for “{q.trim()}”
          </button>
        </div>
      )}
    </form>
  );
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const items = [
    { to: `/u/${user.username}`, icon: User, label: 'My profile' },
    { to: '/sell', icon: Store, label: 'My shop' },
    { to: '/sales', icon: Package, label: 'Sales' },
    { to: '/orders', icon: ShoppingBag, label: 'Purchases' },
    { to: '/offers', icon: Tag, label: 'Negotiations' },
    { to: '/cases', icon: LifeBuoy, label: 'Refunds & cancellations' },
    { to: '/wallet', icon: Wallet, label: 'Wallet' },
    { to: '/favorites', icon: Heart, label: 'Favourites' },
    ...(user.isSeller || user.isSuspended ? [{ to: '/account/standing', icon: ShieldCheck, label: 'Account status' }] : []),
    { to: '/settings', icon: Settings, label: 'Settings' },
  ];
  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center rounded-full" aria-label="Account menu" aria-expanded={open}>
        <Avatar user={user} size={36} />
      </button>
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-3xl border-2 border-ink bg-white py-2 shadow-pop animate-slide-down">
          <div className="px-4 pb-2 pt-1">
            <p className="truncate text-sm font-bold">{user.name}</p>
            <p className="truncate text-xs text-dark-500">@{user.username}</p>
          </div>
          <div className="my-1 border-t-2 border-dark-100" />
          {items.map(({ to, icon: Icon, label }) => (
            <Link key={to} to={to} className="flex items-center gap-3 px-4 py-2 text-sm font-medium hover:bg-dark-50">
              <Icon size={17} /> {label}
            </Link>
          ))}
          <div className="my-1 border-t-2 border-dark-100" />
          <button type="button" onClick={onLogout} className="flex w-full items-center gap-3 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50">
            <LogOut size={17} /> Log out
          </button>
        </div>
      )}
    </div>
  );
}

function Navbar() {
  const { user, logout } = useAuth();
  const { openAuth, requireAuth } = useAuthModal();
  const { cartCount, unreadCount } = useLiveCounts();
  const navigate = useNavigate();
  const [mobileSearch, setMobileSearch] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const sell = () => {
    if (requireAuth(() => navigate('/sell/new'))) navigate('/sell/new');
  };

  return (
    <header className="vt-header sticky top-0 z-40 border-b-2 border-dark-100 bg-white/95 backdrop-blur no-print">
      <div className="page flex h-16 items-center gap-3">
        <Link to="/" className="flex flex-shrink-0 items-center gap-2" aria-label="Spill the Bill home">
          <img src="/logo-mark.webp" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
          <span className="hidden font-display text-xl font-extrabold tracking-tight sm:block">
            spill<span className="text-brand-600">the</span>bill
          </span>
        </Link>
        <div className="hidden flex-1 md:block md:max-w-xl md:px-4">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100 md:hidden" aria-label="Search" onClick={() => setMobileSearch(true)}>
            <Search size={20} />
          </button>
          {user ? (
            <>
              <NavLink to="/offers" className="relative hidden h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100 sm:inline-flex" aria-label="Negotiations" title="Negotiations">
                <MessageSquareMore size={20} />
              </NavLink>
              <NavLink to="/notifications" className="relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100" aria-label={`Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}`} title="Notifications">
                <Bell size={20} />
                <Badge n={unreadCount} />
              </NavLink>
              <NavLink to="/cart" className="relative inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100" aria-label={`Bag${cartCount ? ` (${cartCount})` : ''}`} title="Bag">
                <ShoppingBag size={20} />
                <Badge n={cartCount} />
              </NavLink>
              <Button variant="primary" size="sm" className="ml-1 hidden sm:inline-flex" onClick={sell}>
                <Plus size={15} /> Sell
              </Button>
              <div className="ml-1">
                <UserMenu user={user} onLogout={() => setConfirmLogout(true)} />
              </div>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => openAuth('login')}>Log in</Button>
              <Button variant="primary" size="sm" onClick={() => openAuth('register')}>Sign up</Button>
            </>
          )}
        </div>
      </div>
      {mobileSearch && (
        <div className="fixed inset-0 z-50 bg-white p-4 md:hidden">
          <div className="flex items-center gap-2">
            <SearchBox autoFocus onDone={() => setMobileSearch(false)} />
            <button type="button" aria-label="Close search" className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100" onClick={() => setMobileSearch(false)}>
              <X size={20} />
            </button>
          </div>
        </div>
      )}
      <ConfirmModal
        isOpen={confirmLogout}
        variant="warning"
        title="Log out?"
        message="You can log back in any time."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={async () => { setConfirmLogout(false); await logout(); navigate('/'); }}
      />
    </header>
  );
}

function MobileTabBar() {
  const { user } = useAuth();
  const { requireAuth } = useAuthModal();
  const navigate = useNavigate();
  const go = (to) => (e) => {
    if (!user) {
      e.preventDefault();
      requireAuth(() => navigate(to));
    }
  };
  const tab = ({ isActive }) => clsx('flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold', isActive ? 'text-ink' : 'text-dark-400');
  return (
    <nav className="vt-tabbar fixed bottom-0 left-0 right-0 z-40 flex border-t-2 border-dark-100 bg-white pb-safe sm:hidden no-print" aria-label="Main">
      <NavLink to="/" end className={tab}><Home size={21} /> Home</NavLink>
      <NavLink to="/browse" className={tab}><Search size={21} /> Browse</NavLink>
      <NavLink to="/sell/new" onClick={go('/sell/new')} aria-label="List an item" className="flex flex-1 flex-col items-center justify-center">
        <span className="-mt-5 flex h-12 w-12 items-center justify-center rounded-full border-2 border-ink bg-lime shadow-pop-sm"><Plus size={22} /></span>
      </NavLink>
      <NavLink to="/offers" onClick={go('/offers')} className={tab}><Tag size={21} /> Nego</NavLink>
      <NavLink to={user ? `/u/${user.username}` : '/settings'} onClick={go('/settings')} className={tab}><User size={21} /> Me</NavLink>
    </nav>
  );
}

const MARQUEE = ['preloved > brand new', 'one of a kind, every time', 'pay with QRIS in seconds', 'money held till it lands', 'negotiate like a pro', 'your closet = side hustle', 'no scams, just steals'];

const FOOTER_LINKS = [
  { title: 'Shop', icon: ShoppingBag, links: [['Browse everything', '/browse'], ['Fresh drops', '/browse?sort=newest'], ['Free shipping', '/browse?freeShipping=true'], ['Negotiable', '/browse?negotiable=true'], ['Favorites', '/favorites']] },
  { title: 'Sell', icon: Store, links: [['List an item', '/sell/new'], ['My shop', '/sell'], ['Sales', '/sales'], ['Wallet & withdrawals', '/wallet']] },
  { title: 'Help', icon: LifeBuoy, links: [['My orders', '/orders'], ['Negotiations', '/offers'], ['Refunds & cancellations', '/cases'], ['Settings', '/settings'], ['Terms & Conditions', '/terms'], ['Privacy Policy', '/privacy']] },
];

const PERKS = [
  [ShieldCheck, 'Money held till it lands', 'bg-lime'],
  [Truck, 'Ships in 3 days or refund', 'bg-bubble'],
  [Zap, 'QRIS in seconds', 'bg-sky2'],
  [Recycle, 'Preloved > brand new', 'bg-sun'],
];

function Marquee() {
  const row = (hidden) => (
    <div className="flex flex-shrink-0 items-center" aria-hidden={hidden || undefined}>
      {MARQUEE.map((t) => (
        <span key={t} className="flex items-center whitespace-nowrap px-5 font-display text-lg font-extrabold uppercase tracking-tight sm:text-xl">
          {t}
          <Asterisk aria-hidden size={26} strokeWidth={3} className="ml-10" />
        </span>
      ))}
    </div>
  );
  return (
    <div className="relative z-10 -mb-5 overflow-hidden py-3">
      <div className="-mx-4 -rotate-[1.5deg] border-y-2 border-ink bg-lime py-3 shadow-pop">
        <div className="flex w-max animate-marquee hover:[animation-play-state:paused]">
          {row(false)}
          {row(true)}
        </div>
      </div>
    </div>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-20 no-print">
      <Marquee />
      <div className="relative overflow-hidden bg-ink pb-24 pt-16 text-white sm:pb-8">
        {/* soft colour blobs */}
        <div aria-hidden className="pointer-events-none absolute -left-24 top-10 h-72 w-72 rounded-full bg-bubble opacity-20 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-20 top-1/3 h-80 w-80 rounded-full bg-lilac opacity-20 blur-3xl" />

        <div className="page relative">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-14">
            <section className="relative rounded-3xl border-2 border-white bg-bubble p-6 text-ink shadow-[6px_6px_0_0_#c6f432] sm:p-8">
              <span className="absolute -top-4 right-6 inline-flex rotate-6 items-center gap-1 rounded-full border-2 border-ink bg-sun px-3 py-1 text-xs font-extrabold uppercase shadow-pop-sm">
                <BadgePercent size={14} strokeWidth={2.5} /> zero listing fees
              </span>
              <p className="text-xs font-extrabold uppercase tracking-widest text-ink/70">your closet, your rules</p>
              <h2 className="mt-2 font-display text-3xl font-extrabold leading-[1.05] sm:text-4xl">
                Your closet is lowkey a goldmine.
              </h2>
              <p className="mt-3 max-w-md text-sm font-medium text-ink/80">
                Snap it, list it, get paid. Buyers pay with QRIS and we hold the money until they get the item, so nobody gets scammed.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <Link to="/sell/new" className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-ink px-5 py-2.5 text-sm font-bold text-white transition-transform hover:-translate-y-0.5">
                  <Plus size={16} /> Start selling
                </Link>
                <Link to="/browse?sort=newest" className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-white px-5 py-2.5 text-sm font-bold shadow-pop-sm transition-transform hover:-translate-y-0.5">
                  Shop fresh drops <ArrowUpRight size={16} />
                </Link>
              </div>
            </section>

            <nav className="grid grid-cols-2 gap-8 sm:grid-cols-3" aria-label="Footer">
              {FOOTER_LINKS.map((col) => (
                <div key={col.title}>
                  <p className="mb-3 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-widest text-lime">
                    <col.icon aria-hidden size={14} strokeWidth={2.5} />{col.title}
                  </p>
                  <ul className="space-y-2 text-sm font-medium">
                    {col.links.map(([label, to]) => (
                      <li key={to}>
                        <Link to={to} className="group inline-flex items-center gap-1 text-white/70 transition-colors hover:text-white">
                          <span className="bg-gradient-to-r from-lime to-lime bg-[length:0%_2px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size] duration-300 group-hover:bg-[length:100%_2px]">{label}</span>
                          <ArrowUpRight size={13} className="-translate-x-1 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </div>

          <ul className="mt-12 flex flex-wrap gap-3" aria-label="Why shop here">
            {PERKS.map(([PerkIcon, label, bg], i) => (
              <li
                key={label}
                className={clsx(
                  'inline-flex items-center gap-1.5 rounded-full border-2 border-white px-4 py-1.5 text-xs font-extrabold text-ink transition-transform hover:rotate-0 hover:scale-105',
                  bg,
                  i % 2 ? 'rotate-2' : '-rotate-2',
                )}
              >
                <PerkIcon aria-hidden size={14} strokeWidth={2.5} />{label}
              </li>
            ))}
          </ul>

          <p
            aria-hidden
            className="mt-10 select-none whitespace-nowrap font-display font-extrabold leading-[0.85] tracking-tighter"
            style={{ fontSize: 'clamp(3.2rem, 15.5vw, 12.5rem)' }}
          >
            spill<span className="text-bubble">the</span>
            <span className="text-transparent" style={{ WebkitTextStroke: '2px #c6f432' }}>bill</span>
          </p>

          <div className="mt-6 flex flex-col gap-4 border-t border-white/15 pt-5 text-xs text-white/50 sm:flex-row sm:items-center sm:justify-between">
            <p>© {year} Spill the Bill</p>
            <div className="flex items-center gap-4">
              <p>Payments by Midtrans (QRIS) · All times in WIB</p>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lime text-ink shadow-[3px_3px_0_0_#ffffff] transition-transform hover:-translate-y-1"
                aria-label="Back to top"
              >
                <ArrowUp size={18} strokeWidth={2.5} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}

/** Shown on every page while the account is restricted (suspended). */
function HoldBanner() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (!user?.isSuspended || pathname === '/account/standing') return null;
  return (
    <div role="status" className="border-b-2 border-ink bg-red-50">
      <div className="page flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 text-sm">
        <PauseCircle size={18} className="flex-shrink-0 text-red-600" />
        <p className="min-w-0 flex-1 font-semibold text-red-900">
          Your account is restricted. You can still ship paid orders; selling, buying and withdrawals are paused.
        </p>
        <Link to="/account/standing" className="rounded-full border-2 border-ink bg-white px-3 py-1 text-xs font-bold hover:bg-dark-50">Request reactivation</Link>
      </div>
    </div>
  );
}

/** Shell for every user-facing page. */
// Scroll position per history entry, so Back returns to the same spot in a list.
const scrollByKey = new Map();
if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

function useScrollMemory() {
  const { key, pathname } = useLocation();
  const navType = useNavigationType();
  // Remember where this entry is scrolled to.
  useEffect(() => {
    let frame = 0;
    const save = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(() => scrollByKey.set(key, window.scrollY)); };
    window.addEventListener('scroll', save, { passive: true });
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', save); };
  }, [key]);
  // New page: top (query-only changes such as filters keep their place). Back/forward: where it was
  // (cached lists render at once; retry briefly while content grows).
  // Layout effect: the new page is scrolled into place before it is painted (and before a view transition captures it).
  const lastPath = useRef(pathname);
  useLayoutEffect(() => {
    const pathChanged = lastPath.current !== pathname;
    lastPath.current = pathname;
    const saved = navType === 'POP' ? scrollByKey.get(key) : undefined;
    if (saved == null) { if (pathChanged) window.scrollTo({ top: 0 }); return undefined; }
    // Right away (also works while a view transition holds rendering), then a few retries
    // with setTimeout — not rAF, which is paused during a transition.
    let tries = 0;
    let timer = 0;
    const restore = () => {
      window.scrollTo({ top: saved });
      if (Math.abs(window.scrollY - saved) > 2 && (tries += 1) < 20) timer = setTimeout(restore, 30);
    };
    restore();
    return () => clearTimeout(timer);
  }, [key, pathname, navType]);
}

export function AppLayout() {
  useScrollMemory();
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <HoldBanner />
      <main className="flex-1 pb-24 pt-6 sm:pb-10">
        {/* A full screen tall while the page's code loads, so the footer doesn't flash into view and jump. */}
        <Suspense fallback={<div className="min-h-[100svh]"><PageSkeleton /></div>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileTabBar />
      <TermsUpdateModal />
    </div>
  );
}

export default AppLayout;
