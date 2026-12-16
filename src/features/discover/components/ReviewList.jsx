import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareQuote } from 'lucide-react';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { mediaUrl, timeAgo } from '../../../shared/lib/format';
import { Avatar, EmptyState } from '../../../shared/ui';
import { RatingStars } from './RatingStars';

/** Bars for 5★…1★ counts. distribution: { 1: n, …, 5: n } */
export function RatingDistribution({ distribution = {}, total = 0, average }) {
  return (
    <div className="flex flex-col gap-5 rounded-3xl border-2 border-dark-100 p-5 sm:flex-row sm:items-center">
      <div className="text-center sm:w-36">
        <p className="h-display text-5xl">{average != null ? average.toFixed(1) : '—'}</p>
        <RatingStars value={average} size={16} className="mt-1" />
        <p className="mt-1 text-xs font-semibold text-dark-500">{total} {total === 1 ? 'review' : 'reviews'}</p>
      </div>
      <div className="flex-1 space-y-1.5">
        {[5, 4, 3, 2, 1].map((n) => {
          const count = distribution[n] ?? 0;
          const pct = total ? Math.round((count / total) * 100) : 0;
          return (
            <div key={n} className="flex items-center gap-2 text-xs font-semibold">
              <span className="w-6 text-right">{n}★</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-dark-100">
                <div className="h-full rounded-full bg-sun" style={{ width: `${pct}%` }} />
              </div>
              <span className="w-8 text-dark-500">{count}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Review cards. Works for product reviews ({ media }) and seller reviews ({ item, photos }).
 */
export function ReviewList({ items = [], emptyTitle = 'No reviews yet', emptyText = 'Reviews appear after completed orders.' }) {
  const [lightbox, setLightbox] = useState(null);
  if (!items.length) return <EmptyState icon={MessageSquareQuote} title={emptyTitle} description={emptyText} />;
  return (
    <>
      <ul className="space-y-4">
        {items.map((r) => {
          const photos = (r.photos ?? r.media ?? []).map(mediaUrl).filter(Boolean);
          return (
            <li key={r.id} data-reveal className="rounded-3xl border-2 border-dark-100 p-5">
              <div className="flex items-start gap-3">
                <Link to={`/u/${r.buyer?.username}`}><Avatar user={r.buyer} size={38} /></Link>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Link to={`/u/${r.buyer?.username}`} className="text-sm font-bold hover:underline">@{r.buyer?.username}</Link>
                    <span className="text-xs text-dark-400">{timeAgo(r.createdAt)}</span>
                  </div>
                  <RatingStars value={r.rating} className="mt-1" />
                  {r.comment && <p className="mt-2 whitespace-pre-line text-sm text-dark-700">{r.comment}</p>}
                  {photos.length > 0 && (
                    <div className="mt-3 flex gap-2">
                      {photos.map((src, i) => (
                        <button key={src} type="button" onClick={() => setLightbox({ images: photos, index: i })} className="overflow-hidden rounded-xl" aria-label="View photo">
                          <img src={src} alt="" loading="lazy" className="h-16 w-16 object-cover transition-transform hover:scale-105" />
                        </button>
                      ))}
                    </div>
                  )}
                  {r.item && (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-dark-50 p-2 text-xs text-dark-600">
                      {r.item.image && <img src={mediaUrl(r.item.image)} alt="" className="h-8 w-8 rounded-lg object-cover" />}
                      <span className="truncate">Bought: {r.item.name}</span>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {lightbox && <ImageLightbox images={lightbox.images} initialIndex={lightbox.index} onClose={() => setLightbox(null)} />}
    </>
  );
}

export default ReviewList;
