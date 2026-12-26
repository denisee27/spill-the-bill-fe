import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Camera, PackageCheck } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { Button, Field, Input, Notice } from '../../../shared/ui';
import { AttachButton } from '../../cases/components/AttachButton';
import { MediaThumbs } from '../../cases/components/MediaThumbs';
import { isVideoUrl } from '../../cases/lib';

const RESI_RE = /^[A-Za-z0-9-]{6,40}$/;
const MAX_PHOTOS = 6;
const MAX_VIDEOS = 1;

/**
 * Seller marks an order as shipped: photos of the packed item (1–6, plus an
 * optional video) and the courier tracking number (resi). Then a confirm step.
 */
export function ShipModal({ isOpen, onClose, order, onSubmit, loading }) {
  const [resi, setResi] = useState('');
  const [proof, setProof] = useState([]);
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState({});
  useEffect(() => {
    if (isOpen) { setResi(''); setProof([]); setStep(1); setErrors({}); }
  }, [isOpen]);
  const proofRef = useRef(proof);
  proofRef.current = proof;
  const clean = resi.trim().toUpperCase();
  const photos = proof.filter((u) => !isVideoUrl(u));
  const videos = proof.filter(isVideoUrl);

  // Checked per file before uploading, so the limits hold even for multi-select.
  const canAdd = (file) => {
    const video = file.type.startsWith('video/');
    const current = proofRef.current;
    const ok = video ? current.filter(isVideoUrl).length < MAX_VIDEOS : current.filter((u) => !isVideoUrl(u)).length < MAX_PHOTOS;
    if (!ok) toast.error(video ? 'Only one video.' : `Up to ${MAX_PHOTOS} photos.`);
    return ok;
  };

  const next = (e) => {
    e.preventDefault();
    const errs = {};
    if (!photos.length) errs.proof = 'Add at least one photo of the item you are sending.';
    if (!RESI_RE.test(clean)) errs.resi = 'Enter the tracking number exactly as printed on the courier receipt (6–40 letters, numbers or dashes).';
    setErrors(errs);
    if (!Object.keys(errs).length) setStep(2);
  };

  return (
    <Modal isOpen={isOpen} onClose={loading ? undefined : onClose} title="Mark as shipped" size="sm" sheet>
      {step === 1 ? (
        <form noValidate onSubmit={next} className="space-y-4 pb-2">
          <p className="text-sm text-dark-600">
            Drop the parcel at <strong>{order.courier?.name}</strong> and choose the <strong>{order.courier?.service}</strong> service, which is what the buyer paid for.
          </p>

          <Field label="Photos of the item you are sending" error={errors.proof} hint={`1–${MAX_PHOTOS} photos, plus an optional video. Show the item, any defects and the packed parcel with its label.`}>
            <div className="space-y-2">
              <MediaThumbs urls={proof} size={64} onRemove={(u) => setProof((p) => p.filter((x) => x !== u))} />
              <AttachButton
                purpose="shipping"
                count={proof.length}
                max={MAX_PHOTOS + MAX_VIDEOS}
                canAdd={canAdd}
                label={proof.length ? 'Add more' : 'Add photos'}
                onUploaded={(url) => { proofRef.current = [...proofRef.current, url]; setProof(proofRef.current); setErrors((e) => ({ ...e, proof: undefined })); }}
              />
            </div>
          </Field>
          <Notice tone="sky" icon={Camera}>These photos are your proof if the buyer says the item is different. The buyer sees them on their order.</Notice>

          <Field label="Tracking number (resi)" error={errors.resi} hint="Example: JP1234567890. We check it with the courier.">
            <Input value={resi} onChange={(e) => { setResi(e.target.value); setErrors((er) => ({ ...er, resi: undefined })); }} placeholder="e.g. JNE0123456789" className="font-mono uppercase" autoComplete="off" />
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
            <p className="mt-1 text-xs font-semibold text-dark-600">{photos.length} photo{photos.length === 1 ? '' : 's'}{videos.length ? ' + 1 video' : ''}</p>
          </div>
          <Notice tone="amber">Double-check the number. A wrong tracking number delays tracking, the buyer’s confirmation and your earnings.</Notice>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setStep(1)} disabled={loading}>Edit</Button>
            <Button onClick={() => onSubmit(clean, proof)} loading={loading}>Confirm shipment</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default ShipModal;
