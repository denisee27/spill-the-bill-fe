import { useRef } from 'react';
import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { Heart, PlayCircle, Star } from 'lucide-react';
import { mediaUrl, formatRupiah } from '../../../shared/lib/format';
import { pop, useReveal } from '../../../shared/hooks/useReveal';
import { Skeleton } from '../../../shared/ui';
import { useAuthModal } from '../../../app/providers/AuthModalProvider';
import { useAuth } from '../../auth/hooks/useAuth';
import { useFavoriteIds, useToggleFavorite } from '../hooks/useFavorites';
import { CONDITION_LABEL } from '../constants';

/** Heart toggle used on cards and the product page. */
export function FavoriteButton({ productId, className, size = 18, withLabel = false, count }) {
  const ids = useFavoriteIds();
  const toggle = useToggleFavorite();
  const { requireAuth } = useAuthModal();
  const { isAdmin } = useAuth();
  const ref = useRef(null);
  const active = ids.has(productId);
  if (isAdmin) return null;

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const run = () => {
      pop(ref.current);
      toggle.mutate(productId);
    };
    if (requireAuth(run)) run();
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={active ? 'Remove from favourites' : 'Save to favourites'}
      className={clsx(
        withLabel ? 'btn btn-md btn-outline' : 'inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-sm backdrop-blur hover:scale-105 transition-transform',
        className
      )}
    >
      <Heart size={size} className={clsx(active ? 'fill-brand-600 text-brand-600' : 'text-ink')} />
      {withLabel && <span>{active ? 'Saved' : 'Save'}{count > 0 ? ` · ${count}` : ''}</span>}
    </button>
  );
}

/**
 * Listing card (listingService.toCard shape).
 * Shows the cover, swaps to the second photo on hover (desktop), price, brand · size,
 * condition, free-shipping sticker, seller and a favourite heart.
 */
export function ProductCard({ item, showSeller = true, className }) {
  const sold = item.status === 'SOLD_OUT';
  const cover = mediaUrl(item.image);
  const hover = mediaUrl(item.hoverImage);
  const meta = [item.brand, item.size && `Size ${item.size}`].filter(Boolean).join(' · ');

  return (
    <Link to={`/p/${item.slug}`} data-reveal className={clsx('group block', className)}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-dark-100">
        {cover ? (
          <>
            <img src={cover} alt={item.name} loading="lazy" className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-300', hover && 'sm:group-hover:opacity-0')} />
            {hover && <img src={hover} alt="" loading="lazy" className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-300 sm:block sm:group-hover:opacity-100" />}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs font-semibold text-dark-400">No photo</div>
        )}
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {item.freeShipping && <span className="sticker bg-lime">Free shipping</span>}
          {item.negotiable && !sold && <span className="sticker bg-white">Negotiable</span>}
        </div>
        {item.hasVideo && <PlayCircle size={22} className="absolute bottom-2.5 left-2.5 text-white drop-shadow" />}
        <FavoriteButton productId={item.id} className="absolute right-2.5 top-2.5" />
        {sold && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/45">
            <span className="sticker -rotate-6 bg-white px-4 py-1 text-base">Sold</span>
          </div>
        )}
      </div>
      <div className="mt-2.5 px-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-display text-lg font-extrabold leading-tight">{formatRupiah(item.price)}</p>
          {item.condition && <span className="flex-shrink-0 text-[11px] font-semibold text-dark-500">{CONDITION_LABEL[item.condition] ?? item.condition}</span>}
        </div>
        <p className="mt-0.5 truncate text-sm font-medium text-ink">{item.name}</p>
        {meta && <p className="truncate text-xs text-dark-500">{meta}</p>}
        {showSeller && item.seller?.username && (
          <p className="mt-1 flex items-center gap-1 truncate text-xs text-dark-500">
            @{item.seller.username}
            {item.seller.rating != null && (
              <span className="inline-flex items-center gap-0.5 font-semibold text-ink">
                <Star size={11} className="fill-sun text-sun" /> {item.seller.rating}
              </span>
            )}
          </p>
        )}
      </div>
    </Link>
  );
}

export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[4/5] rounded-3xl" />
      <Skeleton className="mt-3 h-5 w-24" />
      <Skeleton className="mt-2 h-4 w-3/4" />
    </div>
  );
}

const GRID = 'grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-5 lg:grid-cols-4';

/** Responsive grid with a staggered entrance. */
export function ProductGrid({ items = [], loading = false, skeletonCount = 8, showSeller = true, className }) {
  const ref = useReveal([items.length]);
  if (loading && !items.length) {
    return (
      <div className={clsx(GRID, className)}>
        {Array.from({ length: skeletonCount }, (_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    );
  }
  return (
    <div ref={ref} className={clsx(GRID, className)}>
      {items.map((item) => <ProductCard key={item.id} item={item} showSeller={showSeller} />)}
    </div>
  );
}

/** Horizontal scroller (home rows, "more from seller"). */
export function ProductRow({ items = [], loading = false, showSeller = true }) {
  const ref = useReveal([items.length]);
  if (loading && !items.length) {
    return (
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="w-40 flex-shrink-0 sm:w-52"><ProductCardSkeleton /></div>)}
      </div>
    );
  }
  return (
    <div ref={ref} className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 scrollbar-hide sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
      {items.map((item) => (
        <div key={item.id} className="w-40 flex-shrink-0 snap-start sm:w-52">
          <ProductCard item={item} showSeller={showSeller} />
        </div>
      ))}
    </div>
  );
}

export default ProductCard;
