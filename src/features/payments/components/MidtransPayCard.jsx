import { useEffect, useRef } from 'react';
import { AlertTriangle, QrCode, ShieldCheck, Zap } from 'lucide-react';
import { Button, Notice } from '../../../shared/ui';
import { formatRupiah } from '../../../shared/lib/format';
import { useMidtransSnap } from '../hooks/useMidtransSnap';

const POLL_MS = 8_000;

/**
 * The only way to pay: Midtrans Snap with QRIS (popup, or Midtrans' hosted page
 * as a fallback). Status always comes from the backend, never from the browser.
 *
 * poll     — keep re-checking while the tab is visible (checkout still unpaid).
 * autoOpen — open Snap immediately (right after placing the order).
 */
export function MidtransPayCard({ checkoutId, total, onPaid, poll = false, hasOpenPayment = false, autoOpen = false }) {
  const { enabled, configLoaded, pay, checkStatus, isOpening, isChecking } = useMidtransSnap(checkoutId, { onPaid });
  const autoOpenedRef = useRef(false);

  useEffect(() => {
    if (!autoOpen || !enabled || !checkoutId || autoOpenedRef.current) return;
    autoOpenedRef.current = true;
    pay();
  }, [autoOpen, enabled, checkoutId, pay]);

  useEffect(() => {
    if (!enabled || !poll) return undefined;
    if (hasOpenPayment) checkStatus({ silent: true });
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') checkStatus({ silent: true });
    }, POLL_MS);
    return () => clearInterval(id);
  }, [enabled, poll, hasOpenPayment, checkStatus]);

  if (configLoaded && !enabled) {
    return (
      <Notice tone="amber" icon={AlertTriangle} title="Online payment is unavailable right now">
        Please try again in a few minutes. Your items stay reserved until the payment window ends.
      </Notice>
    );
  }

  return (
    <div className="card-pop p-5">
      <div className="mb-4 flex items-start gap-3">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl border-2 border-ink bg-lime">
          <QrCode size={22} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-extrabold">Pay with QRIS</h2>
          <p className="mt-0.5 text-sm text-dark-600">
            Scan the QR with any banking or e-wallet app (GoPay, OVO, DANA, ShopeePay, m-banking…). We confirm it automatically — no proof of payment needed.
          </p>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-semibold text-dark-600">
        <span className="flex items-center gap-1.5"><Zap size={14} className="text-amber-500" /> Instant confirmation</span>
        <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> Secured by Midtrans</span>
        <span className="flex items-center gap-1.5"><ShieldCheck size={14} className="text-emerald-600" /> Held safely until you get your items</span>
      </div>
      <Button size="lg" pop className="w-full" onClick={() => pay()} loading={isOpening} disabled={!configLoaded}>
        {isOpening ? 'Opening payment…' : `Pay ${formatRupiah(total || 0)}`}
      </Button>
      <button type="button" onClick={() => checkStatus()} disabled={isChecking} className="mt-2 w-full py-1.5 text-xs font-semibold text-dark-600 underline-offset-2 hover:underline disabled:opacity-50">
        {isChecking ? 'Checking payment status…' : 'Already paid? Check payment status'}
      </button>
    </div>
  );
}

export default MidtransPayCard;
