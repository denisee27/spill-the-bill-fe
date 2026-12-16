import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Modal } from '../../../shared/components/Modal';
import { productApi, errorMessage } from '../../../shared/api';
import { Button, Field, Textarea } from '../../../shared/ui';
import { REPORT_REASONS } from '../constants';

/** Report a listing to Spill the Bill. One report per person per listing (re-reporting updates it). */
export function ReportModal({ isOpen, onClose, productId }) {
  const [reason, setReason] = useState('');
  const [details, setDetails] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setDetails('');
      setError('');
    }
  }, [isOpen]);

  const send = useMutation({
    mutationFn: () => productApi.report(productId, { reason, details: details.trim() || undefined }),
    onSuccess: () => {
      toast.success('Thanks — our team will take a look.');
      onClose?.();
    },
    onError: (err) => setError(errorMessage(err)),
  });

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Report this listing" sheet>
      <form noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!reason) return setError('Choose a reason.');
          send.mutate();
        }}
      >
        <div className="space-y-2" role="radiogroup" aria-label="Reason">
          {REPORT_REASONS.map((r) => (
            <label key={r.value} className={clsx('flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-sm font-semibold transition-colors', reason === r.value ? 'border-ink bg-dark-50' : 'border-dark-100 hover:border-dark-300')}>
              <input type="radio" name="reason" value={r.value} checked={reason === r.value} onChange={() => { setReason(r.value); setError(''); }} className="accent-ink" />
              {r.label}
            </label>
          ))}
        </div>
        <Field label="Details" optional error={error}>
          <Textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="Anything that helps us check it" />
        </Field>
        <div className="flex gap-2">
          <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" className="flex-1" loading={send.isPending}>Send report</Button>
        </div>
      </form>
    </Modal>
  );
}

export default ReportModal;
