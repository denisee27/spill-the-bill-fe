import { useEffect, useState } from 'react';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, Notice, Textarea } from '../../../shared/ui';
import { formatRupiah } from '../../../shared/lib/format';

/**
 * Cancel a paid order before it ships.
 * Seller: reason required (≥5 chars), counts on their public profile, listing is paused.
 * Buyer (before the seller accepts): optional reason, full refund to the refund balance.
 */
export function CancelOrderModal({ isOpen, onClose, order, role, onSubmit, loading }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen) { setReason(''); setError(''); }
  }, [isOpen]);
  const seller = role === 'SELLER';

  const submit = (e) => {
    e.preventDefault();
    if (seller && reason.trim().length < 5) {
      setError('Tell the buyer why (at least 5 characters).');
      return;
    }
    onSubmit(reason.trim());
  };

  return (
    <Modal isOpen={isOpen} onClose={loading ? undefined : onClose} title="Cancel this order?" size="sm" sheet>
      <form noValidate onSubmit={submit} className="space-y-4 pb-2">
        {seller ? (
          <Notice tone="red" title="You will get a penalty point">
            The buyer gets a full refund of {formatRupiah(order.total)} and the listing is hidden until you reactivate it. Cancelling a paid order gives you a penalty point: 2 penalty points within 90 days restrict your account.
          </Notice>
        ) : (
          <Notice tone="lime" title="Full refund">
            {formatRupiah(order.total)} goes back to your refund balance right away. You can withdraw it to your bank for free.
          </Notice>
        )}
        <Field label={seller ? 'Reason for the buyer' : 'Reason'} optional={!seller} error={error}>
          <Textarea rows={3} maxLength={200} value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} placeholder={seller ? 'e.g. The item got damaged while packing' : 'Optional'} />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={loading}>Keep order</Button>
          <Button type="submit" variant="danger" loading={loading}>Cancel order</Button>
        </div>
      </form>
    </Modal>
  );
}

export default CancelOrderModal;
