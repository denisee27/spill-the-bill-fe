import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Flag, ExternalLink, Ban, RotateCcw, CheckCheck, Tags } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { PageHeader, StatusPill, ErrorState, EmptyState, Skeleton, Pagination, Button, Select, Toggle } from '../../../shared/ui';
import { formatRupiah, timeAgo, mediaUrl } from '../../../shared/lib/format';
import { LISTING_STATUS } from '../../../shared/lib/status';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { ReasonDialog, SearchInput, totalPages } from '../components/AdminKit';

const LIMIT = 30;
const REPORT_REASON = {
  COUNTERFEIT: 'Counterfeit',
  PROHIBITED: 'Prohibited item',
  MISLEADING: 'Misleading',
  OFFENSIVE: 'Offensive',
  SPAM: 'Spam',
  CONTACT_INFO: 'Contact info',
  OTHER: 'Other',
};

function ListingRow({ p, onTakeDown, onRestore, onDismiss }) {
  return (
    <div className="card flex flex-col gap-4 p-4 sm:flex-row">
      <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="flex-shrink-0">
        {p.image ? <img src={mediaUrl(p.image)} alt="" className="h-24 w-24 rounded-2xl object-cover" /> : <span className="block h-24 w-24 rounded-2xl bg-dark-100" />}
      </a>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <a href={`/p/${p.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-bold hover:underline">
              <span className="truncate">{p.name}</span> <ExternalLink size={13} />
            </a>
            <p className="text-sm">
              <strong>{formatRupiah(p.price)}</strong> · by{' '}
              <Link to={`/admin/users/${p.seller.id}`} className="font-semibold hover:underline">@{p.seller.username}</Link>
              {p.seller.isSuspended && <span className="pill ml-2 bg-red-50 text-red-700">Seller suspended</span>}
            </p>
            <p className="text-xs text-dark-500">Listed {timeAgo(p.createdAt)} · {p.viewCount} views</p>
          </div>
          <StatusPill map={LISTING_STATUS} status={p.status} />
        </div>
        {p.status === 'REMOVED' && p.removedReason && <p className="mt-2 text-sm text-red-700">Removed: {p.removedReason}</p>}
        {p.reports?.length > 0 && (
          <div className="mt-3 rounded-2xl border-2 border-lilac bg-lilac-soft p-3">
            <p className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide"><Flag size={13} /> {p.reports.length} open {p.reports.length === 1 ? 'report' : 'reports'}</p>
            <ul className="space-y-1 text-sm">
              {p.reports.map((r) => (
                <li key={r.id}>
                  <strong>{REPORT_REASON[r.reason] ?? r.reason}</strong>
                  {r.details && <> — {r.details}</>}
                  <span className="text-xs text-dark-500"> · @{r.reporter?.username} · {timeAgo(r.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {p.reports?.length > 0 && p.status !== 'REMOVED' && (
            <Button variant="ghost" size="sm" onClick={() => onDismiss(p)}><CheckCheck size={14} /> Dismiss reports</Button>
          )}
          {p.status === 'REMOVED' ? (
            <Button variant="outline" size="sm" onClick={() => onRestore(p)}><RotateCcw size={14} /> Restore</Button>
          ) : (
            <Button variant="danger" size="sm" onClick={() => onTakeDown(p)}><Ban size={14} /> Take down</Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AdminListingsPage() {
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';
  const reported = params.get('reported') === 'true';
  const page = Number(params.get('page')) || 1;
  const set = (patch) => setParams((p) => {
    const next = new URLSearchParams(p);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    return next;
  });

  const [takingDown, setTakingDown] = useState(null);
  const [confirm, setConfirm] = useState(null); // { kind: 'restore'|'dismiss', p }

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['admin', 'listings', q, status, reported, page],
    queryFn: () => adminApi.listings({ q: q || undefined, status: status || undefined, reported: reported ? 'true' : undefined, page, limit: LIMIT }),
    placeholderData: (prev) => prev,
  });

  const done = (msg) => () => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ['admin'] });
    setTakingDown(null);
    setConfirm(null);
  };
  const onError = (err) => toast.error(errorMessage(err));
  const takeDown = useMutation({ mutationFn: ({ id, reason }) => adminApi.removeListing(id, reason), onSuccess: done('Listing taken down — the seller was notified'), onError });
  const restore = useMutation({ mutationFn: (id) => adminApi.restoreListing(id), onSuccess: done('Listing restored as hidden'), onError });
  const dismiss = useMutation({ mutationFn: (id) => adminApi.dismissReports(id), onSuccess: done('Reports dismissed'), onError });

  return (
    <div>
      <Helmet><title>Listings · Admin · Spill the Bill</title></Helmet>
      <PageHeader title="Listings" subtitle={data ? `${data.total} ${data.total === 1 ? 'listing' : 'listings'}` : 'Moderate what is for sale'} />
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <SearchInput className="sm:max-w-sm sm:flex-1" value={q} onChange={(v) => set({ q: v })} placeholder="Search title or @seller" />
        <Select className="sm:!w-48" value={status} onChange={(e) => set({ status: e.target.value })} aria-label="Status">
          <option value="">Any status</option>
          {Object.entries(LISTING_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
        <Toggle checked={reported} onChange={(v) => set({ reported: v ? 'true' : null })} label="Reported only" />
      </div>
      {error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : isLoading ? (
        <Skeleton className="h-64" />
      ) : !data.items.length ? (
        <EmptyState icon={reported ? Flag : Tags} title={reported ? 'No open reports' : 'No listings found'} description={reported ? 'Reports from users show up here.' : 'Try another search or filter.'} />
      ) : (
        <>
          <div className="space-y-3">
            {data.items.map((p) => (
              <ListingRow key={p.id} p={p} onTakeDown={setTakingDown} onRestore={(x) => setConfirm({ kind: 'restore', p: x })} onDismiss={(x) => setConfirm({ kind: 'dismiss', p: x })} />
            ))}
          </div>
          <Pagination page={page} totalPages={totalPages(data.total, LIMIT)} onChange={(n) => set({ page: String(n) })} />
        </>
      )}

      <ReasonDialog
        isOpen={!!takingDown}
        onClose={() => setTakingDown(null)}
        title="Take down listing"
        intro={takingDown && <>“{takingDown.name}” by @{takingDown.seller.username} will be hidden from the shop, its open negotiations closed and its reports marked as handled.</>}
        placeholder="e.g. Counterfeit branded item — not allowed on Spill the Bill."
        confirmLabel="Take down"
        summary={takingDown && `The seller is notified with this reason and cannot edit it or put it back on sale unless you restore it.`}
        loading={takeDown.isPending}
        onConfirm={(reason) => takeDown.mutate({ id: takingDown.id, reason })}
      />
      <ConfirmModal
        isOpen={!!confirm}
        variant={confirm?.kind === 'restore' ? 'primary' : 'warning'}
        title={confirm?.kind === 'restore' ? 'Restore listing?' : 'Dismiss reports?'}
        message={confirm?.kind === 'restore'
          ? 'It comes back as hidden. The seller decides when to put it on sale again.'
          : 'The listing stays on sale and its open reports are closed.'}
        confirmLabel={confirm?.kind === 'restore' ? 'Restore' : 'Dismiss'}
        onCancel={() => setConfirm(null)}
        onConfirm={() => (confirm.kind === 'restore' ? restore.mutate(confirm.p.id) : dismiss.mutate(confirm.p.id))}
      />
    </div>
  );
}
