// Display helpers. Money is always whole Rupiah written "Rp150.000"; times are WIB.

const TZ = 'Asia/Jakarta';

export const formatRupiah = (amount) => {
  const n = Math.round(Number(amount) || 0);
  const sign = n < 0 ? '−' : '';
  return `${sign}Rp${Math.abs(n).toLocaleString('id-ID')}`;
};

const toDate = (v) => (v instanceof Date ? v : v ? new Date(v) : null);

/** "16 Dec 2026, 14:05 WIB" */
export const formatWIB = (value, { time = true, year = true } = {}) => {
  const d = toDate(value);
  if (!d || Number.isNaN(d.getTime())) return '—';
  const date = d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: TZ });
  if (!time) return date;
  const t = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ });
  return `${date}, ${t} WIB`;
};

/** "16 Dec 2026" */
export const formatDay = (value) => formatWIB(value, { time: false });

/** "just now", "5m ago", "3h ago", "2d ago", then a date. */
export const timeAgo = (value) => {
  const d = toDate(value);
  if (!d) return '';
  const s = Math.round((Date.now() - d.getTime()) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  if (s < 7 * 86400) return `${Math.round(s / 86400)}d ago`;
  return formatWIB(d, { time: false, year: d.getFullYear() !== new Date().getFullYear() });
};

/** "2d 4h", "3h 12m", "8m" until a date; null when past. */
export const timeLeft = (value, now = Date.now()) => {
  const d = toDate(value);
  if (!d) return null;
  const ms = d.getTime() - now;
  if (ms <= 0) return null;
  const m = Math.floor(ms / 60000);
  const days = Math.floor(m / 1440);
  const hours = Math.floor((m % 1440) / 60);
  const mins = m % 60;
  if (days) return `${days}d ${hours}h`;
  if (hours) return `${hours}h ${mins}m`;
  return `${Math.max(1, mins)}m`;
};

// Local uploads are served by the API at /uploads; when the API is on another origin, use it.
export const API_ORIGIN = (() => {
  const api = import.meta.env.VITE_API_URL;
  try {
    return api && /^https?:/.test(api) ? new URL(api).origin : '';
  } catch {
    return '';
  }
})();

/** URL for something the backend stored (relative key under /uploads, or a full URL). */
export const mediaUrl = (path) => {
  if (!path || typeof path !== 'string') return null;
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  return `${API_ORIGIN}/uploads/${path.replace(/^\/?(uploads\/)?/, '')}`;
};

/** Long sides of the smaller copies the backend saves next to every photo (media.service MEDIA_LIMITS). */
const THUMB_LONG_SIDE = 600;
const MEDIUM_LONG_SIDE = 1000;

/** Main product photo: thumbnail on phones, full size on large screens. Keep in sync with the backend SEO preload. */
export const PRODUCT_IMAGE_SIZES = '(min-width: 1024px) 560px, 100vw';

/**
 * src/srcSet/size attributes for a stored photo so the browser picks the smallest file that
 * looks sharp. Falls back to the plain URL when sizes are unknown.
 */
export const responsiveImage = (m) => {
  const src = mediaUrl(m?.url);
  if (!src) return {};
  const { width: w, height: h } = m;
  if (!w || !h) return { src };
  const widthAt = (longSide) => Math.round(w * Math.min(1, longSide / Math.max(w, h)));
  const candidates = [
    m.posterUrl && m.posterUrl !== m.url && [mediaUrl(m.posterUrl), widthAt(THUMB_LONG_SIDE)],
    m.mediumUrl && [mediaUrl(m.mediumUrl), widthAt(MEDIUM_LONG_SIDE)],
  ].filter((c) => c && c[1] < w);
  if (!candidates.length) return { src, width: w, height: h };
  return { src, srcSet: [...candidates, [src, w]].map(([u, cw]) => `${u} ${cw}w`).join(', '), width: w, height: h };
};

export const formatWeight = (grams) => (grams >= 1000 ? `${(grams / 1000).toLocaleString('en-US', { maximumFractionDigits: 1 })} kg` : `${grams} g`);

export const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

/** Parse "150.000" / "150,000" / "Rp150.000" → 150000 (or NaN). */
export const parseRupiah = (text) => {
  const digits = String(text ?? '').replace(/[^\d]/g, '');
  return digits ? Number(digits) : NaN;
};
