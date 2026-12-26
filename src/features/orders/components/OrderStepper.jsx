import clsx from 'clsx';
import { Check } from 'lucide-react';
import { formatWIB } from '../../../shared/lib/format';

const STEPS = [
  { status: 'PAID', label: 'Paid', at: 'paidAt' },
  { status: 'ACCEPTED', label: 'Packing', at: 'acceptedAt' },
  { status: 'SHIPPED', label: 'Shipped', at: 'shippedAt' },
  { status: 'DELIVERED', label: 'Delivered', short: 'Arrived', at: 'deliveredAt' },
  { status: 'COMPLETED', label: 'Completed', short: 'Done', at: 'completedAt' },
];
const INDEX = { PENDING_PAYMENT: -1, PAID: 0, ACCEPTED: 1, SHIPPED: 2, DELIVERED: 3, COMPLETED: 4 };

/** Progress for live orders. Cancelled/refunded orders show their own banner instead. */
export function OrderStepper({ order }) {
  if (['CANCELLED', 'REFUNDED'].includes(order.status)) return null;
  const current = INDEX[order.status] ?? -1;
  return (
    <ol className="flex items-start" aria-label="Order progress">
      {STEPS.map((s, i) => {
        const done = i <= current;
        const time = order[s.at];
        return (
          <li key={s.status} className="relative flex flex-1 flex-col items-center text-center">
            {i > 0 && <span className={clsx('absolute right-1/2 top-3.5 h-0.5 w-full', i <= current ? 'bg-ink' : 'bg-dark-200')} aria-hidden />}
            <span className={clsx('relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2', done ? 'border-ink bg-lime' : 'border-dark-200 bg-white', i === current && 'ring-4 ring-lime/40')}>
              {done ? <Check size={14} /> : <span className="h-1.5 w-1.5 rounded-full bg-dark-300" />}
            </span>
            <span className={clsx('mt-1.5 text-[10px] font-bold min-[360px]:text-[11px] sm:text-xs', done ? 'text-ink' : 'text-dark-400')}>
              {/* Phones: short label so neighbours never touch. */}
              {s.short ? <><span className="sm:hidden">{s.short}</span><span className="hidden sm:inline">{s.label}</span></> : s.label}
            </span>
            {time && <span className="hidden text-[10px] text-dark-500 sm:block">{formatWIB(time, { year: false })}</span>}
          </li>
        );
      })}
    </ol>
  );
}

export default OrderStepper;
