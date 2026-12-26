import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Seo } from '../../../shared/components/SEO';
import { profileSeo } from '../seo';
import { CalendarDays, MapPin, Package, Pencil, Store, UserX } from 'lucide-react';
import { productApi, profileApi } from '../../../shared/api';
import { formatDay } from '../../../shared/lib/format';
import { useReveal } from '../../../shared/hooks/useReveal';
import { Avatar, Button, EmptyState, ErrorState, Pagination, Tabs, ListSkeleton, ProfileSkeleton } from '../../../shared/ui';
import { useAuth } from '../../auth/hooks/useAuth';
import { ProductGrid } from '../components/ProductCard';
import { RatingStars } from '../components/RatingStars';
import { RatingDistribution, ReviewList } from '../components/ReviewList';
import { OfficialName, OwnerBadge } from '../../owner/OwnerSignature';

const LIMIT = 24;

function Stat({ value, label }) {
  return (
    <div className="rounded-2xl bg-dark-50 px-4 py-3 text-center">
      <p className="h-display text-2xl">{value}</p>
      <p className="text-xs font-semibold text-dark-500">{label}</p>
    </div>
  );
}

function ListingsTab({ username, sold, isMe }) {
  const [page, setPage] = useState(1);
  const params = { seller: username, page, limit: LIMIT, ...(sold ? { status: 'SOLD' } : { sort: 'newest' }) };
  const q = useQuery({ queryKey: ['products', params], queryFn: () => productApi.browse(params), placeholderData: keepPreviousData });
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (!q.isLoading && !q.data?.items?.length) {
    return sold ? (
      <EmptyState icon={Package} title="Nothing sold yet" description={isMe ? 'Your sold items will show up here.' : 'Sold items will show up here.'} />
    ) : (
      <EmptyState
        icon={Store}
        title={isMe ? 'Your shop is empty' : 'No items for sale right now'}
        description={isMe ? 'List your first item — it takes about two minutes.' : 'Check back later for new drops.'}
        action={isMe && <Button to="/sell/new">List an item</Button>}
      />
    );
  }
  return (
    <>
      <ProductGrid items={q.data?.items ?? []} loading={q.isLoading} showSeller={false} />
      <Pagination page={page} totalPages={q.data?.totalPages} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }); }} />
    </>
  );
}

function ReviewsTab({ username, profile }) {
  const [page, setPage] = useState(1);
  const q = useQuery({ queryKey: ['profile-reviews', username, page], queryFn: () => profileApi.reviews(username, { page, limit: 20 }), placeholderData: keepPreviousData });
  const ref = useReveal([q.data?.items?.length]);
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.isLoading) return <ListSkeleton rows={3} thumb={false} />;
  const total = q.data?.total ?? 0;
  return (
    <div ref={ref} className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div>
        <RatingDistribution distribution={q.data?.distribution} total={total} average={profile.rating} />
      </div>
      <div>
        <ReviewList items={q.data?.items ?? []} emptyTitle="No reviews yet" emptyText="Reviews appear after buyers complete their orders." />
        <Pagination page={page} totalPages={Math.ceil(total / 20)} onChange={setPage} />
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { username } = useParams();
  const [params, setParams] = useSearchParams();
  const { user } = useAuth();
  const tab = ['listings', 'sold', 'reviews'].includes(params.get('tab')) ? params.get('tab') : 'listings';
  const q = useQuery({ queryKey: ['profile', username?.toLowerCase()], queryFn: () => profileApi.get(username), retry: (n, err) => err?.response?.status !== 404 && n < 1 });
  const headerRef = useReveal([q.data?.id]);

  if (q.isLoading) return <ProfileSkeleton />;
  if (q.isError) {
    return (
      <div className="page">
        {q.error?.response?.status === 404 ? (
          <EmptyState icon={UserX} title="We can’t find that profile" description={`There’s no one called @${username} here — the username may have changed.`} action={<Button to="/browse">Browse items</Button>} />
        ) : (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        )}
      </div>
    );
  }

  const p = q.data;
  const isMe = user?.id === p.id;
  const setTab = (t) => {
    const next = new URLSearchParams(params);
    if (t === 'listings') next.delete('tab');
    else next.set('tab', t);
    setParams(next, { replace: true });
  };

  return (
    <div className="page">
      <Seo {...profileSeo(p)} />

      <section ref={headerRef} className={`relative overflow-hidden rounded-[2rem] border-2 border-ink p-6 shadow-pop sm:p-8 ${p.isOfficial ? 'owner-soft' : 'bg-cream'}`}>
        <div className={`pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full ${p.isOfficial ? 'owner-gold opacity-80' : 'bg-lilac'}`} aria-hidden />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div data-reveal><Avatar user={p} size={96} /></div>
          <div data-reveal className="min-w-0 flex-1">
            {p.isOfficial && <OwnerBadge className="mb-2" />}
            <h1 className="h-display truncate text-3xl sm:text-4xl">{p.isOfficial ? <OfficialName seller={p} size={26} /> : p.name}</h1>
            <p className="font-semibold text-dark-600">@{p.username}</p>
            {p.isOfficial && <p className="mt-1 text-sm text-dark-700">Spill the Bill’s own picks, sold and shipped by our team.</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-dark-600">
              {p.rating != null ? (
                <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                  <RatingStars value={p.rating} /> {p.rating} <span className="font-normal text-dark-500">({p.ratingCount})</span>
                </span>
              ) : (
                <span>No reviews yet</span>
              )}
              {p.city && <span className="inline-flex items-center gap-1"><MapPin size={14} /> {p.city}</span>}
              <span className="inline-flex items-center gap-1"><CalendarDays size={14} /> Joined {formatDay(p.joinedAt)}</span>
            </div>
          </div>
          {isMe && (
            <div data-reveal className="flex gap-2">
              <Button variant="outline" size="sm" to="/settings"><Pencil size={14} /> Edit profile</Button>
              <Button variant="primary" size="sm" to="/sell"><Store size={14} /> My shop</Button>
            </div>
          )}
        </div>
        <div className="relative mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Stat value={p.itemsSold} label="Items sold" />
          <Stat value={p.completedSales} label="Completed sales" />
          <Stat value={p.activeListings} label="For sale" />
          <Stat value={p.ratingCount} label="Reviews" />
        </div>
        {p.sellerCancellations > 0 && (
          <p className="relative mt-3 text-xs font-semibold text-dark-500">
            {p.sellerCancellations} {p.sellerCancellations === 1 ? 'order was' : 'orders were'} cancelled by this seller.
          </p>
        )}
      </section>

      <Tabs
        className="mt-8"
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'listings', label: `For sale${p.activeListings ? ` · ${p.activeListings}` : ''}` },
          { value: 'sold', label: 'Sold' },
          { value: 'reviews', label: `Reviews${p.ratingCount ? ` · ${p.ratingCount}` : ''}` },
        ]}
      />

      <div className="mt-6">
        {tab === 'reviews' ? <ReviewsTab username={p.username} profile={p} /> : <ListingsTab key={tab} username={p.username} sold={tab === 'sold'} isMe={isMe} />}
      </div>
    </div>
  );
}
