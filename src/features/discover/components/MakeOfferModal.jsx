import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Clock, Info, Lock, Repeat, Truck, Zap } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { offerApi, errorMessage } from '../../../shared/api';
import { useAppConfig } from '../../../shared/hooks/useAppConfig';
import { formatRupiah, mediaUrl } from '../../../shared/lib/format';
import { Button, Field, MoneyInput } from '../../../shared/ui';

/**
 * Two steps: enter an amount (with the rules spelled out), then review and send.
 * product: { id, name, price, image }, minimumOffer from the viewer context.
 */
export function MakeOfferModal({ isOpen, onClose, product, minimumOffer }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { config } = useAppConfig();
  const ttl = config?.offers?.ttlDays ?? 7;
  const maxCounters = config?.offers?.maxCounters ?? 3;
  const rejectLimit = config?.offers?.rejectLimit ?? 3;
  const maxOff = config?.offers?.maxDiscountPercent ?? 70;
  const min = minimumOffer ?? Math.ceil(((product?.price ?? 0) * (100 - maxOff)) / 100);

  const [amount, setAmount] = useState('');
  const [step, setStep] = useState(1);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setAmount('');
      setStep(1);
      setError('');
    }
  }, [isOpen]);

  const send = useMutation({
    mutationFn: () => offerApi.create(product.id, amount),
    onSuccess: (offer) => {
      qc.invalidateQueries({ queryKey: ['product'] });
      qc.invalidateQueries({ queryKey: ['offers'] });
      toast.success('Price sent! We’ll tell you when the seller replies.');
      onClose?.();
      navigate(`/offers/${offer.id}`);
    },
    onError: (err) => {
      setStep(1);
      setError(errorMessage(err));
    },
  });

  if (!product) return null;

  const validate = () => {
    if (amount === '' || !Number.isInteger(amount)) return 'Enter an amount.';
    if (amount < min) return `That’s too low for this item. Try ${formatRupiah(min)} or higher.`;
    if (amount >= product.price) return 'That’s the full price — just buy it instead.';
    return '';
  };

  const next = (e) => {
    e?.preventDefault();
    const msg = validate();
    setError(msg);
    if (!msg) setStep(2);
  };

  const discount = amount && product.price ? Math.round((1 - amount / product.price) * 100) : 0;
  const quick = [0.9, 0.8, 0.7].map((r) => Math.max(min, Math.round((product.price * r) / 1000) * 1000)).filter((v, i, a) => v < product.price && a.indexOf(v) === i);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={step === 1 ? 'Negotiate the price' : 'Check your price'} sheet>
      <div className="mb-5 flex items-center gap-3 rounded-2xl bg-dark-50 p-3">
        {product.image ? <img src={mediaUrl(product.image)} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <span className="h-14 w-14 rounded-xl bg-dark-100" />}
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{product.name}</p>
          <p className="text-sm text-dark-500">Listed at <strong className="text-ink">{formatRupiah(product.price)}</strong></p>
        </div>
      </div>

      {step === 1 ? (
        <form noValidate onSubmit={next} className="space-y-4">
          <Field
            label="Your price"
            error={error}
            hint={amount && amount < product.price ? `${discount}% off the listed price` : ``}
          >
            <MoneyInput autoFocus value={amount} onChange={(v) => { setAmount(v); setError(''); }} error={!!error} className="text-lg" placeholder="Enter your price" />
          </Field>
          {quick.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {quick.map((v) => (
                <button key={v} type="button" onClick={() => { setAmount(v); setError(''); }} className={`chip ${amount === v ? 'chip-active' : ''}`}>
                  {formatRupiah(v)}
                </button>
              ))}
            </div>
          )}
          <ul className="space-y-2.5 rounded-2xl border-2 border-dark-100 p-4 text-sm text-dark-700">
            <li className="flex gap-2.5 font-semibold text-ink"><Truck size={16} className="mt-0.5 flex-shrink-0" /> {product.freeShipping ? 'Free shipping: nothing is added for delivery.' : 'Your offer is for the item only. Shipping is added at checkout.'}</li>
            <li className="flex gap-2.5"><Info size={16} className="mt-0.5 flex-shrink-0" /> Propose the price you’re happy to pay. The seller accepts, declines or counters.</li>
            <li className="flex gap-2.5"><Clock size={16} className="mt-0.5 flex-shrink-0" /> The seller has {ttl} days to accept, decline or counter.</li>
            <li className="flex gap-2.5"><Repeat size={16} className="mt-0.5 flex-shrink-0" /> Up to {maxCounters} counter prices in total — then it’s accept or decline.</li>
            <li className="flex gap-2.5"><Lock size={16} className="mt-0.5 flex-shrink-0" /> If the seller declines {rejectLimit} of your prices, you can’t negotiate on this item for 24 hours.</li>
            <li className="flex gap-2.5"><Zap size={16} className="mt-0.5 flex-shrink-0" /> The item isn’t reserved — whoever pays first gets it.</li>
          </ul>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button type="submit" className="flex-1">Review price</Button>
          </div>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="rounded-3xl border-2 border-ink bg-lime-soft p-5 text-center">
            <p className="text-xs font-bold uppercase tracking-wide text-dark-600">Your price</p>
            <p className="h-display mt-1 text-4xl">{formatRupiah(amount)}</p>
            {discount > 0 && <p className="mt-1 text-sm font-semibold text-dark-600">{discount}% below the listed price</p>}
          </div>
          <p className="text-sm text-dark-600">
            If the seller accepts, you can check out at this price. You only pay when you check out.
          </p>
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setStep(1)} disabled={send.isPending}>
              <ArrowLeft size={16} /> Change
            </Button>
            <Button className="flex-1" loading={send.isPending} onClick={() => send.mutate()}>Send price</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default MakeOfferModal;
