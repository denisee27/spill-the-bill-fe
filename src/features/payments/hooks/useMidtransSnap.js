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

const POLL_MS = 4000;

/** Close the Snap popup if it is open (snap.hide is part of snap.js). */
const hideSnap = () => {
  try {
    window.snap?.hide?.();
  } catch {
    // already closed
  }
};

/**
 * Pays a checkout with Midtrans Snap (QRIS). The popup result is never trusted:
 * after every popup event the backend re-checks the real status with Midtrans.
 * While the popup is open we also check every few seconds (and listen for the
 * realtime "paid" update), and close the popup as soon as the payment is in.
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
  const snapOpenRef = useRef(false);
  const pollRef = useRef(null);

  const stopPolling = useCallback(() => {
    clearInterval(pollRef.current);
    pollRef.current = null;
  }, []);

  /** Payment confirmed: stop checking and close the Midtrans popup. */
  const closeSnap = useCallback(() => {
    stopPolling();
    if (!snapOpenRef.current) return;
    snapOpenRef.current = false;
    hideSnap();
  }, [stopPolling]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearInterval(pollRef.current);
      // The page swaps to the "Paid" view (unmounting this card) when the payment lands: close the popup too.
      if (snapOpenRef.current) {
        snapOpenRef.current = false;
        hideSnap();
      }
    };
  }, []);

  // The same checkout the page shows; the webhook's realtime update refreshes it.
  const { data: live } = useQuery({ queryKey: ['checkout', checkoutId], queryFn: () => checkoutApi.get(checkoutId), enabled: false });
  useEffect(() => {
    if (live?.status && live.status !== 'PENDING_PAYMENT') closeSnap();
  }, [live?.status, closeSnap]);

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
            closeSnap();
            refresh();
            if (!paidRef.current) {
              paidRef.current = true;
              toast.success('Payment received! The sellers have been told.');
              onPaidRef.current?.(result);
            }
            return true;
          }
          if (result?.status && result.status !== 'PENDING_PAYMENT') {
            closeSnap();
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
    [checkoutId, refresh, closeSnap]
  );

  /** Quiet status checks while the popup is open (no spinner, no error toasts). */
  const startPolling = useCallback(() => {
    stopPolling();
    pollRef.current = setInterval(async () => {
      if (!snapOpenRef.current) return stopPolling();
      try {
        const result = await checkoutApi.sync(checkoutId);
        if (result?.paid || (result?.status && result.status !== 'PENDING_PAYMENT')) checkStatus({ silent: true });
      } catch {
        // try again on the next tick
      }
    }, POLL_MS);
  }, [checkoutId, checkStatus, stopPolling]);

  const pay = useCallback(async () => {
    if (!checkoutId || openingRef.current) return;
    openingRef.current = true;
    setIsOpening(true);
    let session = null;
    try {
      session = await checkoutApi.pay(checkoutId);
      const snap = await loadSnapScript(session.snapJsUrl, session.clientKey);
      snapOpenRef.current = true;
      startPolling();
      snap.pay(session.token, {
        onSuccess: () => checkStatus({ attempts: 4 }),
        onPending: async () => {
          const paid = await checkStatus();
          if (!paid) toast('Finish the payment in your banking or e-wallet app. This page updates automatically.');
        },
        onError: () => toast.error('The payment failed. Please try again.'),
        onClose: () => {
          snapOpenRef.current = false;
          stopPolling();
          checkStatus({ silent: true });
        },
      });
    } catch (err) {
      snapOpenRef.current = false;
      stopPolling();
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
  }, [checkoutId, checkStatus, refresh, startPolling, stopPolling]);

  return { enabled: Boolean(config?.enabled), configLoaded: config !== undefined, pay, checkStatus, isOpening, isChecking };
}
