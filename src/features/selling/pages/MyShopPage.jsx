import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import { Eye, EyeOff, ExternalLink, Heart, LayoutDashboard, MessageSquareMore, Package, Pencil, Plus, RefreshCw, Settings, Store, Trash2, Wallet } from 'lucide-react';
import { productApi, errorMessage } from '../../../shared/api';
import { useSellerIdentity } from '../../owner/useSellerIdentity';
import { Avatar, Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, StatusPill, Tabs } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { formatRupiah, mediaUrl, plural, timeAgo } from '../../../shared/lib/format';
import { LISTING_STATUS } from '../../../shared/lib/status';
import { useReveal } from '../../../shared/hooks/useReveal';

const LIMIT = 24;
const TABS = [
  { value: 'ACTIVE', label: 'Active' },
  { value: 'INACTIVE', label: 'Hidden' },
  { value: 'SOLD_OUT', label: 'Sold' },
  { value: 'REMOVED', label: 'Removed' },
];
const EMPTY_COPY = {
  ACTIVE: { title: 'Nothing on sale yet', description: 'List your first item — it takes about two minutes.' },
  INACTIVE: { title: 'No hidden listings', description: 'Hide a listing to take it off sale without deleting it.' },
  SOLD_OUT: { title: 'No sold items yet', description: 'Items that sell out show up here. Restock them to sell again.' },
  REMOVED: { title: 'Nothing removed', description: 'Listings taken down by Spill the Bill appear here with the reason.' },
};

function NotSeller() {
  return (
    <div className="page max-w-2xl">
      <Helmet><title>My shop · Spill the Bill</title></Helmet>
      <div className="card-pop bg-lime p-8 text-center sm:p-10">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white"><Store size={26} /></span>
        <h1 className="h-display mt-4 text-3xl sm:text-4xl">Turn your closet into cash</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-ink/80">Add your phone, pickup address, bank account and couriers once, then list as many items as you like. Buyers pay safely — you get paid when they receive it.</p>
        <Button to="/sell/setup" size="lg" pop className="mt-6">Set up selling</Button>
      </div>
    </div>
  );
}

function ListingCard({ item, onToggle, onDelete, busy }) {
  const { path } = useSellerIdentity();
  const removed = item.status === 'REMOVED';
  return (
    <li data-reveal className="card flex flex-col overflow-hidden">
      <Link to={`/p/${item.slug}`} className="relative block aspect-[4/5] bg-dark-50">
        {item.image ? <img src={mediaUrl(item.image)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <Package size={28} className="absolute inset-0 m-auto text-dark-300" />}
        <StatusPill map={LISTING_STATUS} status={item.status} className="absolute left-2 top-2" />
        {item.pendingOffers > 0 && (
          <span className="sticker absolute right-2 top-2 bg-bubble">{plural(item.pendingOffers, 'negotiation')}</span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-3">
        <p className="line-clamp-1 text-sm font-semibold">{item.name}</p>
        <p className="font-display text-lg font-extrabold">{formatRupiah(item.price)}</p>
        <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-dark-500">
          <span>Stock {item.stock}</span>
          <span className="inline-flex items-center gap-1"><Eye size={12} /> {item.viewCount ?? 0}</span>
          <span className="inline-flex items-center gap-1"><Heart size={12} /> {item.favoriteCount ?? 0}</span>
          <span>{timeAgo(item.createdAt)}</span>
        </p>
        {removed && item.removedReason && <p className="mt-2 rounded-xl bg-red-50 p-2 text-xs text-red-700"><strong>Removed:</strong> {item.removedReason}</p>}
        {item.status === 'INACTIVE' && item.pausedReason === 'NO_REPLY' && <p className="mt-2 rounded-xl bg-amber-50 p-2 text-xs text-amber-800"><strong>Paused by us:</strong> you did not confirm it is still available. Turn it back on if it is.</p>}
        {item.status === 'INACTIVE' && item.pausedReason === 'SOLD_ELSEWHERE' && <p className="mt-2 rounded-xl bg-dark-50 p-2 text-xs text-dark-600"><strong>Sold elsewhere.</strong> Add stock in Edit to sell it again.</p>}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          {!removed && (
            <Button size="sm" variant="outline" to={path(`/sell/${item.id}/edit`)}>
              {item.status === 'SOLD_OUT' ? <><RefreshCw size={13} /> Restock</> : <><Pencil size={13} /> Edit</>}
            </Button>
          )}
          {item.status === 'ACTIVE' && (
            <Button size="sm" variant="ghost" loading={busy} onClick={() => onToggle(item, 'INACTIVE')}><EyeOff size={13} /> Hide</Button>
          )}
          {item.status === 'INACTIVE' && (
            <Button size="sm" variant="ghost" loading={busy} onClick={() => onToggle(item, 'ACTIVE')}><Eye size={13} /> Show</Button>
          )}
          {!removed && (
            <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" aria-label={`Delete ${item.name}`} onClick={() => onDelete(item)}><Trash2 size={13} /></Button>
          )}
        </div>
      </div>
    </li>
  );
}

function ShopView() {
  const { user, owner, path } = useSellerIdentity();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = TABS.some((t) => t.value === params.get('status')) ? params.get('status') : 'ACTIVE';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = { status, page, limit: LIMIT };
  const { data, isLoading, error, refetch, isFetching } = useQuery({ queryKey: ['my-listings', query], queryFn: () => productApi.mine(query), placeholderData: (prev) => prev });
  const [confirm, setConfirm] = useState(null); // { kind: 'hide'|'show'|'delete', item }
  const ref = useReveal([data?.items?.length, status, page]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['my-listings'] });
    qc.invalidateQueries({ queryKey: ['products'] });
    qc.invalidateQueries({ queryKey: ['product'] });
  };

  const toggle = useMutation({
    mutationFn: ({ item, next }) => productApi.setStatus(item.id, next),
    onSuccess: (_, { next }) => {
      invalidate();
      toast.success(next === 'ACTIVE' ? 'Listing is back on sale' : 'Listing hidden');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: (item) => productApi.remove(item.id),
    onSuccess: () => {
      invalidate();
      toast.success('Listing deleted');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const counts = data?.counts ?? {};
  const totalPages = data ? Math.ceil(data.total / LIMIT) : 0;
  const setTab = (value) => setParams({ status: value });

  const stats = [
    { label: 'On sale', value: counts.ACTIVE ?? 0, bg: 'bg-lime-soft' },
    { label: 'Sold out', value: counts.SOLD_OUT ?? 0, bg: 'bg-lilac-soft' },
    { label: 'Hidden', value: counts.INACTIVE ?? 0, bg: 'bg-sky2-soft' },
  ];
  const links = [
    { to: path('/sales'), icon: Package, label: 'Sales' },
    { to: path('/offers?role=selling'), icon: MessageSquareMore, label: 'Negotiations' },
    // Owner Signature money stays in the payment gateway: no wallet.
    owner ? { to: path(''), icon: LayoutDashboard, label: 'To ship' } : { to: '/wallet', icon: Wallet, label: 'Wallet' },
    { to: path('/sell/setup'), icon: Settings, label: owner ? 'Shop settings' : 'Seller settings' },
  ];
  const title = owner ? 'Owner Signature shop' : 'My shop';

  return (
    <div className="page" ref={ref}>
      <Helmet><title>{title} · Spill the Bill</title></Helmet>
      <PageHeader
        title={title}
        subtitle={<span className="inline-flex items-center gap-2"><Avatar user={user} size={22} /> @{user.username}</span>}
        actions={
          <>
            <Button variant="outline" to={`/u/${user.username}`}><ExternalLink size={15} /> Public profile</Button>
            <Button to={path('/sell/new')} pop><Plus size={16} /> List an item</Button>
          </>
        }
      />

      <div className="mb-6 grid gap-3 sm:grid-cols-[repeat(3,minmax(0,1fr))_2fr]">
        {stats.map((s) => (
          <div key={s.label} data-reveal className={`rounded-3xl ${s.bg} p-4`}>
            <p className="text-xs font-bold uppercase tracking-wide text-dark-600">{s.label}</p>
            <p className="font-display text-3xl font-extrabold">{isLoading ? '–' : s.value}</p>
          </div>
        ))}
        <div data-reveal className="grid grid-cols-2 gap-2">
          {links.map(({ to, icon: Icon, label }) => (
            <Link key={to} to={to} className="flex items-center gap-2 rounded-2xl border-2 border-dark-100 px-3 py-2.5 text-sm font-bold transition-colors hover:border-ink">
              <Icon size={16} /> {label}
            </Link>
          ))}
        </div>
      </div>

      <Tabs tabs={TABS.map((t) => ({ value: t.value, label: t.value !== 'REMOVED' && counts[t.value] ? `${t.label} · ${counts[t.value]}` : t.label, count: t.value === 'REMOVED' ? counts.REMOVED ?? 0 : 0 }))} value={status} onChange={setTab} className="mb-5" />

      {isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="aspect-[4/6]" />)}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.items.length ? (
        <EmptyState
          icon={Store}
          title={EMPTY_COPY[status].title}
          description={EMPTY_COPY[status].description}
          action={status === 'ACTIVE' || status === 'SOLD_OUT' ? <Button to={path('/sell/new')} pop><Plus size={16} /> List your first item</Button> : null}
        />
      ) : (
        <>
          <ul className={`grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 ${isFetching ? 'opacity-70' : ''}`}>
            {data.items.map((item) => (
              <ListingCard
                key={item.id}
                item={item}
                busy={toggle.isPending && toggle.variables?.item.id === item.id}
                onToggle={(it, next) => setConfirm({ kind: next === 'ACTIVE' ? 'show' : 'hide', item: it })}
                onDelete={(it) => setConfirm({ kind: 'delete', item: it })}
              />
            ))}
          </ul>
          <Pagination page={page} totalPages={totalPages} onChange={(p) => setParams({ status, page: String(p) })} />
        </>
      )}

      <ConfirmModal
        isOpen={!!confirm}
        variant={confirm?.kind === 'delete' ? 'danger' : confirm?.kind === 'hide' ? 'warning' : 'success'}
        title={confirm?.kind === 'delete' ? 'Delete this listing?' : confirm?.kind === 'hide' ? 'Hide this listing?' : 'Put it back on sale?'}
        message={
          confirm?.kind === 'delete'
            ? `"${confirm.item.name}" and its photos will be deleted for good. Open negotiations are closed. You cannot delete an item with an order in progress.`
            : confirm?.kind === 'hide'
              ? 'Buyers will not see it and open negotiations on it will be closed. You can show it again any time.'
              : 'Buyers will be able to find and buy it again.'
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete' : confirm?.kind === 'hide' ? 'Hide' : 'Show'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          const c = confirm;
          setConfirm(null);
          if (c.kind === 'delete') remove.mutate(c.item);
          else toggle.mutate({ item: c.item, next: c.kind === 'show' ? 'ACTIVE' : 'INACTIVE' });
        }}
      />
    </div>
  );
}

export default function MyShopPage() {
  const { isSeller, user } = useSellerIdentity();
  if (!user) return <div className="page"><Skeleton className="h-40" /></div>;
  return isSeller ? <ShopView /> : <NotSeller />;
}
