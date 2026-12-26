import { useNavigate, Link } from 'react-router-dom';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Seo } from '../../../shared/components/SEO';
import { homeSeo } from '../seo';
import { browseKey, takeInitialData } from '../../../shared/lib/initialData';
import { ArrowRight, BadgeCheck, Banknote, PackageCheck, QrCode, Recycle, Shirt, Tag } from 'lucide-react';
import { productApi } from '../../../shared/api';
import { useCategories } from '../../../shared/hooks/useAppConfig';
import { useReveal } from '../../../shared/hooks/useReveal';
import { Button, EmptyState, ErrorState } from '../../../shared/ui';
import { useAuthModal } from '../../../app/providers/AuthModalProvider';
import { ProductGrid, ProductRow } from '../components/ProductCard';

const PAGE_SIZE = 12;

const STEPS = [
  { icon: Tag, title: 'Buy it or negotiate', text: 'Pay the listed price, or propose your own and negotiate up to 3 rounds.', bg: 'bg-lilac-soft' },
  { icon: QrCode, title: 'Pay with QRIS', text: 'One payment for your whole bag, through Midtrans. Any bank or e-wallet app works.', bg: 'bg-sky2-soft' },
  { icon: PackageCheck, title: 'We hold the money', text: 'The seller ships with tracking. Your payment stays with us until you confirm it arrived.', bg: 'bg-sun-soft' },
  { icon: Banknote, title: 'Seller gets paid', text: 'Once you confirm (or the timer runs out), the seller gets paid.', bg: 'bg-lime-soft' },
];

function SectionHeader({ title, to, linkLabel = 'See all' }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <h2 className="h-display text-2xl sm:text-3xl">{title}</h2>
      {to && (
        <Link to={to} className="inline-flex items-center gap-1 text-sm font-bold hover:underline">
          {linkLabel} <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}

function Row({ title, to, params, subtitle, className = 'mt-14' }) {
  const q = useQuery({ queryKey: ['products', params], queryFn: () => productApi.browse(params), staleTime: 60_000, initialData: () => takeInitialData('products', browseKey(params)) });
  const items = q.data?.items ?? [];
  if (!q.isLoading && !items.length) return null;
  return (
    <section className={className}>
      <SectionHeader title={title} to={to} />
      {subtitle && <p className="-mt-2 mb-4 text-sm text-dark-600">{subtitle}</p>}
      <ProductRow items={items} loading={q.isLoading} />
    </section>
  );
}

export default function HomePage() {
  const navigate = useNavigate();
  const { requireAuth } = useAuthModal();
  const { categories } = useCategories();
  const heroRef = useReveal([]);

  const fresh = useInfiniteQuery({
    queryKey: ['products', { sort: 'newest', limit: PAGE_SIZE, feed: 'home' }],
    queryFn: ({ pageParam }) => productApi.browse({ sort: 'newest', limit: PAGE_SIZE, page: pageParam }),
    initialPageParam: 1,
    initialData: () => {
      const first = takeInitialData('products', browseKey({ sort: 'newest', limit: PAGE_SIZE, page: 1 }));
      return first ? { pages: [first], pageParams: [1] } : undefined;
    },
    getNextPageParam: (last) => (last && last.page < last.totalPages ? last.page + 1 : undefined),
    staleTime: 30_000,
  });
  const freshItems = fresh.data?.pages.flatMap((p) => p?.items ?? []) ?? [];

  const sell = () => {
    if (requireAuth(() => navigate('/sell/new'))) navigate('/sell/new');
  };

  return (
    <div className="page">
      <Seo {...homeSeo()} />

      {/* Hero */}
      <section ref={heroRef} className="relative overflow-hidden rounded-[2rem] border-2 border-ink bg-cream px-6 py-10 shadow-pop sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full bg-lime opacity-80 blur-0 sm:h-72 sm:w-72" aria-hidden />
        <div className="pointer-events-none absolute -bottom-16 right-24 hidden h-40 w-40 rounded-full bg-lilac sm:block" aria-hidden />
        <div className="relative max-w-2xl">
          <span data-reveal className="sticker -rotate-2 bg-bubble">
            <Recycle size={12} className="mr-1" /> Preloved, pre-loved more
          </span>
          <h1 className="h-display mt-5 text-5xl leading-[0.95] sm:text-7xl">
            Spill your closet.
            <br />
            {/* `isolate` keeps the stroke behind the text but above the hero background, even after
                the reveal animation clears its transform (which used to make the old bar vanish). */}
            <span className="relative isolate inline-block">
              Get paid.
              <svg
                aria-hidden
                viewBox="0 0 320 40"
                fill="none"
                className="pointer-events-none absolute bottom-[0.04em] left-[-4%] -z-10 h-auto w-[108%]"
              >
                <path
                  d="M10 26 C 64 17, 150 12, 236 15 S 298 20, 310 16"
                  pathLength="1"
                  stroke="#c6f432"
                  strokeWidth="24"
                  strokeLinecap="round"
                  strokeDasharray="1"
                  className="animate-draw motion-reduce:animate-none"
                />
              </svg>
            </span>
          </h1>
          <p className="mt-5 max-w-lg text-base text-dark-700 sm:text-lg">
            List what you don’t wear in minutes. Find one-of-a-kind pieces, negotiate prices, and pay safely with QRIS — your money is held until your item arrives.
          </p>
          <div data-reveal className="mt-7 flex flex-wrap gap-3">
            <Button variant="primary" size="lg" pop onClick={sell}>Start selling</Button>
            <Button variant="outline" size="lg" to="/browse">Shop now <ArrowRight size={18} /></Button>
          </div>
          <p data-reveal className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-dark-600">
            <BadgeCheck size={15} /> Buyer protection on every order
          </p>
        </div>
      </section>

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mt-10">
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-hide sm:mx-0 sm:flex-wrap sm:px-0">
            <Link to="/browse" className="chip flex-shrink-0 chip-active">All</Link>
            {categories.map((c) => (
              <Link key={c.id} to={`/c/${c.slug}`} className="chip flex-shrink-0">
                {c.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Owner Signature: Spill the Bill's own picks (keep params in sync with the backend's SEO HOME_QUERIES). */}
      <Row
        className="mt-10"
        title="✦ Owner Signature"
        subtitle="Picked, sold and shipped by the Spill the Bill team."
        to="/browse?official=true"
        params={{ official: true, sort: 'newest', limit: 10 }}
      />

      {/* Fresh drops */}
      <section className="mt-10">
        <SectionHeader title="Fresh drops" to="/browse?sort=newest" />
        {fresh.isError ? (
          <ErrorState error={fresh.error} onRetry={() => fresh.refetch()} />
        ) : !fresh.isLoading && !freshItems.length ? (
          <EmptyState
            icon={Shirt}
            title="No listings yet"
            description="Be the first to list something — it takes about two minutes."
            action={<Button onClick={sell}>List an item</Button>}
          />
        ) : (
          <>
            {/* Below the hero on every screen: no need to fetch these photos first. */}
            <ProductGrid items={freshItems} loading={fresh.isLoading} priorityCount={0} />
            {fresh.hasNextPage && (
              <div className="mt-8 flex justify-center">
                <Button variant="outline" loading={fresh.isFetchingNextPage} onClick={() => fresh.fetchNextPage()}>
                  Load more
                </Button>
              </div>
            )}
          </>
        )}
      </section>

      <Row title="Free shipping" to="/browse?freeShipping=true" params={{ freeShipping: true, sort: 'newest', limit: 10 }} />
      <Row title="Under Rp100.000" to="/browse?maxPrice=100000&sort=price_asc" params={{ maxPrice: 100000, sort: 'newest', limit: 10 }} />

      {/* How it works */}
      <section className="mt-16">
        <SectionHeader title="How it works" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ icon: Icon, title, text, bg }, i) => (
            <div key={title} className={`rounded-3xl border-2 border-ink p-5 ${bg}`}>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink bg-white">
                  <Icon size={20} />
                </span>
                <span aria-hidden className="font-display text-3xl font-extrabold text-ink/50">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-lg font-extrabold">{title}</h3>
              <p className="mt-1 text-sm text-dark-700">{text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Sell CTA */}
      <section className="mt-16 flex flex-col items-start justify-between gap-5 rounded-[2rem] bg-ink px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10">
        <div>
          <h2 className="h-display text-3xl sm:text-4xl">Got stuff you never wear?</h2>
          <p className="mt-2 max-w-md text-sm text-white/70">Snap a few photos, set a price, and ship it when it sells. You only pay a small fee when you make a sale.</p>
        </div>
        <Button variant="lime" size="lg" pop onClick={sell}>List an item</Button>
      </section>
    </div>
  );
}
