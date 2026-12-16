import { useEffect, useState } from 'react';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, Input, MoneyInput, Notice, Textarea } from '../../../shared/ui';
import { formatRupiah } from '../../../shared/lib/format';
import { useAppConfig } from '../../../shared/hooks/useAppConfig';
import { AttachButton } from './AttachButton';
import { MediaThumbs } from './MediaThumbs';

/** Seller decisions on an open request. */
export const DECISIONS = {
  APPROVE: {
    title: 'Approve the cancellation?',
    body: (c) => `The order is cancelled and the buyer gets ${formatRupiah(c.order.total)} back to their refund balance. The item goes back on sale.`,
    confirm: 'Approve & refund',
    variant: 'primary',
  },
  DECLINE: {
    title: 'Decline the cancellation?',
    body: () => 'Tell the buyer why. Spill the Bill will review the request and decide. Do not ship until it is resolved.',
    confirm: 'Decline',
    variant: 'danger',
    needsMessage: true,
    placeholder: 'e.g. The item was already packed and handed to the courier.',
  },
  ACCEPT_RETURN: {
    title: 'Accept the return?',
    body: () => 'The buyer ships the item back to your pickup address within 5 business days. When it arrives, confirm it to refund them. You reimburse their return postage.',
    confirm: 'Accept return',
    variant: 'primary',
  },
  REFUND_NO_RETURN: {
    title: 'Refund without a return?',
    body: (c) => `The buyer keeps the item and gets ${formatRupiah(c.order.total)} back to their refund balance. You won’t receive payment for this order.`,
    confirm: 'Refund buyer',
    variant: 'danger',
  },
  REJECT: {
    title: 'Dispute this claim?',
    body: () => 'This starts an appeal. Explain why the item matches your listing and add your proof: a packing video or photos of the item before you shipped it. Spill the Bill compares both sides with the listing at the time of purchase and makes the final decision.',
    confirm: 'Send dispute',
    variant: 'danger',
    needsMessage: true,
    // Proof is required unless the claim is "not received" (then tracking is the evidence).
    needsEvidence: (c) => c.reason !== 'NOT_RECEIVED',
    placeholder: 'e.g. The stain on the sleeve is listed in my flaw notes and shown in photo 3. Packing video attached.',
  },
  DISPUTE_RETURN: {
    title: 'Report a problem with the return',
    body: () => 'Describe what is wrong with the returned item (for example it arrived damaged or it is not the item you sent). Spill the Bill will review and decide. Add photos in the conversation after sending.',
    confirm: 'Report problem',
    variant: 'danger',
    needsMessage: true,
    placeholder: 'Describe the problem with the returned item…',
  },
};

export function DecisionModal({ decision, caseData, onClose, onSubmit, pending }) {
  const cfg = decision ? DECISIONS[decision] : null;
  const [message, setMessage] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    setMessage('');
    setEvidence([]);
    setTouched(false);
  }, [decision]);
  if (!cfg) return null;
  const tooShort = cfg.needsMessage && message.trim().length < 10;
  const evidenceRequired = !!cfg.needsEvidence?.(caseData);
  const noEvidence = evidenceRequired && !evidence.length;
  return (
    <Modal isOpen onClose={onClose} title={cfg.title} size="md" sheet>
      <div className="space-y-4 pb-2">
        <p className="text-sm text-dark-600">{cfg.body(caseData)}</p>
        <Field
          label={cfg.needsMessage ? 'Your reason' : 'Message to the buyer'}
          optional={!cfg.needsMessage}
          error={touched && tooShort ? 'Write at least 10 characters.' : null}
          hint="Do not share phone numbers, e-mails or links — they are hidden automatically."
        >
          <Textarea rows={3} maxLength={1000} value={message} placeholder={cfg.placeholder} onChange={(e) => setMessage(e.target.value)} onBlur={() => setTouched(true)} />
        </Field>
        {evidenceRequired && (
          <div>
            <p className="label">Your proof</p>
            <p className="mb-2 text-xs text-dark-500">Packing video, photos of the item before shipping, or the shipping receipt. Up to 6 files.</p>
            {evidence.length > 0 && <MediaThumbs urls={evidence} onRemove={(url) => setEvidence((list) => list.filter((u) => u !== url))} />}
            <AttachButton count={evidence.length} max={6} label="Add video or photo" onUploaded={(url) => setEvidence((list) => [...list, url])} className="mt-2" />
            {touched && noEvidence && <p className="error-text">Add at least one video or photo as proof.</p>}
          </div>
        )}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Back</Button>
          <Button
            variant={cfg.variant}
            loading={pending}
            onClick={() => {
              setTouched(true);
              if (tooShort || noEvidence) return;
              onSubmit(message.trim(), evidence);
            }}
          >
            {cfg.confirm}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const TRACKING_RE = /^[A-Za-z0-9-]{6,40}$/;

/** Buyer enters the return shipment. */
export function ShipReturnModal({ isOpen, caseData, onClose, onSubmit, pending }) {
  const { config } = useAppConfig();
  const [form, setForm] = useState({ courier: '', trackingNumber: '', postage: '', receiptUrl: null });
  const [step, setStep] = useState('form');
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (isOpen) {
      setForm({ courier: '', trackingNumber: '', postage: '', receiptUrl: null });
      setStep('form');
      setTouched(false);
    }
  }, [isOpen]);
  if (!isOpen) return null;
  const addr = caseData.returnAddress;
  const errors = {
    courier: form.courier.trim().length < 2 ? 'Enter the courier you used.' : null,
    trackingNumber: !TRACKING_RE.test(form.trackingNumber.trim()) ? 'Enter the tracking number from the courier receipt (6–40 letters or digits).' : null,
    postage: form.postage !== '' && form.postage > 300000 ? 'Postage can be at most Rp300.000.' : null,
  };
  const valid = !errors.courier && !errors.trackingNumber && !errors.postage;
  const couriers = config?.couriers ?? [];

  return (
    <Modal isOpen onClose={onClose} title="Ship the item back" size="md" sheet>
      {step === 'form' ? (
        <form noValidate
          className="space-y-4 pb-2"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (valid) setStep('confirm');
          }}
        >
          {addr && (
            <div className="rounded-2xl bg-cream p-4 text-sm">
              <p className="label">Send it to</p>
              <p className="font-bold">{addr.name}</p>
              {addr.phone && <p>{addr.phone}</p>}
              <p className="text-dark-600">{addr.address}</p>
            </div>
          )}
          <Field label="Courier" error={touched && errors.courier}>
            <Input list="return-couriers" value={form.courier} onChange={(e) => setForm({ ...form, courier: e.target.value })} placeholder="JNE, J&T, SiCepat…" />
            <datalist id="return-couriers">
              {couriers.map((c) => <option key={c.code} value={c.name ?? c.code.toUpperCase()} />)}
            </datalist>
          </Field>
          <Field label="Tracking number" error={touched && errors.trackingNumber}>
            <Input value={form.trackingNumber} onChange={(e) => setForm({ ...form, trackingNumber: e.target.value.toUpperCase() })} autoCapitalize="characters" placeholder="e.g. JNE0123456789" />
          </Field>
          <Field label="Postage you paid" optional error={touched && errors.postage} hint="Reimbursed to your refund balance when the return is completed. Keep the receipt.">
            <MoneyInput value={form.postage} onChange={(v) => setForm({ ...form, postage: v })} placeholder="0" />
          </Field>
          <div>
            <p className="label">Courier receipt photo <span className="font-medium normal-case tracking-normal text-dark-400">(optional)</span></p>
            {form.receiptUrl ? (
              <MediaThumbs urls={[form.receiptUrl]} onRemove={() => setForm({ ...form, receiptUrl: null })} />
            ) : (
              <AttachButton photosOnly max={1} label="Add receipt photo" onUploaded={(url) => setForm((f) => ({ ...f, receiptUrl: url }))} />
            )}
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit">Continue</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-4 pb-2">
          <Notice tone="amber" title="Check the details">
            The seller is notified right away and can track the parcel. You can’t change this later.
          </Notice>
          <dl className="space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-dark-500">Courier</dt><dd className="font-semibold">{form.courier.trim()}</dd></div>
            <div className="flex justify-between"><dt className="text-dark-500">Tracking number</dt><dd className="font-semibold">{form.trackingNumber.trim()}</dd></div>
            <div className="flex justify-between"><dt className="text-dark-500">Postage</dt><dd className="font-semibold">{formatRupiah(form.postage || 0)}</dd></div>
          </dl>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep('form')}>Edit</Button>
            <Button
              loading={pending}
              onClick={() =>
                onSubmit({
                  courier: form.courier.trim(),
                  trackingNumber: form.trackingNumber.trim(),
                  postage: form.postage === '' ? 0 : form.postage,
                  ...(form.receiptUrl ? { receiptUrl: form.receiptUrl } : {}),
                })
              }
            >
              I shipped it
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
