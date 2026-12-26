import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Receipt } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { PageHeader, StatusPill, ErrorState, EmptyState, Skeleton, Pagination, Select } from '../../../shared/ui';
import { formatRupiah, formatWIB } from '../../../shared/lib/format';
import { DataTable, SearchInput, CopyButton, totalPages } from '../components/AdminKit';

const LIMIT = 30;
const PAYMENT_STATUS = {
  PENDING: { label: 'Pending', tone: 'amber' },
  PAID: { label: 'Paid', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
  CANCELLED: { label: 'Cancelled', tone: 'gray' },
  REFUNDED: { label: 'Refunded', tone: 'gray' },
  PARTIALLY_REFUNDED: { label: 'Partly refunded', tone: 'gray' },
};

export default function AdminTransactionsPage() {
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
    queryKey: ['admin', 'transactions', q, status, page],
    queryFn: () => adminApi.transactions({ q: q || undefined, status: status || undefined, page, limit: LIMIT }),
    placeholderData: (prev) => prev,
  });

  const orders = (t) => (
    <span className="flex flex-wrap gap-1">
      {t.checkout?.orders?.map((o) => (
        <Link key={o.id} to={`/admin/orders/${o.id}`} onClick={(e) => e.stopPropagation()} className="font-mono text-xs font-bold hover:underline">{o.code}</Link>
      ))}
    </span>
  );

  const columns = [
    { key: 'id', label: 'Midtrans IDs', render: (t) => (
      <span className="flex flex-col gap-0.5">
        <span className="flex items-center gap-1 font-mono text-xs">{t.providerOrderId}<CopyButton text={t.providerOrderId} label="Copy Midtrans order ID" /></span>
        {t.transactionId && <span className="flex items-center gap-1 font-mono text-[11px] text-dark-500" title="Midtrans transaction ID">{t.transactionId}<CopyButton text={t.transactionId} label="Copy Midtrans transaction ID" /></span>}
      </span>
    ) },
    { key: 'buyer', label: 'Buyer', render: (t) => <span className="text-xs">@{t.checkout?.buyer?.username ?? '—'}</span> },
    { key: 'orders', label: 'Orders', render: orders },
    { key: 'amount', label: 'Amount', className: 'text-right', render: (t) => <strong>{formatRupiah(t.amount)}</strong> },
    { key: 'status', label: 'Status', render: (t) => (
      <span className="flex flex-col items-start gap-0.5">
        <StatusPill map={PAYMENT_STATUS} status={t.status} />
        {t.providerStatus && <span className="text-[11px] text-dark-500">Midtrans: {t.providerStatus}</span>}
      </span>
    ) },
    { key: 'method', label: 'Method', render: (t) => <span className="text-xs uppercase">{t.paymentType ?? '—'}</span> },
    { key: 'when', label: 'Time', render: (t) => <span className="text-xs text-dark-500">{formatWIB(t.createdAt)}{t.paidAt && <><br />paid {formatWIB(t.paidAt)}</>}</span> },
  ];

  return (
    <div>
      <Helmet><title>Transactions · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Transactions" subtitle={data ? `${data.total} payment ${data.total === 1 ? 'attempt' : 'attempts'}` : 'Midtrans payment attempts'} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row">
        <SearchInput className="sm:max-w-sm sm:flex-1" value={q} onChange={(v) => set({ q: v })} placeholder="Midtrans order or transaction ID, order code, @buyer" />
        <Select className="sm:!w-52" value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          <option value="">Any status</option>
          {Object.entries(PAYMENT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </div>
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={Receipt} title="No transactions found" />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data.items}
            mobile={(t) => (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <StatusPill map={PAYMENT_STATUS} status={t.status} />
                  <strong>{formatRupiah(t.amount)}</strong>
                </div>
                <p className="break-all font-mono text-xs">{t.providerOrderId}</p>
                <p className="text-xs text-dark-500">@{t.checkout?.buyer?.username} · {t.paymentType ?? '—'} · {formatWIB(t.createdAt)}</p>
                {orders(t)}
              </div>
            )}
          />
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(n) => set({ page: String(n) })} />
        </>
      )}
    </div>
  );
}
