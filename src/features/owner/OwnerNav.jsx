import { NavLink } from 'react-router-dom';
import clsx from 'clsx';
import { OwnerBadge } from './OwnerSignature';

const TABS = [
  { to: '/admin/owner', end: true, label: 'To ship', badge: 'toShipCount' },
  { to: '/admin/owner/sell', label: 'Listings', match: /^\/admin\/owner\/sell(?!\/setup)/ },
  { to: '/admin/owner/sales', label: 'Sales' },
  { to: '/admin/owner/offers?role=selling', label: 'Offers', badge: 'offersWaiting', match: /^\/admin\/owner\/offers/ },
  { to: '/admin/owner/sell/setup', label: 'Shop settings', match: /^\/admin\/owner\/sell\/setup/ },
];

/** Sub-navigation shown above every Owner Signature page in the admin panel. */
export function OwnerNav({ summary }) {
  return (
    <div className="mb-6">
      <div className="owner-frame">
        <div className="owner-soft flex flex-wrap items-center justify-between gap-3 rounded-[1.45rem] px-4 py-3">
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <OwnerBadge />
            <span className="text-dark-700">You’re running <strong>@spillthebill</strong> as <strong>SpillTheBill Team</strong>. No fees; money stays in Midtrans.</span>
          </p>
        </div>
      </div>
      <nav className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:px-0" aria-label="Owner Signature">
        {TABS.map((t) => {
          const n = t.badge ? summary?.[t.badge] ?? 0 : 0;
          return (
            <NavLink
              key={t.to}
              to={t.to}
              end={t.end}
              className={({ isActive }) => {
                const active = t.match ? t.match.test(window.location.pathname) : isActive;
                return clsx('chip flex-shrink-0 gap-1.5', active && 'chip-active');
              }}
            >
              {t.label}
              {n > 0 && <span className="min-w-[20px] rounded-full bg-brand-600 px-1.5 text-center text-[11px] font-bold leading-5 text-white">{n > 99 ? '99+' : n}</span>}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
