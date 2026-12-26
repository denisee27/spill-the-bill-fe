import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckCircle2, UserCheck, XCircle } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { Avatar, Button, EmptyState, ErrorState, PageHeader, Pagination, Skeleton, Tabs } from '../../../shared/ui';
import { formatWIB, timeAgo } from '../../../shared/lib/format';
import { useConfirm } from '../../../shared/hooks/useConfirm';
import { ReasonDialog, UserLink, totalPages } from '../components/AdminKit';

const TABS = [
  { value: 'PENDING', label: 'To review' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Declined' },
  { value: 'ALL', label: 'All' },
];
const LIMIT = 30;

function RequestCard({ r }) {
  const qc = useQueryClient();
  const { confirm, Dialog } = useConfirm();
  const [rejecting, setRejecting] = useState(false);
  const decide = useMutation({
    mutationFn: (body) => adminApi.decideReactivation(r.id, body),
    onSuccess: (_, body) => {
      toast.success(body.approve ? 'Account reactivated, the user was told' : 'Request declined, the user was told');
      setRejecting(false);
      qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const approve = async () => {
    const ok = await confirm({
      title: `Reactivate @${r.user.username}?`,
      message: 'Their account becomes active again and their penalty points are cleared. Their listings stay paused until they turn them back on.',
      confirmLabel: 'Reactivate',
      variant: 'success',
    });
    if (ok) decide.mutate({ approve: true });
  };

  return (
    <article className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start gap-3">
        <Avatar user={r.user} size={44} />
        <div className="min-w-0 flex-1">
          <p className="font-bold"><UserLink user={r.user} /></p>
          <p className="text-xs text-dark-500">{r.user.email} · sent {timeAgo(r.createdAt)}</p>
          <p className="mt-1 text-sm text-dark-700">
            Restricted: {r.user.suspendedReason ?? '—'}{r.user.suspendedAt ? ` · since ${formatWIB(r.user.suspendedAt)}` : ''}
          </p>
          <p className="text-xs font-semibold text-dark-500">{r.totalStrikes} penalty point{r.totalStrikes === 1 ? '' : 's'} in total</p>
        </div>
      </div>
      <p className="mt-3 whitespace-pre-line rounded-2xl bg-dark-50 p-3 text-sm text-dark-800">{r.message}</p>
      {r.status === 'PENDING' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button pop onClick={approve} loading={decide.isPending && decide.variables?.approve}><CheckCircle2 size={16} /> Reactivate</Button>
          <Button variant="ghost" className="text-red-600" disabled={decide.isPending} onClick={() => setRejecting(true)}><XCircle size={16} /> Decline</Button>
        </div>
      ) : (
        <p className="mt-3 text-sm font-semibold">
          {r.status === 'APPROVED' ? 'Reactivated' : 'Declined'} {r.decidedAt ? formatWIB(r.decidedAt) : ''}
          {r.adminNote ? <span className="font-normal text-dark-600"> · “{r.adminNote}”</span> : null}
        </p>
      )}
      <ReasonDialog
        isOpen={rejecting}
        onClose={() => setRejecting(false)}
        title={`Decline @${r.user.username}’s request?`}
        intro="The account stays restricted. The user sees your note and can send a new request."
        label="Note to the user"
        placeholder="Too many complaints from buyers this month."
        confirmLabel="Decline request"
        loading={decide.isPending}
        onConfirm={(note) => decide.mutate({ approve: false, note })}
      />
      <Dialog />
    </article>
  );
}

/** Suspended users asking to be reactivated. */
export default function AdminReactivationsPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? 'PENDING';
  const page = Number(params.get('page') ?? 1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'reactivations', status, page],
    queryFn: () => adminApi.reactivations({ status, page, limit: LIMIT }),
  });

  return (
    <div>
      <Helmet><title>Reactivations · Admin</title></Helmet>
      <PageHeader title="Reactivations" subtitle="Restricted accounts asking to sell again" />
      <Tabs className="mb-5" tabs={TABS} value={status} onChange={(v) => setParams(v === 'PENDING' ? {} : { status: v })} />
      {isLoading ? (
        <div className="space-y-3">{[0, 1].map((i) => <Skeleton key={i} className="h-44 w-full" />)}</div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : !data.items.length ? (
        <EmptyState icon={UserCheck} title={status === 'PENDING' ? 'No requests to review' : 'Nothing here'} description={status === 'PENDING' ? 'Requests from restricted accounts appear here.' : undefined} />
      ) : (
        <>
          <div className="space-y-3">{data.items.map((r) => <RequestCard key={r.id} r={r} />)}</div>
          <div className="mt-5">
            <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(p) => setParams({ ...(status !== 'PENDING' ? { status } : {}), page: String(p) })} />
          </div>
        </>
      )}
    </div>
  );
}
