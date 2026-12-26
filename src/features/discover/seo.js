// Search/link-preview text and structured data for public pages.
// The backend builds the same tags for the first HTML response (src/api/seo/seo.pages.js):
// keep the wording here and there in step.
import { formatRupiah, mediaUrl } from '../../shared/lib/format';
import { absoluteUrl, snippet, SITE_NAME, SITE_URL } from '../../shared/components/SEO';

const SCHEMA_CONDITION = { NEW: 'NewCondition', LIKE_NEW: 'UsedCondition', GOOD: 'UsedCondition', FAIR: 'UsedCondition' };

export const homeSeo = () => ({
  title: 'Spill the Bill · Buy and sell preloved fashion',
  path: '/',
  jsonLd: [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      potentialAction: { '@type': 'SearchAction', target: `${SITE_URL}/browse?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
    { '@context': 'https://schema.org', '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/`, logo: `${SITE_URL}/logo-192.png` },
  ],
});

export const browseSeo = ({ category, q }) => ({
  title: q ? `“${q}” · Spill the Bill` : category ? `Preloved ${category.name} · Spill the Bill` : 'Shop preloved fashion · Spill the Bill',
  description: category
    ? `Shop preloved ${category.name.toLowerCase()} from sellers across Indonesia. Make an offer, pay safely with QRIS, and get buyer protection on every order.`
    : 'Shop one-of-a-kind preloved fashion from sellers across Indonesia. Make an offer, pay safely with QRIS, and get buyer protection on every order.',
  path: category ? `/c/${category.slug}` : '/browse',
  // Search results are endless and thin: keep them out of the index.
  noindex: !!q,
});

const isSold = (p) => p.status === 'SOLD_OUT' || p.stock <= 0;

const productDescription = (p) => {
  const facts = [p.brand, p.size && `size ${p.size}`, p.conditionLabel].filter(Boolean).join(' · ');
  return snippet(`${isSold(p) ? 'Sold. ' : ''}${formatRupiah(p.price)}${facts ? ` · ${facts}` : ''}.${p.seller?.isOfficial ? ' Owner Signature: sold by Spill the Bill.' : ''} ${p.description ?? ''}`);
};

export const productSeo = (p) => {
  const url = absoluteUrl(`/p/${p.slug}`);
  const images = p.media.filter((m) => m.type === 'IMAGE' && m.url).map((m) => absoluteUrl(mediaUrl(m.url)));
  const crumbs = [
    { name: 'Shop', path: '/browse' },
    p.category?.parent && { name: p.category.parent.name, path: `/c/${p.category.parent.slug}` },
    p.category && { name: p.category.name, path: `/c/${p.category.slug}` },
    { name: p.name, path: `/p/${p.slug}` },
  ].filter(Boolean);
  return {
    title: isSold(p) ? `Sold · ${p.name} · Spill the Bill` : `${p.name} · ${formatRupiah(p.price)} · Spill the Bill`,
    description: productDescription(p),
    path: `/p/${p.slug}`,
    // Link-preview card rendered by the backend (src/core/domain/share.js); falls back to the photo.
    image: p.shareImage || images[0],
    imageSize: p.shareImage ? { width: 1200, height: 630, type: 'image/jpeg' } : null,
    imageAlt: `${p.name}, ${formatRupiah(p.price)}`,
    type: 'product',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: p.name,
        description: snippet(p.description, 500),
        image: images,
        sku: p.id,
        ...(p.brand ? { brand: { '@type': 'Brand', name: p.brand } } : {}),
        ...(p.category ? { category: p.category.name } : {}),
        ...(p.size ? { size: p.size } : {}),
        itemCondition: `https://schema.org/${SCHEMA_CONDITION[p.condition] ?? 'UsedCondition'}`,
        offers: {
          '@type': 'Offer',
          url,
          price: p.price,
          priceCurrency: 'IDR',
          availability: `https://schema.org/${p.status === 'ACTIVE' && p.stock > 0 ? 'InStock' : 'SoldOut'}`,
          itemCondition: `https://schema.org/${SCHEMA_CONDITION[p.condition] ?? 'UsedCondition'}`,
          ...(p.seller ? { seller: { '@type': 'Person', name: p.seller.name || p.seller.username, url: absoluteUrl(`/u/${p.seller.username}`) } } : {}),
        },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absoluteUrl(c.path) })),
      },
    ],
  };
};

export const profileSeo = (p) => {
  const stats = [
    p.activeListings ? `${p.activeListings} item${p.activeListings === 1 ? '' : 's'} for sale` : null,
    p.itemsSold ? `${p.itemsSold} sold` : null,
    p.rating ? `rated ${p.rating}/5 by ${p.ratingCount} buyer${p.ratingCount === 1 ? '' : 's'}` : null,
  ].filter(Boolean).join(', ');
  return {
    title: `${p.name} (@${p.username}) · Spill the Bill`,
    description: `Shop preloved fashion from @${p.username}${p.city ? ` in ${p.city}` : ''} on Spill the Bill${stats ? `: ${stats}` : ''}.`,
    path: `/u/${p.username}`,
    image: p.avatarUrl ? mediaUrl(p.avatarUrl) : undefined,
    type: 'profile',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: { '@type': 'Person', name: p.name, alternateName: `@${p.username}`, url: absoluteUrl(`/u/${p.username}`) },
    },
  };
};
