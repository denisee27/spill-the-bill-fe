import { useEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useQueryClient } from '@tanstack/react-query';
import { Loader2, SearchX } from 'lucide-react';
import { checkoutApi } from '../../../shared/api';
import { Button } from '../../../shared/ui';

// Midtrans sends the buyer here after Snap, e.g. /payment/success?order_id=<checkoutId>-<suffix>&transaction_status=…
// The query string is never trusted: the real status is asked from the server (which asks Midtrans),
// then the buyer lands on the checkout page, which shows paid / try again / expired.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const checkoutIdFrom = (params) => (params.get('order_id') || params.get('id') || '').match(UUID)?.[0]?.toLowerCase() ?? null;

// After "success" the settlement can lag a few seconds behind the redirect, so keep asking briefly.
const TRIES = { success: 6, pending: 1, failed: 1 };
const WAIT_MS = 2500;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export default function PaymentReturnPage({ result }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const checkoutId = checkoutIdFrom(params);
  const started = useRef(false);

  useEffect(() => {
    if (!checkoutId || started.current) return;
    started.current = true;
    let alive = true;
    (async () => {
      for (let i = 0; i < TRIES[result] && alive; i += 1) {
        try {
          const r = await checkoutApi.sync(checkoutId);
          if (r?.paid || r?.status !== 'PENDING_PAYMENT') break;
        } catch {
          break; // Midtrans unreachable or not this buyer's checkout: the checkout page shows the details.
        }
        if (i < TRIES[result] - 1) await sleep(WAIT_MS);
      }
      if (!alive) return;
      qc.invalidateQueries({ queryKey: ['checkout', checkoutId] });
      qc.invalidateQueries({ queryKey: ['checkout-pending'] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      navigate(`/checkout/${checkoutId}?from=${result}`, { replace: true });
    })();
    return () => { alive = false; };
  }, [checkoutId, result, navigate, qc]);

  if (!checkoutId) {
    return (
      <div className="page">
        <Helmet><title>Payment · Spill the Bill</title><meta name="robots" content="noindex" /></Helmet>
        <div className="mx-auto max-w-md py-16 text-center">
          <SearchX size={40} className="mx-auto text-dark-400" />
          <h1 className="h-display mt-3 text-2xl">We couldn’t find this payment</h1>
          <p className="mt-2 text-sm text-dark-500">The link is missing the order number. Your purchases show every order and whether it’s paid.</p>
          <Button to="/orders" className="mt-5">My purchases</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <Helmet><title>Checking your payment · Spill the Bill</title><meta name="robots" content="noindex" /></Helmet>
      <div className="mx-auto max-w-md py-20 text-center" role="status" aria-live="polite">
        <Loader2 size={36} className="mx-auto animate-spin" />
        <h1 className="h-display mt-4 text-2xl">Checking your payment…</h1>
        <p className="mt-2 text-sm text-dark-500">This takes a few seconds. Please don’t close this page.</p>
      </div>
    </div>
  );
}
