import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { checkoutApi } from '../../../shared/api';
import { Countdown } from '../../../shared/ui';
import { formatRupiah } from '../../../shared/lib/format';

/** Reminds the buyer about unpaid checkouts (items are reserved only until the window ends). */
export function PendingCheckoutBanner({ excludeId }) {
  const { data = [] } = useQuery({ queryKey: ['checkout-pending'], queryFn: checkoutApi.pending, staleTime: 15_000, refetchInterval: 60_000 });
  const list = data.filter((c) => c.id !== excludeId && new Date(c.expiresAt) > new Date());
  if (!list.length) return null;
  return (
    <div className="mb-6 space-y-2">
      {list.map((c) => (
        <Link key={c.id} to={`/checkout/${c.id}`} className="flex items-center gap-3 rounded-2xl border-2 border-ink bg-sun-soft p-4 shadow-pop-sm transition-transform hover:-translate-y-0.5">
          <Clock size={20} className="flex-shrink-0" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-bold">You have an unpaid order ({formatRupiah(c.total)})</p>
            <p className="text-dark-600">
              Pay within <Countdown to={c.expiresAt} suffix="" expired="a moment" className="font-semibold" /> or the items go back on sale.
            </p>
          </div>
          <span className="btn btn-sm btn-primary">Pay now</span>
        </Link>
      ))}
    </div>
  );
}

export default PendingCheckoutBanner;
