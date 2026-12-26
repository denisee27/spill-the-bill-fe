import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Paperclip } from 'lucide-react';
import { attachmentApi, errorMessage } from '../../../shared/api';
import { Spinner } from '../../../shared/ui';

const ACCEPT = 'image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm';

/**
 * Uploads evidence (photos ≤10 MB, videos ≤50 MB) and hands back stored URLs.
 * `count` = attachments already chosen; `max` caps the total.
 */
export function AttachButton({ count = 0, max = 6, onUploaded, photosOnly = false, label = 'Attach', className = '', purpose = 'case', canAdd }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);

  const pick = async (e) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (!files.length) return;
    const room = max - count;
    if (room <= 0) {
      toast.error(`Up to ${max} attachments.`);
      return;
    }
    for (const file of files.slice(0, room)) {
      const isVideo = file.type.startsWith('video/');
      if (photosOnly && isVideo) { toast.error('Photos only here.'); continue; }
      if (!isVideo && file.size > 10 * 1024 * 1024) { toast.error(`${file.name}: photos must be 10 MB or smaller.`); continue; }
      if (isVideo && file.size > 50 * 1024 * 1024) { toast.error(`${file.name}: videos must be 50 MB or smaller.`); continue; }
      try {
        setProgress(0);
        if (canAdd && !canAdd(file)) continue;
        const res = await attachmentApi.upload(file, purpose, setProgress);
        onUploaded?.(res.url);
      } catch (err) {
        toast.error(errorMessage(err, 'Upload failed'));
      } finally {
        setProgress(null);
      }
    }
    if (files.length > room) toast(`Only ${room} more ${room === 1 ? 'file' : 'files'} allowed.`);
  };

  return (
    <>
      <input ref={inputRef} type="file" accept={photosOnly ? 'image/jpeg,image/png,image/webp' : ACCEPT} multiple className="hidden" onChange={pick} />
      <button type="button" disabled={progress != null || count >= max} onClick={() => inputRef.current?.click()} className={`chip disabled:opacity-50 ${className}`}>
        {progress != null ? <><Spinner size={14} /> {progress}%</> : <><Paperclip size={15} /> {label}</>}
      </button>
    </>
  );
}

export default AttachButton;
