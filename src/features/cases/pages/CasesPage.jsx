import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import clsx from 'clsx';
import { LifeBuoy } from 'lucide-react';
import { caseApi } from '../../../shared/api';
import { EmptyState, ErrorState, PageHeader, Skeleton, StatusPill } from '../../../shared/ui';
import { mediaUrl, timeAgo } from '../../../shared/lib/format';
import { CASE_STATUS } from '../../../shared/lib/status';
import { useReveal } from '../../../shared/hooks/useReveal';
import { caseTypeLabel, reasonLabel, RESOLUTION_LABEL } from '../lib';

const OPEN = ['OPEN', 'ESCALATED', 'AWAITING_RETURN', 'RETURN_SHIPPED'];

function turnBadge(c) {
  if (!OPEN.includes(c.status)) return null;
  if (c.status === 'OPEN' && c.role === 'SELLER') return { mine: true, text: 'Respond' };
  if (c.status === 'AWAITING_RETURN' && c.role === 'BUYER') return { mine: true, text: 'Ship the return' };
  if (c.status === 'RETURN_SHIPPED' && c.role === 'SELLER') return { mine: true, text: 'Confirm the return' };
  if (c.turn) return c.turn === c.role ? { mine: true, text: 'Your turn to reply' } : { mine: false, text: 'Waiting for reply' };
  return { mine: false, text: c.status === 'ESCALATED' ? 'Under review' : 'Waiting' };
}

function CaseCard({ c }) {
  const badge = turnBadge(c);
  return (
    <Link to={`/cases/${c.id}`} data-reveal className="card flex gap-4 p-3 hover:border-ink sm:p-4">
      <div className="h-20 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-dark-100">
        {c.order?.image && <img src={mediaUrl(c.order.image)} alt="" className="h-full w-full object-cover" loading="lazy" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-sm font-bold">{caseTypeLabel(c.type)}</p>
          <StatusPill map={CASE_STATUS} status={c.status} className="flex-shrink-0" />
        </div>
        <p className="mt-0.5 line-clamp-1 text-sm text-dark-600">{c.order?.item ?? 'Order'} · {c.order?.code}</p>
        <p className="text-xs text-dark-500">{reasonLabel(c.type, c.reason)}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-dark-500">
          <span className="pill bg-dark-100 text-dark-600">{c.role === 'BUYER' ? 'You bought' : 'You sold'}</span>
          {badge && <span className={clsx('pill', badge.mine ? 'bg-brand-600 text-white' : 'bg-sun-soft text-amber-800')}>{badge.text}</span>}
          {c.resolution && <span className="pill bg-dark-100 text-dark-600">{RESOLUTION_LABEL[c.resolution] ?? c.resolution}</span>}
          <span>{timeAgo(c.updatedAt)}</span>
        </div>
      </div>
    </Link>
  );
}

export default function CasesPage() {
  const { data = [], isLoading, error, refetch } = useQuery({ queryKey: ['cases'], queryFn: caseApi.list });
  const ref = useReveal([data.length]);
  const open = data.filter((c) => OPEN.includes(c.status));
  const closed = data.filter((c) => !OPEN.includes(c.status));

  return (
    <div className="page max-w-3xl">
      <Helmet><title>Requests & returns · Spill the Bill</title></Helmet>
      <PageHeader title="Requests & returns" subtitle="Cancellation requests and returns for your purchases and sales. Spill the Bill steps in when you can’t agree." />
      {isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-28" />)}</div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.length ? (
        <EmptyState icon={LifeBuoy} title="No requests" description="Need to cancel an order or return an item? Open the order and choose “Request cancellation” or “Report a problem”." />
      ) : (
        <div ref={ref} className="space-y-8">
          {open.length > 0 && (
            <section>
              <h2 className="label">Open</h2>
              <div className="space-y-3">{open.map((c) => <CaseCard key={c.id} c={c} />)}</div>
            </section>
          )}
          {closed.length > 0 && (
            <section>
              <h2 className="label">Closed</h2>
              <div className="space-y-3">{closed.map((c) => <CaseCard key={c.id} c={c} />)}</div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
