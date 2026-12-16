// Admin-only building blocks: stat tiles, search, copy buttons, reason dialogs, table shells.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Check, Copy, Search, AlertTriangle } from 'lucide-react';
import { adminApi } from '../../../shared/api';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, Textarea } from '../../../shared/ui';
import { useDebounce } from '../../../shared/hooks/useDebounce';

/** Queue counts for the sidebar badges (shares the dashboard's default-range metrics cache). */
export function useAdminQueues() {
  const q = useQuery({ queryKey: ['admin', 'metrics', 'default'], queryFn: () => adminApi.metrics({}), staleTime: 60_000, refetchInterval: 120_000 });
  return q.data?.queues ?? {};
}

export function StatTile({ label, value, sub, tone = 'white', to, icon: Icon }) {
  const tones = { white: 'bg-white', lime: 'bg-lime-soft', lilac: 'bg-lilac-soft', sky: 'bg-sky2-soft', sun: 'bg-sun-soft', bubble: 'bg-bubble-soft', ink: 'bg-ink text-white' };
  const body = (
    <div className={clsx('h-full rounded-3xl border-2 border-dark-100 p-4 transition-colors', tones[tone], to && 'hover:border-ink')}>
      <div className="flex items-start justify-between gap-2">
        <p className={clsx('text-xs font-bold uppercase tracking-wide', tone === 'ink' ? 'text-white/70' : 'text-dark-500')}>{label}</p>
        {Icon && <Icon size={16} className={tone === 'ink' ? 'text-white/70' : 'text-dark-400'} />}
      </div>
      <p className="mt-2 font-display text-2xl font-extrabold tracking-tight">{value}</p>
      {sub && <p className={clsx('mt-0.5 text-xs', tone === 'ink' ? 'text-white/70' : 'text-dark-500')}>{sub}</p>}
    </div>
  );
  return to ? <Link to={to} className="block h-full">{body}</Link> : body;
}

/** Search box that reports a debounced value. */
export function SearchInput({ value, onChange, placeholder = 'Search…', className }) {
  const [text, setText] = useState(value ?? '');
  const debounced = useDebounce(text, 350);
  useEffect(() => {
    if ((debounced ?? '') !== (value ?? '')) onChange(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return (
    <div className={clsx('relative', className)}>
      <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-dark-400" />
      <input value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="input pl-10" aria-label={placeholder} />
    </div>
  );
}

export function CopyButton({ text, label = 'Copy' }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(String(text));
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          toast.error('Could not copy');
        }
      }}
      className="inline-flex h-7 w-7 items-center justify-center rounded-full text-dark-500 hover:bg-dark-100 hover:text-ink"
    >
      {done ? <Check size={14} /> : <Copy size={14} />}
    </button>
  );
}

/**
 * Two-step dialog for actions that need a written reason (take down, suspend, reject…).
 * Step 1: write the reason. Step 2: confirm with a plain summary.
 */
export function ReasonDialog({ isOpen, onClose, title, intro, label = 'Reason', placeholder, minLength = 5, confirmLabel = 'Confirm', summary, danger = true, loading, onConfirm }) {
  const [reason, setReason] = useState('');
  const [step, setStep] = useState(1);
  useEffect(() => {
    if (isOpen) {
      setReason('');
      setStep(1);
    }
  }, [isOpen]);
  const tooShort = reason.trim().length < minLength;
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="md">
      {step === 1 ? (
        <div className="space-y-4 pb-2">
          {intro && <div className="text-sm text-dark-600">{intro}</div>}
          <Field label={label} hint={`At least ${minLength} characters. The user will see this.`}>
            <Textarea rows={3} autoFocus value={reason} placeholder={placeholder} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button variant={danger ? 'danger' : 'primary'} disabled={tooShort} onClick={() => setStep(2)}>Continue</Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          <div className="flex gap-3 rounded-2xl border-2 border-sun bg-sun-soft p-4 text-sm">
            <AlertTriangle size={18} className="mt-0.5 flex-shrink-0" />
            <div>
              {summary && <div className="font-semibold">{summary}</div>}
              <p className="mt-1 text-dark-700">“{reason.trim()}”</p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(1)}>Back</Button>
            <Button variant={danger ? 'danger' : 'primary'} loading={loading} onClick={() => onConfirm(reason.trim())}>{confirmLabel}</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** Desktop table / mobile cards. columns: [{ key, label, className, render(row) }] */
export function DataTable({ columns, rows, rowKey = 'id', onRowClick, mobile }) {
  return (
    <>
      <div className="hidden overflow-x-auto rounded-3xl border-2 border-dark-100 bg-white md:block">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b-2 border-dark-100 text-left text-[11px] font-bold uppercase tracking-wide text-dark-500">
              {columns.map((c) => (
                <th key={c.key} className={clsx('px-4 py-3 font-bold', c.className)}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[rowKey]} onClick={onRowClick ? () => onRowClick(r) : undefined} className={clsx('border-b border-dark-100 last:border-0 align-top', onRowClick && 'cursor-pointer hover:bg-dark-50')}>
                {columns.map((c) => (
                  <td key={c.key} className={clsx('px-4 py-3', c.className)}>{c.render ? c.render(r) : r[c.key]}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {rows.map((r) => (
          <div key={r[rowKey]} onClick={onRowClick ? () => onRowClick(r) : undefined} className={clsx('card p-4 text-sm', onRowClick && 'cursor-pointer active:bg-dark-50')}>
            {mobile ? mobile(r) : (
              <dl className="space-y-1.5">
                {columns.map((c) => (
                  <div key={c.key} className="flex justify-between gap-3">
                    <dt className="text-dark-500">{c.label}</dt>
                    <dd className="text-right">{c.render ? c.render(r) : r[c.key]}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        ))}
      </div>
    </>
  );
}

export function Section({ title, actions, children, className }) {
  return (
    <section className={clsx('card p-5', className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="font-display text-lg font-extrabold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export const UserLink = ({ user }) =>
  user ? (
    <Link to={`/admin/users/${user.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:underline">
      @{user.username}
    </Link>
  ) : (
    <span className="text-dark-400">—</span>
  );

export const totalPages = (total, limit) => Math.max(1, Math.ceil((total ?? 0) / limit));
