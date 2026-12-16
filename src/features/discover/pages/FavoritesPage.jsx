import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { Heart } from 'lucide-react';
import { favoriteApi } from '../../../shared/api';
import { plural } from '../../../shared/lib/format';
import { Button, EmptyState, ErrorState, PageHeader } from '../../../shared/ui';
import { ProductGrid } from '../components/ProductCard';

export default function FavoritesPage() {
  const q = useQuery({ queryKey: ['favorites'], queryFn: favoriteApi.list });
  const items = q.data ?? [];
  const available = items.filter((i) => i.status === 'ACTIVE').length;

  return (
    <div className="page">
      <Helmet>
        <title>Favourites · Spill the Bill</title>
      </Helmet>
      <PageHeader
        title="Favourites"
        subtitle={q.isLoading ? undefined : items.length ? `${plural(items.length, 'item')} saved · ${available} still for sale` : undefined}
      />
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !q.isLoading && !items.length ? (
        <EmptyState icon={Heart} title="No favourites yet" description="Tap the heart on anything you like to keep it here." action={<Button to="/browse">Start browsing</Button>} />
      ) : (
        <ProductGrid items={items} loading={q.isLoading} />
      )}
    </div>
  );
}
