import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Clock, ImageOff, PackageCheck, Store } from 'lucide-react';
import { listingCheckApi, errorMessage } from '../../../shared/api';
import { Button, Notice, Skeleton } from '../../../shared/ui';
import { formatRupiah, formatWIB, mediaUrl } from '../../../shared/lib/format';
import { useConfirm } from '../../../shared/hooks/useConfirm';

const CHOICES = [
  { value: 'KEEP', label: 'Still available', on: 'border-ink bg-lime-soft' },
  { value: 'SOLD', label: 'Sold', on: 'border-ink bg-bubble-soft' },
  { value: 'LATER', label: 'Decide later', on: 'border-ink bg-dark-50' },
];

/**
 * Answer page for the "Are these still available?" e-mail. Opening it changes
 * nothing; the seller reviews every item and confirms once. The token lives in
 * the URL fragment and is removed from the address bar right away.
 */
export default function ListingCheckPage() {
  const [params] = useSearchParams();
  const [token] = useState(() => window.location.hash.replace(/^#/, ''));
  const [picked, setPicked] = useState({});
  const { confirm, Dialog } = useConfirm();

  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  }, []);

  const { data, isLoading, error } = useQuery({
    queryKey: ['listing-check', token],
    queryFn: () => listingCheckApi.view(token),
    enabled: /^[A-Za-z0-9_-]{43}$/.test(token),
    retry: false,
    staleTime: Infinity,
  });

  // Pre-select what the seller tapped in the e-mail. Worked out during render (not in an effect)
  // so the first paint already shows the tapped answer; the seller's own taps override it.
  const preselected = useMemo(() => {
    const tapped = params.get('p');
    const action = params.get('a') === 'sold' ? 'SOLD' : 'KEEP';
    const next = {};
    for (const p of data?.products ?? []) {
      if (!p.canUpdate) continue;
      next[p.id] = tapped ? (p.id === tapped ? action : 'LATER') : action;
    }
    return next;
  }, [data, params]);
  const choices = useMemo(() => ({ ...preselected, ...picked }), [preselected, picked]);

  const answer = useMutation({ mutationFn: (decisions) => listingCheckApi.answer(token, decisions) });

  const decisions = useMemo(() => Object.fromEntries(Object.entries(choices).filter(([, v]) => v !== 'LATER')), [choices]);
  const keepCount = Object.values(decisions).filter((v) => v === 'KEEP').length;
  const soldCount = Object.values(decisions).filter((v) => v === 'SOLD').length;

  const submit = async () => {
    const parts = [
      keepCount && `${keepCount} ${keepCount === 1 ? 'item stays' : 'items stay'} on sale for another 30 days.`,
      soldCount && `${soldCount} ${soldCount === 1 ? 'item is' : 'items are'} hidden from buyers and open offers are closed.`,
      'This link works once.',
    ].filter(Boolean);
    const ok = await confirm({ title: 'Save your answers?', message: parts.join(' '), confirmLabel: 'Save', variant: soldCount ? 'danger' : 'success' });
    if (ok) answer.mutate(decisions);
  };

  const shell = (children) => (
    <div className="page max-w-2xl">
      <Helmet>
        <title>Still available? · Spill the Bill</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">Still available?</h1>
      {children}
      <Dialog />
    </div>
  );

  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || error) {
    return shell(
      <>
        <Notice tone="amber" className="mt-5" title="This link no longer works">{error ? errorMessage(error) : 'Open the link straight from the email.'}</Notice>
        <Button className="mt-5" to="/sell"><Store size={16} /> Open My shop</Button>
      </>
    );
  }
  if (isLoading) return shell(<div className="mt-6 space-y-3"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>);

  if (answer.isSuccess) {
    const r = answer.data;
    return shell(
      <div className="card-pop mt-6 p-6 text-center">
        <CheckCircle2 size={40} className="mx-auto text-emerald-600" aria-hidden />
        <p className="mt-3 font-display text-xl font-extrabold">Thanks, all set</p>
        <p className="mt-1 text-sm text-dark-600">
          {[r.kept && `${r.kept} kept on sale`, r.sold && `${r.sold} marked as sold`, r.skipped && `${r.skipped} skipped because they changed meanwhile`].filter(Boolean).join(' · ')}
        </p>
        <Button className="mt-5" to="/sell"><Store size={16} /> Open My shop</Button>
      </div>
    );
  }

  const editable = data.products.filter((p) => p.canUpdate);

  return shell(
    <>
      <p className="mt-1 text-sm text-dark-600">
        @{data.seller}, nothing happened on these listings for 30 days. Tell buyers what is still for sale.
      </p>
      <p className="mt-1 flex items-center gap-1.5 text-xs text-dark-500"><Clock size={13} aria-hidden /> Link expires {formatWIB(data.expiresAt)} and works once.</p>
      {data.round >= 2 && (
        <Notice tone="amber" className="mt-4" title="Last reminder">Items you do not confirm will be paused when this link expires. You can turn them back on from My shop.</Notice>
      )}

      <ul className="mt-5 space-y-3">
        {data.products.map((p) => (
          <li key={p.id} className="card flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
            <div className="h-16 w-14 flex-shrink-0 overflow-hidden rounded-xl bg-dark-50">
              {p.cover ? <img src={mediaUrl(p.cover)} alt="" className="h-full w-full object-cover" loading="lazy" /> : <ImageOff size={18} className="m-auto mt-5 text-dark-300" aria-hidden />}
            </div>
            <div className="min-w-0 flex-1">
              <Link to={`/p/${p.slug}`} className="line-clamp-1 font-bold hover:underline">{p.name}</Link>
              <p className="text-sm text-dark-600">{formatRupiah(p.price)}</p>
              {!p.canUpdate && <p className="text-xs text-dark-500">Already {p.status === 'SOLD_OUT' ? 'sold here' : 'hidden'}, nothing to do.</p>}
            </div>
            {p.canUpdate && (
              <div className="flex w-full gap-1.5 sm:w-auto" role="radiogroup" aria-label={`Is ${p.name} still available?`}>
                {CHOICES.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    role="radio"
                    aria-checked={choices[p.id] === c.value}
                    onClick={() => setPicked((s) => ({ ...s, [p.id]: c.value }))}
                    className={`flex-1 whitespace-nowrap rounded-full border-2 px-3 py-1.5 text-xs font-bold transition-colors sm:flex-none ${choices[p.id] === c.value ? c.on : 'border-dark-200 text-dark-600 hover:border-ink'}`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>

      {answer.isError && <Notice tone="red" className="mt-4" title="Not saved">{errorMessage(answer.error)}</Notice>}

      {editable.length > 0 && (
        <div className="sticky bottom-3 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-ink bg-white p-3 shadow-pop">
          <p className="text-sm"><strong>{keepCount}</strong> still available · <strong>{soldCount}</strong> sold</p>
          <Button disabled={!keepCount && !soldCount} loading={answer.isPending} onClick={submit}><PackageCheck size={16} /> Save answers</Button>
        </div>
      )}
    </>
  );
}
