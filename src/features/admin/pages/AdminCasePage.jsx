import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Paperclip, Send, X, Film, Gavel, Truck, ExternalLink } from 'lucide-react';
import { adminApi, attachmentApi, errorMessage } from '../../../shared/api';
import { PageHeader, ErrorState, StatusPill, Button, Field, Textarea, Select, MoneyInput, KeyValue, Notice, Avatar, Countdown, DetailPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, mediaUrl } from '../../../shared/lib/format';
import { CASE_STATUS, ORDER_STATUS } from '../../../shared/lib/status';
import { Modal } from '../../../shared/components/Modal';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { Section, UserLink } from '../components/AdminKit';
import { RESOLUTION_LABEL, SELLER_DECISION_LABEL, reasonLabel } from '../components/caseLabels';
import { PromisedListing } from '../../cases/components/PromisedListing';
import { OwnerBadge } from '../../owner/OwnerSignature';

const isVideo = (url) => /\.(mp4|mov|webm)$/i.test(url ?? '');
const OPEN = ['OPEN', 'ESCALATED', 'AWAITING_RETURN', 'RETURN_SHIPPED'];

function Attachments({ urls, onOpenImage }) {
  if (!urls?.length) return null;
  const images = urls.filter((u) => !isVideo(u));
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {urls.map((u) =>
        isVideo(u) ? (
          <video key={u} src={mediaUrl(u)} controls preload="metadata" className="h-40 max-w-full rounded-2xl border-2 border-dark-100 bg-black" />
        ) : (
          <button key={u} type="button" onClick={() => onOpenImage(images.map(mediaUrl), images.indexOf(u))} className="overflow-hidden rounded-2xl border-2 border-dark-100 hover:border-ink">
            <img src={mediaUrl(u)} alt="Evidence" className="h-24 w-24 object-cover" />
          </button>
        )
      )}
    </div>
  );
}

const ROLE_STYLE = {
  BUYER: { label: 'Buyer', bubble: 'bg-sky2-soft', align: 'items-start' },
  SELLER: { label: 'Seller', bubble: 'bg-lilac-soft', align: 'items-start' },
  ADMIN: { label: 'Spill the Bill (you)', bubble: 'bg-ink text-white', align: 'items-end' },
  SYSTEM: { label: 'System', bubble: 'bg-dark-50 text-dark-600 italic', align: 'items-center' },
};

function Composer({ caseId, disabled }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const [askParty, setAskParty] = useState('');
  const [files, setFiles] = useState([]); // { url, type, name }
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const send = useMutation({
    mutationFn: () => adminApi.caseMessage(caseId, { body: body.trim(), attachments: files.map((f) => f.url), ...(askParty ? { askParty } : {}) }),
    onSuccess: () => {
      setBody('');
      setFiles([]);
      setAskParty('');
      qc.invalidateQueries({ queryKey: ['admin', 'case', caseId] });
      toast.success('Message sent');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const upload = async (list) => {
    const picked = Array.from(list ?? []).slice(0, 6 - files.length);
    if (!picked.length) return;
    setUploading(true);
    try {
      for (const file of picked) {
        const res = await attachmentApi.upload(file, 'case');
        setFiles((f) => [...f, { ...res, name: file.name }]);
      }
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="rounded-3xl border-2 border-dark-100 bg-white p-4">
      <Textarea rows={3} value={body} disabled={disabled} onChange={(e) => setBody(e.target.value)} placeholder={disabled ? 'This request is closed.' : 'Write to both parties, or ask one of them a question…'} />
      {files.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {files.map((f) => (
            <span key={f.url} className="chip">
              {f.type === 'VIDEO' ? <Film size={14} /> : <Paperclip size={14} />}
              <span className="max-w-[140px] truncate">{f.name}</span>
              <button type="button" aria-label="Remove attachment" onClick={() => setFiles((all) => all.filter((x) => x.url !== f.url))}><X size={14} /></button>
            </span>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" multiple hidden onChange={(e) => upload(e.target.files)} />
        <Button variant="ghost" size="sm" disabled={disabled || uploading || files.length >= 6} loading={uploading} onClick={() => inputRef.current?.click()}>
          <Paperclip size={14} /> Attach
        </Button>
        <Select value={askParty} onChange={(e) => setAskParty(e.target.value)} disabled={disabled} className="!w-auto !py-1.5 text-xs" aria-label="Ask for a reply">
          <option value="">Info only — no reply needed</option>
          <option value="BUYER">Ask the buyer to reply (2 days)</option>
          <option value="SELLER">Ask the seller to reply (2 days)</option>
        </Select>
        <Button className="ml-auto" size="sm" disabled={disabled || !body.trim()} loading={send.isPending} onClick={() => send.mutate()}>
          <Send size={14} /> Send
        </Button>
      </div>
    </div>
  );
}

function ResolveDialog({ isOpen, onClose, kase, order }) {
  const qc = useQueryClient();
  const isCancel = kase.type === 'CANCEL';
  const options = isCancel
    ? ['FULL_REFUND', 'REJECTED']
    : ['FULL_REFUND', 'PARTIAL_REFUND', ...(['OPEN', 'ESCALATED'].includes(kase.status) ? ['REQUIRE_RETURN'] : []), 'REJECTED'];
  const [resolution, setResolution] = useState(options[0]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const earnings = order?.sellerEarnings;
  const total = kase.order.total;
  const postage = kase.returnShippedAt && kase.returnPostage ? kase.returnPostage : 0;

  const amountError = resolution === 'PARTIAL_REFUND' && (amount === '' || amount < 1 || (earnings != null && amount >= earnings))
    ? `Enter an amount below the seller's earnings${earnings != null ? ` (${formatRupiah(earnings)})` : ''}.`
    : null;
  const noteError = note.trim().length < 5 ? 'Explain the decision (at least 5 characters). Both parties will see it.' : null;

  const effect = useMemo(() => {
    if (isCancel) {
      return resolution === 'FULL_REFUND'
        ? `The order is cancelled and the buyer gets ${formatRupiah(total)} in their refund balance. The listing goes back on sale. The seller receives nothing.`
        : 'The request is closed and the order continues. The seller gets a fresh 1-business-day deadline to ship.';
    }
    switch (resolution) {
      case 'FULL_REFUND':
        return `The order is refunded: the buyer gets ${formatRupiah(total)}${postage ? ` plus ${formatRupiah(postage)} return shipping cost (deducted from the seller's balance)` : ''} in their refund balance. The seller receives nothing for this order.`;
      case 'PARTIAL_REFUND':
        return amount
          ? `The buyer gets ${formatRupiah(amount)} in their refund balance and the order completes. The seller receives ${earnings != null ? formatRupiah(earnings - amount) : 'their earnings minus the refund'}.`
          : 'Enter the refund amount.';
      case 'REQUIRE_RETURN':
        return 'The buyer must ship the item back within 5 business days. They are refunded when the seller confirms receipt (or automatically 10 days after shipping if the seller stays silent). No money moves yet.';
      default:
        return 'The request is closed and the order continues. It completes automatically in 2 days unless the buyer confirms earlier.';
    }
  }, [isCancel, resolution, total, postage, amount, earnings]);

  const resolve = useMutation({
    mutationFn: () => adminApi.resolveCase(kase.id, { resolution, note: note.trim(), ...(resolution === 'PARTIAL_REFUND' ? { refundAmount: Number(amount) } : {}) }),
    onSuccess: () => {
      toast.success('Decision saved');
      qc.invalidateQueries({ queryKey: ['admin'] });
      onClose();
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      setConfirming(false);
    },
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={confirming ? 'Confirm decision' : 'Resolve request'} size="md">
      {!confirming ? (
        <div className="space-y-4 pb-2">
          <div className="grid gap-2">
            {options.map((o) => (
              <label key={o} className={clsx('flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-semibold', resolution === o ? 'border-ink bg-lime-soft' : 'border-dark-100 hover:border-dark-300')}>
                <input type="radio" name="resolution" className="accent-black" checked={resolution === o} onChange={() => setResolution(o)} />
                {o === 'REJECTED' ? (isCancel ? 'Reject — order continues' : 'Reject — no refund') : RESOLUTION_LABEL[o]}
              </label>
            ))}
          </div>
          {resolution === 'PARTIAL_REFUND' && (
            <Field label="Refund amount" error={amount !== '' ? amountError : null} hint={earnings != null ? `Must be below the seller's earnings of ${formatRupiah(earnings)}.` : undefined}>
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
          )}
          <Field label="Decision note" hint="Shown to the buyer and the seller.">
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. The photos show the stain was not mentioned in the listing." />
          </Field>
          <Notice tone="sky" title="What happens">{effect}</Notice>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button disabled={!!amountError || !!noteError} onClick={() => setConfirming(true)}>Review decision</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          <KeyValue rows={[
            ['Order', kase.order.code],
            ['Decision', RESOLUTION_LABEL[resolution] ?? resolution, true],
            resolution === 'PARTIAL_REFUND' && ['Refund to buyer', formatRupiah(amount), true],
          ]} />
          <Notice tone="amber" title="This is final">{effect}</Notice>
          <p className="rounded-2xl bg-dark-50 p-3 text-sm text-dark-700">“{note.trim()}”</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>Back</Button>
            <Button variant={resolution === 'REJECTED' ? 'primary' : 'brand'} loading={resolve.isPending} onClick={() => resolve.mutate()}>
              <Gavel size={16} /> Confirm decision
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function AdminCasePage() {
  const { id } = useParams();
  const [lightbox, setLightbox] = useState(null);
  const [resolving, setResolving] = useState(false);
  const { data: kase, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'case', id], queryFn: () => adminApi.case(id) });
  const orderId = kase?.order?.id;
  const { data: order } = useQuery({ queryKey: ['admin', 'order', orderId], queryFn: () => adminApi.order(orderId), enabled: !!orderId });

  if (isLoading) return <DetailPageSkeleton admin />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const open = OPEN.includes(kase.status);
  const openImage = (images, index) => setLightbox({ images, index });

  return (
    <div>
      <Helmet><title>{`Case ${kase.order.code} · Admin · Spill the Bill`}</title></Helmet>
      <PageHeader
        back="/admin/cases"
        title={`${kase.type === 'CANCEL' ? 'Cancellation' : 'Claim'} · ${kase.order.code}`}
        subtitle={`${reasonLabel(kase.type, kase.reason)} · opened ${formatWIB(kase.createdAt)}`}
        actions={
          <>
            <StatusPill map={CASE_STATUS} status={kase.status} className="self-center" />
            {open && <Button variant="brand" onClick={() => setResolving(true)}><Gavel size={16} /> Resolve</Button>}
          </>
        }
      />
      {kase.order.seller?.isOfficial && (
        <Notice tone="amber" className="mb-5" title={<span className="inline-flex flex-wrap items-center gap-2"><OwnerBadge /> The seller is Spill the Bill</span>}>
          This is an Owner Signature order, so there is no seller to wait for: decide it here with Resolve. A refund goes to the buyer’s refund balance; nothing is taken from a wallet.
        </Notice>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {kase.status === 'ESCALATED' && (
            <Notice tone="lilac" title="Waiting for your decision">
              {kase.turn ? <>Waiting for the <strong>{kase.turn.toLowerCase()}</strong> to reply{kase.turnDeadline && <> · <Countdown to={kase.turnDeadline} /></>}.</> : 'Ask either party for more information, or resolve the request.'}
            </Notice>
          )}
          {!open && (
            <Notice tone="gray" title={`${RESOLUTION_LABEL[kase.resolution] ?? 'Closed'}${kase.refundAmount ? ` · ${formatRupiah(kase.refundAmount)}` : ''}`}>
              {kase.resolutionNote || 'No note.'} {kase.resolvedAt && <span className="text-dark-500">({formatWIB(kase.resolvedAt)})</span>}
            </Notice>
          )}

          {kase.type === 'RETURN' && (
            <Section title="Evidence: who has the stronger proof?">
              <div className="grid gap-4 sm:grid-cols-2">
                {[
                  ['BUYER', 'Buyer (unboxing video, photos)', 'bg-sky2-soft'],
                  ['SELLER', 'Seller (shipping photos, packing video)', 'bg-bubble-soft'],
                ].map(([role, label, bg]) => {
                  const urls = [...new Set([...(role === 'SELLER' ? kase.order.shipProof ?? [] : []), ...kase.messages.filter((m) => m.senderRole === role).flatMap((m) => m.attachments ?? [])])];
                  return (
                    <div key={role} className={clsx('rounded-2xl p-3', bg)}>
                      <p className="mb-2 text-xs font-extrabold uppercase tracking-wide">{label}</p>
                      {urls.length ? <Attachments urls={urls} onOpenImage={openImage} /> : <p className="text-sm text-dark-500">No files yet. Ask them in the conversation.</p>}
                    </div>
                  );
                })}
              </div>
              <PromisedListing items={kase.order.items} className="mt-4" />
            </Section>
          )}

          <Section title="Conversation">
            <ol className="space-y-4">
              {kase.messages.map((m) => {
                const st = ROLE_STYLE[m.senderRole] ?? ROLE_STYLE.SYSTEM;
                return (
                  <li key={m.id} className={clsx('flex flex-col', st.align)}>
                    <span className="mb-1 text-[11px] font-bold uppercase tracking-wide text-dark-500">{st.label} · {formatWIB(m.createdAt)}</span>
                    <div className={clsx('max-w-[90%] whitespace-pre-wrap rounded-3xl px-4 py-3 text-sm', st.bubble)}>
                      {m.body}
                      <Attachments urls={m.attachments} onOpenImage={openImage} />
                    </div>
                  </li>
                );
              })}
            </ol>
          </Section>

          <Composer caseId={kase.id} disabled={!open} />
        </div>

        <aside className="space-y-4">
          <Section title="Order" actions={<Link to={`/admin/orders/${kase.order.id}`} className="inline-flex items-center gap-1 text-sm font-semibold hover:underline">Open <ExternalLink size={13} /></Link>}>
            <div className="mb-3 flex items-center gap-2">
              <StatusPill map={ORDER_STATUS} status={kase.order.status} />
            </div>
            <ul className="mb-3 space-y-2">
              {kase.order.items.map((i) => (
                <li key={i.id} className="flex items-center gap-3 text-sm">
                  {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-12 w-12 rounded-xl object-cover" /> : <span className="h-12 w-12 rounded-xl bg-dark-100" />}
                  <span className="min-w-0 flex-1 truncate font-semibold">{i.name}</span>
                  <span className="text-xs">{i.quantity}× {formatRupiah(i.unitPrice)}</span>
                </li>
              ))}
            </ul>
            <KeyValue rows={[
              ['Items', formatRupiah(kase.order.itemsSubtotal)],
              ['Shipping', formatRupiah(kase.order.shippingFee)],
              ['Buyer paid', formatRupiah(kase.order.total), true],
              order && [`Platform fee (${order.commissionRate}%)`, formatRupiah(order.commissionAmount)],
              order && ['Seller earnings', formatRupiah(order.sellerEarnings), true],
              ['Courier', [kase.order.courierName, kase.order.trackingNumber].filter(Boolean).join(' · ') || '—'],
            ]} />
          </Section>

          <Section title="People">
            <div className="space-y-3 text-sm">
              {[['Buyer', kase.order.buyer], ['Seller', kase.order.seller]].map(([label, u]) => (
                <div key={label} className="flex items-center gap-3">
                  <Avatar user={u} size={34} />
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-dark-500">{label}</p>
                    <UserLink user={u} />
                    {u?.isOfficial && <OwnerBadge className="ml-2" />}
                  </div>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Request">
            <KeyValue rows={[
              ['Type', kase.type === 'CANCEL' ? 'Cancellation' : 'Return'],
              ['Reason', reasonLabel(kase.type, kase.reason)],
              ['Seller response', kase.sellerDecision ? SELLER_DECISION_LABEL[kase.sellerDecision] ?? kase.sellerDecision : 'No response yet'],
              kase.respondBy && open && ['Seller must respond by', formatWIB(kase.respondBy)],
              kase.escalatedAt && ['Escalated', formatWIB(kase.escalatedAt)],
            ]} />
            {kase.evidence?.length > 0 && (
              <div className="mt-3">
                <p className="label">Evidence from buyer</p>
                <Attachments urls={kase.evidence} onOpenImage={openImage} />
              </div>
            )}
          </Section>

          {(kase.returnShipBy || kase.returnTrackingNumber || kase.order.returnAddress) && kase.type === 'RETURN' && (
            <Section title={<span className="inline-flex items-center gap-2"><Truck size={18} /> Return</span>}>
              <KeyValue rows={[
                kase.returnShipBy && ['Ship back by', formatWIB(kase.returnShipBy)],
                kase.returnCourier && ['Courier', kase.returnCourier],
                kase.returnTrackingNumber && ['Tracking number', <span key="t" className="font-mono">{kase.returnTrackingNumber}</span>],
                kase.returnShippedAt && ['Shipped', formatWIB(kase.returnShippedAt)],
                kase.returnPostage != null && kase.returnShippedAt && ['Return shipping cost', formatRupiah(kase.returnPostage)],
                kase.returnReceivedAt && ['Received', formatWIB(kase.returnReceivedAt)],
              ]} />
              {kase.order.returnAddress && (
                <p className="mt-3 rounded-2xl bg-dark-50 p-3 text-xs text-dark-700">
                  <strong>Return address:</strong> {kase.order.returnAddress.name} · {kase.order.returnAddress.phone}<br />
                  {kase.order.returnAddress.address}
                </p>
              )}
            </Section>
          )}
        </aside>
      </div>

      {resolving && <ResolveDialog isOpen={resolving} onClose={() => setResolving(false)} kase={kase} order={order} />}
      {lightbox && <ImageLightbox images={lightbox.images} initialIndex={lightbox.index} onClose={() => setLightbox(null)} />}
    </div>
  );
}
