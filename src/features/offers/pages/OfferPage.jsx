import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { ChevronDown, Clock, BadgeCheck, Info, ShoppingBag, X } from 'lucide-react';
import { errorMessage, offerApi } from '../../../shared/api';
import { Avatar, Button, Countdown, ErrorState, Field, MoneyInput, Notice, PageHeader, StatusPill, DetailPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, mediaUrl, plural } from '../../../shared/lib/format';
import { OFFER_STATUS } from '../../../shared/lib/status';
import { useConfirmDialog } from '../hooks/useConfirmDialog';
import { useAppConfig } from '../../../shared/hooks/useAppConfig';

const PENDING = ['PENDING_SELLER', 'PENDING_BUYER'];

const ACTION_LABEL = {
  OFFER: 'proposed',
  COUNTER: 'countered with',
  ACCEPT: 'accepted',
  REJECT: 'declined',
  END: 'ended the negotiation at',
  CANCEL: 'decided not to buy at',
};

function Rules() {
  const [open, setOpen] = useState(false);
  const { config } = useAppConfig();
  const o = { ttlDays: 7, dealPayDays: 3, maxCounters: 3, rejectLimit: 3, ...config?.offers };
  return (
    <div className="card p-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between text-left text-sm font-bold" aria-expanded={open}>
        <span className="flex items-center gap-2"><Info size={16} /> How negotiation works</span>
        <ChevronDown size={18} className={clsx('transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-dark-600">
          <li>Each side has {o.ttlDays} days to reply, otherwise the negotiation expires.</li>
          <li>Up to {o.maxCounters} counter prices per negotiation in total. After that you can only accept or decline.</li>
          <li>If a seller declines {o.rejectLimit} of your prices on the same item, you can negotiate on it again after 24 hours.</li>
          <li>Once a price is agreed the seller can’t take it back. The buyer has {o.dealPayDays} days to pay, otherwise the accepted offer expires.</li>
          <li>An accepted offer does not reserve the item. The first person to pay gets it.</li>
          <li>If the seller lowers the price below your accepted price, you pay the lower price.</li>
          <li>Negotiation uses amounts only. Buyers and sellers cannot chat.</li>
        </ul>
      )}
    </div>
  );
}

function Timeline({ offer }) {
  const viewerRole = offer.role;
  return (
    <ol className="space-y-3">
      {(offer.events ?? []).map((e) => {
        if (e.actor === 'SYSTEM') {
          const text = { PAID: 'Paid — the item is sold to this buyer', EXPIRE: 'Expired with no reply', CANCEL: e.note || 'Closed by Spill the Bill' }[e.action] ?? e.note ?? e.action;
          return (
            <li key={e.id} className="flex justify-center">
              <span className="rounded-full bg-dark-100 px-3 py-1 text-center text-xs font-semibold text-dark-600">{text} · {formatWIB(e.createdAt)}</span>
            </li>
          );
        }
        const mine = e.actor === viewerRole;
        const who = mine ? 'You' : e.actor === 'BUYER' ? `@${offer.buyer?.username}` : `@${offer.seller?.username}`;
        const tone = e.action === 'ACCEPT' ? 'bg-lime border-ink' : e.action === 'REJECT' || e.action === 'CANCEL' || e.action === 'END' ? 'bg-dark-50 border-dark-200' : mine ? 'bg-ink text-white border-ink' : 'bg-white border-ink';
        return (
          <li key={e.id} className={clsx('flex', mine ? 'justify-end' : 'justify-start')}>
            <div className={clsx('max-w-[80%] rounded-3xl border-2 px-4 py-2.5', mine ? 'rounded-br-md' : 'rounded-bl-md', tone)}>
              <p className={clsx('text-xs font-semibold', mine && e.action !== 'ACCEPT' && !['REJECT', 'CANCEL', 'END'].includes(e.action) ? 'text-white/70' : 'text-dark-500')}>
                {who} {ACTION_LABEL[e.action] ?? e.action.toLowerCase()}
              </p>
              {e.amount != null && <p className="font-display text-2xl font-extrabold">{formatRupiah(e.amount)}</p>}
              <p className={clsx('text-[11px]', mine && e.action !== 'ACCEPT' && !['REJECT', 'CANCEL', 'END'].includes(e.action) ? 'text-white/60' : 'text-dark-400')}>{formatWIB(e.createdAt)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function statusExplainer(offer) {
  const deal = offer.dealPrice ?? offer.amount;
  const isBuyer = offer.role === 'BUYER';
  const until = offer.expiresAt ? formatWIB(offer.expiresAt) : null;
  switch (offer.status) {
    case 'PENDING_SELLER':
      return isBuyer
        ? { tone: 'amber', title: 'Waiting for the seller', body: `The seller can accept, decline or counter${until ? ` until ${until}` : ''}. If they do not reply, the negotiation expires.` }
        : { tone: 'amber', title: 'Your turn to reply', body: `Accept, decline or send a counter price${until ? ` before ${until}` : ''}, or the negotiation expires.` };
    case 'PENDING_BUYER':
      return isBuyer
        ? { tone: 'amber', title: 'The seller sent a counter price', body: `Accept it, counter again or end the negotiation${until ? ` before ${until}` : ''}.` }
        : { tone: 'amber', title: 'Waiting for the buyer', body: `The buyer can accept, counter or end the negotiation${until ? ` until ${until}` : ''}.` };
    case 'ACCEPTED':
      return isBuyer
        ? { tone: 'lime', title: `Offer accepted at ${formatRupiah(deal)}`, body: `Pay${until ? ` before ${until}` : ' soon'}, or the accepted offer expires. The item is not reserved: the first person to pay gets it.` }
        : { tone: 'lime', title: `Offer accepted at ${formatRupiah(deal)}`, body: `The buyer has${until ? ` until ${until}` : ' 3 days'} to pay at this price. We will notify you as soon as they do. Other buyers can still buy at your listed price meanwhile.` };
    case 'COMPLETED':
      return { tone: 'lime', title: 'Bought', body: isBuyer ? 'You bought this item with the agreed price. Track it in your purchases.' : 'The buyer paid. Find the order in your sales.' };
    case 'REJECTED':
      return { tone: 'gray', title: 'Price declined', body: isBuyer ? 'You can negotiate again from the item page or buy it at the listed price. If the seller declines 3 of your prices on this item, negotiation is paused for 24 hours.' : 'You declined this price.' };
    case 'EXPIRED':
      if (offer.closeReason?.startsWith('Not paid')) {
        return { tone: 'gray', title: 'Offer expired', body: isBuyer ? 'You did not pay within the time limit, so the agreed price ended. You can still buy at the listed price or negotiate again.' : 'The buyer did not pay within the time limit.' };
      }
      return { tone: 'gray', title: 'Negotiation expired', body: 'Nobody replied within the time limit.' + (isBuyer ? ' You can negotiate again from the item page.' : '') };
    case 'ENDED':
      return { tone: 'gray', title: 'Negotiation ended', body: offer.closeReason ?? 'The buyer ended the negotiation.' };
    case 'CANCELLED':
      return { tone: 'gray', title: 'Closed', body: offer.closeReason ?? 'This negotiation was cancelled.' };
    default:
      return null;
  }
}

function CounterForm({ offer, maxCounters, onSubmit, pending, onCancel }) {
  const isSeller = offer.role === 'SELLER';
  const min = isSeller ? offer.amount + 1 : offer.counterFloor ?? 1;
  const max = isSeller ? offer.listPrice - 1 : offer.amount - 1;
  const [amount, setAmount] = useState('');
  const invalid = amount !== '' && (amount < min || amount > max);
  const left = Math.max(0, maxCounters - offer.counterCount);
  return (
    <form noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (amount === '' || invalid) return;
        onSubmit(amount);
      }}
      className="space-y-3"
    >
      <Field
        label="Your counter price"
        error={invalid ? `Enter between ${formatRupiah(min)} and ${formatRupiah(max)}.` : null}
        hint={`Between ${formatRupiah(min)} and ${formatRupiah(max)}. ${plural(left, 'counter price')} left in this negotiation${left === 1 ? ' — after this one the other side can only accept or decline' : ''}.`}
      >
        <MoneyInput value={amount} onChange={setAmount} error={invalid} autoFocus />
      </Field>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onCancel}>Back</Button>
        <Button type="submit" className="flex-1" loading={pending} disabled={amount === '' || invalid}>Send counter price</Button>
      </div>
    </form>
  );
}

export default function OfferPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { config } = useAppConfig();
  const maxCounters = config?.offers?.maxCounters ?? 3;
  const { confirm, Dialog } = useConfirmDialog();
  const [countering, setCountering] = useState(false);
  const { data: offer, isLoading, error, refetch } = useQuery({ queryKey: ['offer', id], queryFn: () => offerApi.get(id) });

  const respond = useMutation({
    mutationFn: ({ action, amount }) => offerApi.respond(id, action, amount),
    onSuccess: (_d, { action }) => {
      qc.invalidateQueries({ queryKey: ['offer', id] });
      qc.invalidateQueries({ queryKey: ['offers'] });
      qc.invalidateQueries({ queryKey: ['offer-counts'] });
      qc.invalidateQueries({ queryKey: ['product'] });
      qc.invalidateQueries({ queryKey: ['cart'] });
      setCountering(false);
      toast.success({ ACCEPT: 'Offer accepted!', REJECT: 'Price declined', COUNTER: 'Counter price sent', END: 'Negotiation ended', CANCEL: 'Offer closed' }[action] ?? 'Done');
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      refetch();
    },
  });

  if (isLoading) return <DetailPageSkeleton narrow />;
  if (error) return <div className="page max-w-3xl"><ErrorState error={error} onRetry={refetch} /></div>;

  const isBuyer = offer.role === 'BUYER';
  const other = isBuyer ? offer.seller : offer.buyer;
  const explainer = statusExplainer(offer);
  const actions = offer.actions ?? [];
  const pending = respond.isPending;
  const productGone = offer.product && offer.product.status !== 'ACTIVE' && ['ACCEPTED', ...PENDING].includes(offer.status);

  const run = async (action, opts) => {
    if (opts && !(await confirm(opts))) return;
    respond.mutate({ action });
  };

  return (
    <div className="page max-w-3xl">
      <Helmet><title>Negotiation · {offer.product?.name ?? 'Spill the Bill'}</title></Helmet>
      {Dialog}
      <PageHeader back="/offers" title={isBuyer ? 'Your negotiation' : 'Negotiation received'} subtitle={other ? `with @${other.username}` : undefined} />

      {offer.product && (
        <Link to={`/p/${offer.product.slug}`} className="card mb-4 flex items-center gap-4 p-3 hover:border-ink">
          <div className="h-20 w-16 flex-shrink-0 overflow-hidden rounded-2xl bg-dark-100">
            {offer.product.image && <img src={mediaUrl(offer.product.image)} alt="" className="h-full w-full object-cover" />}
          </div>
          <div className="min-w-0 flex-1">
            <StatusPill map={OFFER_STATUS} status={offer.status} className="mb-1 sm:hidden" />
            <p className="line-clamp-2 font-bold">{offer.product.name}</p>
            <p className="text-sm text-dark-500">
              Listed at <strong className="text-ink">{formatRupiah(offer.listPrice)}</strong>
              {offer.listPriceAtStart !== offer.listPrice && <span> (was {formatRupiah(offer.listPriceAtStart)} when the negotiation started)</span>}
            </p>
          </div>
          <StatusPill map={OFFER_STATUS} status={offer.status} className="hidden flex-shrink-0 sm:inline-flex" />
        </Link>
      )}

      {productGone && (
        <Notice tone="red" icon={X} title="This item is no longer available" className="mb-4">
          It sold out or the seller hid it, so this negotiation can’t go ahead.
        </Notice>
      )}

      {explainer && (
        <Notice tone={explainer.tone} icon={offer.status === 'ACCEPTED' ? BadgeCheck : Clock} title={explainer.title} className="mb-4">
          <p>{explainer.body}</p>
          {PENDING.includes(offer.status) && offer.expiresAt && (
            <p className="mt-1 font-semibold"><Countdown to={offer.expiresAt} suffix=" left to reply" expired="Expired" /></p>
          )}
          {offer.status === 'ACCEPTED' && offer.expiresAt && (
            <p className="mt-1 font-semibold"><Countdown to={offer.expiresAt} suffix=" left to pay" expired="Time is up" /></p>
          )}
        </Notice>
      )}

      {/* Actions */}
      {(actions.length > 0 || (isBuyer && offer.status === 'ACCEPTED')) && (
        <div className="card-pop mb-6 p-4 sm:p-5">
          {isBuyer && offer.status === 'ACCEPTED' && offer.product && (
            <Button size="lg" pop className="mb-3 w-full" variant="lime" onClick={() => navigate(`/checkout?buy=${offer.product.id}`)} disabled={productGone}>
              <ShoppingBag size={18} /> Buy now at {formatRupiah(offer.dealPrice ?? offer.amount)}
            </Button>
          )}
          {countering ? (
            <CounterForm offer={offer} maxCounters={maxCounters} pending={pending} onCancel={() => setCountering(false)} onSubmit={(amount) => respond.mutate({ action: 'COUNTER', amount })} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {actions.includes('ACCEPT') && (
                <Button
                  className="flex-1"
                  loading={pending}
                  onClick={() =>
                    run('ACCEPT', {
                      variant: 'success',
                      title: `Accept ${formatRupiah(offer.amount)}?`,
                      message: isBuyer
                        ? `You agree to buy at this price and have ${config?.offers?.dealPayDays ?? 3} days to pay. The item is not reserved, so check out soon.`
                        : `You can’t take this back. The buyer gets ${config?.offers?.dealPayDays ?? 3} days to pay at this price. Other buyers can still buy at your listed price until someone pays.`,
                      confirmLabel: 'Accept',
                    })
                  }
                >
                  Accept {formatRupiah(offer.amount)}
                </Button>
              )}
              {actions.includes('COUNTER') && (
                <Button variant="outline" className="flex-1" disabled={pending} onClick={() => setCountering(true)}>
                  Counter
                </Button>
              )}
              {actions.includes('REJECT') && (
                <Button
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    run('REJECT', {
                      variant: 'danger',
                      title: 'Decline this price?',
                      message: `The buyer will be told. Declines count toward their limit: after ${config?.offers?.rejectLimit ?? 3} declines on this item they have to wait 24 hours before negotiating again.`,
                      confirmLabel: 'Decline',
                    })
                  }
                >
                  Decline
                </Button>
              )}
              {actions.includes('END') && (
                <Button
                  variant="ghost"
                  disabled={pending}
                  onClick={() => run('END', { variant: 'warning', title: 'End this negotiation?', message: 'The negotiation closes. You can still buy at the listed price or negotiate again later.', confirmLabel: 'End negotiation' })}
                >
                  {offer.status === 'PENDING_SELLER' ? 'Cancel negotiation' : 'End negotiation'}
                </Button>
              )}
              {actions.includes('CANCEL') && (
                <Button
                  variant="ghost"
                  className="text-red-600"
                  disabled={pending}
                  onClick={() =>
                    run('CANCEL', {
                      variant: 'danger',
                      title: 'Not buying at this price?',
                      message: 'The agreed price ends and the seller is told. You can still buy at the listed price later.',
                      confirmLabel: 'Not buying',
                    })
                  }
                >
                  Not buying
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mb-6 rounded-3xl bg-cream p-4 sm:p-6">
        <div className="mb-4 flex items-center justify-between text-xs font-semibold text-dark-500">
          <span className="flex items-center gap-2">{other && <Avatar user={other} size={22} />} Negotiation with @{other?.username}</span>
          <span>{plural(offer.counterCount, 'counter')} of {maxCounters}</span>
        </div>
        <Timeline offer={offer} />
      </div>

      <Rules />
    </div>
  );
}
