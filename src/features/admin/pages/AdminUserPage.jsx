import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Ban, ShieldCheck, ExternalLink, Star } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { PageHeader, ErrorState, StatusPill, Button, KeyValue, Notice, Avatar, EmptyState, DetailPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, formatDay } from '../../../shared/lib/format';
import { ORDER_STATUS } from '../../../shared/lib/status';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { useAuth } from '../../auth/hooks/useAuth';
import { ReasonDialog, Section, StatTile, CopyButton } from '../components/AdminKit';

export default function AdminUserPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [suspending, setSuspending] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const { data: u, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => adminApi.user(id) });

  const after = (msg) => () => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ['admin'] });
    setSuspending(false);
    setRestoring(false);
  };
  const suspend = useMutation({ mutationFn: (reason) => adminApi.suspend(id, reason), onSuccess: after('Account suspended — the user was notified'), onError: (e) => toast.error(errorMessage(e)) });
  const unsuspend = useMutation({ mutationFn: () => adminApi.unsuspend(id), onSuccess: after('Account restored'), onError: (e) => toast.error(errorMessage(e)) });

  if (isLoading) return <DetailPageSkeleton admin />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const canModerate = u.role !== 'ADMIN' && u.id !== me?.id;

  return (
    <div>
      <Helmet><title>{`@${u.username} · Admin · Spill the Bill`}</title></Helmet>
      <PageHeader
        back="/admin/users"
        title={u.name}
        subtitle={`@${u.username} · joined ${formatDay(u.createdAt)}`}
        actions={
          <>
            {u.sellerActivatedAt && !u.isSuspended && (
              <Button variant="ghost" to={`/u/${u.username}`} target="_blank" rel="noreferrer"><ExternalLink size={15} /> Public profile</Button>
            )}
            {canModerate && (u.isSuspended ? (
              <Button variant="outline" onClick={() => setRestoring(true)}><ShieldCheck size={16} /> Unsuspend</Button>
            ) : (
              <Button variant="danger" onClick={() => setSuspending(true)}><Ban size={16} /> Suspend</Button>
            ))}
          </>
        }
      />

      {u.isSuspended && (
        <Notice tone="red" className="mb-6" title="This account is suspended">
          {u.suspendedReason || 'No reason recorded.'}
        </Notice>
      )}

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Seller earnings balance" value={formatRupiah(u.balances?.EARNINGS ?? 0)} tone="lime" />
        <StatTile label="Refund balance" value={formatRupiah(u.balances?.REFUND ?? 0)} tone="sky" />
        <StatTile label="Seller rating" value={u.sellerRating != null ? <span className="inline-flex items-center gap-1">{u.sellerRating} <Star size={18} className="fill-sun text-ink" /></span> : '—'} sub={`${u.sellerRatingCount} reviews`} />
        <StatTile label="Seller cancellations" value={u.sellerCancellations} sub="Cancelled or missed ship deadline" tone={u.sellerCancellations ? 'bubble' : 'white'} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Section title="Account">
          <div className="mb-4 flex items-center gap-3">
            <Avatar user={u} size={52} />
            <div className="min-w-0">
              <p className="truncate font-bold">{u.name}</p>
              <p className="flex items-center gap-1 truncate text-sm text-dark-500">{u.email} <CopyButton text={u.email} label="Copy email" /></p>
            </div>
          </div>
          <KeyValue rows={[
            ['Role', u.role === 'ADMIN' ? 'Superadmin' : 'User'],
            ['Phone', u.phone || '—'],
            ['Seller since', u.sellerActivatedAt ? formatDay(u.sellerActivatedAt) : 'Not a seller'],
            ['Listings', u._count.products],
            ['Sales', u._count.sales],
            ['Purchases', u._count.purchases],
          ]} />
        </Section>

        <Section title="Bank account for withdrawals">
          {u.payoutAccount ? (
            <>
              <KeyValue rows={[
                ['Bank', u.payoutAccount.bankName],
                ['Account number', <span key="n" className="font-mono">{u.payoutAccount.accountNumber}</span>],
                ['Account holder', u.payoutAccount.accountHolder],
                ['Last changed', formatWIB(u.payoutAccount.updatedAt)],
              ]} />
              {u.payoutAccount.holdUntil && new Date(u.payoutAccount.holdUntil) > new Date() && (
                <Notice tone="amber" className="mt-3" title="Recently changed">Withdrawals are paused until {formatWIB(u.payoutAccount.holdUntil)}.</Notice>
              )}
            </>
          ) : (
            <p className="text-sm text-dark-500">No bank account added.</p>
          )}
        </Section>

        <Section title="Addresses">
          {u.addresses.length ? (
            <ul className="space-y-2 text-sm">
              {u.addresses.map((a) => (
                <li key={a.id} className="rounded-2xl bg-dark-50 p-3">
                  <p className="font-semibold">{a.label}</p>
                  <p className="text-dark-600">{a.city}, {a.province}</p>
                  <div className="mt-1 flex gap-1">
                    {a.isDefault && <span className="pill bg-sky2-soft text-sky-800">Delivery</span>}
                    {a.isDefaultPickup && <span className="pill bg-lilac-soft text-violet-800">Pickup</span>}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-dark-500">No addresses yet.</p>
          )}
        </Section>
      </div>

      <Section title="Recent orders" className="mt-6">
        {u.recentOrders.length ? (
          <ul className="divide-y divide-dark-100">
            {u.recentOrders.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-3 py-2.5 text-sm hover:bg-dark-50">
                  <span className="font-mono text-xs font-bold">{o.code}</span>
                  <span className={o.role === 'BUYER' ? 'pill bg-sky2-soft text-sky-800' : 'pill bg-lime-soft text-lime-900'}>{o.role === 'BUYER' ? 'Bought' : 'Sold'}</span>
                  <StatusPill map={ORDER_STATUS} status={o.status} short />
                  <span className="ml-auto font-bold">{formatRupiah(o.total)}</span>
                  <span className="w-full text-xs text-dark-500 sm:w-auto">{formatWIB(o.createdAt)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState title="No orders yet" className="py-8" />
        )}
      </Section>

      <ReasonDialog
        isOpen={suspending}
        onClose={() => setSuspending(false)}
        title={`Suspend @${u.username}`}
        intro={
          <ul className="list-disc space-y-1 pl-5">
            <li>Their listings are hidden and their open negotiations are closed.</li>
            <li>They cannot buy, sell, negotiate or withdraw money.</li>
            <li>Orders that are already paid continue, so buyers and sellers stay protected.</li>
          </ul>
        }
        placeholder="e.g. Selling counterfeit items after a warning."
        confirmLabel="Suspend account"
        summary={`@${u.username} is notified by e-mail with this reason.`}
        loading={suspend.isPending}
        onConfirm={(reason) => suspend.mutate(reason)}
      />
      <ConfirmModal
        isOpen={restoring}
        variant="primary"
        title={`Unsuspend @${u.username}?`}
        message="Their listings become visible again and they can buy and sell."
        confirmLabel="Unsuspend"
        onCancel={() => setRestoring(false)}
        onConfirm={() => unsuspend.mutate()}
      />
    </div>
  );
}
