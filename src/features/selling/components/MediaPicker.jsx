import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { AlertTriangle, ChevronLeft, ChevronRight, Film, ImagePlus, Loader2, Star, Trash2, Video, ZoomIn } from 'lucide-react';
import { mediaApi, errorMessage } from '../../../shared/api';
import { mediaUrl } from '../../../shared/lib/format';
import { ImageLightbox } from '../../../shared/components/ImageLightbox';
import { IMAGE_TYPES, VIDEO_TYPES, videoDuration } from '../lib/listing';

let seq = 0;
const uid = () => `m${Date.now().toString(36)}${(seq += 1)}`;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const photoSrc = (p) => p.preview || mediaUrl(p.posterUrl || p.url);

/**
 * Photos (1–8, first is the cover) and one optional video for a listing.
 * Files upload as soon as they are picked; the form only sends media ids.
 *
 * photos: [{ key, id?, url?, posterUrl?, preview?, uploading?, progress?, error? }]
 * video:  { key, id?, status: 'UPLOADING'|'PROCESSING'|'READY'|'FAILED', url?, posterUrl?, preview?, progress?, error? } | null
 * attachedIds: ids already saved on the listing (removing those only detaches them on save).
 */
export function MediaPicker({ photos, setPhotos, video, setVideo, attachedIds, videoAvailable = true, maxImages = 8, error, showCover = true, hint, photoLabel = 'Photo', addLabel }) {
  const inputRef = useRef(null);
  const videoInputRef = useRef(null);
  const [dragKey, setDragKey] = useState(null);
  const [dropActive, setDropActive] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const update = (key, patch) => setPhotos((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const addFiles = async (fileList) => {
    const files = [...(fileList ?? [])];
    if (!files.length) return;
    const room = maxImages - photos.length;
    if (room <= 0) {
      toast.error(showCover ? `Up to ${maxImages} photos per listing.` : `Up to ${maxImages} defect photos.`);
      return;
    }
    const accepted = [];
    for (const f of files) {
      if (!IMAGE_TYPES.includes(f.type)) {
        toast.error(`${f.name}: photos must be JPG, PNG or WebP${/heic|heif/i.test(f.type || f.name) ? ' (HEIC is not supported — change your camera format or take a screenshot)' : ''}.`);
      } else if (f.size > MAX_IMAGE_BYTES) {
        toast.error(`${f.name}: each photo must be 10 MB or smaller.`);
      } else {
        accepted.push(f);
      }
    }
    if (accepted.length > room) toast(`Only ${room} more photo${room === 1 ? '' : 's'} fit${room === 1 ? 's' : ''} — the rest were skipped.`);
    const items = accepted.slice(0, room).map((file) => ({ key: uid(), preview: URL.createObjectURL(file), uploading: true, progress: 0, file }));
    if (!items.length) return;
    setPhotos((list) => [...list, ...items]);
    for (const item of items) {
      try {
        const [m] = await mediaApi.uploadImages([item.file], (progress) => update(item.key, { progress }));
        update(item.key, { id: m.id, url: m.url, posterUrl: m.posterUrl, uploading: false, progress: 100, file: undefined });
      } catch (err) {
        update(item.key, { uploading: false, error: errorMessage(err, 'Upload failed'), file: undefined });
      }
    }
  };

  const removePhoto = (p) => {
    setPhotos((list) => list.filter((x) => x.key !== p.key));
    if (p.preview) URL.revokeObjectURL(p.preview);
    if (p.id && !attachedIds?.has(p.id)) mediaApi.remove(p.id).catch(() => {});
  };

  const move = (from, to) => {
    if (to < 0 || to >= photos.length || from === to) return;
    setPhotos((list) => {
      const next = [...list];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  // ── Video ──────────────────────────────────────────────────────────────
  const pickVideo = async (file) => {
    if (!file) return;
    if (!VIDEO_TYPES.includes(file.type)) return toast.error('Videos must be MP4, MOV or WebM.');
    if (file.size > MAX_VIDEO_BYTES) return toast.error('Videos must be 50 MB or smaller.');
    const duration = await videoDuration(file);
    if (duration && duration > 60.5) return toast.error(`Videos can be up to 60 seconds long (this one is ${Math.round(duration)}s).`);
    const key = uid();
    const preview = URL.createObjectURL(file);
    setVideo({ key, preview, status: 'UPLOADING', progress: 0 });
    try {
      const m = await mediaApi.uploadVideo(file, (progress) => setVideo((v) => (v?.key === key ? { ...v, progress } : v)));
      setVideo((v) => (v?.key === key ? { ...v, id: m.id, status: m.status, progress: 100 } : v));
    } catch (err) {
      setVideo((v) => (v?.key === key ? { ...v, status: 'FAILED', error: errorMessage(err, 'Upload failed') } : v));
    }
    return undefined;
  };

  // Poll while the server transcodes.
  useEffect(() => {
    if (!video?.id || video.status !== 'PROCESSING') return undefined;
    const id = video.id;
    const timer = setInterval(async () => {
      try {
        const m = await mediaApi.get(id);
        if (m.status !== 'PROCESSING') setVideo((v) => (v?.id === id ? { ...v, status: m.status, url: m.url, posterUrl: m.posterUrl, error: m.error } : v));
      } catch {
        // keep polling; transient errors are fine
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [video?.id, video?.status, setVideo]);

  const removeVideo = () => {
    if (video?.preview) URL.revokeObjectURL(video.preview);
    if (video?.id && !attachedIds?.has(video.id)) mediaApi.remove(video.id).catch(() => {});
    setVideo(null);
  };

  const onZoneDrop = (e) => {
    if (!e.dataTransfer?.files?.length) return;
    e.preventDefault();
    setDropActive(false);
    const files = [...e.dataTransfer.files];
    const vid = files.find((f) => f.type.startsWith('video/'));
    if (vid && videoAvailable && !video) pickVideo(vid);
    addFiles(files.filter((f) => !f.type.startsWith('video/')));
  };

  const ready = photos.filter((p) => !p.error && !p.uploading);

  return (
    <div>
      <div
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setDropActive(true);
          }
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={onZoneDrop}
        className={clsx('rounded-3xl border-2 border-dashed p-3 transition-colors sm:p-4', dropActive ? 'border-ink bg-lime-soft' : error ? 'border-red-400' : 'border-dark-200')}
      >
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-3">
          {photos.map((p, i) => (
            <div
              key={p.key}
              draggable={!p.uploading}
              onDragStart={(e) => {
                setDragKey(p.key);
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                if (dragKey) e.preventDefault();
              }}
              onDrop={(e) => {
                if (!dragKey) return;
                e.preventDefault();
                e.stopPropagation();
                move(photos.findIndex((x) => x.key === dragKey), i);
                setDragKey(null);
              }}
              onDragEnd={() => setDragKey(null)}
              className={clsx('group relative aspect-square overflow-hidden rounded-2xl border-2 bg-dark-50', showCover && i === 0 ? 'border-ink' : 'border-transparent', dragKey === p.key && 'opacity-40')}
            >
              {photoSrc(p) && <img src={photoSrc(p)} alt={`${photoLabel} ${i + 1}`} className="h-full w-full object-cover" draggable={false} />}
              {showCover && i === 0 && !p.error && <span className="sticker absolute left-1.5 top-1.5 bg-lime text-[10px]"><Star size={10} className="mr-0.5" /> Cover</span>}
              {p.uploading && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/70">
                  <Loader2 size={20} className="animate-spin" />
                  <div className="h-1.5 w-3/4 overflow-hidden rounded-full bg-dark-200">
                    <div className="h-full bg-ink transition-all" style={{ width: `${p.progress ?? 0}%` }} />
                  </div>
                </div>
              )}
              {p.error && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-red-50/95 p-2 text-center">
                  <AlertTriangle size={18} className="text-red-600" />
                  <span className="line-clamp-3 text-[11px] font-semibold text-red-700">{p.error}</span>
                </div>
              )}
              {!p.uploading && (
                <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                  <span className="flex gap-1">
                    {i > 0 && !p.error && (
                      <button type="button" aria-label="Move left" onClick={() => move(i, i - 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow"><ChevronLeft size={14} /></button>
                    )}
                    {i < photos.length - 1 && !p.error && (
                      <button type="button" aria-label="Move right" onClick={() => move(i, i + 1)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow"><ChevronRight size={14} /></button>
                    )}
                  </span>
                  <span className="flex gap-1">
                    {!p.error && (
                      <button type="button" aria-label="View larger" onClick={() => setLightbox(ready.findIndex((x) => x.key === p.key))} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 shadow"><ZoomIn size={14} /></button>
                    )}
                    <button type="button" aria-label="Remove photo" onClick={() => removePhoto(p)} className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-red-600 shadow"><Trash2 size={14} /></button>
                  </span>
                </div>
              )}
              {showCover && i > 0 && !p.error && !p.uploading && (
                <button type="button" onClick={() => move(i, 0)} className="absolute right-1.5 top-1.5 hidden rounded-full bg-white/95 px-2 py-0.5 text-[10px] font-bold shadow group-hover:block">
                  Make cover
                </button>
              )}
            </div>
          ))}

          {photos.length < maxImages && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dark-200 bg-white text-center text-xs font-bold text-dark-500 transition-colors hover:border-ink hover:text-ink"
            >
              <ImagePlus size={24} />
              {photos.length ? 'Add more' : (addLabel ?? 'Add photos')}
              <span className="font-medium text-dark-400">{photos.length}/{maxImages}</span>
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-dark-500">
          {hint ?? 'Drag photos here or tap to add. JPG, PNG or WebP up to 10 MB. Drag to reorder — the first photo is the cover. Natural light and a plain background sell faster.'}
        </p>
        <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
      </div>

      {videoAvailable && setVideo && (
        <div className="mt-4">
          {!video ? (
            <button type="button" onClick={() => videoInputRef.current?.click()} className="flex w-full items-center gap-3 rounded-2xl border-2 border-dashed border-dark-200 p-4 text-left transition-colors hover:border-ink">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-full bg-lilac-soft"><Video size={20} /></span>
              <span>
                <span className="block text-sm font-bold">Add a video <span className="font-medium text-dark-400">(optional)</span></span>
                <span className="block text-xs text-dark-500">Up to 60 seconds and 50 MB. Show the fit, the fabric or how it moves.</span>
              </span>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border-2 border-dark-100 p-3">
              <div className="relative h-20 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-ink">
                {video.status === 'READY' && video.url ? (
                  <video src={mediaUrl(video.url)} poster={mediaUrl(video.posterUrl) ?? undefined} className="h-full w-full object-cover" muted playsInline />
                ) : video.preview ? (
                  <video src={video.preview} className="h-full w-full object-cover" muted playsInline />
                ) : (
                  <Film size={20} className="absolute inset-0 m-auto text-white" />
                )}
              </div>
              <div className="min-w-0 flex-1 text-sm">
                {video.status === 'UPLOADING' && (
                  <>
                    <p className="font-bold">Uploading… {video.progress ?? 0}%</p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-dark-100"><div className="h-full bg-ink transition-all" style={{ width: `${video.progress ?? 0}%` }} /></div>
                  </>
                )}
                {video.status === 'PROCESSING' && (
                  <p className="flex items-center gap-2 font-bold"><Loader2 size={14} className="animate-spin" /> Processing video… <span className="font-medium text-dark-500">You can keep editing or save.</span></p>
                )}
                {video.status === 'READY' && <p className="font-bold text-emerald-700">Video ready</p>}
                {video.status === 'FAILED' && <p className="font-semibold text-red-600">{video.error || 'We could not process this video.'}</p>}
              </div>
              <button type="button" onClick={removeVideo} aria-label="Remove video" className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-red-600 hover:bg-red-50" disabled={video.status === 'UPLOADING'}>
                <Trash2 size={16} />
              </button>
            </div>
          )}
          <input ref={videoInputRef} type="file" accept={VIDEO_TYPES.join(',')} hidden onChange={(e) => { pickVideo(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      )}

      {error && <p className="error-text">{error}</p>}

      {lightbox !== null && lightbox >= 0 && (
        <ImageLightbox images={ready.map((p) => p.preview || mediaUrl(p.url))} initialIndex={lightbox} onClose={() => setLightbox(null)} />
      )}
    </div>
  );
}

export default MediaPicker;
