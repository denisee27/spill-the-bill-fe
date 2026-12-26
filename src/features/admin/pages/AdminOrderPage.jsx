import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { PageHeader, ErrorState, StatusPill, KeyValue, Notice, Avatar, DetailPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, formatWeight, mediaUrl } from '../../../shared/lib/format';
import { ORDER_STATUS, CASE_STATUS } from '../../../shared/lib/status';
import { Section, UserLink, CopyButton } from '../components/AdminKit';
import { RESOLUTION_LABEL, reasonLabel } from '../components/caseLabels';

const PAYMENT_TONE = { PAID: 'green', PENDING: 'amber', FAILED: 'red', EXPIRED: 'gray', CANCELLED: 'gray', REFUNDED: 'gray', PARTIALLY_REFUNDED: 'gray' };
const PAYMENT_STATUS = Object.fromEntries(Object.entries(PAYMENT_TONE).map(([k, tone]) => [k, { label: k.replace('_', ' ').toLowerCase(), tone }]));
const LEDGER_TYPE = {
  ORDER_RELEASE: 'Added to seller earnings',
  REFUND_CREDIT: 'Refund',
  RETURN_POSTAGE: 'Return shipping cost',
};

function Address({ a }) {
  if (!a) return <p className="text-sm text-dark-500">—</p>;
  return (
    <p className="text-sm">
      {a.name && <strong>{a.name}</strong>} {a.phone && <span className="text-dark-500">· {a.phone}</span>}
      <br />
      <span className="text-dark-700">{[a.address, a.city, a.province, a.postalCode].filter(Boolean).join(', ')}</span>
    </p>
  );
}

export default function AdminOrderPage() {
  const { id } = useParams();
  const { data: o, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'order', id], queryFn: () => adminApi.order(id) });

  if (isLoading) return <DetailPageSkeleton admin />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const who = (userId) => (userId === o.buyer?.id ? `@${o.buyer.username} (buyer)` : userId === o.seller?.id ? `@${o.seller.username} (seller)` : userId);
  const timeline = [
    ['Created', o.createdAt],
    ['Paid', o.paidAt],
    ['Accepted', o.acceptedAt],
    ['Ship deadline', o.status === 'PAID' || o.status === 'ACCEPTED' ? o.shipDeadline : null],
    ['Shipped', o.shippedAt],
    ['Delivered', o.deliveredAt],
    ['Auto-completes', ['SHIPPED', 'DELIVERED'].includes(o.status) ? o.autoCompleteAt : null],
    ['Completed', o.completedAt],
    ['Cancelled', o.cancelledAt],
    ['Refunded', o.refundedAt],
  ].filter(([, v]) => v);

  return (
    <div>
      <Helmet><title>{`Order ${o.code} · Admin · Spill the Bill`}</title></Helmet>
      <PageHeader back="/admin/orders" title={`Order ${o.code}`} subtitle={`Created ${formatWIB(o.createdAt)}`} actions={<StatusPill map={ORDER_STATUS} status={o.status} className="self-center" />} />

      {o.status === 'CANCELLED' && (
        <Notice tone="gray" className="mb-6" title={o.cancelReasonLabel ?? 'Cancelled'}>{o.cancelNote || 'No note.'}</Notice>
      )}
      {o.openCase && (
        <Notice tone="lilac" className="mb-6" title="This order has an open request">
          <Link to={`/admin/cases/${o.openCase.id}`} className="link">Open the {o.openCase.type === 'CANCEL' ? 'cancellation' : 'return'} request</Link>
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          <Section title="Items">
            <ul className="space-y-3">
              {o.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 text-sm">
                  {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <span className="h-14 w-14 rounded-xl bg-dark-100" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{i.name}</p>
                    <p className="text-xs text-dark-500">
                      {i.quantity} × {formatRupiah(i.unitPrice)}
                      {i.unitPrice < i.listPrice && <> · listed at {formatRupiah(i.listPrice)} (negotiated)</>}
                    </p>
                  </div>
                  <strong>{formatRupiah(i.unitPrice * i.quantity)}</strong>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Status history">
            <ol className="relative space-y-4 border-l-2 border-dark-100 pl-5">
              {(o.history ?? []).map((h, idx) => (
                <li key={idx} className="relative">
                  <span className="absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-ink bg-lime" />
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill map={ORDER_STATUS} status={h.status} short />
                    <span className="text-xs text-dark-500">{formatWIB(h.createdAt)}{h.actor && ` · ${h.actor.toLowerCase()}`}</span>
                  </div>
                  {h.notes && <p className="mt-1 text-sm text-dark-700">{h.notes}</p>}
                </li>
              ))}
            </ol>
          </Section>

          <Section title="Shipping">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="label">Ship from</p>
                <Address a={o.shipFrom} />
              </div>
              <div>
                <p className="label">Ship to</p>
                <Address a={o.shipTo} />
              </div>
            </div>
            <KeyValue className="mt-4" rows={[
              ['Courier', [o.courier?.name, o.courier?.service].filter(Boolean).join(' ') || '—'],
              o.courier?.etd && ['Estimate', `${o.courier.etd} days`],
              ['Tracking number', o.trackingNumber ? <span key="t" className="font-mono">{o.trackingNumber}</span> : '—'],
              o.trackingStatus && ['Latest tracking', o.trackingStatus],
              o.trackingCheckedAt && ['Checked', formatWIB(o.trackingCheckedAt)],
              o.chargeableWeightGrams && ['Chargeable weight', formatWeight(o.chargeableWeightGrams)],
            ]} />
            {o.tracking?.history?.length > 0 && (
              <ul className="mt-4 space-y-2 rounded-2xl bg-dark-50 p-3 text-xs">
                {o.tracking.history.map((t, idx) => (
                  <li key={idx}><strong>{t.at}</strong> — {t.description}{t.city && ` (${t.city})`}</li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Payments">
            {o.payments?.length ? (
              <ul className="divide-y divide-dark-100 text-sm">
                {o.payments.map((p) => (
                  <li key={p.providerOrderId} className="flex flex-wrap items-center gap-3 py-2">
                    <span className="flex min-w-0 flex-col">
                      <span className="flex items-center gap-1 font-mono text-xs">Order ID {p.providerOrderId} <CopyButton text={p.providerOrderId} label="Copy Midtrans order ID" /></span>
                      {p.transactionId && <span className="flex items-center gap-1 font-mono text-[11px] text-dark-500">Transaction ID {p.transactionId} <CopyButton text={p.transactionId} label="Copy Midtrans transaction ID" /></span>}
                    </span>
                    <StatusPill map={PAYMENT_STATUS} status={p.status} />
                    <span className="text-xs text-dark-500">{p.paymentType ?? '—'}</span>
                    <span className="ml-auto font-bold">{formatRupiah(p.amount)}</span>
                    <span className="w-full text-xs text-dark-500">Started {formatWIB(p.createdAt)}{p.paidAt && ` · paid ${formatWIB(p.paidAt)}`}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-dark-500">No payment attempts.</p>
            )}
            {o.paidFromBalance > 0 && <p className="mt-2 text-sm"><strong>{formatRupiah(o.paidFromBalance)}</strong> of this order was paid from the buyer’s balance{o.payments?.some((p) => p.status === 'PAID') ? ', the rest by QRIS.' : ' (no QRIS payment).'}</p>}
            <p className="mt-2 text-xs text-dark-500">IDs match the Midtrans dashboard. One payment covers every order in the same checkout.</p>
          </Section>

          <Section title="Money movements">
            {o.ledger?.length ? (
              <ul className="divide-y divide-dark-100 text-sm">
                {o.ledger.map((l, idx) => (
                  <li key={idx} className="flex flex-wrap items-center gap-3 py-2">
                    <span className="font-semibold">{LEDGER_TYPE[l.type] ?? l.type}</span>
                    <span className="text-xs text-dark-500">{who(l.userId)} · {l.bucket === 'EARNINGS' ? 'earnings' : 'refund'} balance</span>
                    <span className={`ml-auto font-bold ${l.amount < 0 ? 'text-red-600' : 'text-emerald-700'}`}>{l.amount > 0 ? '+' : ''}{formatRupiah(l.amount)}</span>
                    {l.note && <span className="w-full text-xs text-dark-500">{l.note} · {formatWIB(l.createdAt)}</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-dark-500">No balance changes yet. Money is held until the order completes, is cancelled or refunded.</p>
            )}
          </Section>
        </div>

        <aside className="space-y-6">
          <Section title="Money">
            <KeyValue rows={[
              ['Items', formatRupiah(o.itemsSubtotal)],
              ['Shipping paid by buyer', o.freeShipping ? 'Free shipping' : formatRupiah(o.shippingFee)],
              o.freeShipping && ['Courier cost (seller pays)', formatRupiah(o.shippingCost)],
              ['Buyer paid', formatRupiah(o.total), true],
              [`Platform fee (${o.commissionRate}% of items)`, formatRupiah(o.commissionAmount)],
              ...(o.feeBreakdown ? [o.feeBreakdown.processing, o.feeBreakdown.service].map((f) => [`  · ${f.label} ${f.percent}%`, formatRupiah(f.amount)]) : []),
              ['Seller earnings', formatRupiah(o.sellerEarnings), true],
              o.refundedAmount != null && o.refundedAmount > 0 && ['Refunded to buyer', formatRupiah(o.refundedAmount)],
              o.releasedAt && ['Paid to seller', formatWIB(o.releasedAt)],
            ]} />
          </Section>

          <Section title="People">
            <div className="space-y-3 text-sm">
              {[['Buyer', o.buyer], ['Seller', o.seller]].map(([label, u]) => (
                <div key={label} className="flex items-center gap-3">
                  <Avatar user={u} size={34} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-dark-500">{label}</p>
                    <UserLink user={u} />
                    {u?.name && <p className="truncate text-xs text-dark-500">{u.name}</p>}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Timeline">
            <KeyValue rows={timeline.map(([k, v]) => [k, formatWIB(v)])} />
            {o.completionExtended && <p className="mt-2 text-xs text-dark-500">The buyer extended the confirmation window.</p>}
          </Section>

          {o.cases?.length > 0 && (
            <Section title="Requests">
              <ul className="space-y-2 text-sm">
                {o.cases.map((c) => (
                  <li key={c.id}>
                    <Link to={`/admin/cases/${c.id}`} className="flex flex-col gap-1 rounded-2xl bg-dark-50 p-3 hover:bg-dark-100">
                      <span className="flex items-center justify-between gap-2">
                        <strong>{c.type === 'CANCEL' ? 'Cancellation' : 'Return'}</strong>
                        <StatusPill map={CASE_STATUS} status={c.status} />
                      </span>
                      <span className="text-xs text-dark-600">{reasonLabel(c.type, c.reason)} · {formatWIB(c.createdAt)}</span>
                      {c.resolution && <span className="text-xs">{RESOLUTION_LABEL[c.resolution] ?? c.resolution}{c.refundAmount ? ` · ${formatRupiah(c.refundAmount)}` : ''}</span>}
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {o.checkoutId && (
            <p className="text-xs text-dark-500">
              Checkout <span className="font-mono">{o.checkoutId}</span>
              <Link to={`/admin/transactions?q=${o.payments?.[0]?.providerOrderId ?? ''}`} className="ml-2 inline-flex items-center gap-1 font-semibold hover:underline">payments <ExternalLink size={11} /></Link>
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
