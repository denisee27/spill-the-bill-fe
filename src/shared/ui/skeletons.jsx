// Page-shaped loading placeholders. Each mirrors the real layout so nothing jumps when data arrives.
import clsx from 'clsx';
import { Skeleton } from './index';
import { formatRupiah } from '../lib/format';

const Line = ({ className }) => <Skeleton className={clsx('h-3.5 rounded-full', className)} />;

/** Page title + subtitle, like <PageHeader>. */
export function HeaderSkeleton({ back = true, className }) {
  return (
    <div className={clsx('mb-6 flex items-start gap-3', className)}>
      {back && <Skeleton className="mt-1 h-9 w-9 flex-shrink-0 rounded-full" />}
      <div className="flex-1 space-y-2.5">
        <Skeleton className="h-8 w-56 max-w-[70%] rounded-xl" />
        <Line className="w-72 max-w-[85%]" />
      </div>
    </div>
  );
}

/** A white card with a heading and a few text lines. */
export function CardSkeleton({ lines = 3, className, children }) {
  return (
    <div className={clsx('card space-y-3 p-5', className)}>
      <Skeleton className="h-5 w-40 rounded-lg" />
      {children ?? Array.from({ length: lines }, (_, i) => <Line key={i} className={i === lines - 1 ? 'w-2/3' : 'w-full'} />)}
    </div>
  );
}

/** One product card in a grid. */
export function ProductCardSkeleton() {
  return (
    <div>
      <Skeleton className="aspect-[3/4] w-full rounded-3xl" />
      <div className="mt-2.5 space-y-2 px-1">
        <Skeleton className="h-4 w-24 rounded-lg" />
        <Line className="w-4/5" />
        <Line className="w-1/2" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8, className }) {
  return (
    <div className={clsx('grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4', className)}>
      {Array.from({ length: count }, (_, i) => <ProductCardSkeleton key={i} />)}
    </div>
  );
}

/** Rows like an order / item list. */
export function ListSkeleton({ rows = 4, thumb = true, className }) {
  return (
    <div className={clsx('space-y-3', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card flex items-center gap-4 p-3 sm:p-4">
          {thumb && <Skeleton className="h-16 w-16 flex-shrink-0 rounded-xl sm:h-20 sm:w-20" />}
          <div className="flex-1 space-y-2.5">
            <Line className="w-3/5" />
            <Skeleton className="h-5 w-28 rounded-lg" />
            <Line className="w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Product detail: gallery on the left, title/price/buttons on the right. */
/**
 * `preview` ({ image, name, price }) comes from the product card that was tapped: the photo, name
 * and price show at once, so the card-to-page transition lands on real content, not grey boxes.
 */
export function ProductPageSkeleton({ preview, heroProps } = {}) {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <Line className="mb-5 w-48" />
      <div className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        <div>
          {heroProps ? <div {...heroProps} className="aspect-[4/5] w-full rounded-[2rem] bg-dark-100" /> : <Skeleton className="aspect-[4/5] w-full rounded-3xl" />}
          <div className="mt-3 flex gap-2">
            {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-16 rounded-xl" />)}
          </div>
        </div>
        <div className="space-y-4">
          <div className="flex gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-6 w-20 rounded-full" />)}</div>
          {preview?.name ? <p className="h-display text-3xl leading-tight sm:text-4xl">{preview.name}</p> : <Skeleton className="h-9 w-4/5 rounded-xl" />}
          <Line className="w-24" />
          {preview?.price != null ? <p className="h-display text-4xl">{formatRupiah(preview.price)}</p> : <Skeleton className="h-10 w-40 rounded-xl" />}
          <Skeleton className="h-14 w-full rounded-full" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-11 rounded-full" />
            <Skeleton className="h-11 rounded-full" />
          </div>
          <Skeleton className="h-20 w-full rounded-2xl" />
          <div className="space-y-2.5 pt-2">
            <Skeleton className="h-5 w-32 rounded-lg" />
            <Line className="w-full" />
            <Line className="w-11/12" />
            <Line className="w-3/5" />
          </div>
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      </div>
    </div>
  );
}

/** Public profile: avatar header, tabs, product grid. */
export function ProfileSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <div className="card-pop flex flex-col items-center gap-5 p-6 sm:flex-row sm:items-center">
        <Skeleton className="h-24 w-24 flex-shrink-0 rounded-full" />
        <div className="w-full flex-1 space-y-3">
          <Skeleton className="mx-auto h-7 w-48 rounded-xl sm:mx-0" />
          <Line className="mx-auto w-32 sm:mx-0" />
          <div className="flex justify-center gap-6 pt-1 sm:justify-start">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-10 w-16 rounded-xl" />)}
          </div>
        </div>
      </div>
      <div className="my-6 flex gap-2">
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
      </div>
      <ProductGridSkeleton count={8} />
    </div>
  );
}

/** Order / case / negotiation / payment detail: status banner + content cards + side panel. */
export function DetailPageSkeleton({ narrow = false, side = true, admin = false }) {
  const body = (
    <>
      <HeaderSkeleton />
      <div className={clsx('grid gap-5', side && !narrow && 'lg:grid-cols-[1fr_340px]')}>
        <div className="space-y-5">
          <Skeleton className="h-36 w-full rounded-3xl" />
          <CardSkeleton lines={2}>
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-xl" />
              <div className="flex-1 space-y-2.5"><Line className="w-1/2" /><Line className="w-1/4" /></div>
              <Skeleton className="h-5 w-20 rounded-lg" />
            </div>
          </CardSkeleton>
          <CardSkeleton lines={4} />
        </div>
        {side && !narrow && (
          <div className="space-y-5">
            <CardSkeleton lines={3} />
            <CardSkeleton lines={4} />
          </div>
        )}
      </div>
    </>
  );
  if (admin) return <div aria-busy="true" aria-label="Loading">{body}</div>;
  return <div className={clsx('page', narrow && 'max-w-3xl')} aria-busy="true" aria-label="Loading">{body}</div>;
}

/** Forms (listing, seller setup, settings, checkout): stacked section cards. */
export function FormPageSkeleton({ sections = 3, width = 'max-w-2xl', admin = false, aside = false }) {
  const cards = Array.from({ length: sections }, (_, i) => (
    <div key={i} className="card space-y-4 p-5">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-full" />
        <div className="flex-1 space-y-2"><Skeleton className="h-5 w-40 rounded-lg" /><Line className="w-56 max-w-full" /></div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-11 rounded-2xl" />
        <Skeleton className="h-11 rounded-2xl" />
      </div>
      <Skeleton className="h-11 rounded-2xl" />
    </div>
  ));
  const body = (
    <>
      <HeaderSkeleton />
      {aside ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-5">{cards}</div>
          <div className="card-pop h-fit space-y-4 p-5">
            <Skeleton className="h-6 w-36 rounded-lg" />
            <Line /><Line /><Line className="w-2/3" />
            <Skeleton className="h-14 w-full rounded-full" />
          </div>
        </div>
      ) : (
        <div className="space-y-5">{cards}</div>
      )}
    </>
  );
  if (admin) return <div aria-busy="true" aria-label="Loading">{body}</div>;
  return <div className={clsx('page', !aside && width)} aria-busy="true" aria-label="Loading">{body}</div>;
}

/** Simple list page (bag, categories). */
export function ListPageSkeleton({ rows = 4, admin = false, aside = false }) {
  const body = (
    <>
      <HeaderSkeleton back={!admin} />
      <div className={clsx('grid gap-6', aside && 'lg:grid-cols-[1fr_340px]')}>
        <ListSkeleton rows={rows} />
        {aside && (
          <div className="card-pop h-fit space-y-4 p-5">
            <Skeleton className="h-6 w-32 rounded-lg" />
            <Line /><Line className="w-2/3" />
            <Skeleton className="h-14 w-full rounded-full" />
          </div>
        )}
      </div>
    </>
  );
  if (admin) return <div aria-busy="true" aria-label="Loading">{body}</div>;
  return <div className="page" aria-busy="true" aria-label="Loading">{body}</div>;
}

/** Admin panel content area: title, stat tiles, table. */
export function AdminPageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div className="space-y-2.5"><Skeleton className="h-9 w-48 rounded-xl" /><Line className="w-64" /></div>
        <Skeleton className="hidden h-10 w-56 rounded-full sm:block" />
      </div>
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card space-y-3 p-5"><Line className="w-24" /><Skeleton className="h-7 w-20 rounded-lg" /><Line className="w-28" /></div>
        ))}
      </div>
      <div className="card divide-y-2 divide-dark-100 overflow-hidden">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 p-4">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Line className="w-1/4" />
            <Line className="hidden w-1/5 sm:block" />
            <Skeleton className="ml-auto h-6 w-20 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Generic page for route fallbacks inside the shop layout. */
export function PageSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading">
      <HeaderSkeleton back={false} />
      <div className="space-y-5">
        <Skeleton className="h-40 w-full rounded-3xl" />
        <ProductGridSkeleton count={4} />
      </div>
    </div>
  );
}

/** Whole app before the session is known: navbar bar + page. */
export function AppShellSkeleton() {
  return (
    <div className="min-h-screen" aria-busy="true" aria-label="Loading">
      <div className="border-b-2 border-dark-100 bg-white">
        <div className="page flex h-16 items-center gap-4">
          <Skeleton className="h-9 w-32 rounded-xl" />
          <Skeleton className="hidden h-10 max-w-md flex-1 rounded-full sm:block" />
          <div className="ml-auto flex gap-2">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-10 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <div className="pt-6"><PageSkeleton /></div>
    </div>
  );
}

/** Admin panel before the session is known: sidebar + content. */
export function AdminShellSkeleton() {
  return (
    <div className="min-h-screen bg-cream/40 lg:flex" aria-busy="true" aria-label="Loading">
      <div className="hidden w-64 flex-shrink-0 space-y-3 border-r-2 border-dark-100 bg-white p-4 lg:block">
        <Skeleton className="mb-6 h-9 w-40 rounded-xl" />
        {Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-10 w-full rounded-xl" />)}
      </div>
      <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-7xl"><AdminPageSkeleton /></div>
      </div>
    </div>
  );
}
