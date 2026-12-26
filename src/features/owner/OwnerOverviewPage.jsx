import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import clsx from 'clsx';
import { AlarmClock, Mail, MessageSquareMore, Package, PackageCheck, Plus, Settings, Tags } from 'lucide-react';
import { ownerApi } from '../../shared/api';
import { Button, EmptyState, ErrorState, Notice, Skeleton } from '../../shared/ui';
import { StatTile } from '../admin/components/AdminKit';
import { formatRupiah, formatWIB, mediaUrl } from '../../shared/lib/format';
import { ownerAccountQuery } from './useSellerIdentity';

const HOUR = 3600_000;

/** Re-render every minute so countdowns stay current. */
function useNow(ms = 60_000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [ms]);
  return now;
}

const countdown = (msLeft) => {
  if (msLeft <= 0) return 'Deadline passed';
  const h = Math.floor(msLeft / HOUR);
  const m = Math.floor((msLeft % HOUR) / 60_000);
  if (h >= 48) return `${Math.floor(h / 24)}d ${h % 24}h left`;
  return h ? `${h}h ${m}m left` : `${m}m left`;
};

/** Yellow under 24 h, red under 6 h. */
const urgency = (msLeft) => (msLeft <= 6 * HOUR ? 'red' : msLeft <= 24 * HOUR ? 'yellow' : 'normal');
const TONE = {
  red: { card: 'border-red-400 bg-red-50', pill: 'bg-red-600 text-white' },
  yellow: { card: 'border-amber-400 bg-amber-50', pill: 'bg-sun text-ink' },
  normal: { card: 'border-dark-100 bg-white', pill: 'bg-dark-100 text-ink' },
};

function ToShipRow({ order, now }) {
  const msLeft = new Date(order.shipDeadline).getTime() - now;
  const tone = TONE[urgency(msLeft)];
  const first = order.items[0];
  return (
    <li>
      <Link to={`/admin/owner/sales/${order.id}`} className={clsx('flex items-center gap-3 rounded-2xl border-2 p-3 transition-colors hover:border-ink', tone.card)}>
        <div className="h-14 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-dark-50">
          {first?.productImage ? <img src={mediaUrl(first.productImage)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <Package size={18} className="m-auto mt-4 text-dark-300" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{order.items.map((i) => i.productName).join(', ')}</p>
          <p className="truncate text-xs text-dark-500">
            {order.code} · @{order.buyer?.username} · {formatRupiah(order.total)} · {order.status === 'PAID' ? 'Accept and ship' : 'Accepted, ship it'}
          </p>
          <p className="text-xs text-dark-600">Ship by {formatWIB(order.shipDeadline)}</p>
        </div>
        <span className={clsx('flex-shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold', tone.pill)}>
          <AlarmClock size={12} className="-mt-0.5 mr-1 inline" />{countdown(msLeft)}
        </span>
      </Link>
    </li>
  );
}

export default function OwnerOverviewPage() {
  const now = useNow();
  const account = useQuery(ownerAccountQuery);
  const summary = useQuery({ queryKey: ['owner', 'summary'], queryFn: ownerApi.summary, staleTime: 30_000, refetchInterval: 120_000 });
  const s = summary.data;

  return (
    <div>
      <Helmet><title>Owner Signature · Admin</title></Helmet>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-3xl">Owner Signature</h1>
          <p className="text-sm text-dark-500">Spill the Bill’s own shop. Ship within 3 days of payment, the same as every seller.</p>
        </div>
        <Button to="/admin/owner/sell/new" pop><Plus size={16} /> List an item</Button>
      </div>

      {account.data && !account.data.ready && (
        <Notice tone="amber" icon={Settings} className="mb-5" title="Finish the shop settings before listing">
          Add a phone number, the pickup address and at least one courier. <Link to="/admin/owner/sell/setup" className="font-bold underline">Open shop settings</Link>
        </Notice>
      )}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <StatTile label="To ship" value={s ? s.toShipCount : '–'} tone={s?.toShipCount ? 'sun' : 'white'} icon={PackageCheck} sub="Paid orders waiting for you" />
        <StatTile label="Offers waiting" value={s ? s.offersWaiting : '–'} tone={s?.offersWaiting ? 'lilac' : 'white'} icon={MessageSquareMore} to="/admin/owner/offers?role=selling" sub="Answer within 3 days" />
        <StatTile label="On sale" value={s ? s.activeListings : '–'} icon={Tags} to="/admin/owner/sell" sub="Active listings" />
      </div>

      <section className="card p-5">
        <h2 className="mb-1 font-display text-xl font-extrabold">To ship</h2>
        <p className="mb-4 text-xs text-dark-500">Soonest deadline first. Yellow: under 24 hours left. Red: under 6 hours. Orders not shipped in time are cancelled and refunded.</p>
        {summary.isLoading ? (
          <div className="space-y-2">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-20" />)}</div>
        ) : summary.error ? (
          <ErrorState error={summary.error} onRetry={summary.refetch} />
        ) : !s.toShip.length ? (
          <EmptyState icon={PackageCheck} title="Nothing to ship" description="New paid orders show up here with a countdown." />
        ) : (
          <ul className="space-y-2">{s.toShip.map((o) => <ToShipRow key={o.id} order={o} now={now} />)}</ul>
        )}
      </section>

      <p className="mt-4 flex items-start gap-2 text-xs text-dark-500">
        <Mail size={14} className="mt-0.5 flex-shrink-0" />
        E-mails to the team are kept few: one summary at 08:00 WIB when something is waiting, plus a last call 24 hours and 3 hours before a ship deadline. Everything else arrives in the bell.
      </p>
    </div>
  );
}
