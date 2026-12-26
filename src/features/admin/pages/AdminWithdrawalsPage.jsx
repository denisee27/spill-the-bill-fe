import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Banknote, Upload, Receipt, CheckCircle2, XCircle, ChevronDown } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { PageHeader, Tabs, StatusPill, ErrorState, EmptyState, Skeleton, Pagination, Button, KeyValue, Notice } from '../../../shared/ui';
import { formatRupiah, formatWIB, timeAgo, mediaUrl } from '../../../shared/lib/format';
import { WITHDRAWAL_STATUS } from '../../../shared/lib/status';
import { Modal } from '../../../shared/components/Modal';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { CopyButton, ReasonDialog, UserLink, totalPages } from '../components/AdminKit';

const TABS = [
  { value: 'PENDING', label: 'To transfer' },
  { value: 'PAID', label: 'Sent' },
  { value: 'REJECTED', label: 'Returned' },
  { value: 'ALL', label: 'All' },
];
const LIMIT = 30;
const BUCKET = { EARNINGS: 'Seller earnings', REFUND: 'Buyer refund' };

function PayDialog({ w, onClose }) {
  const qc = useQueryClient();
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!file) return undefined;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pay = useMutation({
    mutationFn: () => adminApi.markWithdrawalPaid(w.id, file, setProgress),
    onSuccess: () => {
      toast.success('Marked as sent — the user was notified');
      qc.invalidateQueries({ queryKey: ['admin'] });
      onClose();
    },
    onError: (err) => {
      toast.error(errorMessage(err));
      setConfirming(false);
    },
  });

  return (
    <Modal isOpen onClose={onClose} title={confirming ? 'Confirm transfer' : 'Mark as sent'} size="md">
      <div className="space-y-4 pb-2">
        <KeyValue rows={[
          ['Transfer exactly', <span key="a" className="inline-flex items-center gap-1">{formatRupiah(w.netAmount)} <CopyButton text={w.netAmount} label="Copy amount" /></span>, true],
          ['Bank', w.bankName],
          ['Account number', <span key="n" className="inline-flex items-center gap-1 font-mono">{w.accountNumber} <CopyButton text={w.accountNumber} label="Copy account number" /></span>],
          ['Account holder', w.accountHolder],
        ]} />
        {!confirming ? (
          <>
            <p className="text-sm text-dark-600">Transfer the amount from the platform bank account first, then upload the transfer receipt.</p>
            <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            {preview ? (
              <div className="flex items-center gap-3">
                <img src={preview} alt="Receipt preview" className="h-24 w-24 rounded-2xl border-2 border-dark-100 object-cover" />
                <Button variant="outline" size="sm" onClick={() => inputRef.current?.click()}>Change receipt</Button>
              </div>
            ) : (
              <button type="button" onClick={() => inputRef.current?.click()} className="flex w-full flex-col items-center gap-2 rounded-3xl border-2 border-dashed border-dark-200 px-4 py-8 text-sm font-semibold text-dark-600 hover:border-ink">
                <Upload size={22} /> Upload transfer receipt (JPG, PNG or WebP, max 10 MB)
              </button>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={onClose}>Cancel</Button>
              <Button disabled={!file} onClick={() => setConfirming(true)}>Continue</Button>
            </div>
          </>
        ) : (
          <>
            <Notice tone="amber" title="Only confirm after the money has left the bank">
              @{w.user?.username} will be told {formatRupiah(w.netAmount)} was sent to {w.bankName} •••• {w.accountNumber.slice(-4)}. This cannot be undone.
            </Notice>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirming(false)} disabled={pay.isPending}>Back</Button>
              <Button variant="brand" loading={pay.isPending} onClick={() => pay.mutate()}>
                <CheckCircle2 size={16} /> {pay.isPending && progress < 100 ? `Uploading ${progress}%` : 'Yes, I sent it'}
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

function FundingSources({ w }) {
  const sources = w.sources ?? [];
  const covered = sources.reduce((s, x) => s + x.amount, 0);
  if (!sources.length) return <p className="mt-4 rounded-2xl bg-dark-50 p-3 text-xs text-dark-500">No ledger credits found for this withdrawal.</p>;
  return (
    <details className="group mt-4 rounded-2xl border-2 border-dark-100" open={w.status === 'PENDING'}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-3 py-2 text-sm font-bold">
        <span>Source of funds · {sources.length} {sources.length === 1 ? 'credit' : 'credits'}</span>
        <ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="divide-y divide-dark-100 border-t-2 border-dark-100 text-sm">
        {sources.map((s, idx) => (
          <li key={idx} className="space-y-1 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">{s.label}</span>
              {s.order && <Link to={`/admin/orders/${s.order.id}`} className="font-mono text-xs underline">{s.order.code}</Link>}
              {s.order && <span className="text-xs text-dark-500">@{s.order.buyer} → @{s.order.seller}</span>}
              <span className="ml-auto font-bold">{formatRupiah(s.amount)}</span>
            </div>
            {s.payments.map((p) => (
              <div key={p.providerOrderId} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-dark-600">
                <span className="font-semibold uppercase">{p.paymentType ?? 'Midtrans'}</span>
                <span className="flex items-center gap-1 font-mono">Order ID {p.providerOrderId}<CopyButton text={p.providerOrderId} label="Copy Midtrans order ID" /></span>
                {p.transactionId && <span className="flex items-center gap-1 font-mono">Transaction ID {p.transactionId}<CopyButton text={p.transactionId} label="Copy Midtrans transaction ID" /></span>}
                <span>{formatRupiah(p.amount)}{p.paidAt && ` · paid ${formatWIB(p.paidAt)}`}</span>
              </div>
            ))}
            {s.order?.paidWithBalance > 0 && <p className="text-xs text-dark-500">{formatRupiah(s.order.paidWithBalance)} of that order was paid from the buyer’s balance.</p>}
            {!s.payments.length && !s.order?.paidWithBalance && s.note && <p className="text-xs text-dark-500">{s.note}</p>}
            <p className="text-[11px] text-dark-400">Credited {formatWIB(s.createdAt)}</p>
          </li>
        ))}
      </ul>
      {covered < w.amount && <p className="border-t-2 border-dark-100 px-3 py-2 text-xs text-amber-700">Only {formatRupiah(covered)} of {formatRupiah(w.amount)} is traced to credits. Check the user’s ledger before sending.</p>}
    </details>
  );
}

function WithdrawalCard({ w, onPay, onReject, onReceipt }) {
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <UserLink user={w.user} />
            <span className="text-xs text-dark-500">{w.user?.name} · {w.user?.email}</span>
          </div>
          <p className="mt-1 text-xs text-dark-500">{BUCKET[w.bucket] ?? w.bucket} · requested {timeAgo(w.createdAt)} ({formatWIB(w.createdAt)})</p>
        </div>
        <StatusPill map={WITHDRAWAL_STATUS} status={w.status} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <KeyValue rows={[
          ['Amount', formatRupiah(w.amount)],
          ['Bank transfer (BI-FAST)', w.fee ? formatRupiah(w.fee) : 'Free'],
          ['To transfer', formatRupiah(w.netAmount), true],
        ]} />
        <div className="rounded-2xl bg-dark-50 p-3 text-sm">
          <p className="font-bold">{w.bankName}</p>
          <p className="mt-0.5 flex items-center gap-1 font-mono">{w.accountNumber} <CopyButton text={w.accountNumber} label="Copy account number" /></p>
          <p className="flex items-center gap-1 text-dark-600">{w.accountHolder} <CopyButton text={w.accountHolder} label="Copy account holder" /></p>
        </div>
      </div>
      <FundingSources w={w} />
      {w.status === 'REJECTED' && w.rejectReason && <p className="mt-3 text-sm text-red-700">Returned: {w.rejectReason}</p>}
      {w.processedAt && <p className="mt-2 text-xs text-dark-500">Processed {formatWIB(w.processedAt)}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {w.status === 'PENDING' && (
          <>
            <Button variant="outline" size="sm" onClick={() => onReject(w)}><XCircle size={14} /> Reject</Button>
            <Button size="sm" onClick={() => onPay(w)}><Banknote size={14} /> Mark as sent</Button>
          </>
        )}
        {w.proofUrl && <Button variant="ghost" size="sm" onClick={() => onReceipt(mediaUrl(w.proofUrl))}><Receipt size={14} /> View receipt</Button>}
      </div>
    </div>
  );
}

export default function AdminWithdrawalsPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'PENDING';
  const page = Number(params.get('page')) || 1;
  const [paying, setPaying] = useState(null);
  const [rejecting, setRejecting] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'withdrawals', status, page], queryFn: () => adminApi.withdrawals({ status, page, limit: LIMIT }), placeholderData: (p) => p });

  const reject = useMutation({
    mutationFn: ({ id, reason }) => adminApi.rejectWithdrawal(id, reason),
    onSuccess: () => {
      toast.success('Withdrawal returned to the user’s balance');
      qc.invalidateQueries({ queryKey: ['admin'] });
      setRejecting(null);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const pendingTotal = status === 'PENDING' && data ? data.items.reduce((s, w) => s + w.netAmount, 0) : 0;

  return (
    <div>
      <Helmet><title>Withdrawals · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Withdrawals" subtitle={status === 'PENDING' && data ? `${data.total} waiting · ${formatRupiah(pendingTotal)} on this page` : 'Manual bank transfers to sellers and buyers'} />
      <Tabs className="mb-5" tabs={TABS} value={status} onChange={(v) => setParams(v === 'PENDING' ? {} : { status: v })} />
      {status === 'PENDING' && (
        <Notice tone="sky" className="mb-5" title="Oldest first">
          Transfer the “To transfer” amount to the account shown, then mark it as sent with the receipt. Reject only when the account looks wrong — the full amount (including the fee) goes back to the user’s balance.
        </Notice>
      )}
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={Banknote} title={status === 'PENDING' ? 'Nothing to transfer' : 'No withdrawals here'} description={status === 'PENDING' ? 'New withdrawal requests appear here.' : undefined} />
      ) : (
        <>
          <div className="grid gap-4 xl:grid-cols-2">
            {data.items.map((w) => (
              <WithdrawalCard key={w.id} w={w} onPay={setPaying} onReject={setRejecting} onReceipt={setReceipt} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(p) => setParams({ ...(status !== 'PENDING' ? { status } : {}), page: String(p) })} />
        </>
      )}

      {paying && <PayDialog w={paying} onClose={() => setPaying(null)} />}
      <ReasonDialog
        isOpen={!!rejecting}
        onClose={() => setRejecting(null)}
        title="Reject withdrawal"
        intro={rejecting && <>Return <strong>{formatRupiah(rejecting.amount)}</strong> to @{rejecting.user?.username}’s {BUCKET[rejecting.bucket]?.toLowerCase()} balance.</>}
        placeholder="e.g. The account holder name does not match your account."
        confirmLabel="Reject & return money"
        summary={rejecting && `${formatRupiah(rejecting.amount)} goes back to @${rejecting.user?.username}'s balance. They can request again.`}
        loading={reject.isPending}
        onConfirm={(reason) => reject.mutate({ id: rejecting.id, reason })}
      />
      {receipt && <ImageLightbox src={receipt} alt="Transfer receipt" onClose={() => setReceipt(null)} />}
    </div>
  );
}
