import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Seo } from '../../../shared/components/SEO';
import { browseSeo } from '../seo';
import { browseKey, takeInitialData } from '../../../shared/lib/initialData';
import clsx from 'clsx';
import { ChevronRight, SearchX, SlidersHorizontal, X } from 'lucide-react';
import { productApi } from '../../../shared/api';
import { useCategories } from '../../../shared/hooks/useAppConfig';
import { formatRupiah, plural } from '../../../shared/lib/format';
import { Button, EmptyState, ErrorState, Pagination, Select } from '../../../shared/ui';
import { Modal } from '../../../shared/components/Modal';
import { ProductGrid } from '../components/ProductCard';
import { BrowseFilters } from '../components/BrowseFilters';
import { CONDITION_LABEL, SORTS } from '../constants';

const LIMIT = 24;
const FILTER_KEYS = ['q', 'condition', 'size', 'minPrice', 'maxPrice', 'official', 'freeShipping', 'negotiable', 'sort', 'page', 'category'];

/** Find a category (top-level or child) by slug, with its parent. */
const findCategory = (tree, slug) => {
  if (!slug) return {};
  for (const top of tree) {
    if (top.slug === slug) return { category: top, parent: null };
    const child = top.children?.find((c) => c.slug === slug);
    if (child) return { category: child, parent: top };
  }
  return {};
};

export default function BrowsePage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { categories } = useCategories();
  const [sheetOpen, setSheetOpen] = useState(false);

  const filters = useMemo(() => {
    const f = {};
    for (const k of FILTER_KEYS) {
      const v = params.get(k);
      if (v != null && v !== '') f[k] = ['minPrice', 'maxPrice', 'page'].includes(k) ? Number(v) : v;
    }
    if (slug) f.category = slug;
    return f;
  }, [params, slug]);
  const page = filters.page || 1;
  const sort = filters.sort || 'newest';

  const query = { ...filters, page, sort, limit: LIMIT };
  const q = useQuery({
    queryKey: ['products', query],
    queryFn: () => productApi.browse(query),
    initialData: () => takeInitialData('products', browseKey(query)),
    placeholderData: keepPreviousData,
    staleTime: 20_000,
  });

  const { category, parent } = findCategory(categories, filters.category);

  /** Merge a patch into the URL. Resets to page 1 unless the patch sets the page. */
  const update = (patch) => {
    const next = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (k === 'category') continue;
      if (v == null || v === '' || v === false) next.delete(k);
      else next.set(k, String(v));
    }
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: !('page' in patch) });
    if ('page' in patch) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /** Categories live in the path (/c/:slug) so they are shareable. */
  const setCategory = (newSlug) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    next.delete('category');
    const search = next.toString();
    navigate(`${newSlug ? `/c/${newSlug}` : '/browse'}${search ? `?${search}` : ''}`);
    setSheetOpen(false);
  };

  const clearAll = () => navigate(filters.q ? `/browse?q=${encodeURIComponent(filters.q)}` : '/browse');

  const chips = [
    category && { key: 'category', label: category.name, clear: () => setCategory(undefined) },
    ...(filters.condition ? filters.condition.split(',').map((c) => ({ key: `c-${c}`, label: CONDITION_LABEL[c] ?? c, clear: () => update({ condition: filters.condition.split(',').filter((x) => x !== c).join(',') || undefined }) })) : []),
    filters.size && { key: 'size', label: `Size ${filters.size}`, clear: () => update({ size: undefined }) },
    (filters.minPrice || filters.maxPrice) && {
      key: 'price',
      label: filters.minPrice && filters.maxPrice ? `${formatRupiah(filters.minPrice)} – ${formatRupiah(filters.maxPrice)}` : filters.minPrice ? `From ${formatRupiah(filters.minPrice)}` : `Up to ${formatRupiah(filters.maxPrice)}`,
      clear: () => update({ minPrice: undefined, maxPrice: undefined }),
    },
    filters.official && { key: 'official', label: '✦ Owner Signature', clear: () => update({ official: undefined }) },
    filters.freeShipping && { key: 'fs', label: 'Free shipping', clear: () => update({ freeShipping: undefined }) },
    filters.negotiable && { key: 'neg', label: 'Negotiable', clear: () => update({ negotiable: undefined }) },
  ].filter(Boolean);

  const title = filters.q ? `“${filters.q}”` : category ? category.name : filters.official ? 'Owner Signature' : 'Shop everything';
  const siblings = category ? (parent ? parent.children : category.children) ?? [] : categories;
  const total = q.data?.total ?? 0;
  const filtersUi = <BrowseFilters filters={filters} categories={categories} onChange={update} onCategory={setCategory} />;

  return (
    <div className="page">
      <Seo {...browseSeo({ category, q: filters.q })} />

      {/* Breadcrumb */}
      <nav className="mb-3 flex flex-wrap items-center gap-1 text-xs font-semibold text-dark-500" aria-label="Breadcrumb">
        <Link to="/" className="hover:text-ink">Home</Link>
        <ChevronRight size={13} />
        <Link to="/browse" className="hover:text-ink">Shop</Link>
        {parent && (
          <>
            <ChevronRight size={13} />
            <Link to={`/c/${parent.slug}`} className="hover:text-ink">{parent.name}</Link>
          </>
        )}
        {category && (
          <>
            <ChevronRight size={13} />
            <span className="text-ink">{category.name}</span>
          </>
        )}
      </nav>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h-display text-4xl sm:text-5xl">{title}</h1>
          <p className="mt-1 text-sm text-dark-500">{q.isLoading ? 'Looking…' : `${plural(total, 'item')}${filters.q ? ' found' : ''}`}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal size={15} /> Filters{chips.length ? ` · ${chips.length}` : ''}
          </Button>
          <Select name="sort" value={sort} onChange={(e) => update({ sort: e.target.value === 'newest' ? undefined : e.target.value })} className="w-auto py-2 text-sm" aria-label="Sort">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </Select>
        </div>
      </div>

      {/* Sub-category chips */}
      {siblings.length > 0 && (
        <div className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0">
          {category && parent && (
            <button type="button" onClick={() => setCategory(parent.slug)} className="chip flex-shrink-0">All {parent.name}</button>
          )}
          {siblings.map((c) => (
            <button key={c.id} type="button" onClick={() => setCategory(c.slug)} className={clsx('chip flex-shrink-0', filters.category === c.slug && 'chip-active')}>
              {c.name}
            </button>
          ))}
        </div>
      )}

      {/* Active filters */}
      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {chips.map((c) => (
            <button key={c.key} type="button" onClick={c.clear} className="inline-flex items-center gap-1 rounded-full bg-lime-soft px-3 py-1 text-xs font-bold hover:bg-lime">
              {c.label} <X size={13} />
            </button>
          ))}
          <button type="button" onClick={clearAll} className="text-xs font-bold text-dark-500 underline hover:text-ink">Clear all</button>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-2 scrollbar-hide">{filtersUi}</div>
        </aside>
        <div className={clsx(q.isFetching && !q.isLoading && 'opacity-60 transition-opacity')}>
          {q.isError ? (
            <ErrorState error={q.error} onRetry={() => q.refetch()} />
          ) : !q.isLoading && !q.data?.items?.length ? (
            <EmptyState
              icon={SearchX}
              title="Nothing matches yet"
              description={chips.length || filters.q ? 'Try removing a filter or searching for something broader.' : 'New items are listed every day — check back soon.'}
              action={(chips.length > 0 || filters.q) && <Button variant="outline" onClick={() => navigate('/browse')}>Clear search & filters</Button>}
            />
          ) : (
            <>
              <ProductGrid items={q.data?.items ?? []} loading={q.isLoading} className="lg:grid-cols-3 xl:grid-cols-4" />
              <Pagination page={page} totalPages={q.data?.totalPages} onChange={(p) => update({ page: p })} />
            </>
          )}
        </div>
      </div>

      <Modal isOpen={sheetOpen} onClose={() => setSheetOpen(false)} title="Filters" sheet>
        {filtersUi}
        <div className="sticky bottom-0 -mx-6 mt-2 flex gap-2 border-t-2 border-dark-100 bg-white px-6 py-3">
          <Button variant="ghost" className="flex-1" onClick={() => { clearAll(); setSheetOpen(false); }}>Clear</Button>
          <Button className="flex-1" onClick={() => setSheetOpen(false)}>Show {plural(total, 'item')}</Button>
        </div>
      </Modal>
    </div>
  );
}
