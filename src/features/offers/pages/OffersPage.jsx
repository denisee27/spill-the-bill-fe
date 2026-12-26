import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import clsx from 'clsx';
import { Clock, Tag } from 'lucide-react';
import { offerApi } from '../../../shared/api';
import { Avatar, Countdown, EmptyState, ErrorState, Pagination, Skeleton, StatusPill, Tabs, PageHeader, Button } from '../../../shared/ui';
import { formatRupiah, mediaUrl, timeAgo } from '../../../shared/lib/format';
import { OFFER_STATUS } from '../../../shared/lib/status';
import { useReveal } from '../../../shared/hooks/useReveal';
import { useOwnerScope } from '../../owner/useSellerIdentity';

const PER_PAGE = 20;

/** Who has to act next, from the viewer's point of view. */
export function turnText(offer) {
  const mine = (offer.role === 'SELLER' && offer.status === 'PENDING_SELLER') || (offer.role === 'BUYER' && offer.status === 'PENDING_BUYER');
  if (offer.status === 'PENDING_SELLER' || offer.status === 'PENDING_BUYER') return { mine, text: mine ? 'Your turn' : offer.role === 'BUYER' ? "Seller's turn" : "Buyer's turn" };
  if (offer.status === 'ACCEPTED') return { mine: offer.role === 'BUYER', text: offer.role === 'BUYER' ? 'Check out to buy' : 'Waiting for payment' };
  return null;
}

function OfferCard({ offer }) {
  const other = offer.role === 'BUYER' ? offer.seller : offer.buyer;
  const turn = turnText(offer);
  return (
    <Link to={`/offers/${offer.id}`} data-reveal className="card flex gap-4 p-3 transition-colors hover:border-ink sm:p-4">
      <div className="h-24 w-20 flex-shrink-0 overflow-hidden rounded-2xl bg-dark-100 sm:h-28 sm:w-24">
        {offer.product?.image && <img src={mediaUrl(offer.product.image)} alt="" className="h-full w-full object-cover" loading="lazy" />}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones: status pill sits above the name so the name keeps the full width. */}
        <div className="flex flex-col-reverse items-start gap-1 sm:flex-row sm:justify-between sm:gap-2">
          <p className="line-clamp-2 min-w-0 text-sm font-bold">{offer.product?.name ?? 'Listing removed'}</p>
          <StatusPill map={OFFER_STATUS} status={offer.status} className="flex-shrink-0" />
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
          <span className="font-display text-xl font-extrabold">{formatRupiah(offer.dealPrice ?? offer.amount)}</span>
          <span className="whitespace-nowrap text-xs text-dark-500">price {formatRupiah(offer.listPrice)}</span>
        </div>
        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 text-xs text-dark-500">
          {other && (
            <span className="flex items-center gap-1.5">
              <Avatar user={other} size={18} /> @{other.username}
            </span>
          )}
          {turn && <span className={clsx('pill', turn.mine ? 'bg-brand-600 text-white' : 'bg-dark-100 text-dark-600')}>{turn.text}</span>}
          {offer.expiresAt && ['PENDING_SELLER', 'PENDING_BUYER', 'ACCEPTED'].includes(offer.status) ? (
            <span className="flex items-center gap-1"><Clock size={12} /><Countdown to={offer.expiresAt} suffix={offer.status === 'ACCEPTED' ? ' to pay' : ' to reply'} expired="Expiring" /></span>
          ) : (
            <span>{timeAgo(offer.updatedAt)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function OffersPage() {
  const [params, setParams] = useSearchParams();
  // The Owner Signature shop only sells.
  const owner = useOwnerScope();
  const role = owner || params.get('role') === 'selling' ? 'selling' : 'buying';
  const status = params.get('status') === 'closed' ? 'closed' : 'active';
  const [page, setPage] = useState(1);
  const q = { role, status, page, limit: PER_PAGE };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['offers', q], queryFn: () => offerApi.list(q), placeholderData: (prev) => prev });
  // Badge counts for both tabs.
  const buying = useQuery({ queryKey: ['offers', { role: 'buying', status: 'active', page: 1, limit: 1 }], queryFn: () => offerApi.list({ role: 'buying', status: 'active', page: 1, limit: 1 }), enabled: !owner });
  const selling = useQuery({ queryKey: ['offers', { role: 'selling', status: 'active', page: 1, limit: 1 }], queryFn: () => offerApi.list({ role: 'selling', status: 'active', page: 1, limit: 1 }) });
  const ref = useReveal([data?.items?.length, role, status, page]);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
    setPage(1);
  };
  const totalPages = data ? Math.ceil(data.total / PER_PAGE) : 0;

  return (
    <div className="page max-w-3xl">
      <Helmet><title>Negotiations · Spill the Bill</title></Helmet>
      <PageHeader title="Negotiations" subtitle="Negotiate with amounts only — no chat. An accepted offer does not reserve the item: the first person to pay gets it." />
      {!owner && <Tabs
        className="mb-3"
        value={role}
        onChange={(v) => set('role', v)}
        tabs={[
          { value: 'buying', label: 'Buying', count: buying.data?.needsReply },
          { value: 'selling', label: 'Selling', count: selling.data?.needsReply },
        ]}
      />}
      <div className="mb-6 flex gap-2">
        {['active', 'closed'].map((s) => (
          <button key={s} type="button" onClick={() => set('status', s)} className={clsx('rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide', status === s ? 'bg-lime text-ink' : 'text-dark-500 hover:bg-dark-100')}>
            {s === 'active' ? 'Active' : 'Closed'}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-32" />)}</div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.items?.length ? (
        <EmptyState
          icon={Tag}
          title={status === 'active' ? 'No active negotiations' : 'No closed negotiations yet'}
          description={role === 'buying' ? 'See something you like? Tap "Negotiate" on any listing marked Negotiable.' : 'When buyers negotiate on your listings, they show up here.'}
          action={role === 'buying' ? <Button to="/browse" variant="primary">Browse items</Button> : <Button to="/sell" variant="outline">Go to my shop</Button>}
        />
      ) : (
        <div ref={ref} className="space-y-3">
          {data.items.map((o) => <OfferCard key={o.id} offer={o} />)}
        </div>
      )}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}
