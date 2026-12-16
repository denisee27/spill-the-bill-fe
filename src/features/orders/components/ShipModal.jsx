import { useEffect, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, Input, Notice } from '../../../shared/ui';

const RESI_RE = /^[A-Za-z0-9-]{6,40}$/;

/** Seller enters the courier tracking number (resi). Two steps: type it, then confirm. */
export function ShipModal({ isOpen, onClose, order, onSubmit, loading }) {
  const [resi, setResi] = useState('');
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');
  useEffect(() => {
    if (isOpen) { setResi(''); setStep(1); setError(''); }
  }, [isOpen]);
  const clean = resi.trim().toUpperCase();

  const next = (e) => {
    e.preventDefault();
    if (!RESI_RE.test(clean)) {
      setError('Enter the tracking number exactly as printed on the courier receipt (6–40 letters, numbers or dashes).');
      return;
    }
    setStep(2);
  };

  return (
    <Modal isOpen={isOpen} onClose={loading ? undefined : onClose} title="Mark as shipped" size="sm" sheet>
      {step === 1 ? (
        <form noValidate onSubmit={next} className="space-y-4 pb-2">
          <p className="text-sm text-dark-600">
            Drop the parcel at <strong>{order.courier?.name}</strong> and choose the <strong>{order.courier?.service}</strong> service — that’s what the buyer paid for. Then enter the tracking number from the receipt.
          </p>
          <Field label="Tracking number (resi)" error={error} hint="Example: JP1234567890. We check it with the courier.">
            <Input autoFocus value={resi} onChange={(e) => { setResi(e.target.value); setError(''); }} placeholder="e.g. JNE0123456789" className="font-mono uppercase" autoComplete="off" />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Continue</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 pb-2">
          <div className="rounded-2xl border-2 border-ink bg-lime-soft p-4 text-center">
            <PackageCheck size={28} className="mx-auto" />
            <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-dark-600">{order.courier?.name} {order.courier?.service}</p>
            <p className="mt-1 font-mono text-xl font-bold tracking-wider">{clean}</p>
          </div>
          <Notice tone="amber">Double-check the number. A wrong resi delays tracking and the buyer’s confirmation — and your payout.</Notice>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>Edit</Button>
            <Button onClick={() => onSubmit(clean)} loading={loading}>Confirm shipment</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default ShipModal;
