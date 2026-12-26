import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import {
  ResponsiveContainer, ComposedChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LineChart, Line,
} from 'recharts';
import { Banknote, LifeBuoy, Flag, ShieldAlert, Wallet, Landmark, RotateCcw, TrendingUp, BadgePercent, CheckCircle2, Sparkles, PackageCheck } from 'lucide-react';
import { OwnerBadge } from '../../owner/OwnerSignature';
import { adminApi } from '../../../shared/api';
import { PageHeader, ErrorState, Skeleton, StatusPill, Notice } from '../../../shared/ui';
import { formatRupiah, formatDay } from '../../../shared/lib/format';
import { ORDER_STATUS } from '../../../shared/lib/status';
import { StatTile, Section } from '../components/AdminKit';

const DAY = 86400_000;
const PRESETS = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
  { value: 'custom', label: 'Custom' },
];

const shortRp = (n) => {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1e9) return `Rp${(v / 1e9).toFixed(1).replace(/\.0$/, '')}B`;
  if (Math.abs(v) >= 1e6) return `Rp${(v / 1e6).toFixed(1).replace(/\.0$/, '')}M`;
  if (Math.abs(v) >= 1e3) return `Rp${Math.round(v / 1e3)}K`;
  return `Rp${v}`;
};
const dayLabel = (d) => new Date(`${d}T00:00:00+07:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });
const todayWIB = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

function ChartTooltip({ active, payload, label, money }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl border-2 border-ink bg-white px-3 py-2 text-xs shadow-pop-sm">
      <p className="mb-1 font-bold">{dayLabel(label)}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          {p.name}: <strong>{money?.includes(p.dataKey) ? formatRupiah(p.value) : p.value}</strong>
        </p>
      ))}
    </div>
  );
}

/** Umami Cloud free plan: show the website's public share dashboard (no API access needed). */
function UmamiEmbed({ shareUrl }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl border-2 border-dark-100 bg-white">
        {!loaded && <Skeleton className="absolute inset-0 h-full rounded-none" />}
        <iframe
          title="Umami traffic dashboard"
          src={shareUrl}
          className="block h-[720px] w-full"
          loading="lazy"
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
        />
      </div>
      <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-dark-500">
        <span>Live from Umami. Visits are counted on spill-the-bill.com only, so local testing is not included.</span>
        <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="link">Open in Umami</a>
      </p>
    </div>
  );
}

function TrafficPanel({ params, keyPart }) {
  const { data, isLoading, error } = useQuery({ queryKey: ['admin', 'traffic', keyPart], queryFn: () => adminApi.traffic(params), staleTime: 5 * 60_000 });
  if (isLoading) return <Skeleton className="h-48" />;
  if (error) return <ErrorState error={error} title="Traffic unavailable" />;
  if (!data?.enabled) {
    return (
      <Notice tone="lilac" title="Connect Umami to see traffic">
        Set <code className="font-mono">UMAMI_SHARE_URL</code> (Umami website → Edit → Share URL) on the backend and restart it. For built-in charts instead, set{' '}
        <code className="font-mono">UMAMI_URL</code>, <code className="font-mono">UMAMI_WEBSITE_ID</code> and <code className="font-mono">UMAMI_API_KEY</code> (paid plan) or{' '}
        <code className="font-mono">UMAMI_USERNAME</code> + <code className="font-mono">UMAMI_PASSWORD</code> (self-hosted).
      </Notice>
    );
  }
  if (data.error) return <Notice tone="amber" title="Traffic data is unavailable right now">{data.error}</Notice>;
  if (data.mode === 'embed') return <UmamiEmbed shareUrl={data.shareUrl} />;
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Visitors" value={data.visitors.toLocaleString('en-US')} />
        <StatTile label="Visits" value={data.visits.toLocaleString('en-US')} />
        <StatTile label="Page views" value={data.pageviews.toLocaleString('en-US')} />
        <StatTile label="Bounce rate" value={data.visits ? `${Math.round((data.bounces / data.visits) * 100)}%` : '—'} />
      </div>
      {data.series?.length > 0 && (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.series} margin={{ left: 0, right: 8, top: 8 }}>
              <CartesianGrid stroke="#f3f4f6" vertical={false} />
              <XAxis dataKey="day" tickFormatter={dayLabel} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={40} allowDecimals={false} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="pageviews" name="Page views" stroke="#0b0b0f" strokeWidth={2.5} dot={false} />
              <Line type="monotone" dataKey="visitors" name="Visitors" stroke="#e02424" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <p className="label">Top pages</p>
          <ul className="divide-y divide-dark-100 text-sm">
            {data.topPages.map((p) => (
              <li key={p.path} className="flex justify-between gap-3 py-1.5"><span className="truncate font-mono text-xs">{p.path}</span><strong>{p.views}</strong></li>
            ))}
            {!data.topPages.length && <li className="py-1.5 text-dark-500">No data yet</li>}
          </ul>
        </div>
        <div>
          <p className="label">Top referrers</p>
          <ul className="divide-y divide-dark-100 text-sm">
            {data.topReferrers.map((p) => (
              <li key={p.source} className="flex justify-between gap-3 py-1.5"><span className="truncate">{p.source}</span><strong>{p.views}</strong></li>
            ))}
            {!data.topReferrers.length && <li className="py-1.5 text-dark-500">No data yet</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [preset, setPreset] = useState('30');
  const [custom, setCustom] = useState(() => ({ from: new Date(Date.now() - 29 * DAY + 7 * 3600_000).toISOString().slice(0, 10), to: todayWIB() }));

  const { params, keyPart } = useMemo(() => {
    if (preset === '30') return { params: {}, keyPart: 'default' };
    if (preset === 'custom') {
      return { params: { from: `${custom.from}T00:00:00+07:00`, to: `${custom.to}T23:59:59+07:00` }, keyPart: `custom:${custom.from}:${custom.to}` };
    }
    const days = Number(preset);
    // Start of the first day (WIB) so the chart covers whole days.
    const start = new Date(`${new Date(Date.now() - (days - 1) * DAY + 7 * 3600_000).toISOString().slice(0, 10)}T00:00:00+07:00`);
    return { params: { from: start.toISOString() }, keyPart: `last:${days}` };
  }, [preset, custom]);

  const customInvalid = preset === 'custom' && (!custom.from || !custom.to || custom.from > custom.to);
  const { data: m, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'metrics', keyPart], queryFn: () => adminApi.metrics(params), enabled: !customInvalid, staleTime: 60_000 });

  return (
    <div>
      <Helmet><title>Dashboard · Admin · Spill the Bill</title></Helmet>
      <PageHeader
        title="Dashboard"
        subtitle={m ? `${formatDay(m.range.from)} – ${formatDay(m.range.to)} (WIB)` : 'Marketplace health at a glance'}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button key={p.value} type="button" onClick={() => setPreset(p.value)} className={clsx('chip', preset === p.value && 'chip-active')}>{p.label}</button>
            ))}
          </div>
        }
      />
      {preset === 'custom' && (
        <div className="mb-6 flex flex-wrap items-end gap-3">
          <label className="text-sm">
            <span className="label">From</span>
            <input type="date" className="input" value={custom.from} max={custom.to} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
          </label>
          <label className="text-sm">
            <span className="label">To</span>
            <input type="date" className="input" value={custom.to} min={custom.from} max={todayWIB()} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          </label>
          {customInvalid && <p className="error-text">Choose a valid range.</p>}
        </div>
      )}

      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading || !m ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Queues */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Escalated cases" icon={ShieldAlert} value={m.queues.escalatedCases} sub={`${m.queues.openCases} other open requests`} tone={m.queues.escalatedCases ? 'bubble' : 'white'} to="/admin/cases?status=ESCALATED" />
            <StatTile label="Pending withdrawals" icon={Banknote} value={m.queues.pendingWithdrawals} sub={`${formatRupiah(m.queues.pendingWithdrawalAmount)} to transfer`} tone={m.queues.pendingWithdrawals ? 'sun' : 'white'} to="/admin/withdrawals" />
            <StatTile label="Reported listings" icon={Flag} value={m.queues.openReports} sub="Open reports" tone={m.queues.openReports ? 'lilac' : 'white'} to="/admin/listings?reported=true" />
            <StatTile label="Open requests" icon={LifeBuoy} value={m.queues.openCases} sub="Waiting for seller or return" to="/admin/cases" />
          </div>

          {/* Money */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label="Paid volume" icon={TrendingUp} value={formatRupiah(m.money.paidVolume)} sub={`${m.money.paidOrders} paid orders`} tone="lime" />
            <StatTile label="Commission earned" icon={BadgePercent} value={formatRupiah(m.money.commissionEarned)} sub="On completed orders" tone="ink" />
            <StatTile label="Completed volume" icon={CheckCircle2} value={formatRupiah(m.money.completedVolume)} sub={`${m.money.completedOrders} completed orders`} />
            <StatTile label="Refunded" icon={RotateCcw} value={formatRupiah(m.money.refunded)} sub={`${m.money.refundedOrders} orders`} />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile label="Escrow held now" icon={Landmark} value={formatRupiah(m.money.escrow)} sub={`${m.money.escrowOrders} orders in progress`} tone="sky" />
            <StatTile label="Seller balances" icon={Wallet} value={formatRupiah(m.money.sellerBalances)} sub="Earnings not yet withdrawn" />
            <StatTile label="Buyer refund balances" icon={Wallet} value={formatRupiah(m.money.buyerRefundBalances)} sub="Refunds not yet withdrawn" />
          </div>

          {/* Owner Signature: Spill the Bill's own sales, kept apart from marketplace numbers. */}
          {m.ownerSales && (
            <div className="owner-frame">
              <div className="owner-soft rounded-[1.45rem] p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <p className="flex items-center gap-2 font-display text-lg font-extrabold"><OwnerBadge /> Owner Signature sales</p>
                  <Link to="/admin/owner" className="text-sm font-bold hover:underline">Open the shop</Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatTile label="Paid" icon={Sparkles} value={formatRupiah(m.ownerSales.paidVolume)} sub={`${m.ownerSales.paidOrders} orders · incl. ${formatRupiah(m.ownerSales.paidShipping)} shipping`} />
                  <StatTile label="Completed" icon={CheckCircle2} value={formatRupiah(m.ownerSales.completedVolume)} sub={`${m.ownerSales.completedOrders} orders · no fee, stays in Midtrans`} />
                  <StatTile label="To ship now" icon={PackageCheck} value={m.ownerSales.toShip} sub="Paid, not shipped yet" tone={m.ownerSales.toShip ? 'sun' : 'white'} to="/admin/owner" />
                </div>
              </div>
            </div>
          )}

          {/* Charts */}
          <div className="grid gap-6 xl:grid-cols-3">
            <Section title="Paid volume & orders" className="xl:col-span-2">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={m.series} margin={{ left: 0, right: 8, top: 8 }}>
                    <defs>
                      <linearGradient id="vol" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#c6f432" stopOpacity={0.9} />
                        <stop offset="100%" stopColor="#c6f432" stopOpacity={0.1} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="day" tickFormatter={dayLabel} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis yAxisId="v" tickFormatter={shortRp} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} />
                    <YAxis yAxisId="o" orientation="right" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip money={['volume']} />} />
                    <Area yAxisId="v" type="monotone" dataKey="volume" name="Volume" stroke="#0b0b0f" strokeWidth={2} fill="url(#vol)" />
                    <Line yAxisId="o" type="monotone" dataKey="orders" name="Orders" stroke="#e02424" strokeWidth={2} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </Section>
            <Section title="New sign-ups">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={m.series} margin={{ left: 0, right: 8, top: 8 }}>
                    <CartesianGrid stroke="#f3f4f6" vertical={false} />
                    <XAxis dataKey="day" tickFormatter={dayLabel} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={24} />
                    <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                    <Tooltip content={<ChartTooltip />} />
                    <Bar dataKey="signups" name="Sign-ups" fill="#c9b6ff" stroke="#0b0b0f" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="mt-3 text-xs text-dark-500">
                {m.people.newUsers} new users · {m.people.newSellers} new sellers · {m.people.newListings} new listings · {m.people.activeListings} active listings now
              </p>
            </Section>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Section title="Orders by status" actions={<Link to="/admin/orders" className="text-sm font-semibold hover:underline">All orders</Link>}>
              <ul className="space-y-2">
                {Object.keys(ORDER_STATUS).map((s) => (
                  <li key={s}>
                    <Link to={`/admin/orders?status=${s}`} className="flex items-center justify-between gap-3 rounded-xl px-2 py-1 hover:bg-dark-50">
                      <StatusPill map={ORDER_STATUS} status={s} short />
                      <strong className="text-sm">{m.ordersByStatus[s] ?? 0}</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Top sellers">
              {m.topSellers.length ? (
                <ol className="space-y-2 text-sm">
                  {m.topSellers.map((s, i) => (
                    <li key={s.id ?? i} className="flex items-center gap-3">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-lime text-xs font-bold">{i + 1}</span>
                      <Link to={`/admin/users/${s.id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">@{s.username ?? 'deleted'}</Link>
                      <span className="text-right">
                        <strong>{formatRupiah(s.volume)}</strong>
                        <span className="block text-xs text-dark-500">{s.orders} orders</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-dark-500">No completed sales in this period.</p>
              )}
            </Section>
            <Section title="Most viewed listings">
              {m.topListings.length ? (
                <ol className="space-y-2 text-sm">
                  {m.topListings.map((p, i) => (
                    <li key={p.id} className="flex items-center gap-3">
                      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-sky2 text-xs font-bold">{i + 1}</span>
                      <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="min-w-0 flex-1">
                        <span className="block truncate font-semibold hover:underline">{p.name}</span>
                        <span className="block text-xs text-dark-500">@{p.seller} · {formatRupiah(p.price)}</span>
                      </a>
                      <span className="text-right text-xs text-dark-500">{p.views} views<br />{p.favorites} favs</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-dark-500">No active listings yet.</p>
              )}
            </Section>
          </div>

          <Section title="Traffic">
            <TrafficPanel params={params} keyPart={keyPart} />
          </Section>
        </div>
      )}
    </div>
  );
}
