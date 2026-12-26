import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { BadgePercent, Heart, PlayCircle, Star } from 'lucide-react';
import { mediaUrl, formatRupiah } from '../../../shared/lib/format';
import { pop, useReveal } from '../../../shared/hooks/useReveal';
import { useAfterFirstPaint } from '../../../shared/hooks/useAfterFirstPaint';
import { Skeleton } from '../../../shared/ui';
import { useAuthModal } from '../../../app/providers/AuthModalProvider';
import { useAuth } from '../../auth/hooks/useAuth';
import { useFavoriteIds, useToggleFavorite } from '../hooks/useFavorites';
import { CONDITION_LABEL } from '../constants';
import { OfficialName, OwnerBadge } from '../../owner/OwnerSignature';
import { productApi } from '../../../shared/api';
import { navigateWithHero } from '../../../shared/lib/viewTransition';
import { loadProductPage } from '../preload';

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
export function ProductCard({ item, showSeller = true, className, priority = false }) {
  const sold = item.status === 'SOLD_OUT';
  // Non-priority photos start downloading right after the page's first paint, leaving the
  // network to the text and priority photos people see first.
  const painted = useAfterFirstPaint();
  const showPhotos = priority || painted;
  const cover = mediaUrl(item.image);
  const hover = mediaUrl(item.hoverImage);
  const meta = [item.brand, item.size && `Size ${item.size}`].filter(Boolean).join(' · ');
  const official = !!item.seller?.isOfficial;
  const href = `/p/${item.slug}`;
  const photoRef = useRef(null);
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user } = useAuth();

  // Touch / hover / focus means a tap is likely: fetch the page code and the listing now,
  // so the product page can render straight away instead of showing a skeleton.
  const prefetch = () => {
    loadProductPage().catch(() => {});
    qc.prefetchQuery({ queryKey: ['product', item.slug, user?.id ?? 'guest'], queryFn: () => productApi.get(item.slug), staleTime: 30_000 });
  };
  const open = (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    prefetch();
    navigateWithHero(navigate, href, { heroEl: photoRef.current, state: { preview: { image: cover, name: item.name, price: item.price, official } } });
  };

  return (
    <Link to={href} data-reveal onClick={open} onPointerEnter={prefetch} onTouchStart={prefetch} onFocus={prefetch} className={clsx('group block', className)}>
      {/* Owner Signature listings get a gold frame. */}
      <div className={clsx(official && 'owner-frame')}>
      <div ref={photoRef} className={clsx('card-photo relative aspect-[4/5] overflow-hidden bg-dark-100', official ? 'rounded-[1.45rem]' : 'rounded-3xl')}>
        {cover ? (
          showPhotos && <>
            <img src={cover} alt={item.name} loading={priority ? 'eager' : 'lazy'} fetchpriority={priority ? 'high' : undefined} decoding="async" width={480} height={600} className={clsx('absolute inset-0 h-full w-full object-cover transition-opacity duration-300', hover && 'sm:group-hover:opacity-0')} />
            {hover && <img src={hover} alt="" loading="lazy" decoding="async" width={480} height={600} className="absolute inset-0 hidden h-full w-full object-cover opacity-0 transition-opacity duration-300 sm:block sm:group-hover:opacity-100" />}
          </>
        ) : (
          <div className="flex h-full items-center justify-center text-xs font-semibold text-dark-400">No photo</div>
        )}
        {/* right-14 keeps the stickers clear of the heart button. */}
        <div className="absolute left-2.5 right-14 top-2.5 flex flex-col items-start gap-1.5">
          {official && <OwnerBadge short />}
          {item.freeShipping && <span className="sticker bg-lime">Free shipping</span>}
        </div>
        {/* Small corner icon so the label never covers the photo. */}
        {item.negotiable && !sold && (
          <span title="Negotiable: you can make an offer" className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-ink bg-white shadow-pop-sm">
            <BadgePercent size={16} aria-hidden />
            <span className="sr-only">Negotiable</span>
          </span>
        )}
        {item.hasVideo && <PlayCircle size={22} className="absolute bottom-2.5 left-2.5 text-white drop-shadow" />}
        <FavoriteButton productId={item.id} className="absolute right-2.5 top-2.5" />
        {sold && (
          <div className="absolute inset-0 flex items-center justify-center bg-ink/45">
            <span className="sticker -rotate-6 bg-white px-4 py-1 text-base">Sold</span>
          </div>
        )}
      </div>
      </div>
      <div className="mt-2.5 px-1">
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-display text-lg font-extrabold leading-tight">{formatRupiah(item.price)}</p>
          {item.condition && <span className="flex-shrink-0 text-[11px] font-semibold text-dark-500">{CONDITION_LABEL[item.condition] ?? item.condition}</span>}
        </div>
        <p className="mt-0.5 truncate text-sm font-medium text-ink">{item.name}</p>
        {meta && <p className="truncate text-xs text-dark-500">{meta}</p>}
        {showSeller && official && (
          <p className="mt-1 truncate text-xs"><OfficialName seller={item.seller} size={12} /></p>
        )}
        {showSeller && !official && item.seller?.username && (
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
export function ProductGrid({ items = [], loading = false, skeletonCount = 8, showSeller = true, className, priorityCount = 2 }) {
  const [hadItems] = useState(() => items.length > 0);
  const ref = useReveal([items.length], { skipFirst: hadItems });
  if (loading && !items.length) {
    return (
      <div className={clsx(GRID, className)}>
        {Array.from({ length: skeletonCount }, (_, i) => <ProductCardSkeleton key={i} />)}
      </div>
    );
  }
  return (
    <div ref={ref} className={clsx(GRID, className)}>
      {/* The first row is usually above the fold: load those photos first. */}
      {items.map((item, i) => <ProductCard key={item.id} item={item} showSeller={showSeller} priority={i < priorityCount} />)}
    </div>
  );
}

/** Horizontal scroller (home rows, "more from seller"). */
export function ProductRow({ items = [], loading = false, showSeller = true }) {
  const [hadItems] = useState(() => items.length > 0);
  const ref = useReveal([items.length], { skipFirst: hadItems });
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
