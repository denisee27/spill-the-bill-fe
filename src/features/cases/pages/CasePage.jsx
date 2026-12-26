import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { CheckCircle2, Clock, Package, Send, ShieldCheck, Truck } from 'lucide-react';
import { caseApi, errorMessage } from '../../../shared/api';
import { Avatar, Button, Countdown, ErrorState, KeyValue, Notice, PageHeader, StatusPill, Textarea, DetailPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, mediaUrl } from '../../../shared/lib/format';
import { CASE_STATUS } from '../../../shared/lib/status';
import { useConfirmDialog } from '../../offers/hooks/useConfirmDialog';
import { activeDeadline, caseTypeLabel, nextSteps, reasonLabel, RESOLUTION_LABEL } from '../lib';
import { MediaThumbs } from '../components/MediaThumbs';
import { AttachButton } from '../components/AttachButton';
import { DecisionModal, ShipReturnModal } from '../components/CaseActionModals';
import { PromisedListing } from '../components/PromisedListing';
import { OwnerBadge } from '../../owner/OwnerSignature';

const OPEN = ['OPEN', 'ESCALATED', 'AWAITING_RETURN', 'RETURN_SHIPPED'];
const MAX_ATTACHMENTS = 6;

function Message({ m, c }) {
  if (m.senderRole === 'SYSTEM') {
    return (
      <li className="flex justify-center">
        <div className="max-w-[90%] rounded-2xl bg-dark-100 px-4 py-2 text-center text-xs font-medium text-dark-600">
          {m.body}
          <span className="mt-0.5 block text-[10px] text-dark-400">{formatWIB(m.createdAt)}</span>
        </div>
      </li>
    );
  }
  const isAdmin = m.senderRole === 'ADMIN';
  const mine = m.mine;
  const party = m.senderRole === 'BUYER' ? c.order.buyer : c.order.seller;
  const name = mine ? 'You' : isAdmin ? 'Spill the Bill' : `@${party?.username ?? m.senderRole.toLowerCase()} (${m.senderRole === 'BUYER' ? 'buyer' : 'seller'})`;
  return (
    <li className={clsx('flex gap-2', mine ? 'flex-row-reverse' : 'flex-row')}>
      {!mine && (isAdmin ? (
        <span className="mt-5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border-2 border-ink bg-lilac"><ShieldCheck size={16} /></span>
      ) : (
        <Avatar user={party} size={32} className="mt-5" />
      ))}
      <div className={clsx('max-w-[80%]', mine && 'items-end text-right')}>
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-dark-500" style={{ justifyContent: mine ? 'flex-end' : 'flex-start' }}>
          {name}
          {isAdmin && <span className="pill bg-lilac text-ink">Spill the Bill Support</span>}
        </p>
        <div className={clsx('inline-block rounded-3xl border-2 px-4 py-2.5 text-left text-sm', mine ? 'rounded-tr-md border-ink bg-ink text-white' : isAdmin ? 'rounded-tl-md border-lilac bg-lilac-soft' : 'rounded-tl-md border-dark-100 bg-white')}>
          <p className="whitespace-pre-wrap break-words">{m.body}</p>
          {m.attachments?.length > 0 && <MediaThumbs urls={m.attachments} size={64} className="mt-2" />}
        </div>
        <p className="mt-1 text-[11px] text-dark-400">{formatWIB(m.createdAt)}</p>
      </div>
    </li>
  );
}

function Composer({ c, onSend, pending }) {
  const [body, setBody] = useState('');
  const [attachments, setAttachments] = useState([]);
  const canChat = c.actions.includes('MESSAGE');
  const open = OPEN.includes(c.status);
  if (!open) return null;
  if (!canChat) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-dark-50 p-4 text-sm text-dark-600">
        <Clock size={16} className="flex-shrink-0" />
        <span>
          Waiting for the {c.turn === 'BUYER' ? 'buyer' : c.turn === 'SELLER' ? 'seller' : 'other side'} to reply. Messages take turns so everyone gets a fair say
          {c.turnDeadline ? <> — they have until <strong>{formatWIB(c.turnDeadline)}</strong>.</> : '.'}
        </span>
      </div>
    );
  }
  const submit = (e) => {
    e.preventDefault();
    if (!body.trim()) return;
    onSend({ body: body.trim(), attachments }, () => {
      setBody('');
      setAttachments([]);
    });
  };
  return (
    <form noValidate onSubmit={submit} className="rounded-3xl border-2 border-ink bg-white p-3">
      <Textarea
        rows={3}
        maxLength={2000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={c.status === 'ESCALATED' ? 'Reply to Spill the Bill — describe what happened and add photos or video.' : 'Write one clear message. The other side replies next.'}
        className="border-0 px-1 focus:border-0"
      />
      {attachments.length > 0 && <MediaThumbs urls={attachments} size={56} className="mb-2 px-1" onRemove={(u) => setAttachments((a) => a.filter((x) => x !== u))} />}
      <div className="flex items-center justify-between gap-2 border-t-2 border-dark-100 pt-2">
        <AttachButton count={attachments.length} max={MAX_ATTACHMENTS} label="Photo / video" onUploaded={(url) => setAttachments((a) => [...a, url].slice(0, MAX_ATTACHMENTS))} />
        <Button type="submit" size="sm" loading={pending} disabled={!body.trim()}>
          <Send size={14} /> Send
        </Button>
      </div>
      <p className="mt-2 px-1 text-[11px] text-dark-400">Phone numbers, e-mails and links are hidden automatically. One message per turn.</p>
    </form>
  );
}

export default function CasePage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { confirm, Dialog } = useConfirmDialog();
  const [decision, setDecision] = useState(null);
  const [shipOpen, setShipOpen] = useState(false);
  const threadEnd = useRef(null);
  const { data: c, isLoading, error, refetch } = useQuery({ queryKey: ['case', id], queryFn: () => caseApi.get(id) });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['case', id] });
    qc.invalidateQueries({ queryKey: ['cases'] });
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['wallet'] });
    if (c?.order?.id) qc.invalidateQueries({ queryKey: ['order', c.order.id] });
  };
  const onError = (err) => {
    toast.error(errorMessage(err));
    refetch();
  };

  const send = useMutation({ mutationFn: ({ body }) => caseApi.message(id, body), onSuccess: (data) => { qc.setQueryData(['case', id], data); refresh(); }, onError });
  const decide = useMutation({
    mutationFn: (body) => caseApi.decide(id, body),
    onSuccess: (data) => { qc.setQueryData(['case', id], data); setDecision(null); refresh(); toast.success('Done — both sides were notified.'); },
    onError,
  });
  const withdraw = useMutation({ mutationFn: () => caseApi.withdraw(id), onSuccess: (data) => { qc.setQueryData(['case', id], data); refresh(); toast.success('Request withdrawn'); }, onError });
  const shipReturn = useMutation({
    mutationFn: (body) => caseApi.shipReturn(id, body),
    onSuccess: (data) => { qc.setQueryData(['case', id], data); setShipOpen(false); refresh(); toast.success('Return shipment saved. The seller was notified.'); },
    onError,
  });
  const received = useMutation({
    mutationFn: (body) => caseApi.returnReceived(id, body),
    onSuccess: (data, body) => { qc.setQueryData(['case', id], data); setDecision(null); refresh(); toast.success(body.received ? 'Return confirmed. The buyer was refunded.' : 'Problem reported. Spill the Bill will review it.'); },
    onError,
  });

  const count = c?.messages?.length ?? 0;
  useEffect(() => {
    if (count) threadEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [count]);

  if (isLoading) return <DetailPageSkeleton narrow />;
  if (error) return <div className="page max-w-3xl"><ErrorState error={error} onRetry={refetch} /></div>;

  const actions = c.actions ?? [];
  const isBuyer = c.role === 'BUYER';
  const deadline = activeDeadline(c);
  const steps = nextSteps(c);
  const open = OPEN.includes(c.status);
  const orderLink = isBuyer ? `/orders/${c.order.id}` : `/sales/${c.order.id}`;
  const busy = decide.isPending || withdraw.isPending || received.isPending;

  const sellerDecisionButtons = ['APPROVE', 'REFUND_NO_RETURN', 'DECLINE', 'REJECT'].filter((a) => actions.includes(a));
  const LABEL = { APPROVE: 'Approve & refund', DECLINE: 'Decline', REFUND_NO_RETURN: 'Issue refund', REJECT: 'Reply with your side' };
  const VARIANT = { APPROVE: 'primary', REFUND_NO_RETURN: 'primary', DECLINE: 'ghost', REJECT: 'ghost' };

  return (
    <div className="page max-w-3xl">
      <Helmet><title>{caseTypeLabel(c.type)} · {c.order.code}</title></Helmet>
      {Dialog}
      <PageHeader
        back="/cases"
        title={caseTypeLabel(c.type)}
        subtitle={<>Order <Link to={orderLink} className="link">{c.order.code}</Link> · {reasonLabel(c.type, c.reason)}</>}
        actions={<StatusPill map={CASE_STATUS} status={c.status} className="text-xs" />}
      />
      {c.order.seller?.isOfficial && (
        <p className="mb-4 flex flex-wrap items-center gap-2 text-sm text-dark-700">
          <OwnerBadge /> The seller is Spill the Bill. Spill the Bill Support reviews this request directly.
        </p>
      )}

      {/* Status + next steps */}
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]">
        {steps && (
          <Notice tone={open ? (c.status === 'ESCALATED' ? 'lilac' : 'amber') : c.resolution === 'FULL_REFUND' || c.resolution === 'PARTIAL_REFUND' ? 'lime' : 'gray'} icon={open ? Clock : CheckCircle2} title={open ? 'What happens next' : RESOLUTION_LABEL[c.resolution] ?? 'Closed'}>
            {steps}
            {!open && c.resolutionNote && <p className="mt-1 italic">“{c.resolutionNote}”</p>}
          </Notice>
        )}
        {deadline && open && (
          <div className="card flex flex-col justify-center px-5 py-3 text-center">
            <p className="text-[11px] font-bold uppercase tracking-wide text-dark-500">{deadline.label}</p>
            <p className="font-display text-xl font-extrabold"><Countdown to={deadline.at} suffix="" expired="Overdue" /></p>
            <p className="text-[11px] text-dark-400">{formatWIB(deadline.at)}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      {(sellerDecisionButtons.length > 0 || actions.includes('SHIP_RETURN') || actions.includes('CONFIRM_RETURN') || actions.includes('WITHDRAW')) && (
        <div className="card-pop mb-6 space-y-3 p-4 sm:p-5">
          {sellerDecisionButtons.length > 0 && (
            <>
              <p className="text-sm font-bold">Your decision</p>
              <div className="flex flex-wrap gap-2">
                {sellerDecisionButtons.map((a) => (
                  <Button key={a} variant={VARIANT[a]} disabled={busy} onClick={() => setDecision(a)} className={a === 'APPROVE' || a === 'REFUND_NO_RETURN' ? 'flex-1' : ''}>
                    {LABEL[a]}
                  </Button>
                ))}
              </div>
            </>
          )}
          {actions.includes('SHIP_RETURN') && (
            <Button size="lg" className="w-full" onClick={() => setShipOpen(true)}>
              <Truck size={18} /> I shipped the item back
            </Button>
          )}
          {actions.includes('CONFIRM_RETURN') && (
            <div className="flex flex-wrap gap-2">
              <Button
                className="flex-1"
                loading={received.isPending}
                onClick={async () => {
                  const ok = await confirm({
                    variant: 'success',
                    title: 'Did the item arrive back?',
                    message: `Confirming refunds the buyer ${formatRupiah(c.order.total)}${c.returnPostage ? ` plus ${formatRupiah(c.returnPostage)} return shipping cost (taken from your earnings)` : ''}. This can’t be undone.`,
                    confirmLabel: 'Yes, I received it',
                  });
                  if (ok) received.mutate({ received: true });
                }}
              >
                <Package size={16} /> I received it
              </Button>
              {actions.includes('DISPUTE_RETURN') && (
                <Button variant="ghost" disabled={busy} onClick={() => setDecision('DISPUTE_RETURN')}>
                  Report a problem
                </Button>
              )}
            </div>
          )}
          {actions.includes('WITHDRAW') && (
            <button
              type="button"
              disabled={busy}
              className="w-full text-center text-sm font-semibold text-dark-500 underline decoration-2 underline-offset-2 hover:text-ink disabled:opacity-50"
              onClick={async () => {
                const ok = await confirm({
                  variant: 'warning',
                  title: 'Withdraw this request?',
                  message: 'The request closes and the order continues as normal. You can’t reopen it.',
                  confirmLabel: 'Withdraw',
                });
                if (ok) withdraw.mutate();
              }}
            >
              Withdraw my request
            </button>
          )}
        </div>
      )}

      {/* Return shipment details */}
      {c.returnTrackingNumber && (
        <div className="card mb-6 p-4">
          <p className="label">Return shipment</p>
          <KeyValue
            rows={[
              ['Courier', c.returnCourier],
              ['Tracking number', c.returnTrackingNumber],
              c.returnPostage ? ['Shipping cost', formatRupiah(c.returnPostage)] : null,
              c.returnShippedAt && ['Shipped', formatWIB(c.returnShippedAt)],
              c.returnReceivedAt && ['Received by seller', formatWIB(c.returnReceivedAt)],
            ]}
          />
        </div>
      )}
      {!isBuyer && c.order.returnAddress && ['AWAITING_RETURN', 'RETURN_SHIPPED'].includes(c.status) && (
        <p className="mb-6 text-xs text-dark-500">The buyer sends the item to your pickup address: {c.order.returnAddress.address}</p>
      )}

      {/* Order summary */}
      <div className="card mb-6 p-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="label mb-0">Order {c.order.code}</p>
          <Link to={orderLink} className="text-xs font-semibold underline">View order</Link>
        </div>
        <ul className="space-y-2">
          {c.order.items.map((i) => (
            <li key={i.id} className="flex items-center gap-3">
              <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-xl bg-dark-100">{i.image && <img src={mediaUrl(i.image)} alt="" className="h-full w-full object-cover" />}</div>
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{i.name}{i.quantity > 1 ? ` × ${i.quantity}` : ''}</span>
              <span className="text-sm font-semibold">{formatRupiah(i.unitPrice * i.quantity)}</span>
            </li>
          ))}
        </ul>
        <KeyValue className="mt-2" rows={[['Shipping', formatRupiah(c.order.shippingFee)], ['Order total', formatRupiah(c.order.total), true], c.refundAmount != null ? ['Refunded', formatRupiah(c.refundAmount), true] : null]} />
      </div>

      {c.type === 'RETURN' && <PromisedListing items={c.order.items} className="mb-6" />}

      {/* Evidence from the opening request */}
      {c.evidence?.length > 0 && (
        <div className="mb-6">
          <p className="label">Evidence</p>
          <MediaThumbs urls={c.evidence} size={88} />
        </div>
      )}

      {/* Thread */}
      <section aria-label="Conversation" className="mb-4 rounded-3xl bg-cream p-4 sm:p-6">
        <p className="mb-4 text-xs font-semibold text-dark-500">
          Conversation between buyer and seller{c.escalatedAt ? ', with Spill the Bill Support stepping in' : ''}. Keep it factual — the whole conversation is used if Spill the Bill has to decide.
        </p>
        <ol className="space-y-4">
          {c.messages.map((m) => <Message key={m.id} m={m} c={c} />)}
        </ol>
        <div ref={threadEnd} />
      </section>

      <Composer c={c} pending={send.isPending} onSend={(body, reset) => send.mutate({ body }, { onSuccess: reset })} />

      <DecisionModal
        decision={decision}
        caseData={c}
        pending={decide.isPending || received.isPending}
        onClose={() => setDecision(null)}
        onSubmit={(message, evidence) => (decision === 'DISPUTE_RETURN' ? received.mutate({ received: false, message }) : decide.mutate({ decision, message: message || undefined, evidence: evidence?.length ? evidence : undefined }))}
      />
      <ShipReturnModal isOpen={shipOpen} caseData={c} pending={shipReturn.isPending} onClose={() => setShipOpen(false)} onSubmit={(body) => shipReturn.mutate(body)} />
    </div>
  );
}
