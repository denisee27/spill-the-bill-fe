import { useEffect, useState } from 'react';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, MoneyInput, Notice } from '../../../shared/ui';
import { formatRupiah, formatWIB } from '../../../shared/lib/format';
import { AlertTriangle } from 'lucide-react';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { TERMS_VERSION } from '../../legal/meta';
import { PasswordConfirmField } from '../../../shared/components/PasswordConfirmField';

const BUCKET = {
  EARNINGS: { label: 'Earnings', help: 'Money from your completed sales.' },
  REFUND: { label: 'Refund balance', help: 'Refunds from cancellations and approved claims. Free to withdraw.' },
};

/**
 * Two steps: amount → confirm (bank + masked account). `summary` = GET /wallet.
 */
export function WithdrawModal({ isOpen, onClose, summary, initialBucket = 'EARNINGS', onSubmit, pending }) {
  const [bucket, setBucket] = useState(initialBucket);
  const [amount, setAmount] = useState('');
  const [step, setStep] = useState('amount');
  const [touched, setTouched] = useState(false);
  const [acceptedWithdrawal, setAcceptedWithdrawal] = useState(null);
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (isOpen) {
      setBucket(initialBucket);
      setAmount('');
      setStep('amount');
      setTouched(false);
      setAcceptedWithdrawal(null);
      setPassword('');
    }
  }, [isOpen, initialBucket]);

  if (!isOpen || !summary) return null;
  const info = bucket === 'EARNINGS' ? summary.earnings : summary.refund;
  const fee = info.fee ?? 0;
  const minimum = info.minimum ?? 1;
  const balance = info.balance ?? 0;
  const n = amount === '' ? 0 : amount;
  const net = n - fee;
  const payout = summary.payoutAccount;
  const onHold = !!payout?.holdUntil;
  const withdrawalDetails = JSON.stringify([bucket, n, fee, payout?.bankName, payout?.accountNumberMasked, payout?.updatedAt]);
  const acceptedTerms = withdrawalDetails === acceptedWithdrawal;

  let error = null;
  if (amount === '' || n <= 0) error = 'Enter an amount.';
  else if (n < minimum) error = `The minimum is ${formatRupiah(minimum)}.`;
  else if (n > balance) error = `Your available balance is ${formatRupiah(balance)}.`;
  else if (net <= 0) error = `The amount must be more than the ${formatRupiah(fee)} bank transfer fee.`;

  return (
    <Modal isOpen onClose={onClose} title="Withdraw to your bank" size="md" sheet>
      {step === 'amount' ? (
        <form noValidate
          className="space-y-4 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (!error && payout && !onHold) setStep('confirm');
          }}
        >
          {!payout && <Notice tone="red" icon={AlertTriangle} title="Add a bank account first">Go to Settings → Selling to add the account we send money to.</Notice>}
          {onHold && <Notice tone="amber" icon={AlertTriangle} title="Withdrawals paused">For your security, withdrawals are paused until {formatWIB(payout.holdUntil)} because your bank account was changed.</Notice>}
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Balance">
            {Object.entries(BUCKET).map(([key, b]) => {
              const bal = key === 'EARNINGS' ? summary.earnings.balance : summary.refund.balance;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={bucket === key}
                  onClick={() => { setBucket(key); setAmount(''); setTouched(false); }}
                  className={`rounded-2xl border-2 p-3 text-left transition-colors ${bucket === key ? 'border-ink bg-lime-soft' : 'border-dark-200 hover:border-ink'}`}
                >
                  <span className="block text-xs font-bold uppercase tracking-wide text-dark-600">{b.label}</span>
                  <span className="font-display text-lg font-extrabold">{formatRupiah(bal)}</span>
                </button>
              );
            })}
          </div>
          <p className="text-xs text-dark-500">{BUCKET[bucket].help}</p>
          <Field label="Amount" error={touched && error}>
            <MoneyInput value={amount} onChange={setAmount} autoFocus placeholder="0" error={touched && !!error} />
          </Field>
          <div className="flex flex-wrap gap-2">
            {balance >= minimum && (
              <button type="button" className="chip" onClick={() => setAmount(balance)}>All {formatRupiah(balance)}</button>
            )}
          </div>
          <div className="rounded-2xl bg-dark-50 p-4 text-sm">
            <div className="flex justify-between"><span className="text-dark-500">Withdraw</span><span className="font-semibold">{formatRupiah(n)}</span></div>
            <div className="flex justify-between"><span className="text-dark-500">Bank transfer (BI-FAST)</span><span className="font-semibold">{fee ? `− ${formatRupiah(fee)}` : 'Free'}</span></div>
            <div className="mt-2 flex justify-between border-t-2 border-dark-200 pt-2"><span className="font-bold">You receive</span><span className="font-display text-lg font-extrabold">{formatRupiah(Math.max(0, net))}</span></div>
            {bucket === 'EARNINGS' && <p className="mt-2 text-xs text-dark-500">Minimum {formatRupiah(minimum)} · {formatRupiah(fee)} per withdrawal covers the BI-FAST bank transfer. Refund balance withdrawals are free.</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!payout || onHold}>Continue</Button>
          </div>
        </form>
      ) : payout && (
        <div className="space-y-4 pb-2">
          <p className="text-sm text-dark-600">Please check the details. The amount is taken from your balance now and sent manually by Spill the Bill, usually within 1–2 business days.</p>
          <div className="rounded-2xl border-2 border-ink p-4 text-sm">
            <div className="flex justify-between"><span className="text-dark-500">From</span><span className="font-semibold">{BUCKET[bucket].label}</span></div>
            <div className="flex justify-between"><span className="text-dark-500">Bank</span><span className="font-semibold">{payout.bankName}</span></div>
            <div className="flex justify-between"><span className="text-dark-500">Account</span><span className="font-semibold">{payout.accountNumberMasked}</span></div>
            <div className="flex justify-between"><span className="text-dark-500">Account holder</span><span className="font-semibold">{payout.accountHolder}</span></div>
            <div className="mt-2 flex justify-between border-t-2 border-dark-100 pt-2"><span className="text-dark-500">Deducted</span><span className="font-semibold">{formatRupiah(n)}</span></div>
            {fee > 0 && <div className="flex justify-between"><span className="text-dark-500">Bank transfer (BI-FAST)</span><span className="font-semibold">− {formatRupiah(fee)}</span></div>}
            <div className="flex justify-between"><span className="font-bold">You receive</span><span className="font-display text-lg font-extrabold">{formatRupiah(net)}</span></div>
          </div>
          <PasswordConfirmField value={password} onChange={setPassword} />
          <TermsCheckbox checked={acceptedTerms} onChange={(checked) => setAcceptedWithdrawal(checked ? withdrawalDetails : null)} disabled={pending}>
            I checked the amount, fee and destination and agree to the withdrawal rules in the
          </TermsCheckbox>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" disabled={pending} onClick={() => { setAcceptedWithdrawal(null); setStep('amount'); }}>Back</Button>
            <Button loading={pending} disabled={!acceptedTerms || onHold || !!error || !password} onClick={() => onSubmit({ bucket, amount: n, termsVersion: TERMS_VERSION, password })}>Confirm withdrawal</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default WithdrawModal;
