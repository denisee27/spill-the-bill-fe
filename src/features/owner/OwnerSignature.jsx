import clsx from 'clsx';
import { BadgeCheck, ShieldCheck } from 'lucide-react';

/** Gold "✦ Owner Signature" sticker for listings sold by Spill the Bill itself. */
export function OwnerBadge({ className, short = false }) {
  // Short form ("✦ Signature") for small product cards, where the full label runs under the heart.
  return (
    <span className={clsx('owner-badge whitespace-nowrap', className)} title={short ? 'Owner Signature: sold by Spill the Bill' : undefined}>
      <span aria-hidden="true">✦</span> <span className="owner-badge-text">{short ? 'Signature' : 'Owner Signature'}</span>
    </span>
  );
}

/** "SpillTheBill Team" with a verified tick. */
export function OfficialName({ seller, className, size = 13 }) {
  return (
    <span className={clsx('inline-flex items-center gap-1 font-bold text-ink', className)}>
      {seller?.name || 'SpillTheBill Team'}
      <BadgeCheck size={size} className="flex-shrink-0 fill-amber-400 text-ink" aria-label="Verified: Spill the Bill" />
    </span>
  );
}

/** Product page banner: who the buyer is buying from. */
export function SoldBySpillTheBill({ className }) {
  return (
    <div className={clsx('owner-frame', className)}>
      <div className="owner-soft flex items-start gap-3 rounded-[1.45rem] p-4">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2 border-ink bg-white">
          <ShieldCheck size={20} />
        </span>
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-2 font-display text-base font-extrabold">
            Sold by Spill the Bill <OwnerBadge />
          </p>
          <p className="mt-1 text-xs leading-relaxed text-dark-600">
            This item is sold and shipped by the Spill the Bill team. Offers, shipping, cancellations and buyer protection work the same as every other order.
          </p>
        </div>
      </div>
    </div>
  );
}
