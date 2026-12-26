import { useEffect, useMemo, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Plus, X, Save } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { PageHeader, ErrorState, Button, Field, Input, MoneyInput, Notice, KeyValue, FormPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatDay } from '../../../shared/lib/format';
import { Modal } from '../../../shared/components/Modal';
import { Section } from '../components/AdminKit';

const sameSet = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

export default function AdminSettingsPage() {
  const qc = useQueryClient();
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'settings'], queryFn: adminApi.settings });
  const [form, setForm] = useState(null);
  const [newHoliday, setNewHoliday] = useState('');
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    if (data) {
      setForm({
        commissionPercent: data.commissionPercent,
        withdrawalFee: data.withdrawalFee,
        minWithdrawal: data.minWithdrawal,
        enabledCouriers: data.enabledCouriers ?? [],
        holidays: [...(data.holidays ?? [])].sort(),
      });
    }
  }, [data]);

  const changes = useMemo(() => {
    if (!data || !form) return {};
    const c = {};
    if (Number(form.commissionPercent) !== data.commissionPercent) c.commissionPercent = Number(form.commissionPercent);
    if (form.withdrawalFee !== data.withdrawalFee) c.withdrawalFee = form.withdrawalFee;
    if (form.minWithdrawal !== data.minWithdrawal) c.minWithdrawal = form.minWithdrawal;
    if (!sameSet(form.enabledCouriers, data.enabledCouriers ?? [])) c.enabledCouriers = form.enabledCouriers;
    if (!sameSet(form.holidays, data.holidays ?? [])) c.holidays = form.holidays;
    return c;
  }, [data, form]);

  const errors = useMemo(() => {
    if (!form) return {};
    const e = {};
    const pct = Number(form.commissionPercent);
    if (form.commissionPercent === '' || Number.isNaN(pct) || pct < 0 || pct > 50) e.commissionPercent = 'Between 0 and 50%.';
    if (form.withdrawalFee === '' || form.withdrawalFee < 0 || form.withdrawalFee > 100000) e.withdrawalFee = 'Between Rp0 and Rp100.000.';
    if (form.minWithdrawal === '' || form.minWithdrawal < 10000 || form.minWithdrawal > 10000000) e.minWithdrawal = 'Between Rp10.000 and Rp10.000.000.';
    else if (form.withdrawalFee !== '' && form.minWithdrawal <= form.withdrawalFee) e.minWithdrawal = 'Must be more than the withdrawal fee.';
    if (!form.enabledCouriers.length) e.enabledCouriers = 'Enable at least one courier.';
    return e;
  }, [form]);

  const save = useMutation({
    mutationFn: () => adminApi.updateSettings(changes),
    onSuccess: () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['admin'] });
      qc.invalidateQueries({ queryKey: ['config'] });
      setConfirming(false);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading || (!form && !error)) return <FormPageSkeleton admin sections={3} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  const couriers = Object.entries(data.availableCouriers ?? {});
  const courierName = (code) => data.availableCouriers?.[code] ?? code;
  const dirty = Object.keys(changes).length > 0;
  const valid = Object.keys(errors).length === 0;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const summary = [
    'commissionPercent' in changes && ['Platform fee', `${data.commissionPercent}% → ${changes.commissionPercent}%`],
    'withdrawalFee' in changes && ['Withdrawal fee', `${formatRupiah(data.withdrawalFee)} → ${formatRupiah(changes.withdrawalFee)}`],
    'minWithdrawal' in changes && ['Minimum withdrawal', `${formatRupiah(data.minWithdrawal)} → ${formatRupiah(changes.minWithdrawal)}`],
    'enabledCouriers' in changes && ['Couriers', changes.enabledCouriers.map(courierName).join(', ')],
    'holidays' in changes && ['Holidays', `${changes.holidays.length} dates`],
  ];

  return (
    <div>
      <Helmet><title>Settings · Admin · Spill the Bill</title></Helmet>
      <PageHeader
        title="Settings"
        subtitle="Fees, couriers and the calendar used for shipping deadlines"
        actions={
          <>
            {dirty && <Button variant="ghost" onClick={() => setForm({ commissionPercent: data.commissionPercent, withdrawalFee: data.withdrawalFee, minWithdrawal: data.minWithdrawal, enabledCouriers: data.enabledCouriers ?? [], holidays: [...(data.holidays ?? [])].sort() })}>Discard</Button>}
            <Button disabled={!dirty || !valid} onClick={() => setConfirming(true)}><Save size={16} /> Save changes</Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Section title="Fees">
          <div className="space-y-4">
            <Field label="Platform fee (% of item price)" error={errors.commissionPercent} hint="Charged on items only, never on shipping. Applies to new checkouts. Sellers see it as Payment processing (QRIS) 0.7% + Buyer protection & service (the rest).">
              <div className="relative">
                <Input type="number" min={0} max={50} step={0.5} value={form.commissionPercent} onChange={(e) => set('commissionPercent', e.target.value)} className="pr-10" />
                <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-dark-500">%</span>
              </div>
            </Field>
            <Field label="Seller withdrawal fee (BI-FAST)" error={errors.withdrawalFee} hint="Shown as “Bank transfer (BI-FAST)”, taken from each earnings withdrawal. BI-FAST costs Rp2.500. Buyer refund withdrawals are always free.">
              <MoneyInput value={form.withdrawalFee} onChange={(v) => set('withdrawalFee', v)} />
            </Field>
            <Field label="Minimum seller withdrawal" error={errors.minWithdrawal} hint="Buyer refund balances have no minimum.">
              <MoneyInput value={form.minWithdrawal} onChange={(v) => set('minWithdrawal', v)} />
            </Field>
          </div>
        </Section>

        <Section title="Couriers">
          <p className="mb-3 text-sm text-dark-600">Sellers can only use couriers enabled here. Disabling one hides it at checkout straight away.</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {couriers.map(([code, name]) => {
              const on = form.enabledCouriers.includes(code);
              return (
                <label key={code} className={clsx('flex cursor-pointer items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-sm font-semibold', on ? 'border-ink bg-lime-soft' : 'border-dark-100 hover:border-dark-300')}>
                  <input type="checkbox" className="accent-black" checked={on} onChange={() => set('enabledCouriers', on ? form.enabledCouriers.filter((c) => c !== code) : [...form.enabledCouriers, code])} />
                  {name}
                </label>
              );
            })}
          </div>
          {errors.enabledCouriers && <p className="error-text">{errors.enabledCouriers}</p>}
        </Section>

        <Section title="Public holidays" className="lg:col-span-2">
          <p className="mb-3 text-sm text-dark-600">Auto-completing delivered orders counts business days in WIB. Weekends are skipped automatically; add national holidays and collective leave days here. Ship deadlines are always 3 calendar days.</p>
          <div className="mb-4 flex flex-wrap items-end gap-2">
            <label>
              <span className="label">Add a date</span>
              <input type="date" className="input" value={newHoliday} onChange={(e) => setNewHoliday(e.target.value)} />
            </label>
            <Button
              variant="outline"
              disabled={!newHoliday || form.holidays.includes(newHoliday) || form.holidays.length >= 60}
              onClick={() => { set('holidays', [...form.holidays, newHoliday].sort()); setNewHoliday(''); }}
            >
              <Plus size={15} /> Add
            </Button>
            {form.holidays.length >= 60 && <p className="hint">Up to 60 dates. Remove past dates first.</p>}
          </div>
          {form.holidays.length ? (
            <div className="flex flex-wrap gap-2">
              {form.holidays.map((d) => {
                const past = d < new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
                return (
                  <span key={d} className={clsx('chip', past && 'opacity-50')}>
                    {formatDay(`${d}T00:00:00+07:00`)}
                    <button type="button" aria-label={`Remove ${d}`} onClick={() => set('holidays', form.holidays.filter((x) => x !== d))}><X size={14} /></button>
                  </span>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-dark-500">No holidays added.</p>
          )}
        </Section>
      </div>

      <Modal isOpen={confirming} onClose={() => setConfirming(false)} title="Save settings?" size="md">
        <div className="space-y-4 pb-2">
          <KeyValue rows={summary} />
          <Notice tone="amber" title="Takes effect immediately">Fee changes apply to new checkouts and new withdrawal requests. Existing orders keep the fee they were placed with.</Notice>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setConfirming(false)}>Cancel</Button>
            <Button loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
