import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Star } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { errorMessage, orderApi } from '../../../shared/api';
import { Avatar, Button, Textarea } from '../../../shared/ui';
import { mediaUrl } from '../../../shared/lib/format';
import { AttachmentPicker } from './AttachmentPicker';

const LABELS = ['', 'Bad', 'Not great', 'Okay', 'Good', 'Love it!'];

export function Stars({ value, onChange, size = 28, label }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  return (
    <div className="flex items-center gap-2">
      <div className="flex" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={value === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => onChange(n)} onMouseEnter={() => setHover(n)} className="p-0.5">
            <Star size={size} className={clsx('transition-transform', n <= shown ? 'fill-sun text-ink' : 'text-dark-300', n === shown && 'scale-110')} strokeWidth={1.8} />
          </button>
        ))}
      </div>
      {shown > 0 && <span className="text-sm font-bold">{LABELS[shown]}</span>}
    </div>
  );
}

/** One form per completed order: every item + the seller. Reviews are final once sent. */
export function ReviewModal({ isOpen, onClose, order }) {
  const qc = useQueryClient();
  const [items, setItems] = useState({});
  const [seller, setSeller] = useState({ rating: 0, comment: '' });
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setItems(Object.fromEntries(order.items.map((i) => [i.id, { rating: 0, comment: '', media: [] }])));
    setSeller({ rating: 0, comment: '' });
    setError('');
    // Reset only when the modal opens (not on background refetches).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, order.id]);

  const submit = useMutation({
    mutationFn: () =>
      orderApi.review(order.id, {
        seller: { rating: seller.rating, comment: seller.comment.trim() || undefined },
        items: order.items.map((i) => ({ orderItemId: i.id, rating: items[i.id].rating, comment: items[i.id].comment.trim() || undefined, media: items[i.id].media.map((m) => m.url) })),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['order', order.id] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Thanks for your review!');
      setConfirm(false);
      onClose();
    },
    onError: (err) => {
      setConfirm(false);
      toast.error(errorMessage(err));
    },
  });

  const validate = () => {
    if (order.items.some((i) => !items[i.id]?.rating)) return 'Rate every item.';
    if (!seller.rating) return `Rate @${order.seller?.username ?? 'the seller'}.`;
    return '';
  };

  const setItem = (id, patch) => setItems((s) => ({ ...s, [id]: { ...s[id], ...patch } }));

  return (
    <>
      <Modal isOpen={isOpen && !confirm} onClose={onClose} title="Leave a review" size="lg" sheet>
        <div className="space-y-6 pb-2">
          {order.items.map((i) => (
            <section key={i.id} className="rounded-2xl border-2 border-dark-100 p-4">
              <div className="flex items-center gap-3">
                {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="h-14 w-14 rounded-xl bg-dark-100" />}
                <p className="line-clamp-2 text-sm font-semibold">{i.name}</p>
              </div>
              <div className="mt-3"><Stars label={`Rating for ${i.name}`} value={items[i.id]?.rating ?? 0} onChange={(n) => setItem(i.id, { rating: n })} /></div>
              <Textarea className="mt-3" rows={2} maxLength={1000} placeholder="How’s the item? Fit, quality, as described? (optional)" value={items[i.id]?.comment ?? ''} onChange={(e) => setItem(i.id, { comment: e.target.value })} />
              <div className="mt-3">
                <AttachmentPicker purpose="review" allowVideo={false} max={4} value={items[i.id]?.media ?? []} onChange={(media) => setItem(i.id, { media })} label="Add photo" />
              </div>
            </section>
          ))}

          <section className="rounded-2xl border-2 border-ink bg-cream p-4">
            <div className="flex items-center gap-3">
              <Avatar user={order.seller} size={36} />
              <p className="text-sm font-semibold">How was @{order.seller?.username} as a seller?</p>
            </div>
            <div className="mt-3"><Stars label="Seller rating" value={seller.rating} onChange={(n) => setSeller((s) => ({ ...s, rating: n }))} /></div>
            <Textarea className="mt-3" rows={2} maxLength={1000} placeholder="Packing, speed, communication… (optional)" value={seller.comment} onChange={(e) => setSeller((s) => ({ ...s, comment: e.target.value }))} />
          </section>

          {error && <p className="error-text">{error}</p>}
          <p className="text-xs text-dark-500">Reviews are public and final — you can’t edit them later. Don’t include phone numbers or social media handles.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>Later</Button>
            <Button onClick={() => { const e = validate(); setError(e); if (!e) setConfirm(true); }}>Post review</Button>
          </div>
        </div>
      </Modal>
      <ConfirmModal
        isOpen={confirm}
        variant="primary"
        title="Post your review?"
        message="Reviews are final. Once posted, you can’t edit or delete it."
        confirmLabel={submit.isPending ? 'Posting…' : 'Post review'}
        cancelLabel="Go back"
        onCancel={() => !submit.isPending && setConfirm(false)}
        onConfirm={() => !submit.isPending && submit.mutate()}
      />
    </>
  );
}

export default ReviewModal;
