import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Package } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { PageHeader, StatusPill, ErrorState, EmptyState, Skeleton, Pagination, Select } from '../../../shared/ui';
import { formatRupiah, formatWIB, timeAgo, mediaUrl } from '../../../shared/lib/format';
import { ORDER_STATUS } from '../../../shared/lib/status';
import { DataTable, SearchInput, totalPages } from '../components/AdminKit';

const LIMIT = 30;
const GROUPS = [
  { value: '', label: 'Any status' },
  { value: 'PAID,ACCEPTED', label: 'To ship' },
  { value: 'SHIPPED,DELIVERED', label: 'In transit' },
  ...Object.entries(ORDER_STATUS).map(([value, s]) => ({ value, label: s.short })),
];

export default function AdminOrdersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const page = Number(params.get('page')) || 1;
  const set = (patch) => setParams((p) => {
    const next = new URLSearchParams(p);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    return next;
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'orders', q, status, page],
    queryFn: () => adminApi.orders({ q: q || undefined, status: status || undefined, page, limit: LIMIT }),
    placeholderData: (prev) => prev,
  });

  const columns = [
    {
      key: 'code', label: 'Order', render: (o) => (
        <span className="flex items-center gap-3">
          {o.items[0]?.image ? <img src={mediaUrl(o.items[0].image)} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <span className="h-10 w-10 rounded-xl bg-dark-100" />}
          <span className="min-w-0">
            <span className="block font-mono text-xs font-bold">{o.code}</span>
            <span className="block max-w-[220px] truncate text-xs text-dark-500">{o.items.map((i) => i.name).join(', ')}</span>
          </span>
        </span>
      ),
    },
    { key: 'parties', label: 'Buyer → Seller', render: (o) => <span className="text-xs">@{o.buyer?.username} → @{o.seller?.username}</span> },
    { key: 'total', label: 'Total', className: 'text-right', render: (o) => <strong>{formatRupiah(o.total)}</strong> },
    { key: 'fee', label: 'Fee', className: 'text-right', render: (o) => <span className="text-dark-600">{formatRupiah(o.commissionAmount)}</span> },
    { key: 'status', label: 'Status', render: (o) => (
      <span className="flex flex-col items-start gap-1">
        <StatusPill map={ORDER_STATUS} status={o.status} short />
        {o.openCase && <span className="pill bg-bubble-soft text-pink-800">Open request</span>}
      </span>
    ) },
    { key: 'created', label: 'Created', render: (o) => <span className="text-xs text-dark-500" title={formatWIB(o.createdAt)}>{timeAgo(o.createdAt)}</span> },
  ];

  return (
    <div>
      <Helmet><title>Orders · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Orders" subtitle={data ? `${data.total} ${data.total === 1 ? 'order' : 'orders'}` : 'Every order on the marketplace'} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchInput className="sm:max-w-sm sm:flex-1" value={q} onChange={(v) => set({ q: v })} placeholder="Order code, @buyer or @seller" />
        <Select className="sm:!w-56" value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          {GROUPS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
        </Select>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={Package} title="No orders found" description="Try another search or status." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data.items}
            onRowClick={(o) => navigate(`/admin/orders/${o.id}`)}
            mobile={(o) => (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold">{o.code}</span>
                  <StatusPill map={ORDER_STATUS} status={o.status} short />
                </div>
                <p className="truncate font-semibold">{o.items.map((i) => i.name).join(', ')}</p>
                <p className="text-xs text-dark-500">@{o.buyer?.username} → @{o.seller?.username} · <strong className="text-ink">{formatRupiah(o.total)}</strong> · {timeAgo(o.createdAt)}</p>
              </div>
            )}
          />
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(n) => set({ page: String(n) })} />
        </>
      )}
    </div>
  );
}
