import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Clock, Landmark, Pencil } from 'lucide-react';
import { accountApi, errorMessage } from '../../../shared/api';
import { Button, Field, Input, Notice, Select } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { formatWIB } from '../../../shared/lib/format';
import { BANKS } from '../lib/banks';
import { PasswordConfirmField } from '../../../shared/components/PasswordConfirmField';

const OTHER = '__other';

/**
 * Bank account for payouts. Shows the saved (masked) account with a "Change" button,
 * or the form when there is none. Every save goes through a confirmation popup:
 * changing an existing account pauses withdrawals for 24 hours (backend rule).
 */
export function PayoutAccountForm({ current, onSaved, compact = false }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(!current);
  const [bank, setBank] = useState('');
  const [otherBank, setOtherBank] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [errors, setErrors] = useState({});
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');

  const hasCurrent = !!current;
  useEffect(() => {
    setEditing(!hasCurrent);
  }, [hasCurrent]);

  const startEdit = () => {
    if (current) {
      const known = BANKS.includes(current.bankName);
      setBank(known ? current.bankName : OTHER);
      setOtherBank(known ? '' : current.bankName);
      setAccountNumber('');
      setAccountHolder(current.accountHolder ?? '');
    }
    setErrors({});
    setPassword('');
    setEditing(true);
  };

  const bankName = bank === OTHER ? otherBank.trim() : bank;

  const save = useMutation({
    mutationFn: () => accountApi.savePayoutAccount({ bankName, accountNumber: accountNumber.trim(), accountHolder: accountHolder.trim(), confirmed: true, password }),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      toast.success(saved?.holdUntil ? 'Bank account changed. Withdrawals are paused for 24 hours.' : 'Bank account saved');
      setEditing(false);
      setPassword('');
      onSaved?.(saved);
    },
    onError: (err) => {
      if (err?.response?.status === 403) setErrors((e) => ({ ...e, password: errorMessage(err) }));
      toast.error(errorMessage(err));
    },
  });

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (!bankName || bankName.length < 2) next.bank = 'Choose your bank';
    if (!/^\d{6,20}$/.test(accountNumber.trim())) next.accountNumber = 'Account number must be 6–20 digits';
    if (accountHolder.trim().length < 2) next.accountHolder = 'Enter the name on the account';
    if (!password) next.password = 'Enter your password to save bank details.';
    setErrors(next);
    if (Object.keys(next).length === 0) setConfirming(true);
  };

  const hold = current?.holdUntil && new Date(current.holdUntil) > new Date() ? current.holdUntil : null;

  return (
    <div className="space-y-4">
      {hold && (
        <Notice tone="amber" icon={Clock} title="Withdrawals paused">
          You changed your bank account recently. For your security, withdrawals resume on {formatWIB(hold)}.
        </Notice>
      )}

      {current && !editing && (
        <div className="flex items-center gap-4 rounded-2xl border-2 border-dark-100 p-4">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-lilac-soft">
            <Landmark size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-bold">{current.bankName} {current.accountNumberMasked}</p>
            <p className="truncate text-sm text-dark-500">{current.accountHolder}</p>
          </div>
          <Button variant="outline" size="sm" onClick={startEdit}>
            <Pencil size={14} /> Change
          </Button>
        </div>
      )}

      {editing && (
        <form noValidate onSubmit={submit} className="space-y-4">
          <div className={compact ? 'space-y-4' : 'grid gap-4 sm:grid-cols-2'}>
            <Field label="Bank" error={errors.bank}>
              <Select value={bank} onChange={(e) => setBank(e.target.value)} error={errors.bank}>
                <option value="">Choose a bank</option>
                {BANKS.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
                <option value={OTHER}>Other bank…</option>
              </Select>
            </Field>
            {bank === OTHER && (
              <Field label="Bank name" error={errors.bank}>
                <Input value={otherBank} onChange={(e) => setOtherBank(e.target.value)} placeholder="e.g. Bank Sinarmas" maxLength={50} />
              </Field>
            )}
            <Field label="Account number" error={errors.accountNumber}>
              <Input value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 20))} inputMode="numeric" placeholder="Digits only" error={errors.accountNumber} />
            </Field>
            <Field label="Account holder name" hint="Exactly as it appears in your bank app." error={errors.accountHolder}>
              <Input value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} maxLength={80} error={errors.accountHolder} />
            </Field>
          </div>
          <div className={compact ? '' : 'sm:max-w-sm'}>
            <PasswordConfirmField value={password} onChange={(v) => { setPassword(v); setErrors((e) => ({ ...e, password: undefined })); }} error={errors.password} />
          </div>
          {current && <Notice tone="gray">Changing your bank account pauses withdrawals for 24 hours to protect you from account takeovers.</Notice>}
          <div className="flex gap-2">
            <Button type="submit" loading={save.isPending}>Save bank account</Button>
            {current && <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
          </div>
        </form>
      )}

      <ConfirmModal
        isOpen={confirming}
        variant="warning"
        title="Is this account correct?"
        message={
          <div className="space-y-2 text-left">
            <div className="rounded-2xl bg-dark-50 p-3 text-sm text-ink">
              <p className="font-bold">{bankName}</p>
              <p className="font-mono">{accountNumber}</p>
              <p>{accountHolder}</p>
            </div>
            <p>Withdrawals go to this account. Changing it later pauses withdrawals for 24 hours.</p>
          </div>
        }
        confirmLabel="Yes, save it"
        cancelLabel="Check again"
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          save.mutate();
        }}
      />
    </div>
  );
}

export default PayoutAccountForm;
