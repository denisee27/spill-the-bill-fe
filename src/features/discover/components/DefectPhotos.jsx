import { useState } from 'react';
import clsx from 'clsx';
import { ZoomIn } from 'lucide-react';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { mediaUrl } from '../../../shared/lib/format';

/**
 * Close-ups of the defects a seller listed. Small lazy thumbnails (the gallery's own photos load
 * first); tapping opens the full photo. `photos` are media objects { url, posterUrl, mediumUrl }.
 */
export function DefectPhotos({ photos = [], name = 'Item', size = 88, className }) {
  const [open, setOpen] = useState(null);
  if (!photos.length) return null;
  const full = photos.map((p) => mediaUrl(p.url));
  return (
    <>
      <ul className={clsx('flex flex-wrap gap-2', className)} aria-label="Defect photos">
        {photos.map((p, i) => (
          <li key={p.url}>
            <button
              type="button"
              onClick={() => setOpen(i)}
              className="group relative block overflow-hidden rounded-xl border-2 border-amber-300 bg-amber-100 hover:border-ink focus-visible:border-ink"
              style={{ width: size, height: size }}
              aria-label={`View defect photo ${i + 1} of ${photos.length}`}
            >
              <img src={mediaUrl(p.posterUrl || p.mediumUrl || p.url)} alt="" loading="lazy" decoding="async" width={size} height={size} className="h-full w-full object-cover" />
              <span className="absolute bottom-1 right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-ink shadow" aria-hidden="true">
                <ZoomIn size={13} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {open != null && <ImageLightbox images={full} initialIndex={open} alt={`${name}: defect`} onClose={() => setOpen(null)} />}
    </>
  );
}

export default DefectPhotos;
