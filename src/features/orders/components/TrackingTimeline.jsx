import { useQuery } from '@tanstack/react-query';
import { Truck } from 'lucide-react';
import { orderApi } from '../../../shared/api';
import { Skeleton } from '../../../shared/ui';
import { formatWIB, timeAgo } from '../../../shared/lib/format';

/** Courier tracking (refreshed by the server at most hourly). */
export function TrackingTimeline({ order }) {
  const enabled = !!order.trackingNumber;
  const { data, isLoading } = useQuery({ queryKey: ['order-tracking', order.id], queryFn: () => orderApi.tracking(order.id), enabled, staleTime: 5 * 60_000 });
  if (!enabled) return null;
  const history = data?.trackingData?.history ?? order.tracking?.history ?? [];
  const receiver = data?.trackingData?.receiver ?? order.tracking?.receiver;
  const status = data?.trackingStatus ?? order.trackingStatus;
  const checked = data?.trackingCheckedAt ?? order.trackingCheckedAt;
  return (
    <div>
      <div className="flex items-center justify-between gap-2">
        <p className="label mb-0 flex items-center gap-1.5"><Truck size={14} /> Tracking</p>
        {checked && <span className="text-[11px] text-dark-400">Updated {timeAgo(checked)}</span>}
      </div>
      {status && <p className="mt-1 text-sm font-bold">{status}{receiver ? ` · received by ${receiver}` : ''}</p>}
      {isLoading ? (
        <div className="mt-3 space-y-3 border-l-2 border-dark-100 pl-4" aria-busy="true" aria-label="Loading tracking">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-1.5">
              <Skeleton className="h-3.5 w-3/5 rounded-full" />
              <Skeleton className="h-3 w-1/4 rounded-full" />
            </div>
          ))}
        </div>
      ) : history.length ? (
        <ol className="mt-3 space-y-3 border-l-2 border-dark-100 pl-4">
          {history.map((h, i) => (
            <li key={`${h.at}-${i}`} className="relative">
              <span className={`absolute -left-[23px] top-1 h-3 w-3 rounded-full border-2 ${i === 0 ? 'border-ink bg-lime' : 'border-dark-300 bg-white'}`} />
              <p className={`text-sm ${i === 0 ? 'font-semibold' : 'text-dark-600'}`}>{h.description}</p>
              <p className="text-[11px] text-dark-400">{[h.at, h.city].filter(Boolean).join(' · ')}</p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-dark-500">The courier has no scans yet. Tracking usually appears a few hours after drop-off{order.shippedAt ? ` (shipped ${formatWIB(order.shippedAt)})` : ''}.</p>
      )}
    </div>
  );
}

export default TrackingTimeline;
