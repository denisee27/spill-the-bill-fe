import { Helmet } from 'react-helmet-async';

export const SITE_NAME = 'Spill the Bill';
export const SITE_URL = (import.meta.env.VITE_SITE_URL || 'https://spill-the-bill.com').replace(/\/$/, '');
export const DEFAULT_DESCRIPTION = 'Buy and sell preloved fashion in Indonesia. List in minutes, make offers, and pay safely with QRIS. Your money is held until the item arrives.';
const DEFAULT_IMAGE = '/og-image.jpg';

/** Turns "/p/x" or "uploads/…" into an absolute URL on the public site. */
export const absoluteUrl = (u) => {
  if (!u) return null;
  if (/^https?:\/\//.test(u)) return u;
  return `${SITE_URL}${u.startsWith('/') ? '' : '/'}${u}`;
};

/** Collapses whitespace and trims to a search-snippet length on a word boundary. */
export const snippet = (text, max = 160) => {
  const s = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), max - 20)).replace(/[,.;:!?-]+$/, '')}…`;
};

/**
 * Page title, description, canonical URL, Open Graph/Twitter tags and optional JSON-LD.
 *
 * The backend injects the same tags into the HTML for public pages (for crawlers and link
 * previews that don't run JavaScript); main.jsx removes those on start so this component is
 * the single source after the app loads.
 *
 *   <Seo title="Browse · Spill the Bill" description="…" path="/browse" />
 */
export function Seo({ title, description = DEFAULT_DESCRIPTION, path, image, imageSize, imageAlt, type = 'website', jsonLd, noindex = false }) {
  const size = imageSize ?? (image ? null : { width: 1200, height: 630, type: 'image/jpeg' });
  const canonical = path ? absoluteUrl(path) : null;
  const img = absoluteUrl(image || DEFAULT_IMAGE);
  const desc = snippet(description);
  const blocks = jsonLd ? (Array.isArray(jsonLd) ? jsonLd : [jsonLd]) : [];

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={desc} />
      {noindex && <meta name="robots" content="noindex" />}
      {canonical && <link rel="canonical" href={canonical} />}
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={desc} />
      {canonical && <meta property="og:url" content={canonical} />}
      <meta property="og:image" content={img} />
      {size && <meta property="og:image:type" content={size.type} />}
      {size && <meta property="og:image:width" content={String(size.width)} />}
      {size && <meta property="og:image:height" content={String(size.height)} />}
      {imageAlt && <meta property="og:image:alt" content={imageAlt} />}
      <meta property="og:locale" content="en_US" />
      <meta name="twitter:card" content="summary_large_image" />
      {blocks.map((b, i) => (
        <script key={i} type="application/ld+json">{JSON.stringify(b).replace(/</g, '\\u003c')}</script>
      ))}
    </Helmet>
  );
}

export default Seo;
