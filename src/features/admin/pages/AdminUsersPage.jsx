import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { PageHeader, Tabs, ErrorState, EmptyState, Skeleton, Pagination, Avatar } from '../../../shared/ui';
import { formatDay } from '../../../shared/lib/format';
import { DataTable, SearchInput, totalPages } from '../components/AdminKit';

const FILTERS = [
  { value: '', label: 'Everyone' },
  { value: 'sellers', label: 'Sellers' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'admins', label: 'Admins' },
];
const LIMIT = 30;

function Flags({ u }) {
  return (
    <span className="flex flex-wrap gap-1">
      {u.role === 'ADMIN' && <span className="pill bg-ink text-white">Admin</span>}
      {u.sellerActivatedAt && <span className="pill bg-lime-soft text-lime-900">Seller</span>}
      {u.isSuspended && <span className="pill bg-red-50 text-red-700">Suspended</span>}
    </span>
  );
}

export default function AdminUsersPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const filter = params.get('filter') ?? '';
  const page = Number(params.get('page')) || 1;
  const set = (patch) => setParams((p) => {
    const next = new URLSearchParams(p);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    return next;
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'users', q, filter, page],
    queryFn: () => adminApi.users({ q: q || undefined, filter: filter || undefined, page, limit: LIMIT }),
    placeholderData: (prev) => prev,
  });

  const columns = [
    {
      key: 'user', label: 'User', render: (u) => (
        <span className="flex items-center gap-3">
          <Avatar user={u} size={34} />
          <span className="min-w-0">
            <span className="block font-semibold">{u.name}</span>
            <span className="block text-xs text-dark-500">@{u.username} · {u.email}</span>
          </span>
        </span>
      ),
    },
    { key: 'flags', label: 'Role', render: (u) => <Flags u={u} /> },
    { key: 'listings', label: 'Listings', className: 'text-right', render: (u) => u._count.products },
    { key: 'sales', label: 'Sales', className: 'text-right', render: (u) => u._count.sales },
    { key: 'purchases', label: 'Purchases', className: 'text-right', render: (u) => u._count.purchases },
    { key: 'joined', label: 'Joined', render: (u) => <span className="text-xs text-dark-500">{formatDay(u.createdAt)}</span> },
  ];

  return (
    <div>
      <Helmet><title>Users · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Users" subtitle={data ? `${data.total} ${data.total === 1 ? 'account' : 'accounts'}` : 'Everyone on Spill the Bill'} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchInput className="lg:max-w-sm lg:flex-1" value={q} onChange={(v) => set({ q: v })} placeholder="Search name, email or username" />
        <Tabs tabs={FILTERS} value={filter} onChange={(v) => set({ filter: v })} />
      </div>
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={Users} title="No users found" description="Try another search or filter." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data.items}
            onRowClick={(u) => navigate(`/admin/users/${u.id}`)}
            mobile={(u) => (
              <div className="flex items-center gap-3">
                <Avatar user={u} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{u.name}</p>
                  <p className="truncate text-xs text-dark-500">@{u.username} · {u.email}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <Flags u={u} />
                    <span className="text-xs text-dark-500">{u._count.products} listings · {u._count.sales} sales · {u._count.purchases} purchases</span>
                  </div>
                </div>
              </div>
            )}
          />
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(n) => set({ page: String(n) })} />
        </>
      )}
    </div>
  );
}
