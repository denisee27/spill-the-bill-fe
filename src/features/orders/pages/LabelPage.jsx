import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQuery } from '@tanstack/react-query';
import QRCode from 'qrcode';
import { ArrowLeft, Printer, Truck, Video } from 'lucide-react';
import { orderApi } from '../../../shared/api';
import { Button, ErrorState, PageSpinner } from '../../../shared/ui';
import { formatWIB, formatWeight } from '../../../shared/lib/format';

const PRINT_CSS = `
@page { size: 105mm 148mm; margin: 0; }
@media print {
  html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
  .label-toolbar { display: none !important; }
  .label-stage { padding: 0 !important; background: #fff !important; min-height: 0 !important; }
  .label-sheet { box-shadow: none !important; border: none !important; margin: 0 !important; }
}
`;

function Party({ title, p }) {
  return (
    <div className="min-w-0">
      <p className="text-[8px] font-bold uppercase tracking-widest text-neutral-500">{title}</p>
      <p className="text-[12px] font-extrabold leading-tight">{p.name}</p>
      <p className="text-[10px] font-semibold">{p.phone}</p>
      <p className="text-[10px] leading-snug">{p.address}</p>
      <p className="text-[10px] font-bold uppercase">{[p.city, p.province, p.postalCode].filter(Boolean).join(', ')}</p>
    </div>
  );
}

/** Printable A6 shipping label for the seller (open from the sale page). */
export default function LabelPage() {
  const { id } = useParams();
  const { data: label, isLoading, error, refetch } = useQuery({ queryKey: ['order-label', id], queryFn: () => orderApi.label(id) });
  const [qr, setQr] = useState(null);

  useEffect(() => {
    if (!label?.orderUrl) return;
    QRCode.toDataURL(label.orderUrl, { margin: 0, width: 220, errorCorrectionLevel: 'M' }).then(setQr).catch(() => setQr(null));
  }, [label?.orderUrl]);

  if (isLoading) return <PageSpinner />;
  if (error) {
    return (
      <div className="page py-10">
        <ErrorState title="Can’t print this label" error={error} onRetry={refetch} />
        <div className="mt-4 text-center"><Link to={`/sales/${id}`} className="link">Back to the order</Link></div>
      </div>
    );
  }

  const totalQty = label.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <div className="label-stage min-h-screen bg-dark-100 px-4 py-6">
      <Helmet><title>Label {label.code} · Spill the Bill</title></Helmet>
      <style>{PRINT_CSS}</style>

      <div className="label-toolbar mx-auto mb-5 max-w-md space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button to={`/sales/${id}`} variant="ghost" size="sm"><ArrowLeft size={16} /> Back to order</Button>
          <Button size="sm" pop onClick={() => window.print()}><Printer size={16} /> Print label</Button>
        </div>
        <div className="card p-4">
          <p className="font-display text-base font-extrabold">How to ship this order</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-dark-700">
            <li>Print this label on A6 (10.5 × 14.8 cm) and stick it on the sealed parcel.</li>
            <li>
              Send it with <b className="text-dark-900">{label.courier.name}{label.courier.service ? ` (${label.courier.service})` : ''}</b>, the courier and service the buyer paid for. Drop it at their counter or book a pickup.
            </li>
            <li>The courier gives you their own receipt with a <b className="text-dark-900">tracking number (resi)</b>. Keep it.</li>
            <li>
              Open the order and tap <b className="text-dark-900">Enter tracking number</b>. The buyer is told right away.
            </li>
          </ol>
          {!label.trackingNumber && (
            <Button to={`/sales/${id}`} size="sm" variant="outline" className="mt-3"><Truck size={16} /> Enter tracking number</Button>
          )}
        </div>
      </div>

      <div className="label-sheet mx-auto flex flex-col overflow-hidden border border-black bg-white text-black shadow-xl" style={{ width: '105mm', height: '148mm', padding: '4mm', fontFamily: 'Inter, Arial, sans-serif' }}>
        <div className="flex items-center justify-between border-b-2 border-black pb-1.5">
          <div>
            <p className="text-[15px] font-black leading-none tracking-tight">spill the bill</p>
            <p className="text-[8px] font-semibold uppercase tracking-widest">preloved marketplace</p>
          </div>
          <div className="text-right">
            <p className="text-[16px] font-black uppercase leading-none">{label.courier.name}</p>
            <p className="text-[11px] font-bold uppercase">{label.courier.service}</p>
          </div>
        </div>

        <div className="border-b border-dashed border-black py-2">
          {label.trackingNumber ? (
            <div className="text-center">
              <p className="text-[8px] font-bold uppercase tracking-widest text-neutral-500">Tracking number (resi)</p>
              <p className="font-mono text-[14px] font-black tracking-wider">{label.trackingNumber}</p>
            </div>
          ) : (
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-[8px] font-bold uppercase tracking-widest text-neutral-500">For the courier</p>
                <p className="text-[10px] font-extrabold leading-tight">Send via {label.courier.name}{label.courier.service ? ` · ${label.courier.service}` : ''}. Stick the courier’s tracking receipt (resi) here.</p>
              </div>
              <div className="w-[38mm] flex-shrink-0">
                <p className="text-[7px] font-bold uppercase tracking-widest text-neutral-500">Tracking number (resi)</p>
                <div className="h-[6mm] border-b-[1.5px] border-black" />
              </div>
            </div>
          )}
        </div>

        <div className="space-y-2 border-b border-dashed border-black py-2">
          <Party title="To (recipient)" p={label.to} />
          <Party title="From (sender)" p={label.from} />
        </div>

        <div className="flex min-h-0 flex-1 gap-2 pt-2">
          <div className="min-w-0 flex-1">
            <p className="text-[8px] font-bold uppercase tracking-widest text-neutral-500">Contents · {totalQty} item{totalQty === 1 ? '' : 's'} · {formatWeight(label.weightGrams ?? 0)}</p>
            <ul className="mt-0.5 space-y-0.5">
              {label.items.slice(0, 5).map((i, idx) => (
                <li key={idx} className="truncate text-[9.5px] leading-tight">{i.quantity}× {i.name}</li>
              ))}
              {label.items.length > 5 && <li className="text-[9px] italic">+ {label.items.length - 5} more</li>}
            </ul>
            {label.buyerNote && <p className="mt-1 line-clamp-2 text-[9px] italic">Note: {label.buyerNote}</p>}
          </div>
          {qr && (
            <div className="flex flex-shrink-0 flex-col items-center">
              <img src={qr} alt="QR code for this order" style={{ width: '22mm', height: '22mm' }} />
              <p className="mt-0.5 text-[7px] font-semibold">Scan: order page</p>
            </div>
          )}
        </div>

        <div className="mt-1.5 flex items-center gap-2 rounded-[2mm] border-[2.5px] border-black px-2 py-1.5">
          <Video size={20} strokeWidth={2.5} className="flex-shrink-0" />
          <div className="min-w-0 leading-tight">
            <p className="text-[10px] font-black uppercase tracking-wide">Record an unboxing video before opening</p>
            <p className="text-[7.5px] font-semibold">One take, from the sealed parcel and this label. Required for any claim.</p>
            <p className="text-[7.5px] font-semibold text-neutral-600">Video unboxing dari paket tersegel membantu pembuktian klaim.</p>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-between border-t-2 border-black pt-1 text-[8px] font-semibold">
          <span>{label.freeShipping ? 'Shipping paid by seller' : 'Shipping paid by buyer'}</span>
          <span>{formatWIB(label.createdAt, { year: false })}</span>
        </div>
      </div>
    </div>
  );
}
