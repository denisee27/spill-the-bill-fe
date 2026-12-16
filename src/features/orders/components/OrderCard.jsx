import { Link } from 'react-router-dom';
import clsx from 'clsx';
import { ChevronRight, Clock } from 'lucide-react';
import { Avatar, Countdown, StatusPill } from '../../../shared/ui';
import { ORDER_STATUS } from '../../../shared/lib/status';
import { formatRupiah, mediaUrl, timeAgo } from '../../../shared/lib/format';
import { nextStep } from '../lib';

export function OrderCard({ order, role }) {
  const viewer = role === 'selling' ? 'SELLER' : 'BUYER';
  const other = viewer === 'SELLER' ? order.buyer : order.seller;
  const step = nextStep(order, viewer);
  const href = viewer === 'SELLER' ? `/sales/${order.id}` : order.status === 'PENDING_PAYMENT' && order.checkoutId ? `/checkout/${order.checkoutId}` : `/orders/${order.id}`;
  const count = order.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <Link to={href} className={clsx('card block p-4 transition-all hover:border-ink', step.urgent && 'border-ink shadow-pop-sm')} data-reveal>
      <div className="flex items-center gap-2.5">
        <Avatar user={other} size={28} />
        <p className="min-w-0 flex-1 truncate text-sm">
          <span className="font-bold">@{other?.username}</span>
          <span className="text-dark-500"> · {order.code} · {timeAgo(order.createdAt)}</span>
        </p>
        <StatusPill map={ORDER_STATUS} status={order.status} short />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="flex -space-x-3">
          {order.items.slice(0, 3).map((i) => (
            i.image ? <img key={i.id} src={mediaUrl(i.image)} alt="" className="h-14 w-14 rounded-2xl border-2 border-white object-cover" /> : <div key={i.id} className="h-14 w-14 rounded-2xl border-2 border-white bg-dark-100" />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-sm font-semibold">{order.items[0]?.name}{order.items.length > 1 ? ` + ${order.items.length - 1} more` : ''}</p>
          <p className="text-xs text-dark-500">{count} item{count === 1 ? '' : 's'} · {viewer === 'SELLER' ? `you earn ${formatRupiah(order.sellerEarnings)}` : `total ${formatRupiah(order.total)}`}</p>
        </div>
        <ChevronRight size={18} className="text-dark-400" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-dark-50 px-3 py-2 text-xs">
        <span className="font-bold">{step.title}</span>
        {step.deadline && (
          <span className="flex items-center gap-1 text-dark-600">
            <Clock size={12} /> {step.deadlineLabel} · <Countdown to={step.deadline} className="font-semibold" />
          </span>
        )}
      </div>
    </Link>
  );
}

export default OrderCard;
