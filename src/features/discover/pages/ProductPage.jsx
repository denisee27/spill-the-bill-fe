import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { HERO, goBackWithHero } from '../../../shared/lib/viewTransition';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Seo } from '../../../shared/components/SEO';
import { productSeo } from '../seo';
import { takeInitialData } from '../../../shared/lib/initialData';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import {
  AlertTriangle, CheckCircle2, ChevronRight, Clock, EyeOff, Flag, Loader2, Lock, MapPin, Package, Pencil, PlayCircle, Share2, ShieldCheck, ShoppingBag, Star, Tag, Truck, Video, Weight,
  ArrowLeft,
} from 'lucide-react';
import { cartApi, productApi, errorMessage } from '../../../shared/api';
import { formatDay, formatRupiah, formatWeight, formatWIB, mediaUrl, PRODUCT_IMAGE_SIZES, responsiveImage } from '../../../shared/lib/format';
import { OFFER_STATUS } from '../../../shared/lib/status';
import { Avatar, Button, EmptyState, Notice, ErrorState, StatusPill, ProductPageSkeleton } from '../../../shared/ui';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { DefectPhotos } from '../components/DefectPhotos';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { useAuth } from '../../auth/hooks/useAuth';
import { useAuthModal } from '../../../app/providers/AuthModalProvider';
import { useReveal } from '../../../shared/hooks/useReveal';
import { FavoriteButton, ProductRow } from '../components/ProductCard';
import { MakeOfferModal } from '../components/MakeOfferModal';
import { ReportModal } from '../components/ReportModal';
import { ShareModal } from '../components/ShareModal';
import { RatingStars } from '../components/RatingStars';
import { ReviewList } from '../components/ReviewList';
import { PACKAGE_LABEL } from '../constants';
import { OfficialName, OwnerBadge, SoldBySpillTheBill } from '../../owner/OwnerSignature';

const ACTIVE_OFFER = ['PENDING_SELLER', 'PENDING_BUYER', 'ACCEPTED'];

// The main photo box is the "hero" the clicked card morphs into (see shared/lib/viewTransition).
const heroProps = (preview) => ({
  'data-vt-hero': '',
  style: { viewTransitionName: HERO, ...(preview ? { backgroundImage: `url(${preview})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}) },
});

function Gallery({ media, name, preview }) {
  const [index, setIndex] = useState(0);
  const [lightbox, setLightbox] = useState(null);
  const images = media.filter((m) => m.type === 'IMAGE' && m.url);
  const imageUrls = images.map((m) => mediaUrl(m.url));
  const current = media[Math.min(index, media.length - 1)];

  if (!media.length) {
    return <div {...heroProps()} className="flex aspect-[4/5] items-center justify-center rounded-[2rem] bg-dark-100 text-sm font-semibold text-dark-400">No photos</div>;
  }

  return (
    <div className="lg:flex lg:flex-row-reverse lg:gap-4">
      {/* The card thumbnail (already cached) sits behind the first photo while the sharper one loads. */}
      <div {...heroProps(index === 0 ? preview : null)} className="relative aspect-[4/5] flex-1 overflow-hidden rounded-[2rem] bg-dark-100">
        {current.type === 'VIDEO' ? (
          current.status === 'READY' ? (
            <video key={current.id} src={mediaUrl(current.url)} poster={mediaUrl(current.posterUrl) ?? undefined} controls playsInline preload="metadata" className="h-full w-full bg-ink object-contain" />
          ) : (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-sm font-semibold text-dark-500">
              {current.status === 'FAILED' ? 'This video could not be processed.' : <><Loader2 className="animate-spin" /> Processing video…</>}
            </div>
          )
        ) : (
          <button type="button" className="h-full w-full cursor-zoom-in" onClick={() => setLightbox(Math.max(0, images.findIndex((m) => m.id === current.id)))} aria-label="Open photo">
            {/* First photo is usually the largest thing on screen: fetch it first, never lazily. */}
            <img
              {...responsiveImage(current)}
              sizes={PRODUCT_IMAGE_SIZES}
              alt={name}
              fetchpriority={index === 0 ? 'high' : undefined}
              decoding={index === 0 ? 'sync' : 'async'}
              className="h-full w-full object-cover"
            />
          </button>
        )}
        {media.length > 1 && (
          <span className="absolute bottom-3 right-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-bold text-white">
            {index + 1}/{media.length}
          </span>
        )}
      </div>
      {media.length > 1 && (
        <div className="mt-3 flex gap-2 overflow-x-auto scrollbar-hide lg:mt-0 lg:w-20 lg:flex-col lg:overflow-y-auto">
          {media.map((m, i) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Show ${m.type === 'VIDEO' ? 'video' : `photo ${i + 1}`}`}
              className={clsx('relative h-20 w-16 flex-shrink-0 overflow-hidden rounded-2xl border-2 transition-colors lg:h-24 lg:w-20', i === index ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100')}
            >
              {m.posterUrl || m.type === 'IMAGE' ? (
                <img src={mediaUrl(m.posterUrl ?? m.url)} alt="" width={80} height={96} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              ) : (
                <span className="flex h-full w-full items-center justify-center bg-ink" />
              )}
              {m.type === 'VIDEO' && <PlayCircle size={22} className="absolute inset-0 m-auto text-white drop-shadow" />}
            </button>
          ))}
        </div>
      )}
      {lightbox != null && <ImageLightbox images={imageUrls} initialIndex={lightbox} alt={name} onClose={() => setLightbox(null)} />}
    </div>
  );
}

function OwnerPanel({ product }) {
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const hidden = product.status === 'INACTIVE';
  const toggle = useMutation({
    mutationFn: () => productApi.setStatus(product.id, hidden ? 'ACTIVE' : 'INACTIVE'),
    onSuccess: () => {
      toast.success(hidden ? 'Your listing is live again' : 'Listing hidden');
      qc.invalidateQueries({ queryKey: ['product'] });
      qc.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (product.status === 'REMOVED') {
    return (
      <Notice tone="red" icon={Flag} title="Removed by Spill the Bill">
        {product.removedReason || 'This listing broke our rules.'} It is no longer visible to anyone else.
      </Notice>
    );
  }

  return (
    <div className="space-y-3">
      <Notice tone="lilac" title="This is your listing">
        {product.status === 'SOLD_OUT' ? 'It’s sold out. Add stock to put it back on sale.' : hidden ? 'It’s hidden — only you can see it.' : 'Buyers can see it now.'}
      </Notice>
      <div className="grid grid-cols-2 gap-2">
        <Button to={`/sell/${product.id}/edit`} variant="primary"><Pencil size={16} /> Edit</Button>
        {product.status !== 'SOLD_OUT' && (
          <Button variant="outline" onClick={() => setConfirm(true)} loading={toggle.isPending}>
            <EyeOff size={16} /> {hidden ? 'Unhide' : 'Hide'}
          </Button>
        )}
        {product.negotiable && <Button variant="ghost" to="/offers?role=selling" className="col-span-2"><Tag size={16} /> View negotiations</Button>}
      </div>
      <ConfirmModal
        isOpen={confirm}
        variant={hidden ? 'primary' : 'warning'}
        title={hidden ? 'Put it back on sale?' : 'Hide this listing?'}
        message={hidden ? 'Buyers will be able to see and buy it again.' : 'Buyers won’t see it and open negotiations on it will be closed. You can unhide it any time.'}
        confirmLabel={hidden ? 'Unhide' : 'Hide listing'}
        onCancel={() => setConfirm(false)}
        onConfirm={() => { setConfirm(false); toggle.mutate(); }}
      />
    </div>
  );
}

function BuyerPanel({ product, onOffer }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { requireAuth } = useAuthModal();
  const viewer = product.viewer ?? {};
  const offer = viewer.offer && ACTIVE_OFFER.includes(viewer.offer.status) ? viewer.offer : null;
  const sold = product.status !== 'ACTIVE';

  const add = useMutation({
    mutationFn: () => cartApi.add(product.id, 1),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['cart-count'] });
      toast.success((t) => (
        <span>
          Added to your bag. <button type="button" className="font-bold underline" onClick={() => { toast.dismiss(t.id); navigate('/cart'); }}>View bag</button>
        </span>
      ));
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const buyNow = () => {
    const go = () => navigate(`/checkout?buy=${product.id}`);
    if (requireAuth(go)) go();
  };
  const addToBag = () => {
    if (requireAuth(() => add.mutate())) add.mutate();
  };
  const makeOffer = () => {
    if (requireAuth(onOffer)) onOffer();
  };

  if (sold) {
    return (
      <div className="space-y-3">
        {product.sale?.state === 'RESERVED' && product.sale.mine ? (
          <>
            <Notice tone="sky" title="Waiting for your payment">You ordered this item. Pay before the time runs out, or it goes back on sale.</Notice>
            <Button pop className="w-full" to={`/checkout/${product.sale.checkoutId}`}>Pay now</Button>
          </>
        ) : product.sale?.state === 'RESERVED' ? (
          <Notice tone="amber" title="Someone is paying for it">Another buyer placed an order and is paying now. If they don’t pay in time it goes back on sale.</Notice>
        ) : (
          <Notice tone="gray" title="Sold">
            {product.sale?.state === 'SOLD' ? `${product.sale.note}. ` : ''}This one has found a new home. Check out similar items below.
          </Notice>
        )}
        <Button variant="outline" className="w-full" to={product.category ? `/c/${product.category.slug}` : '/browse'}>Shop similar</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {viewer.dealPrice != null && (
        <div className="rounded-3xl border-2 border-ink bg-lime-soft p-4">
          <p className="text-xs font-bold uppercase tracking-wide text-dark-600">Your accepted price</p>
          <p className="h-display text-3xl">{formatRupiah(viewer.dealPrice)}</p>
          <p className="mt-1 text-xs text-dark-600">The seller accepted. It isn’t reserved — check out before someone else buys it.</p>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button variant="primary" size="lg" pop className="col-span-2" onClick={buyNow}>
          {viewer.dealPrice != null ? `Buy now · ${formatRupiah(viewer.dealPrice)}` : 'Buy now'}
        </Button>
        <Button variant="outline" onClick={addToBag} loading={add.isPending}>
          <ShoppingBag size={16} /> Add to bag
        </Button>
        {product.negotiable && !offer && !viewer.offerLockedUntil && (
          <Button variant="lime" onClick={makeOffer}>
            <Tag size={16} /> Negotiate
          </Button>
        )}
        {(!product.negotiable || offer || viewer.offerLockedUntil) && <FavoriteButton productId={product.id} withLabel count={product.favoriteCount} className="w-full" />}
      </div>

      {offer && offer.status !== 'ACCEPTED' && (
        <Link to={`/offers/${offer.id}`} className="flex items-center justify-between gap-3 rounded-2xl border-2 border-dark-100 p-4 hover:border-ink">
          <div>
            <p className="text-sm font-bold">Your price: {formatRupiah(offer.amount)}</p>
            <StatusPill map={OFFER_STATUS} status={offer.status} className="mt-1" />
          </div>
          <ChevronRight size={18} />
        </Link>
      )}
      {offer?.status === 'ACCEPTED' && (
        <Link to={`/offers/${offer.id}`} className="block text-center text-xs font-semibold text-dark-500 underline">View the negotiation</Link>
      )}
      {viewer.offerLockedUntil && (
        <Notice tone="amber" icon={Lock} title="Negotiation paused on this item">
          The seller declined 3 of your prices. You can negotiate again after {formatWIB(viewer.offerLockedUntil)}, or buy it now at the listed price.
        </Notice>
      )}
      {product.negotiable && !offer && !viewer.offerLockedUntil && <p className="text-center text-xs text-dark-500">Negotiable · propose your own price</p>}
    </div>
  );
}

export default function ProductPage() {
  const { slug } = useParams();
  const location = useLocation();
  const preview = location.state?.preview ?? null; // set by the product card that was tapped
  const navigate = useNavigate();
  // "default" = first page in this tab (e.g. opened from a shared link): Back goes to the shop instead.
  const goBack = () => goBackWithHero(navigate, { slug, canGoBack: location.key !== 'default' });
  const { user, isAdmin } = useAuth();
  const [offerOpen, setOfferOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const viewed = useRef(null);
  const { requireAuth } = useAuthModal();

  const q = useQuery({
    queryKey: ['product', slug, user?.id ?? 'guest'],
    queryFn: () => productApi.get(slug),
    // The server-rendered HTML carries the guest view of this listing.
    initialData: user ? undefined : () => takeInitialData('product', slug),
    retry: (n, err) => err?.response?.status !== 404 && n < 1,
  });
  const product = q.data;

  useEffect(() => {
    if (product?.id && viewed.current !== product.id && !product.viewer?.isOwner) {
      viewed.current = product.id;
      productApi.view(product.id).catch(() => {});
    }
  }, [product?.id, product?.viewer?.isOwner]);

  const reviews = useQuery({ queryKey: ['product-reviews', product?.id], queryFn: () => productApi.reviews(product.id, { limit: 10 }), enabled: !!product?.id });
  const moreParams = { sellerId: product?.seller?.id, excludeId: product?.id, limit: 10 };
  const more = useQuery({ queryKey: ['products', moreParams], queryFn: () => productApi.browse(moreParams), enabled: !!product?.seller?.id });
  const likeParams = { category: product?.category?.slug, excludeId: product?.id, limit: 10, sort: 'popular' };
  const like = useQuery({ queryKey: ['products', likeParams], queryFn: () => productApi.browse(likeParams), enabled: !!product?.category?.slug });
  const revealRef = useReveal([product?.id]);

  if (q.isLoading) return <ProductPageSkeleton preview={preview} heroProps={heroProps(preview?.image)} />;
  if (q.isError) {
    if (q.error?.response?.status === 404) {
      return (
        <div className="page">
          <EmptyState icon={Package} title="This item isn’t available" description="It may have been sold, hidden or removed." action={<Button to="/browse">Keep shopping</Button>} />
        </div>
      );
    }
    return <div className="page"><ErrorState error={q.error} onRetry={() => q.refetch()} /></div>;
  }

  const { viewer = {}, seller, category } = product;
  const official = !!seller?.isOfficial;
  const cover = product.media.find((m) => m.type === 'IMAGE');
  const moreItems = more.data?.items ?? [];
  const likeItems = (like.data?.items ?? []).filter((i) => i.seller?.id !== seller?.id || !moreItems.length);

  return (
    <div className="page" ref={revealRef}>
      <Seo {...productSeo(product)} />

      <div className="mb-4 flex items-center gap-3">
      <button type="button" onClick={goBack} aria-label="Back" className="inline-flex h-9 flex-shrink-0 items-center gap-1.5 rounded-full border-2 border-ink bg-white pl-2.5 pr-3.5 text-sm font-bold shadow-pop-sm transition-transform hover:-translate-y-0.5 active:translate-y-0">
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </button>
      <nav className="flex min-w-0 flex-wrap items-center gap-1 text-xs font-semibold text-dark-500" aria-label="Breadcrumb">
        <Link to="/browse" className="hover:text-ink">Shop</Link>
        {category?.parent && (<><ChevronRight size={13} /><Link to={`/c/${category.parent.slug}`} className="hover:text-ink">{category.parent.name}</Link></>)}
        {category && (<><ChevronRight size={13} /><Link to={`/c/${category.slug}`} className="hover:text-ink">{category.name}</Link></>)}
      </nav>
      </div>

      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <Gallery key={product.id} media={product.media} name={product.name} preview={preview?.image} />
        </div>

        <div>
          <div className="flex flex-wrap gap-1.5">
            {official && <OwnerBadge />}
            <span className="sticker bg-white">{product.conditionLabel}</span>
            {product.size && <span className="sticker bg-lilac-soft">Size {product.size}</span>}
            {product.freeShipping && <span className="sticker bg-lime">Free shipping</span>}
            {product.negotiable && <span className="sticker bg-sun-soft">Negotiable</span>}
          </div>
          <h1 className="h-display mt-4 text-3xl leading-tight sm:text-4xl">{product.name}</h1>
          {product.brand && <p className="mt-1 text-sm font-semibold uppercase tracking-wide text-dark-500">{product.brand}</p>}
          <div className="mt-4 flex items-end gap-3">
            <span className="h-display text-4xl">{formatRupiah(viewer.dealPrice ?? product.price)}</span>
            {viewer.dealPrice != null && viewer.dealPrice < product.price && <s className="pb-1 text-lg font-semibold text-dark-400">{formatRupiah(product.price)}</s>}
          </div>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-dark-600">
            <Truck size={14} className="mt-px flex-shrink-0" aria-hidden="true" />
            <span>
              {product.freeShipping
                ? 'Free shipping: the price already includes delivery.'
                : 'Price doesn’t include shipping. Shipping is calculated at checkout.'}
              {product.stock > 1 ? ` · ${product.stock} available` : ''}
            </span>
          </p>

          {official && <SoldBySpillTheBill className="mt-5" />}

          <div className="mt-6">
            {isAdmin ? (
              <Notice tone="sky" title="Preview as superadmin">
                Superadmins can’t buy or make offers.{' '}
                {official
                  ? <Link to={`/admin/owner/sell/${product.id}/edit`} className="font-bold underline">Edit in Owner Signature</Link>
                  : <Link to="/admin/listings" className="font-bold underline">Back to the admin panel</Link>}
              </Notice>
            ) : viewer.isOwner ? <OwnerPanel product={product} /> : <BuyerPanel product={product} onOffer={() => setOfferOpen(true)} />}
          </div>

          <div className="mt-4 flex items-center gap-1">
            {!viewer.isOwner && product.negotiable && !(viewer.offer && ACTIVE_OFFER.includes(viewer.offer.status)) && !viewer.offerLockedUntil && <FavoriteButton productId={product.id} withLabel count={product.favoriteCount} />}
            <Button variant="ghost" size="sm" onClick={() => setShareOpen(true)}><Share2 size={15} /> Share</Button>
            {!viewer.isOwner && (
              <Button variant="ghost" size="sm" onClick={() => { if (requireAuth(() => setReportOpen(true))) setReportOpen(true); }}>
                <Flag size={15} /> Report
              </Button>
            )}
          </div>

          <div className="mt-6 space-y-3 rounded-3xl bg-lime-soft p-4 text-sm">
            <p className="flex gap-3">
              <ShieldCheck size={20} className="mt-0.5 flex-shrink-0" />
              <span><strong>Buyer protection.</strong> Your payment is held by Spill the Bill until you confirm the item arrived.</span>
            </p>
            <p className="flex gap-3">
              <Video size={20} className="mt-0.5 flex-shrink-0" />
              <span>
                <strong>Preloved, so no returns</strong> for change of mind or fit. If it doesn’t match this listing, you can claim a refund. <strong>Record an unboxing video</strong> from the sealed parcel. Claims need it as proof.
              </span>
            </p>
          </div>

          <section className="mt-8">
            <h2 className="font-display text-xl font-extrabold">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-dark-700">{product.description}</p>
          </section>

          <section className="mt-8" aria-labelledby="defects-heading">
            <h2 id="defects-heading" className="font-display text-xl font-extrabold">Defects</h2>
            {product.hasFlaws ? (
              <div className="mt-3 flex gap-3 rounded-2xl border-2 border-amber-300 bg-amber-50 p-4 text-sm">
                <AlertTriangle size={18} className="mt-0.5 flex-shrink-0 text-amber-700" />
                <div>
                  <p className="font-bold text-amber-900">The seller listed these defects</p>
                  <p className="mt-1 whitespace-pre-line leading-relaxed text-amber-900/90">{product.flawNotes}</p>
                  <DefectPhotos photos={product.defectPhotos} name={product.name} className="mt-3" />
                </div>
              </div>
            ) : product.hasFlaws === false ? (
              <p className="mt-2 flex items-center gap-2 text-sm text-dark-700">
                <CheckCircle2 size={17} className="flex-shrink-0 text-emerald-600" /> The seller says this item has no defects.
              </p>
            ) : (
              <p className="mt-2 text-sm text-dark-500">The seller hasn’t said whether this item has defects. Check the photos and description carefully.</p>
            )}
          </section>

          <section className="mt-8">
            <h2 className="font-display text-xl font-extrabold">Shipping</h2>
            <ul className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <li className="flex items-center gap-2"><Truck size={16} /> {product.freeShipping ? 'Free shipping — the seller pays' : 'Shipping paid by the buyer'}</li>
              <li className="flex items-center gap-2"><MapPin size={16} /> Ships from {seller?.city ?? 'Indonesia'}</li>
              <li className="flex items-center gap-2"><Weight size={16} /> {formatWeight(product.weightGrams)}</li>
              <li className="flex items-center gap-2"><Package size={16} /> {PACKAGE_LABEL[product.packageSize] ?? 'Parcel'} · {product.lengthCm}×{product.widthCm}×{product.heightCm} cm</li>
              <li className="flex items-center gap-2"><Clock size={16} /> Seller ships within 3 days</li>
            </ul>
          </section>

          {seller && (
            <Link to={`/u/${seller.username}`} className={clsx('mt-8 flex items-center gap-4 rounded-3xl border-2 p-4 transition-colors hover:border-ink', official ? 'owner-soft border-amber-400' : 'border-dark-100')}>
              <Avatar user={seller} size={52} />
              <div className="min-w-0 flex-1">
                {official ? <p className="truncate"><OfficialName seller={seller} size={15} /></p> : <p className="truncate font-bold">{seller.name}</p>}
                <p className="truncate text-sm text-dark-500">@{seller.username}</p>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-dark-600">
                  {seller.rating != null ? (
                    <span className="inline-flex items-center gap-1"><Star size={13} className="fill-sun text-sun" /> {seller.rating} ({seller.ratingCount})</span>
                  ) : (
                    <span>No reviews yet</span>
                  )}
                  {seller.itemsSold != null && <span>{seller.itemsSold} sold</span>}
                  {seller.joinedAt && <span>Joined {formatDay(seller.joinedAt)}</span>}
                </div>
              </div>
              <ChevronRight size={18} />
            </Link>
          )}

          <p className="mt-4 text-xs text-dark-500">Listed {formatDay(product.createdAt)} · {product.viewCount} views</p>
        </div>
      </div>

      <section className="mt-16">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="h-display text-2xl sm:text-3xl">Reviews of this item</h2>
          {reviews.data?.average != null && (
            <span className="inline-flex items-center gap-2 text-sm font-bold">
              <RatingStars value={reviews.data.average} /> {reviews.data.average} · {reviews.data.total}
            </span>
          )}
        </div>
        <ReviewList items={reviews.data?.items ?? []} emptyTitle="No reviews for this item yet" emptyText={seller ? `See what buyers say about @${seller.username} on their profile.` : undefined} />
      </section>

      {moreItems.length > 0 && (
        <section className="mt-16">
          <div className="mb-4 flex items-end justify-between">
            <h2 className="h-display text-2xl sm:text-3xl">More from @{seller.username}</h2>
            <Link to={`/u/${seller.username}`} className="text-sm font-bold hover:underline">See shop</Link>
          </div>
          <ProductRow items={moreItems} showSeller={false} />
        </section>
      )}

      {likeItems.length > 0 && (
        <section className="mt-16">
          <h2 className="h-display mb-4 text-2xl sm:text-3xl">You may also like</h2>
          <ProductRow items={likeItems} />
        </section>
      )}

      {!viewer.isOwner && (
        <MakeOfferModal
          isOpen={offerOpen}
          onClose={() => setOfferOpen(false)}
          product={{ id: product.id, name: product.name, price: product.price, freeShipping: product.freeShipping, image: cover?.posterUrl ?? cover?.url }}
          minimumOffer={viewer.minimumOffer}
        />
      )}
      <ShareModal isOpen={shareOpen} onClose={() => setShareOpen(false)} product={product} />
      <ReportModal isOpen={reportOpen} onClose={() => setReportOpen(false)} productId={product.id} />
    </div>
  );
}
