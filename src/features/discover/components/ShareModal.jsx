import { useEffect, useState } from 'react';
import { Check, Copy, Download, Facebook, Instagram, Link2, Share2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Modal } from '../../../shared/components/Modal';
import { absoluteUrl } from '../../../shared/components/SEO';
import { API_ORIGIN, formatRupiah } from '../../../shared/lib/format';

/** Product link tagged with where it was shared, so analytics (Umami) can tell the sources apart. */
const linkFor = (slug, source) => {
  const url = new URL(absoluteUrl(`/p/${slug}`));
  if (source) {
    url.searchParams.set('utm_source', source);
    url.searchParams.set('utm_medium', 'share');
  }
  return url.toString();
};

/** Ready-to-post caption: what it is, the price, and the one rule buyers need. */
export const shareCaption = (p) => {
  const facts = [p.brand, p.size && `Size ${p.size}`, p.conditionLabel].filter(Boolean).join(' · ');
  const sold = p.status === 'SOLD_OUT' || p.stock <= 0;
  return [
    `${p.name} · ${formatRupiah(p.price)}`,
    facts,
    sold ? 'Sold. More preloved finds on Spill the Bill.' : `${p.freeShipping ? 'Free shipping. ' : ''}First to pay gets it. Pay with QRIS, money held until it arrives.`,
  ].filter(Boolean).join('\n');
};

function ThreadsIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M16.6 11.2c-.1 0-.2-.1-.3-.1-.2-3-1.8-4.7-4.6-4.7-1.6 0-3 .7-3.9 2l1.5 1c.6-.9 1.6-1.1 2.4-1.1 1 0 1.7.3 2.2.8.3.4.6.9.7 1.6-.8-.1-1.6-.2-2.5-.1-2.5.1-4.1 1.6-4 3.6.1 1 .6 1.9 1.4 2.4.7.5 1.6.7 2.6.6 1.3-.1 2.3-.5 3-1.4.5-.7.9-1.6 1-2.7.6.4 1.1.8 1.3 1.4.4.9.4 2.4-.8 3.6-1.1 1.1-2.4 1.5-4.4 1.5-2.2 0-3.9-.7-5-2.1-1-1.3-1.6-3.2-1.6-5.6s.5-4.3 1.6-5.6c1.1-1.4 2.8-2.1 5-2.1s3.9.7 5.1 2.1c.6.7 1 1.5 1.3 2.5l1.7-.5c-.4-1.2-.9-2.3-1.7-3.2C17.1 2.9 15 2 12.3 2 9.6 2 7.6 2.9 6.2 4.6 4.9 6.2 4.3 8.4 4.3 11.2s.6 5 1.9 6.6C7.6 19.5 9.6 20.4 12.3 20.4c2.4 0 4.1-.6 5.5-2 1.8-1.8 1.8-4.1 1.2-5.5-.4-.9-1.2-1.7-2.4-2.2Zm-4.2 3.9c-1 .1-2.1-.4-2.1-1.4 0-.7.5-1.6 2.4-1.7h.6c.6 0 1.2.1 1.7.2-.2 2.4-1.4 2.8-2.6 2.9Z" fill="currentColor" />
    </svg>
  );
}

function ShareOption({ icon: Icon, label, hint, onClick, tone }) {
  return (
    <button type="button" onClick={onClick} className="flex items-center gap-2.5 rounded-2xl border-2 border-ink bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:shadow-pop-sm">
      <span className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border-2 border-ink ${tone}`}><Icon size={20} /></span>
      <span className="min-w-0">
        <span className="block text-sm font-bold">{label}</span>
        {hint && <span className="block text-xs leading-tight text-dark-500">{hint}</span>}
      </span>
    </button>
  );
}

/**
 * Share sheet for a listing: Threads and Facebook post with the link (their preview shows the
 * share card), Instagram Stories gets the card image with the link copied for the Link sticker.
 */
export function ShareModal({ isOpen, onClose, product }) {
  const [card, setCard] = useState(null); // the share card as a File, for Stories / native share
  const [copied, setCopied] = useState(null);
  const caption = shareCaption(product);
  // Served by the API (same origin in production); the shared links use the site URL.
  const cardSrc = product.shareImage ? `${API_ORIGIN}${product.shareImage}` : null;
  const fileName = `spill-the-bill-${product.slug}.jpg`;

  // Fetch the card when the sheet opens, so sharing it later happens straight from the tap
  // (iOS only allows the share sheet from a direct tap).
  useEffect(() => {
    if (!isOpen || !cardSrc) return undefined;
    let alive = true;
    fetch(cardSrc)
      .then((r) => (r.ok ? r.blob() : null))
      .then((b) => { if (alive && b) setCard(new File([b], fileName, { type: 'image/jpeg' })); })
      .catch(() => {});
    return () => { alive = false; };
  }, [isOpen, cardSrc, fileName]);

  const copy = (text, what) => {
    navigator.clipboard?.writeText(text).then(
      () => { setCopied(what); toast.success(what === 'caption' ? 'Caption copied' : 'Link copied'); setTimeout(() => setCopied(null), 2000); },
      () => toast.error('Could not copy. Hold to copy the text instead.'),
    );
  };

  const open = (url) => window.open(url, '_blank', 'noopener,noreferrer');
  const canShareCard = !!card && !!navigator.canShare?.({ files: [card] });

  const toThreads = () => open(`https://www.threads.com/intent/post?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(linkFor(product.slug, 'threads'))}`);
  const toFacebook = () => open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(linkFor(product.slug, 'facebook'))}`);
  const toInstagram = async () => {
    const link = linkFor(product.slug, 'instagram');
    navigator.clipboard?.writeText(link).catch(() => {});
    if (canShareCard) {
      try {
        await navigator.share({ files: [card] });
        toast.success('Link copied. In your Story, add it with the Link sticker.', { duration: 6000 });
      } catch {
        /* cancelled */
      }
      return;
    }
    // Desktop: save the card for posting from a phone.
    const a = document.createElement('a');
    a.href = card ? URL.createObjectURL(card) : cardSrc;
    a.download = fileName;
    a.click();
    toast.success('Image saved and link copied. Post the image to your Story and add the link with the Link sticker.', { duration: 7000 });
  };
  const more = async () => {
    try {
      await navigator.share({ title: `${product.name} · ${formatRupiah(product.price)}`, text: caption, url: linkFor(product.slug, 'share') });
    } catch {
      /* cancelled */
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Share this item" sheet size="sm">
      <div className="space-y-4 overflow-y-auto p-5">
        {cardSrc && (
          <figure>
            <img src={cardSrc} alt={`Link preview: ${product.name}`} width="1200" height="630" className="aspect-[1200/630] w-full rounded-2xl border-2 border-ink bg-cream object-cover" />
            <figcaption className="mt-1.5 text-center text-xs text-dark-500">This is how the link looks on Threads, Facebook and Instagram.</figcaption>
          </figure>
        )}
        <div className="grid grid-cols-2 gap-2">
          <ShareOption icon={ThreadsIcon} label="Threads" hint="Post with link" onClick={toThreads} tone="bg-white" />
          <ShareOption icon={Instagram} label="IG Story" hint={canShareCard ? 'Image + link' : 'Save image + link'} onClick={toInstagram} tone="bg-bubble-soft" />
          <ShareOption icon={Facebook} label="Facebook" hint="Share link" onClick={toFacebook} tone="bg-sky2-soft" />
          <ShareOption icon={copied === 'link' ? Check : Link2} label="Copy link" hint="For DMs & bio" onClick={() => copy(absoluteUrl(`/p/${product.slug}`), 'link')} tone="bg-lime-soft" />
        </div>
        <div className="rounded-2xl border-2 border-dark-100 bg-dark-50 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-wide text-dark-500">Caption</p>
            <button type="button" onClick={() => copy(`${caption}\n${linkFor(product.slug, 'threads')}`, 'caption')} className="inline-flex items-center gap-1 text-xs font-bold underline">
              {copied === 'caption' ? <Check size={13} /> : <Copy size={13} />} Copy caption
            </button>
          </div>
          <p className="mt-1.5 whitespace-pre-line text-sm">{caption}</p>
        </div>
        {typeof navigator !== 'undefined' && navigator.share && (
          <button type="button" onClick={more} className="mx-auto flex items-center gap-1.5 text-sm font-bold underline"><Share2 size={15} /> More apps</button>
        )}
        {!canShareCard && cardSrc && (
          <a href={cardSrc} download={fileName} className="mx-auto flex w-fit items-center gap-1.5 text-xs text-dark-500 underline"><Download size={13} /> Download the image</a>
        )}
      </div>
    </Modal>
  );
}
