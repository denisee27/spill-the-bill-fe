import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Package, ShoppingBag } from 'lucide-react';
import { orderApi } from '../../../shared/api';
import { Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../../../shared/ui';
import { useReveal } from '../../../shared/hooks/useReveal';
import { OrderCard } from '../components/OrderCard';
import { PendingCheckoutBanner } from '../../checkout/components/PendingCheckoutBanner';

const LIMIT = 20;

const CONFIG = {
  buying: {
    title: 'Purchases',
    subtitle: 'Everything you bought. Money stays protected until you confirm.',
    tabs: [
      { value: 'active', label: 'In progress' },
      { value: 'to_pay', label: 'To pay' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled & refunded' },
      { value: 'all', label: 'All' },
    ],
    empty: { icon: ShoppingBag, title: 'No purchases here', description: 'When you buy something it shows up here, with tracking and every next step.', action: <Button to="/browse" pop>Find something</Button> },
  },
  selling: {
    title: 'Sales',
    subtitle: 'Orders from your buyers. Ship on time to keep your profile shining.',
    tabs: [
      { value: 'to_ship', label: 'To ship' },
      { value: 'shipped', label: 'Shipped' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled & refunded' },
      { value: 'all', label: 'All' },
    ],
    empty: { icon: Package, title: 'No sales here yet', description: 'List more items to get your first order. We’ll notify you the moment someone buys.', action: <Button to="/sell/new" pop>List an item</Button> },
  },
};

export default function OrdersPage({ role = 'buying' }) {
  const cfg = CONFIG[role] ?? CONFIG.buying;
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') ?? cfg.tabs[0].value;
  const [page, setPage] = useState(1);

  const query = useQuery({
    queryKey: ['orders', { role, tab, page }],
    queryFn: () => orderApi.list({ role, tab: tab === 'all' ? undefined : tab, page, limit: LIMIT }),
    placeholderData: keepPreviousData,
  });
  const ref = useReveal([query.data?.items?.length, tab, page]);

  const counts = query.data?.tabCounts ?? {};
  const tabs = cfg.tabs.map((t) => ({ ...t, count: ['to_pay', 'to_ship', 'active'].includes(t.value) ? counts[t.value] : undefined }));
  const totalPages = Math.ceil((query.data?.total ?? 0) / LIMIT);

  return (
    <div className="page" ref={ref}>
      <Helmet><title>{cfg.title} · Spill the Bill</title></Helmet>
      <PageHeader title={cfg.title} subtitle={cfg.subtitle} actions={role === 'selling' ? <Button to="/sell" variant="outline" size="sm">My shop</Button> : null} />
      {role === 'buying' && <PendingCheckoutBanner />}
      <Tabs
        className="mb-5"
        tabs={tabs}
        value={tab}
        onChange={(v) => {
          setPage(1);
          setParams(v === cfg.tabs[0].value ? {} : { tab: v }, { replace: true });
        }}
      />

      {query.isLoading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-40" />)}</div>
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={query.refetch} />
      ) : !query.data.items.length ? (
        <EmptyState {...cfg.empty} />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {query.data.items.map((o) => <OrderCard key={o.id} order={o} role={role} />)}
          </div>
          <Pagination page={page} totalPages={totalPages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
        </>
      )}
    </div>
  );
}
