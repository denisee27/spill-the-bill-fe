import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Play, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { attachmentApi, errorMessage } from '../../../shared/api';
import { mediaUrl } from '../../../shared/lib/format';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
export const isVideoUrl = (url) => /\.(mp4|mov|webm)(\?|$)/i.test(url ?? '');

/**
 * Upload evidence (purpose 'case': photos + videos) or review photos (purpose 'review').
 * value: [{ url, type: 'IMAGE'|'VIDEO' }]
 */
export function AttachmentPicker({ purpose = 'case', value = [], onChange, max = 6, allowVideo = purpose === 'case', label = 'Add photos' }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(null); // { name, progress }

  const pick = async (fileList) => {
    const files = [...fileList].slice(0, Math.max(0, max - value.length));
    let next = [...value];
    for (const file of files) {
      const isImage = IMAGE_TYPES.includes(file.type);
      const isVideo = allowVideo && VIDEO_TYPES.includes(file.type);
      if (!isImage && !isVideo) {
        toast.error(allowVideo ? 'Use JPG, PNG or WebP photos, or MP4/MOV/WebM videos.' : 'Use JPG, PNG or WebP photos.');
        continue;
      }
      if (isImage && file.size > 10 * 1024 * 1024) { toast.error(`${file.name}: photos must be 10 MB or smaller.`); continue; }
      if (isVideo && file.size > 50 * 1024 * 1024) { toast.error(`${file.name}: videos must be 50 MB or smaller.`); continue; }
      setUploading({ name: file.name, progress: 0 });
      try {
        const res = await attachmentApi.upload(file, purpose, (progress) => setUploading({ name: file.name, progress }));
        next = [...next, res];
        onChange(next);
      } catch (err) {
        toast.error(errorMessage(err, 'Upload failed'));
      }
    }
    setUploading(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {value.map((a, i) => (
          <div key={a.url} className="relative h-20 w-20 overflow-hidden rounded-2xl border-2 border-dark-100 bg-dark-50">
            {a.type === 'VIDEO' || isVideoUrl(a.url) ? (
              <div className="flex h-full w-full flex-col items-center justify-center text-[10px] font-bold text-dark-600"><Play size={20} /> Video</div>
            ) : (
              <img src={mediaUrl(a.url)} alt="" className="h-full w-full object-cover" />
            )}
            <button type="button" aria-label="Remove file" onClick={() => onChange(value.filter((_, j) => j !== i))} className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-white">
              <X size={12} />
            </button>
          </div>
        ))}
        {uploading && (
          <div className="flex h-20 w-20 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-dark-300 text-[11px] font-semibold text-dark-500">
            <Loader2 size={18} className="animate-spin" /> {uploading.progress}%
          </div>
        )}
        {value.length < max && !uploading && (
          <button type="button" onClick={() => inputRef.current?.click()} className="flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-dark-300 text-[11px] font-semibold text-dark-600 hover:border-ink hover:text-ink">
            <ImagePlus size={20} /> {label}
          </button>
        )}
      </div>
      <input ref={inputRef} type="file" hidden multiple accept={[...IMAGE_TYPES, ...(allowVideo ? VIDEO_TYPES : [])].join(',')} onChange={(e) => pick(e.target.files)} />
      <p className="hint">{value.length}/{max} · photos up to 10 MB{allowVideo ? ', videos up to 50 MB' : ''}</p>
    </div>
  );
}

export default AttachmentPicker;
