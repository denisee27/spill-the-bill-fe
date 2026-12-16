import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Bell, CheckCheck, BadgeCheck, LifeBuoy, Package, ShieldAlert, Star, Tag, Wallet } from 'lucide-react';
import { errorMessage, notificationApi } from '../../../shared/api';
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton } from '../../../shared/ui';
import { formatWIB, timeAgo } from '../../../shared/lib/format';
import { useReveal } from '../../../shared/hooks/useReveal';

const PER_PAGE = 20;

const iconFor = (type = '') => {
  if (type.startsWith('OFFER')) return type === 'OFFER_ACCEPTED' ? BadgeCheck : Tag;
  if (type.startsWith('CASE')) return LifeBuoy;
  if (type.startsWith('WITHDRAWAL') || type === 'ORDER_COMPLETED' || type.includes('REFUND')) return Wallet;
  if (type.startsWith('REVIEW')) return Star;
  if (type.startsWith('ACCOUNT') || type.startsWith('LISTING')) return ShieldAlert;
  if (type.startsWith('ORDER') || type.startsWith('PAYMENT') || type.startsWith('SHIP') || type.startsWith('CHECKOUT')) return Package;
  return Bell;
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const params = { page, limit: PER_PAGE };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['notifications', params], queryFn: () => notificationApi.list(params), placeholderData: (p) => p });
  const ref = useReveal([data?.items?.length, page]);

  const markRead = useMutation({
    mutationFn: (ids) => notificationApi.markRead(ids),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['unread-count'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const open = (n) => {
    if (!n.isRead) markRead.mutate([n.id]);
    if (n.link) navigate(n.link);
  };

  const totalPages = data ? Math.ceil(data.total / PER_PAGE) : 0;
  const unread = data?.unread ?? 0;

  return (
    <div className="page max-w-2xl">
      <Helmet><title>Notifications · Spill the Bill</title></Helmet>
      <PageHeader
        title="Notifications"
        subtitle={unread ? `${unread} unread` : 'You’re all caught up'}
        actions={unread > 0 && (
          <Button variant="outline" size="sm" loading={markRead.isPending && !markRead.variables} onClick={() => markRead.mutate(undefined)}>
            <CheckCheck size={14} /> Mark all as read
          </Button>
        )}
      />
      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.items?.length ? (
        <EmptyState icon={Bell} title="No notifications yet" description="Negotiations, orders, payments and requests show up here as they happen." />
      ) : (
        <ul ref={ref} className="space-y-2">
          {data.items.map((n) => {
            const Icon = iconFor(n.type);
            return (
              <li key={n.id} data-reveal>
                <button
                  type="button"
                  onClick={() => open(n)}
                  className={clsx('flex w-full items-start gap-3 rounded-3xl border-2 p-4 text-left transition-colors', n.isRead ? 'border-dark-100 bg-white hover:border-dark-300' : 'border-ink bg-lime-soft hover:bg-lime/40')}
                >
                  <span className={clsx('flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2', n.isRead ? 'border-dark-100 bg-dark-50' : 'border-ink bg-white')}>
                    <Icon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-2">
                      <span className={clsx('text-sm', n.isRead ? 'font-semibold' : 'font-extrabold')}>{n.title}</span>
                      <span className="flex-shrink-0 text-[11px] text-dark-500" title={formatWIB(n.createdAt)}>{timeAgo(n.createdAt)}</span>
                    </span>
                    <span className="mt-0.5 block text-sm text-dark-600">{n.message}</span>
                  </span>
                  {!n.isRead && <span className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}
