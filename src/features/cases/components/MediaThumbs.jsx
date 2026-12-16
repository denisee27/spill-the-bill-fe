import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Play, X } from 'lucide-react';
import clsx from 'clsx';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { mediaUrl } from '../../../shared/lib/format';
import { isVideoUrl } from '../lib';

function VideoModal({ src, onClose }) {
  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" aria-label="Close video" onClick={onClose} className="absolute right-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20">
        <X size={22} />
      </button>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <video src={src} controls autoPlay playsInline className="max-h-[85vh] max-w-full rounded-2xl" />
    </div>,
    document.body
  );
}

/** Evidence thumbnails: photos open in the lightbox, videos in a player. */
export function MediaThumbs({ urls = [], size = 72, className, onRemove }) {
  const [lightbox, setLightbox] = useState(null);
  const [video, setVideo] = useState(null);
  if (!urls.length) return null;
  const images = urls.filter((u) => !isVideoUrl(u)).map(mediaUrl);
  return (
    <>
      <div className={clsx('flex flex-wrap gap-2', className)}>
        {urls.map((u) => {
          const src = mediaUrl(u);
          const vid = isVideoUrl(u);
          return (
            <div key={u} className="relative">
              <button
                type="button"
                onClick={() => (vid ? setVideo(src) : setLightbox(images.indexOf(src)))}
                className="relative block overflow-hidden rounded-xl border-2 border-dark-100 bg-dark-100 hover:border-ink"
                style={{ width: size, height: size }}
                aria-label={vid ? 'Play video' : 'View photo'}
              >
                {vid ? (
                  <>
                    <video src={src} muted preload="metadata" className="h-full w-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-white"><Play size={20} fill="white" /></span>
                  </>
                ) : (
                  <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </button>
              {onRemove && (
                <button type="button" aria-label="Remove attachment" onClick={() => onRemove(u)} className="absolute -right-1.5 -top-1.5 rounded-full border-2 border-white bg-ink p-0.5 text-white">
                  <X size={12} />
                </button>
              )}
            </div>
          );
        })}
      </div>
      {lightbox != null && lightbox >= 0 && <ImageLightbox images={images} initialIndex={lightbox} onClose={() => setLightbox(null)} />}
      {video && <VideoModal src={video} onClose={() => setVideo(null)} />}
    </>
  );
}

export default MediaThumbs;
