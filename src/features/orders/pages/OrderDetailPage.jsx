import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import {
  CheckCircle2, Clock, Copy, CreditCard, LifeBuoy, MapPin, PackageCheck, Printer, RotateCcw, Star, Timer, Truck, XCircle, Ban,
} from 'lucide-react';
import { checkoutApi, errorMessage, orderApi } from '../../../shared/api';
import { Avatar, Button, Countdown, ErrorState, KeyValue, PageHeader, Price, StatusPill, DetailPageSkeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { CASE_STATUS, ORDER_STATUS } from '../../../shared/lib/status';
import { formatRupiah, formatWIB, formatWeight, mediaUrl, timeAgo } from '../../../shared/lib/format';
import { salesFeeLabel } from '../../../shared/lib/fees';
import { OrderStepper } from '../components/OrderStepper';
import { TrackingTimeline } from '../components/TrackingTimeline';
import { ShipModal } from '../components/ShipModal';
import { CancelOrderModal } from '../components/CancelOrderModal';
import { MediaThumbs } from '../../cases/components/MediaThumbs';
import { OpenCaseModal } from '../components/OpenCaseModal';
import { ReviewModal } from '../components/ReviewModal';
import { CASE_TYPE_LABEL, NEXT_TONE, copyText, nextStep, orderHelp } from '../lib';
import { etdLabel } from '../../checkout/lib';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { SUPPORT_EMAIL, TERMS_VERSION } from '../../legal/meta';
import { OfficialName, OwnerBadge } from '../../owner/OwnerSignature';
import { useSellerIdentity } from '../../owner/useSellerIdentity';

const ACTOR = { BUYER: 'Buyer', SELLER: 'Seller', SYSTEM: 'Spill the Bill', ADMIN: 'Spill the Bill' };

function Section({ title, icon: Icon, children, className }) {
  return (
    <section className={clsx('card p-4 sm:p-5', className)}>
      {title && <h2 className="mb-3 flex items-center gap-2 font-display text-lg font-extrabold">{Icon && <Icon size={18} />} {title}</h2>}
      {children}
    </section>
  );
}

function AddressBlock({ label, a, full }) {
  return (
    <div>
      <p className="label">{label}</p>
      {full && a.name ? (
        <>
          <p className="text-sm font-bold">{a.name}{a.phone ? <span className="font-medium text-dark-500"> · {a.phone}</span> : null}</p>
          <p className="text-sm text-dark-600">{a.address}</p>
        </>
      ) : (
        <p className="text-sm text-dark-600">{[a.city, a.province].filter(Boolean).join(', ')}</p>
      )}
    </div>
  );
}

const PAID_WITH = { QRIS: 'QRIS', BALANCE: 'your balance', BALANCE_QRIS: 'your balance and QRIS' };

export default function OrderDetailPage({ role: routeRole = 'buying' }) {
  const { id } = useParams();
  const qc = useQueryClient();
  const [modal, setModal] = useState(null); // 'ship' | 'cancel' | 'case-cancel' | 'case-return' | 'review'
  const [confirm, setConfirm] = useState(null); // { title, message, confirmLabel, variant, run }
  const [acceptedReceipt, setAcceptedReceipt] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const { path } = useSellerIdentity();
  const { data: order, isLoading, error, refetch } = useQuery({ queryKey: ['order', id], queryFn: () => orderApi.get(id) });

  const action = useMutation({
    mutationFn: ({ run }) => run(),
    onSuccess: (data, { success }) => {
      if (data?.id === id) qc.setQueryData(['order', id], data);
      qc.invalidateQueries({ queryKey: ['order', id] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      if (success) toast.success(success);
      setModal(null);
      setConfirm(null);
    },
    onError: (err) => {
      setConfirm(null);
      toast.error(errorMessage(err));
      refetch();
    },
  });
  const run = (fn, success) => action.mutate({ run: fn, success });

  if (isLoading) return <DetailPageSkeleton />;
  if (error) return <div className="page"><ErrorState error={error} onRetry={refetch} /></div>;

  const isSeller = order.role === 'SELLER';
  if (isSeller && routeRole !== 'selling') return <Navigate to={`/sales/${id}`} replace />;
  if (!isSeller && routeRole === 'selling') return <Navigate to={`/orders/${id}`} replace />;

  const step = nextStep(order, order.role);
  const has = (a) => order.actions.includes(a);
  const help = orderHelp(order, order.role);
  const other = isSeller ? order.buyer : order.seller;
  const images = order.items.map((i) => mediaUrl(i.image)).filter(Boolean);

  const copyResi = async () => {
    if (await copyText(order.trackingNumber)) toast.success('Tracking number copied');
  };

  // ── Action buttons, most important first ──────────────────────────────────
  const buttons = [];
  if (has('PAY')) buttons.push(<Button key="pay" to={`/checkout/${order.checkoutId}`} pop><CreditCard size={16} /> Pay now</Button>);
  if (has('ACCEPT')) {
    buttons.push(
      <Button key="accept" pop onClick={() => setConfirm({
        title: 'Accept this order?',
        message: `You’re committing to ship with ${order.courier.name} ${order.courier.service}${order.shipDeadline ? ` before ${formatWIB(order.shipDeadline)}` : ''}. After accepting, the buyer can only cancel with your approval.`,
        confirmLabel: 'Accept order',
        variant: 'success',
        run: () => run(() => orderApi.accept(id), 'Order accepted — time to pack it!'),
      })}><CheckCircle2 size={16} /> Accept order</Button>
    );
  }
  if (has('SHIP')) buttons.push(<Button key="ship" pop onClick={() => setModal('ship')}><Truck size={16} /> Enter tracking number</Button>);
  if (has('PRINT_LABEL')) buttons.push(<Button key="label" variant="outline" onClick={() => window.open(path(`/sales/${id}/label`), '_blank', 'noopener')}><Printer size={16} /> Print label</Button>);
  if (has('CONFIRM_RECEIVED')) {
    buttons.push(
      <Button key="confirm" pop onClick={() => { setAcceptedReceipt(false); setConfirm({
        title: 'Got everything in good condition?',
        message: `This completes the order and pays @${order.seller.username}. If there’s a problem, report it before confirming.`,
        confirmLabel: 'Yes, order received',
        variant: 'success',
        receipt: true,
        run: () => run(() => orderApi.confirm(id, TERMS_VERSION), 'Order completed. Thanks for shopping preloved!'),
      }); }}><PackageCheck size={16} /> Order received</Button>
    );
  }
  if (has('REVIEW')) buttons.push(<Button key="review" pop onClick={() => setModal('review')}><Star size={16} /> Leave a review</Button>);
  if (has('VIEW_CASE') && order.openCase) buttons.push(<Button key="case" to={`/cases/${order.openCase.id}`} pop={isSeller}><LifeBuoy size={16} /> {order.openCase.type === 'CANCEL' ? 'View cancellation request' : 'View problem report'}</Button>);
  if (has('OPEN_RETURN')) buttons.push(<Button key="return" variant="outline" onClick={() => setModal('case-return')}><RotateCcw size={16} /> Report a problem</Button>);
  if (order.status === 'COMPLETED' && !isSeller) buttons.push(<a key="support" className="btn btn-md btn-outline" href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Help with order ${order.code}`)}`}><LifeBuoy size={16} /> Email support</a>);
  if (has('EXTEND')) {
    buttons.push(
      <Button key="extend" variant="ghost" onClick={() => setConfirm({
        title: 'Need more time?',
        message: `We’ll push the automatic completion back by 3 days${order.autoCompleteAt ? ` (from ${formatWIB(order.autoCompleteAt)})` : ''}. You can only do this once.`,
        confirmLabel: 'Extend by 3 days',
        variant: 'primary',
        run: () => run(() => orderApi.extend(id), 'Extended by 3 days'),
      })}><Timer size={16} /> Extend by 3 days</Button>
    );
  }
  if (has('REQUEST_CANCEL')) buttons.push(<Button key="reqcancel" variant="ghost" onClick={() => setModal('case-cancel')}><Ban size={16} /> Ask to cancel</Button>);
  if (has('CANCEL')) buttons.push(<Button key="cancel" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setModal('cancel')}><XCircle size={16} /> Cancel order</Button>);
  if (has('CANCEL_CHECKOUT')) {
    buttons.push(
      <Button key="cancelcheckout" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setConfirm({
        title: 'Cancel this unpaid order?',
        message: 'Every parcel in this checkout is cancelled and the items go back on sale. If your payment already went through, we keep the order.',
        confirmLabel: 'Cancel order',
        variant: 'danger',
        run: () => run(() => checkoutApi.cancel(order.checkoutId), 'Order cancelled'),
      })}><XCircle size={16} /> Cancel order</Button>
    );
  }

  return (
    <div className="page">
      <Helmet><title>Order {order.code} · Spill the Bill</title></Helmet>
      <PageHeader
        back={isSeller ? '/sales' : '/orders'}
        title={<>Order <span className="whitespace-nowrap">{order.code}</span></>}
        subtitle={`${isSeller ? 'Sold to' : 'Bought from'} @${other?.username} · placed ${formatWIB(order.createdAt)}`}
        actions={<StatusPill map={ORDER_STATUS} status={order.status} />}
      />

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* Next step */}
          <section className={clsx('rounded-3xl border-2 p-5', NEXT_TONE[step.tone] ?? NEXT_TONE.gray, step.urgent && 'border-ink shadow-pop')}>
            <p className="font-display text-xl font-extrabold">{step.title}</p>
            {step.text && <p className="mt-1 text-sm text-dark-700">{step.text}</p>}
            {step.deadline && (
              <p className="mt-3 inline-flex items-start gap-1.5 rounded-2xl bg-white/80 px-3 py-1.5 text-xs font-semibold">
                <Clock size={14} className="mt-px flex-shrink-0" />
                <span>{step.deadlineLabel}: <span className="whitespace-nowrap">{formatWIB(step.deadline)}</span> · <Countdown to={step.deadline} className="whitespace-nowrap font-bold" /></span>
              </p>
            )}
            {buttons.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{buttons}</div>}
          </section>

          {!['CANCELLED', 'REFUNDED', 'PENDING_PAYMENT'].includes(order.status) && (
            <Section><OrderStepper order={order} /></Section>
          )}

          <Section title={`Items (${order.items.reduce((s, i) => s + i.quantity, 0)})`}>
            <ul className="divide-y-2 divide-dark-100">
              {order.items.map((i) => {
                const imgIndex = images.indexOf(mediaUrl(i.image));
                return (
                  <li key={i.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <button type="button" onClick={() => imgIndex >= 0 && setLightbox(imgIndex)} className="flex-shrink-0" aria-label={`View photo of ${i.name}`}>
                      {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-16 w-16 rounded-2xl object-cover" /> : <div className="h-16 w-16 rounded-2xl bg-dark-100" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      {i.productId ? <Link to={`/p/${i.productId}`} className="line-clamp-2 text-sm font-semibold hover:underline">{i.name}</Link> : <p className="line-clamp-2 text-sm font-semibold">{i.name}</p>}
                      <p className="text-xs text-dark-500">Qty {i.quantity}{i.offerId ? ' · negotiated price' : ''}</p>
                    </div>
                    <Price amount={i.unitPrice * i.quantity} strike={i.listPrice > i.unitPrice ? i.listPrice * i.quantity : null} className="text-sm" />
                  </li>
                );
              })}
            </ul>
            {isSeller && order.buyerNote && <p className="mt-3 rounded-2xl bg-dark-50 p-3 text-sm"><span className="font-bold">Note from buyer:</span> {order.buyerNote}</p>}
          </Section>

          {(order.trackingNumber || ['SHIPPED', 'DELIVERED', 'COMPLETED'].includes(order.status)) && (
            <Section>
              <TrackingTimeline order={order} />
            </Section>
          )}

          {order.history?.length > 0 && (
            <Section title="Timeline">
              <ol className="space-y-3">
                {[...order.history].reverse().map((h, i) => (
                  <li key={`${h.createdAt}-${i}`} className="flex gap-3 text-sm">
                    <span className={clsx('mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full', i === 0 ? 'bg-ink' : 'bg-dark-300')} />
                    <div className="min-w-0">
                      <p className={i === 0 ? 'font-semibold' : 'text-dark-700'}>{h.notes || ORDER_STATUS[h.status]?.label || h.status}</p>
                      <p className="text-[11px] text-dark-400">{ACTOR[h.actor] ?? 'Update'} · {formatWIB(h.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>

        <aside className="space-y-5">
          <Section>
            <div className="flex items-center gap-3">
              <Avatar user={other} size={44} />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-dark-500">{isSeller ? 'Buyer' : 'Seller'}</p>
                {!isSeller && order.isOfficial ? (
                  <Link to={`/u/${other?.username}`} className="hover:underline"><OfficialName seller={other} /></Link>
                ) : (
                  <Link to={`/u/${other?.username}`} className="font-bold hover:underline">@{other?.username}</Link>
                )}
              </div>
            </div>
            {order.isOfficial && (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-xs text-dark-600">
                <OwnerBadge /> {isSeller ? 'Owner Signature order: no fee, no penalty points.' : 'Sold and shipped by Spill the Bill.'}
              </p>
            )}
            {help && <p className="mt-3 text-xs leading-relaxed text-dark-600">{help}</p>}
            <p className="mt-2 text-xs text-dark-500">
              Questions about this order? Email <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Order ${order.code}`)}`} className="font-semibold underline">{SUPPORT_EMAIL}</a>
            </p>
          </Section>

          <Section title="Shipping" icon={MapPin}>
            <div className="space-y-4">
              <div>
                <p className="label">Courier</p>
                <p className="text-sm font-bold">{order.courier.name} {order.courier.service}</p>
                <p className="text-xs text-dark-500">{[etdLabel(order.courier.etd) && `Estimated ${etdLabel(order.courier.etd)}`, order.chargeableWeightGrams && formatWeight(order.chargeableWeightGrams)].filter(Boolean).join(' · ')}</p>
                {order.trackingNumber && (
                  <button type="button" onClick={copyResi} className="mt-2 inline-flex items-center gap-2 rounded-full border-2 border-dark-200 px-3 py-1 font-mono text-sm font-bold hover:border-ink">
                    {order.trackingNumber} <Copy size={13} />
                  </button>
                )}
              </div>
              {order.shipProof?.length > 0 && (
                <div>
                  <p className="label">{isSeller ? 'Your shipping photos' : 'Packed by the seller'}</p>
                  <p className="mb-2 text-xs text-dark-500">{isSeller ? 'Your proof of what you sent.' : 'Photos the seller took of your item before shipping. Compare them with what you receive.'}</p>
                  <MediaThumbs urls={order.shipProof} size={64} />
                </div>
              )}
              <AddressBlock label="Ship to" a={order.shipTo} full />
              <AddressBlock label="Ships from" a={order.shipFrom} full={isSeller} />
            </div>
          </Section>

          <Section title={isSeller ? (order.isOfficial ? 'Sale amount' : 'Your earnings') : 'Payment'}>
            {isSeller && order.isOfficial ? (
              <>
                <KeyValue
                  rows={[
                    ['Items', formatRupiah(order.itemsSubtotal)],
                    ['Shipping paid by buyer', order.freeShipping ? 'Rp0 (free shipping)' : formatRupiah(order.shippingFee)],
                    ['Fees', 'Rp0 (Owner Signature)'],
                    ['Spill the Bill receives', formatRupiah(order.total), true],
                    order.refundedAmount ? ['Refunded to the buyer', formatRupiah(order.refundedAmount)] : null,
                  ]}
                />
                <p className="mt-3 text-xs text-dark-500">
                  Pay the courier{order.shippingCost ? ` about ${formatRupiah(order.shippingCost)}` : ''} at drop-off. The payment stays in the Midtrans balance; nothing is added to a wallet.
                </p>
              </>
            ) : isSeller ? (
              <>
                <KeyValue
                  rows={[
                    ['Items', formatRupiah(order.itemsSubtotal)],
                    ['Shipping paid by buyer', order.freeShipping ? 'Rp0 (free shipping)' : formatRupiah(order.shippingFee)],
                    [salesFeeLabel(order.commissionRate), `−${formatRupiah(order.commissionAmount)}`],
                    ['You earn', formatRupiah(order.sellerEarnings), true],
                  ]}
                />
                <p className="mt-3 text-xs text-dark-500">
                  You pay the courier{order.shippingCost ? ` about ${formatRupiah(order.shippingCost)}` : ''} when you drop off the parcel.{' '}
                  {order.releasedAt ? `Added to your earnings on ${formatWIB(order.releasedAt)}.` : ['CANCELLED', 'REFUNDED'].includes(order.status) ? 'No earnings from this order.' : 'Added to your earnings when the order completes.'}
                </p>
              </>
            ) : (
              <>
                <KeyValue
                  rows={[
                    ['Items', formatRupiah(order.itemsSubtotal)],
                    ['Shipping', order.freeShipping ? 'Free (seller pays)' : formatRupiah(order.shippingFee)],
                    ['Total', formatRupiah(order.total), true],
                    order.refundedAmount ? ['Refunded', formatRupiah(order.refundedAmount)] : null,
                  ]}
                />
                <p className="mt-3 text-xs text-dark-500">
                  {order.paidAt ? `Paid with ${PAID_WITH[order.paidWith] ?? 'QRIS'} on ${formatWIB(order.paidAt)}. ` : ''}
                  {order.refundedAmount ? 'Refunds go to your refund balance in the wallet — withdraw any time, free.' : 'Held safely until the order completes.'}
                </p>
                {order.refundedAmount > 0 && <Button to="/wallet" variant="outline" size="sm" className="mt-3">Open wallet</Button>}
              </>
            )}
          </Section>

          {order.cases?.length > 0 && (
            <Section title="Requests" icon={LifeBuoy}>
              <ul className="space-y-2">
                {order.cases.map((c) => (
                  <li key={c.id}>
                    <Link to={`/cases/${c.id}`} className="flex items-center justify-between gap-2 rounded-2xl border-2 border-dark-100 p-3 hover:border-ink">
                      <span className="min-w-0">
                        <span className="block text-sm font-bold">{CASE_TYPE_LABEL[c.type] ?? 'Request'}</span>
                        <span className="block text-[11px] text-dark-500">Opened {timeAgo(c.createdAt)}</span>
                      </span>
                      <StatusPill map={CASE_STATUS} status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </aside>
      </div>

      <ShipModal isOpen={modal === 'ship'} onClose={() => setModal(null)} order={order} loading={action.isPending} onSubmit={(resi, proof) => run(() => orderApi.ship(id, resi, proof), 'Marked as shipped. The buyer has been told.')} />
      <CancelOrderModal
        isOpen={modal === 'cancel'}
        onClose={() => setModal(null)}
        order={order}
        role={order.role}
        loading={action.isPending}
        onSubmit={(reason) => run(() => orderApi.cancel(id, reason || undefined), isSeller ? 'Order cancelled. The buyer was refunded.' : 'Order cancelled. Your refund is in your wallet.')}
      />
      <OpenCaseModal isOpen={modal === 'case-cancel'} onClose={() => setModal(null)} order={order} type="CANCEL" />
      <OpenCaseModal isOpen={modal === 'case-return'} onClose={() => setModal(null)} order={order} type="RETURN" />
      {has('REVIEW') && <ReviewModal isOpen={modal === 'review'} onClose={() => setModal(null)} order={order} />}
      <ConfirmModal
        isOpen={!!confirm}
        variant={confirm?.variant}
        title={confirm?.title}
        message={confirm?.message}
        confirmation={confirm?.receipt && <TermsCheckbox checked={acceptedReceipt} onChange={setAcceptedReceipt} disabled={action.isPending}>
          I received and checked my items and understand how the seller gets paid under the
        </TermsCheckbox>}
        confirmDisabled={action.isPending || (confirm?.receipt && !acceptedReceipt)}
        confirmLabel={action.isPending ? 'Working…' : confirm?.confirmLabel}
        onCancel={() => !action.isPending && setConfirm(null)}
        onConfirm={() => !action.isPending && (!confirm?.receipt || acceptedReceipt) && confirm?.run()}
      />
      {lightbox !== null && <ImageLightbox images={images} initialIndex={lightbox} onClose={() => setLightbox(null)} />}
    </div>
  );
}
