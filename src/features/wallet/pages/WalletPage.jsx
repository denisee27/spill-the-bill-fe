import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { ArrowDownLeft, ArrowUpRight, Building2, Clock, Landmark, Receipt, ShieldAlert, Wallet } from 'lucide-react';
import { errorMessage, walletApi } from '../../../shared/api';
import { Button, EmptyState, ErrorState, Notice, PageHeader, Pagination, Skeleton, StatusPill } from '../../../shared/ui';
import { formatRupiah, formatWIB, mediaUrl } from '../../../shared/lib/format';
import { WITHDRAWAL_STATUS } from '../../../shared/lib/status';
import { WithdrawModal } from '../components/WithdrawModal';

const LEDGER_PER_PAGE = 20;

/** Friendly ledger labels (see WalletTransaction.type in the backend). */
const ledgerLabel = (t) => {
  switch (t.type) {
    case 'ORDER_RELEASE': return 'Sale completed';
    case 'REFUND_CREDIT': return t.note?.toLowerCase().includes('late payment') ? 'Late payment returned' : 'Refund';
    case 'RETURN_POSTAGE': return t.amount > 0 ? 'Return shipping cost paid back' : 'Return shipping cost paid to buyer';
    case 'WITHDRAWAL': return 'Withdrawal';
    case 'WITHDRAWAL_FEE': return 'Bank transfer fee (BI-FAST)';
    case 'WITHDRAWAL_REVERSAL': return 'Withdrawal returned';
    case 'ADJUSTMENT': return 'Adjustment by Spill the Bill';
    case 'CHECKOUT_PAYMENT': return 'Spent on an order';
    case 'CHECKOUT_PAYMENT_RETURN': return 'Order not paid: balance returned';
    default: return t.type.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
  }
};

const orderLinkFor = (t) => {
  if (!t.orderId) return null;
  if (t.type === 'ORDER_RELEASE' || (t.type === 'RETURN_POSTAGE' && t.amount < 0)) return `/sales/${t.orderId}`;
  return `/orders/${t.orderId}`;
};

const mask = (n) => (n ? `•••• ${String(n).slice(-4)}` : '');

function BalanceCard({ title, icon: Icon, amount, tone, lines, children }) {
  return (
    <div className={clsx('flex flex-col rounded-3xl border-2 border-ink p-5', tone)}>
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide">
        <Icon size={16} /> {title}
      </div>
      <p className="mt-2 font-display text-4xl font-extrabold tracking-tight">{formatRupiah(amount)}</p>
      <ul className="mt-2 space-y-0.5 text-xs text-dark-700">
        {lines.filter(Boolean).map((l) => <li key={l}>{l}</li>)}
      </ul>
      <div className="mt-auto pt-4">{children}</div>
    </div>
  );
}

function Ledger() {
  const [bucket, setBucket] = useState('');
  const [page, setPage] = useState(1);
  const params = { bucket: bucket || undefined, page, limit: LEDGER_PER_PAGE };
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['wallet-ledger', params], queryFn: () => walletApi.ledger(params), placeholderData: (p) => p });
  const totalPages = data ? Math.ceil(data.total / LEDGER_PER_PAGE) : 0;
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-xl font-extrabold">Activity</h2>
        <div className="flex gap-1">
          {[['', 'All'], ['EARNINGS', 'Earnings'], ['REFUND', 'Refunds']].map(([v, l]) => (
            <button key={v} type="button" onClick={() => { setBucket(v); setPage(1); }} className={clsx('rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wide', bucket === v ? 'bg-lime text-ink' : 'text-dark-500 hover:bg-dark-100')}>
              {l}
            </button>
          ))}
        </div>
      </div>
      {isLoading ? (
        <Skeleton className="h-40" />
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data?.items?.length ? (
        <p className="rounded-2xl bg-dark-50 p-6 text-center text-sm text-dark-500">No activity yet. Money from completed sales and refunds shows up here.</p>
      ) : (
        <ul className="card divide-y-2 divide-dark-100">
          {data.items.map((t) => {
            const link = orderLinkFor(t);
            const positive = t.amount > 0;
            return (
              <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                <span className={clsx('flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full', positive ? 'bg-lime-soft' : 'bg-dark-100')}>
                  {positive ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {ledgerLabel(t)} <span className="ml-1 text-[10px] font-bold uppercase tracking-wide text-dark-400">{t.bucket === 'EARNINGS' ? 'Earnings' : 'Refund'}</span>
                  </p>
                  {t.note && <p className="truncate text-xs text-dark-500">{t.note}</p>}
                  <p className="text-[11px] text-dark-400">
                    {formatWIB(t.createdAt)}
                    {link && <> · <Link to={link} className="underline">View order</Link></>}
                  </p>
                </div>
                <span className={clsx('whitespace-nowrap text-sm font-bold', positive ? 'text-emerald-700' : 'text-ink')}>
                  {positive ? '+' : ''}{formatRupiah(t.amount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </section>
  );
}

function Withdrawals({ items }) {
  if (!items?.length) return null;
  return (
    <section className="mb-10">
      <h2 className="mb-3 font-display text-xl font-extrabold">Withdrawals</h2>
      <ul className="card divide-y-2 divide-dark-100">
        {items.map((w) => (
          <li key={w.id} className="px-4 py-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold">
                  {formatRupiah(w.netAmount)} to {w.bankName} {mask(w.accountNumber)}
                </p>
                <p className="text-xs text-dark-500">
                  {w.bucket === 'EARNINGS' ? 'From earnings' : 'From refund balance'} · deducted {formatRupiah(w.amount)}{w.fee ? ` (BI-FAST fee ${formatRupiah(w.fee)})` : ''} · {formatWIB(w.createdAt)}
                </p>
              </div>
              <StatusPill map={WITHDRAWAL_STATUS} status={w.status} className="flex-shrink-0" />
            </div>
            {w.status === 'PAID' && (
              <p className="mt-1 text-xs text-dark-600">
                Sent {w.processedAt ? formatWIB(w.processedAt) : ''}
                {w.proofUrl && <> · <a href={mediaUrl(w.proofUrl)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold underline"><Receipt size={12} /> Transfer receipt</a></>}
              </p>
            )}
            {w.status === 'REJECTED' && <p className="mt-1 text-xs text-red-700">Returned to your balance: {w.rejectReason}</p>}
            {w.status === 'PENDING' && <p className="mt-1 text-xs text-dark-500">We are sending this manually — usually within 1–2 business days.</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function WalletPage() {
  const qc = useQueryClient();
  const [withdrawBucket, setWithdrawBucket] = useState(null);
  const { data: summary, isLoading, error, refetch } = useQuery({ queryKey: ['wallet'], queryFn: walletApi.summary });
  const withdrawals = useQuery({ queryKey: ['withdrawals'], queryFn: walletApi.withdrawals });

  const withdraw = useMutation({
    mutationFn: walletApi.withdraw,
    onSuccess: () => {
      toast.success('Withdrawal requested. We will let you know when it is sent.');
      setWithdrawBucket(null);
      qc.invalidateQueries({ queryKey: ['wallet'] });
      qc.invalidateQueries({ queryKey: ['withdrawals'] });
      qc.invalidateQueries({ queryKey: ['wallet-ledger'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading) {
    return (
      <div className="page max-w-4xl">
        <PageHeader title="Wallet" />
        <div className="grid gap-4 sm:grid-cols-2"><Skeleton className="h-52" /><Skeleton className="h-52" /></div>
      </div>
    );
  }
  if (error) return <div className="page max-w-4xl"><ErrorState error={error} onRetry={refetch} /></div>;

  const { earnings, refund, payoutAccount } = summary;
  const hold = payoutAccount?.holdUntil;
  const canEarnings = earnings.balance >= earnings.minimum && earnings.balance > earnings.fee;
  const canRefund = refund.balance > 0;

  return (
    <div className="page max-w-4xl">
      <Helmet><title>Wallet · Spill the Bill</title></Helmet>
      <PageHeader title="Wallet" subtitle="Your balance from sales and refunds. Spend it at checkout or withdraw it to your bank account." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2">
        <BalanceCard
          title="Earnings"
          icon={Wallet}
          amount={earnings.balance}
          tone="bg-lime-soft"
          lines={[
            earnings.incoming > 0 && `${formatRupiah(earnings.incoming)} on the way from orders in progress`,
            earnings.pendingWithdrawal > 0 && `${formatRupiah(earnings.pendingWithdrawal)} being withdrawn`,
            `Minimum ${formatRupiah(earnings.minimum)} · BI-FAST transfer fee ${formatRupiah(earnings.fee)}`,
          ]}
        >
          <Button className="w-full" onClick={() => setWithdrawBucket('EARNINGS')} disabled={!canEarnings}>Withdraw earnings</Button>
          {!canEarnings && earnings.balance > 0 && <p className="mt-2 text-center text-xs text-dark-500">You can withdraw from {formatRupiah(earnings.minimum)}.</p>}
        </BalanceCard>
        <BalanceCard
          title="Refund balance"
          icon={ArrowDownLeft}
          amount={refund.balance}
          tone="bg-sky2-soft"
          lines={[refund.pendingWithdrawal > 0 && `${formatRupiah(refund.pendingWithdrawal)} being withdrawn`, 'Refunds from cancellations and approved claims', 'Free to withdraw']}
        >
          <Button variant="outline" className="w-full" onClick={() => setWithdrawBucket('REFUND')} disabled={!canRefund}>Withdraw refund</Button>
        </BalanceCard>
      </div>

      {/* Payout account */}
      <div className="card mb-10 flex flex-wrap items-center gap-4 p-4">
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-dark-100"><Landmark size={20} /></span>
        {payoutAccount ? (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">{payoutAccount.bankName} {payoutAccount.accountNumberMasked}</p>
            <p className="text-xs text-dark-500">{payoutAccount.accountHolder}</p>
          </div>
        ) : (
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">No bank account yet</p>
            <p className="text-xs text-dark-500">Add the account we send your money to.</p>
          </div>
        )}
        <Button to="/settings/selling" variant={payoutAccount ? 'ghost' : 'primary'} size="sm">
          <Building2 size={14} /> {payoutAccount ? 'Change' : 'Add bank account'}
        </Button>
        {hold && (
          <Notice tone="amber" icon={ShieldAlert} className="w-full" title="Withdrawals paused for your security">
            Your bank account was changed recently, so withdrawals are paused until {formatWIB(hold)}.
          </Notice>
        )}
      </div>

      {withdrawals.isLoading ? <Skeleton className="mb-10 h-24" /> : <Withdrawals items={withdrawals.data} />}

      {earnings.balance === 0 && refund.balance === 0 && !withdrawals.data?.length && (
        <EmptyState className="mb-10" icon={Clock} title="Nothing to withdraw yet" description="When an order you sold completes, the money lands in Earnings. Refunds land in your refund balance." />
      )}

      <Ledger />

      <WithdrawModal
        isOpen={!!withdrawBucket}
        initialBucket={withdrawBucket ?? 'EARNINGS'}
        summary={summary}
        pending={withdraw.isPending}
        onClose={() => setWithdrawBucket(null)}
        onSubmit={(body) => withdraw.mutate(body)}
      />
    </div>
  );
}
