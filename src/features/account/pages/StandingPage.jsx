import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, Clock, PauseCircle, ShieldCheck, XCircle } from 'lucide-react';
import { accountApi, errorMessage } from '../../../shared/api';
import { Button, ErrorState, Field, Notice, PageHeader, Skeleton, Textarea } from '../../../shared/ui';
import { formatWIB } from '../../../shared/lib/format';
import { SUPPORT_EMAIL } from '../../legal/meta';

function StrikeMeter({ count, max }) {
  return (
    <div className="flex items-center gap-2" aria-label={`${count} of ${max} penalty points`}>
      {Array.from({ length: max }).map((_, i) => (
        <span key={i} className={i < count ? 'h-3 w-10 rounded-full border-2 border-ink bg-red-500' : 'h-3 w-10 rounded-full border-2 border-dark-200 bg-white'} />
      ))}
      <span className="text-sm font-bold">{count} of {max}</span>
    </div>
  );
}

function RequestForm({ onSent }) {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const send = useMutation({
    mutationFn: () => accountApi.requestReactivation(message.trim()),
    onSuccess: () => {
      toast.success('Request sent. We will reply by e-mail.');
      onSent();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const submit = (e) => {
    e.preventDefault();
    if (message.trim().length < 20) return setError('Tell us what happened and how you will avoid it (at least 20 characters).');
    setError('');
    send.mutate();
  };
  return (
    <form noValidate onSubmit={submit} className="card p-5">
      <h2 className="font-display text-lg font-extrabold">Request reactivation</h2>
      <p className="mt-1 text-sm text-dark-600">Spill the Bill reviews every request, usually within 2 days. Be honest and specific.</p>
      <Field label="What happened, and what will you do differently?" error={error} htmlFor="reactivation-message" className="mt-4">
        <Textarea
          id="reactivation-message"
          rows={5}
          maxLength={1000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="I was in hospital and could not ship. From now on I will pause my shop when I can’t ship within 3 days."
          error={!!error}
        />
      </Field>
      <p className="mt-1 text-right text-xs text-dark-400">{message.length}/1000</p>
      <Button type="submit" pop className="mt-3" loading={send.isPending}>Send request</Button>
    </form>
  );
}

/** Account status: strikes, hold status and the reactivation request. */
export default function StandingPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['standing'], queryFn: accountApi.standing });

  if (isLoading) {
    return (
      <div className="page max-w-2xl space-y-4">
        <Skeleton className="h-10 w-56" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }
  if (error) return <div className="page"><ErrorState error={error} onRetry={refetch} /></div>;

  const { suspended, reason, suspendedAt, strikes, strikesToSuspend, windowDays, request } = data;
  const canRequest = suspended && (!request || request.status === 'REJECTED');

  return (
    <div className="page max-w-2xl">
      <Helmet><title>Account status · Spill the Bill</title></Helmet>
      <PageHeader title="Account status" subtitle="Penalty points, restrictions and reactivation" back="/settings" />

      {suspended ? (
        <Notice tone="red" icon={PauseCircle} title="Your account is restricted" className="mb-5">
          <p>{reason}{suspendedAt ? ` · since ${formatWIB(suspendedAt)}` : ''}</p>
          <p className="mt-1">You can still log in and ship orders that are already paid. Selling, buying, negotiating and withdrawals are paused until Spill the Bill reactivates your account.</p>
        </Notice>
      ) : (
        <Notice tone="lime" icon={ShieldCheck} title="Your account is in good shape: no penalty points" className="mb-5">
          Ship paid orders within 3 days and you will never get a penalty point.
        </Notice>
      )}

      <section className="card mb-5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-extrabold">Penalty points</h2>
          <StrikeMeter count={strikes.length} max={strikesToSuspend} />
        </div>
        <p className="mt-2 text-sm text-dark-600">
          You get a penalty point when a paid order is not shipped within 3 days, or when you cancel an order the buyer already paid for. {strikesToSuspend} strikes within {windowDays} days restrict your account.
        </p>
        {strikes.length > 0 ? (
          <ul className="mt-4 divide-y-2 divide-dark-100">
            {strikes.map((s) => (
              <li key={s.id} className="flex items-start gap-3 py-3">
                <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-red-600" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-semibold">{s.label}</p>
                  <p className="text-dark-500">
                    {s.orderCode ? <>Order <Link className="link" to={`/sales/${s.orderId}`}>{s.orderCode}</Link> · </> : null}
                    {formatWIB(s.createdAt)} · counts until {formatWIB(s.expiresAt, { time: false })}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-emerald-700"><CheckCircle2 size={16} /> No strikes in the last {windowDays} days.</p>
        )}
      </section>

      {suspended && request && (
        <section className="card mb-5 p-5">
          <h2 className="font-display text-lg font-extrabold">Your request</h2>
          {request.status === 'PENDING' && (
            <p className="mt-2 flex items-center gap-2 text-sm font-semibold text-amber-700"><Clock size={16} /> Waiting for review · sent {formatWIB(request.createdAt)}</p>
          )}
          {request.status === 'REJECTED' && (
            <div className="mt-2 text-sm">
              <p className="flex items-center gap-2 font-semibold text-red-700"><XCircle size={16} /> Declined {request.decidedAt ? formatWIB(request.decidedAt) : ''}</p>
              {request.adminNote && <p className="mt-1 text-dark-700">“{request.adminNote}”</p>}
              <p className="mt-1 text-dark-500">You can send a new request below.</p>
            </div>
          )}
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-dark-50 p-3 text-sm text-dark-700">{request.message}</p>
        </section>
      )}

      {canRequest && <RequestForm onSent={() => qc.invalidateQueries({ queryKey: ['standing'] })} />}

      {suspended && (
        <p className="mt-5 text-center text-sm text-dark-500">
          Questions? E-mail <a className="link" href={`mailto:${SUPPORT_EMAIL}?subject=Account%20on%20hold`}>{SUPPORT_EMAIL}</a>
        </p>
      )}
    </div>
  );
}
