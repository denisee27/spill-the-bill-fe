import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, Clock, Loader2, Package, PartyPopper, Truck, XCircle } from 'lucide-react';
import { checkoutApi, errorMessage } from '../../../shared/api';
import { Avatar, Button, Countdown, ErrorState, Notice, PageHeader, Price, DetailPageSkeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { formatRupiah, formatWIB, mediaUrl, plural } from '../../../shared/lib/format';
import { useReveal } from '../../../shared/hooks/useReveal';
import { MidtransPayCard } from '../../payments';
import { etdLabel } from '../lib';

function OrdersList({ checkout, linkToOrders }) {
  return (
    <div className="space-y-3">
      {checkout.orders.map((o) => (
        <div key={o.id} className="card p-4" data-reveal>
          <div className="flex items-center gap-3">
            <Avatar user={o.seller} size={32} />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">@{o.seller.username}</p>
              <p className="text-xs text-dark-500">Order {o.code} · {o.courierName} {o.courierService}{etdLabel(o.courierEtd) ? ` · ${etdLabel(o.courierEtd)}` : ''}</p>
            </div>
            <Price amount={o.total} className="text-sm" />
          </div>
          <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide">
            {o.items.map((i) => (
              <div key={i.id} className="flex min-w-0 flex-shrink-0 items-center gap-2 rounded-2xl bg-dark-50 p-1.5 pr-3">
                {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-10 w-10 rounded-xl object-cover" /> : <div className="h-10 w-10 rounded-xl bg-dark-100" />}
                <span className="max-w-[160px] truncate text-xs font-semibold">{i.name}</span>
              </div>
            ))}
          </div>
          {linkToOrders && (
            <Button to={`/orders/${o.id}`} variant="outline" size="sm" className="mt-3">View order</Button>
          )}
        </div>
      ))}
    </div>
  );
}

function PaidView({ checkout }) {
  const ref = useReveal([]);
  return (
    <div ref={ref} className="mx-auto max-w-2xl">
      <div className="card-pop overflow-hidden" data-reveal>
        <div className="bg-lime p-6 text-center">
          <PartyPopper size={40} className="mx-auto" />
          <h1 className="h-display mt-2 text-3xl">Paid! It’s yours.</h1>
          <p className="mt-1 text-sm font-medium">
            {formatRupiah(checkout.total)} {checkout.amountDue === 0 && checkout.balanceUsed > 0 ? 'paid from your balance' : 'received'} {checkout.paidAt ? `on ${formatWIB(checkout.paidAt)}` : ''}
          </p>
        </div>
        <div className="p-5">
          <p className="label">What happens next</p>
          <ol className="space-y-3 text-sm">
            <li className="flex gap-3"><Package size={18} className="mt-0.5 flex-shrink-0" /><span><strong>The seller{checkout.orders.length > 1 ? 's' : ''} pack{checkout.orders.length > 1 ? '' : 's'} your order</strong> and ship within 3 days. If they don’t, you’re refunded automatically.</span></li>
            <li className="flex gap-3"><Truck size={18} className="mt-0.5 flex-shrink-0" /><span><strong>Track the parcel</strong> on the order page once you get the tracking number.</span></li>
            <li className="flex gap-3"><CheckCircle2 size={18} className="mt-0.5 flex-shrink-0" /><span><strong>Check the item before confirming receipt.</strong> The seller is paid when the order completes. If something is wrong, open a refund claim and add evidence such as an unboxing video or photos.</span></li>
          </ol>
        </div>
      </div>
      <h2 className="mt-8 mb-3 font-display text-xl font-extrabold">{plural(checkout.orders.length, 'order')}</h2>
      <OrdersList checkout={checkout} linkToOrders />
      <div className="mt-6 flex flex-wrap gap-2">
        <Button to="/orders" pop>See my purchases</Button>
        <Button to="/browse" variant="outline">Keep shopping</Button>
      </div>
    </div>
  );
}

export default function PaymentPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const from = params.get('from'); // set by /payment/success|pending|failed (Midtrans redirects)
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [confirmCancel, setConfirmCancel] = useState(false);

  const { data: checkout, isLoading, error, refetch } = useQuery({
    queryKey: ['checkout', id],
    queryFn: () => checkoutApi.get(id),
    // Back from Midtrans with "success" but not settled yet: check more often for a short while.
    refetchInterval: (q) => (q.state.data?.status === 'PENDING_PAYMENT' ? (from === 'success' ? 5_000 : 30_000) : false),
  });

  const cancel = useMutation({
    mutationFn: () => checkoutApi.cancel(id),
    onSuccess: (data) => {
      qc.setQueryData(['checkout', id], data);
      qc.invalidateQueries({ queryKey: ['checkout-pending'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Order cancelled. The items are back on sale.');
      setConfirmCancel(false);
    },
    onError: (err) => {
      setConfirmCancel(false);
      toast.error(errorMessage(err));
      refetch();
    },
  });

  if (isLoading) return <DetailPageSkeleton narrow />;
  if (error) return <div className="page"><ErrorState error={error} onRetry={refetch} /></div>;

  const pending = checkout.status === 'PENDING_PAYMENT';
  const expired = pending && new Date(checkout.expiresAt) <= new Date();

  return (
    <div className="page">
      <Helmet><title>{checkout.status === 'PAID' ? 'Payment received' : 'Pay for your order'} · Spill the Bill</title></Helmet>

      {checkout.status === 'PAID' ? (
        <PaidView checkout={checkout} />
      ) : (
        <div className="mx-auto max-w-2xl">
          <PageHeader title={pending ? 'Pay for your order' : 'Order not paid'} back="/orders" />

          {pending && !expired && from === 'success' && (
            <Notice tone="sky" icon={Loader2} title="Confirming your payment" className="mb-5">
              If you already paid, this page updates by itself in a moment. No need to pay again.
            </Notice>
          )}
          {pending && !expired && from === 'pending' && (
            <Notice tone="amber" icon={Clock} title="Payment not finished yet" className="mb-5">
              Nothing was charged. Scan the QR before the timer runs out to keep your items.
            </Notice>
          )}
          {pending && !expired && from === 'failed' && (
            <Notice tone="red" icon={AlertTriangle} title="Payment didn’t go through" className="mb-5">
              Nothing was charged. You can try again below while your items are still reserved.
            </Notice>
          )}

          {pending && !expired && (
            <>
              <div className="mb-5 flex items-center gap-3 rounded-2xl border-2 border-ink bg-sun-soft p-4">
                <Clock size={22} className="flex-shrink-0" />
                <div className="text-sm">
                  <p className="font-bold">
                    Pay within <Countdown to={checkout.expiresAt} suffix="" expired="a moment" />
                  </p>
                  <p className="text-dark-600">Your items are reserved until {formatWIB(checkout.expiresAt)}. After that they go back on sale.</p>
                </div>
              </div>
              <MidtransPayCard
                checkoutId={checkout.id}
                total={checkout.amountDue ?? checkout.total}
                poll
                hasOpenPayment={checkout.hasOpenPayment}
                autoOpen={params.get('pay') === '1'}
                onPaid={() => {
                  navigate(`/checkout/${checkout.id}`, { replace: true });
                  refetch();
                }}
              />
            </>
          )}

          {(expired || checkout.status === 'EXPIRED') && (
            <Notice tone="gray" icon={Clock} title="The payment window ended" className="mb-5">
              The items were released and may be bought by someone else. If they’re still available, you can order them again.
            </Notice>
          )}
          {checkout.status === 'CANCELLED' && (
            <Notice tone="gray" icon={XCircle} title="You cancelled this order" className="mb-5">
              Nothing was charged. The items are back on sale.
            </Notice>
          )}

          <div className="mt-6 card p-5">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-dark-500">Items</dt><dd className="font-semibold">{formatRupiah(checkout.itemsTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-dark-500">Shipping</dt><dd className="font-semibold">{formatRupiah(checkout.shippingTotal)}</dd></div>
              <div className="flex justify-between border-t-2 border-dark-100 pt-2"><dt className="font-bold">Total</dt><dd><Price amount={checkout.total} className="text-lg" /></dd></div>
              {checkout.balanceUsed > 0 && (
                <>
                  <div className="flex justify-between text-emerald-700"><dt>Paid with balance</dt><dd className="font-semibold">−{formatRupiah(checkout.balanceUsed)}</dd></div>
                  <div className="flex justify-between"><dt className="font-bold">QRIS</dt><dd className="font-semibold">{formatRupiah(checkout.amountDue)}</dd></div>
                </>
              )}
            </dl>
          </div>

          <h2 className="mt-8 mb-3 font-display text-xl font-extrabold">{plural(checkout.orders.length, 'parcel')} in this order</h2>
          <OrdersList checkout={checkout} />

          <div className="mt-6 flex flex-wrap gap-2">
            {pending && !expired && (
              <Button variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirmCancel(true)}>Cancel order</Button>
            )}
            {!pending && <Button to="/browse" variant="outline">Keep shopping</Button>}
            <Link to="/orders" className="btn btn-md btn-ghost">My purchases</Link>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={confirmCancel}
        variant="danger"
        title="Cancel this order?"
        message={`All ${plural(checkout.orders.length, 'parcel')} in this checkout will be cancelled and the items go back on sale. If you already paid, we’ll keep the order instead.`}
        confirmLabel={cancel.isPending ? 'Cancelling…' : 'Cancel order'}
        cancelLabel="Keep it"
        onCancel={() => !cancel.isPending && setConfirmCancel(false)}
        onConfirm={() => !cancel.isPending && cancel.mutate()}
      />
    </div>
  );
}
