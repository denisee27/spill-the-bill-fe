import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import {
  LayoutDashboard, LifeBuoy, Banknote, Tags, Users, UserCheck, Package, Receipt, Settings, FolderTree, LogOut, Menu, X, Sparkles, Bell,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../auth/hooks/useAuth';
import { Avatar, AdminPageSkeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { useAdminQueues } from '../components/AdminKit';
import { notificationApi, ownerApi } from '../../../shared/api';
import { OwnerNav } from '../../owner/OwnerNav';

const NAV = [
  { to: '/admin', end: true, icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/admin/owner', icon: Sparkles, label: 'Owner Signature', badge: 'owner' },
  { to: '/admin/notifications', icon: Bell, label: 'Notifications', badge: 'unread' },
  { to: '/admin/cases', icon: LifeBuoy, label: 'Cases', badge: 'escalatedCases' },
  { to: '/admin/withdrawals', icon: Banknote, label: 'Withdrawals', badge: 'pendingWithdrawals' },
  { to: '/admin/listings', icon: Tags, label: 'Listings', badge: 'openReports' },
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/reactivations', icon: UserCheck, label: 'Reactivations', badge: 'pendingReactivations' },
  { to: '/admin/orders', icon: Package, label: 'Orders' },
  { to: '/admin/transactions', icon: Receipt, label: 'Transactions' },
  { to: '/admin/settings', icon: Settings, label: 'Settings' },
  { to: '/admin/categories', icon: FolderTree, label: 'Categories' },
];

function NavItems({ queues, onNavigate }) {
  return (
    <nav className="space-y-1" aria-label="Admin">
      {NAV.map(({ to, end, icon: Icon, label, badge }) => {
        const n = badge ? queues[badge] ?? 0 : 0;
        return (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) => clsx('flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors', isActive ? 'bg-ink text-white' : 'text-dark-700 hover:bg-dark-100')}
          >
            <Icon size={18} />
            <span className="flex-1">{label}</span>
            {n > 0 && <span className="min-w-[22px] rounded-full bg-brand-600 px-1.5 text-center text-[11px] font-bold leading-5 text-white">{n > 99 ? '99+' : n}</span>}
          </NavLink>
        );
      })}
    </nav>
  );
}

/** Superadmin shell: sidebar on desktop, drawer on mobile. */
// Warm every admin page chunk once the panel opens, so switching menus never waits on a download.
const ADMIN_PAGES = [
  () => import('./AdminDashboardPage'),
  () => import('./AdminCasesPage'),
  () => import('./AdminCasePage'),
  () => import('./AdminWithdrawalsPage'),
  () => import('./AdminListingsPage'),
  () => import('./AdminUsersPage'),
  () => import('./AdminUserPage'),
  () => import('./AdminReactivationsPage'),
  () => import('./AdminOrdersPage'),
  () => import('./AdminOrderPage'),
  () => import('./AdminTransactionsPage'),
  () => import('./AdminSettingsPage'),
  () => import('./AdminCategoriesPage'),
];
let prefetched = false;
const prefetchAdminPages = () => {
  if (prefetched) return;
  prefetched = true;
  const run = () => ADMIN_PAGES.forEach((load) => load().catch(() => { }));
  if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 1200);
};

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const adminQueues = useAdminQueues();
  // Owner Signature work waiting: orders to ship + offers to answer.
  const owner = useQuery({ queryKey: ['owner', 'summary'], queryFn: ownerApi.summary, staleTime: 60_000, refetchInterval: 120_000 });
  const unread = useQuery({ queryKey: ['unread-count'], queryFn: notificationApi.unreadCount, staleTime: 15_000, refetchInterval: 60_000 });
  const queues = { ...adminQueues, owner: (owner.data?.toShipCount ?? 0) + (owner.data?.offersWaiting ?? 0), unread: unread.data ?? 0 };
  useEffect(prefetchAdminPages, []);
  const [drawer, setDrawer] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => setDrawer(false), [pathname]);

  const brand = (
    <Link to="/admin" className="flex items-center gap-2">
      <img src="/logo-192.png" alt="" className="h-8 w-8 object-contain" />
      <span className="font-display text-lg font-extrabold tracking-tight">
        spill<span className="text-brand-600">the</span>bill <span className="sticker ml-1 bg-lime">admin</span>
      </span>
    </Link>
  );

  const identity = (
    <div className="flex items-center gap-3 rounded-2xl bg-dark-50 p-3">
      <Avatar user={user} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{user?.name}</p>
        <p className="truncate text-xs text-dark-500">{user?.email}</p>
      </div>
      <button type="button" aria-label="Log out" title="Log out" onClick={() => setConfirmLogout(true)} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-red-600 hover:bg-red-50">
        <LogOut size={17} />
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-cream/40 lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 flex-shrink-0 flex-col gap-6 border-r-2 border-dark-100 bg-white p-4 lg:flex">
        {brand}
        <div className="flex-1 overflow-y-auto">
          <NavItems queues={queues} />
        </div>
        {identity}
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b-2 border-dark-100 bg-white px-4 lg:hidden">
        {brand}
        <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100">
          <Menu size={20} />
        </button>
      </header>

      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col gap-6 bg-white p-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              {brand}
              <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-dark-100">
                <X size={18} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavItems queues={queues} onNavigate={() => setDrawer(false)} />
            </div>
            {identity}
          </div>
        </div>
      )}

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl">
          {/* Local boundary: only the content area waits, the sidebar never disappears. */}
          {pathname.startsWith('/admin/owner') && <OwnerNav summary={owner.data} />}
          <Suspense fallback={<AdminPageSkeleton />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <ConfirmModal
        isOpen={confirmLogout}
        variant="warning"
        title="Log out?"
        message="You will need your password and 2FA code to log back in."
        confirmLabel="Log out"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={async () => {
          setConfirmLogout(false);
          await logout();
          navigate('/');
        }}
      />
    </div>
  );
}
