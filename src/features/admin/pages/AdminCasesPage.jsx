import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { LifeBuoy } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { PageHeader, Tabs, StatusPill, ErrorState, EmptyState, Skeleton, Pagination } from '../../../shared/ui';
import { formatRupiah, formatWIB, timeAgo } from '../../../shared/lib/format';
import { CASE_STATUS } from '../../../shared/lib/status';
import { DataTable, totalPages } from '../components/AdminKit';
import { reasonLabel } from '../components/caseLabels';

const FILTERS = [
  { value: 'OPEN_ALL', label: 'All open' },
  { value: 'ESCALATED', label: 'Escalated' },
  { value: 'OPEN', label: 'Waiting for seller' },
  { value: 'AWAITING_RETURN', label: 'Awaiting return' },
  { value: 'RETURN_SHIPPED', label: 'Return shipped' },
  { value: 'RESOLVED', label: 'Resolved' },
  { value: 'CLOSED', label: 'Closed' },
  { value: 'ALL', label: 'Everything' },
];
const LIMIT = 30;

export default function AdminCasesPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const status = params.get('status') || 'OPEN_ALL';
  const page = Number(params.get('page')) || 1;
  const set = (patch) => setParams((p) => {
    const next = new URLSearchParams(p);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    return next;
  });

  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'cases', status, page], queryFn: () => adminApi.cases({ status, page, limit: LIMIT }), placeholderData: (p) => p });

  const columns = [
    { key: 'order', label: 'Order', render: (c) => <span className="font-mono text-xs font-bold">{c.order?.code}</span> },
    { key: 'type', label: 'Type', render: (c) => <span className={c.type === 'CANCEL' ? 'pill bg-sun-soft text-amber-800' : 'pill bg-bubble-soft text-pink-800'}>{c.type === 'CANCEL' ? 'Cancel' : 'Return'}</span> },
    { key: 'reason', label: 'Reason', render: (c) => <span className="text-dark-700">{reasonLabel(c.type, c.reason)}</span> },
    { key: 'parties', label: 'Buyer → Seller', render: (c) => <span className="text-xs">@{c.order?.buyer?.username} → @{c.order?.seller?.username}</span> },
    { key: 'total', label: 'Order total', className: 'text-right', render: (c) => <strong>{formatRupiah(c.order?.total)}</strong> },
    { key: 'status', label: 'Status', render: (c) => <StatusPill map={CASE_STATUS} status={c.status} /> },
    { key: 'when', label: 'Opened', render: (c) => <span className="text-xs text-dark-500" title={formatWIB(c.createdAt)}>{timeAgo(c.createdAt)}{c.escalatedAt && <><br />escalated {timeAgo(c.escalatedAt)}</>}</span> },
  ];

  return (
    <div>
      <Helmet><title>Cases · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Cases" subtitle={data ? `${data.total} ${data.total === 1 ? 'request' : 'requests'} · ${data.escalated} escalated` : 'Cancellation and return requests'} />
      <Tabs className="mb-5" tabs={FILTERS.map((f) => ({ ...f, count: f.value === 'ESCALATED' ? data?.escalated : 0 }))} value={status} onChange={(v) => set({ status: v === 'OPEN_ALL' ? null : v, page: null })} />
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={LifeBuoy} title="No requests here" description="Requests that need a decision show up in this list." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data.items}
            onRowClick={(c) => navigate(`/admin/cases/${c.id}`)}
            mobile={(c) => (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{c.order?.code}</span>
                  <StatusPill map={CASE_STATUS} status={c.status} />
                </div>
                <p className="font-semibold">{c.type === 'CANCEL' ? 'Cancel' : 'Return'} · {reasonLabel(c.type, c.reason)}</p>
                <p className="text-xs text-dark-500">@{c.order?.buyer?.username} → @{c.order?.seller?.username} · {formatRupiah(c.order?.total)} · {timeAgo(c.createdAt)}</p>
              </div>
            )}
          />
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(p) => set({ page: String(p) })} />
        </>
      )}
    </div>
  );
}
