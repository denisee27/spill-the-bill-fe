import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { checkoutApi, paymentApi, errorMessage } from '../../../shared/api';

// snap.js is loaded once per page, only when the buyer actually starts paying.
let snapScriptPromise = null;
function loadSnapScript(src, clientKey) {
  if (window.snap) return Promise.resolve(window.snap);
  if (snapScriptPromise) return snapScriptPromise;
  snapScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.async = true;
    script.setAttribute('data-client-key', clientKey);
    script.onload = () => (window.snap ? resolve(window.snap) : reject(new Error('Midtrans Snap is unavailable')));
    script.onerror = () => {
      snapScriptPromise = null;
      script.remove();
      reject(new Error('Could not load Midtrans'));
    };
    document.body.appendChild(script);
  });
  return snapScriptPromise;
}

export function usePaymentConfig() {
  return useQuery({ queryKey: ['payment-config'], queryFn: paymentApi.config, staleTime: 5 * 60_000, retry: 1 });
}

/**
 * Pays a checkout with Midtrans Snap (QRIS). The popup result is never trusted:
 * after every popup event the backend re-checks the real status with Midtrans.
 */
export function useMidtransSnap(checkoutId, { onPaid } = {}) {
  const qc = useQueryClient();
  const { data: config } = usePaymentConfig();
  const [isOpening, setIsOpening] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const mountedRef = useRef(true);
  const openingRef = useRef(false);
  const paidRef = useRef(false);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const refresh = useCallback(() => {
    qc.invalidateQueries({ queryKey: ['checkout', checkoutId] });
    qc.invalidateQueries({ queryKey: ['checkout-pending'] });
    qc.invalidateQueries({ queryKey: ['orders'] });
    qc.invalidateQueries({ queryKey: ['cart'] });
    qc.invalidateQueries({ queryKey: ['cart-count'] });
  }, [qc, checkoutId]);

  /** Ask the backend to reconcile with Midtrans. Retries briefly after a reported success. */
  const checkStatus = useCallback(
    async ({ attempts = 1, silent = false } = {}) => {
      if (!checkoutId) return false;
      setIsChecking(true);
      try {
        for (let i = 0; i < attempts; i += 1) {
          const result = await checkoutApi.sync(checkoutId);
          if (result?.paid) {
            refresh();
            if (!paidRef.current) {
              paidRef.current = true;
              toast.success('Payment received! The sellers have been told.');
              onPaidRef.current?.(result);
            }
            return true;
          }
          if (result?.status && result.status !== 'PENDING_PAYMENT') {
            refresh();
            return false;
          }
          if (i < attempts - 1) await new Promise((r) => setTimeout(r, 2000));
        }
        refresh();
        return false;
      } catch (err) {
        if (!silent) toast.error(errorMessage(err, 'Could not check the payment status.'));
        return false;
      } finally {
        if (mountedRef.current) setIsChecking(false);
      }
    },
    [checkoutId, refresh]
  );

  const pay = useCallback(async () => {
    if (!checkoutId || openingRef.current) return;
    openingRef.current = true;
    setIsOpening(true);
    let session = null;
    try {
      session = await checkoutApi.pay(checkoutId);
      const snap = await loadSnapScript(session.snapJsUrl, session.clientKey);
      snap.pay(session.token, {
        onSuccess: () => checkStatus({ attempts: 4 }),
        onPending: async () => {
          const paid = await checkStatus();
          if (!paid) toast('Finish the payment in your banking or e-wallet app. This page updates automatically.', { icon: '⏳' });
        },
        onError: () => toast.error('The payment failed. Please try again.'),
        onClose: () => checkStatus({ silent: true }),
      });
    } catch (err) {
      // snap.js blocked or failed to load: continue on Midtrans' hosted page.
      if (session?.redirectUrl) {
        window.location.assign(session.redirectUrl);
        return;
      }
      toast.error(errorMessage(err, 'Could not open the payment window.'));
      refresh();
    } finally {
      openingRef.current = false;
      if (mountedRef.current) setIsOpening(false);
    }
  }, [checkoutId, checkStatus, refresh]);

  return { enabled: Boolean(config?.enabled), configLoaded: config !== undefined, pay, checkStatus, isOpening, isChecking };
}
