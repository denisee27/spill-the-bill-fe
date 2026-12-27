import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Bell } from 'lucide-react';
import { useAuth } from '../../features/auth/hooks/useAuth';

const RealtimeContext = createContext({ connected: false });

// Socket.IO lives on the API origin. In dev Vite proxies /socket.io; in production
// set VITE_SOCKET_URL when the API is on another origin.
const socketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) return import.meta.env.VITE_SOCKET_URL;
  const api = import.meta.env.VITE_API_URL;
  if (api && /^https?:/.test(api)) return new URL(api).origin;
  return undefined; // same origin
};

/**
 * Keeps the UI fresh: server events invalidate the matching React Query caches.
 * When the socket is down, hooks fall back to polling (see useLiveCounts).
 *
 * Events: notification, order:updated, offer:updated, case:updated, checkout:updated, admin:update
 */
export function RealtimeProvider({ children }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);
  const socketRef = useRef(null);

  useEffect(() => {
    if (!user?.id) return undefined;
    // socket.io-client is only downloaded for signed-in users.
    let cancelled = false;
    let socket = null;
    import('socket.io-client').then(({ io }) => {
      if (cancelled) return;
      socket = io(socketUrl(), { path: '/socket.io', withCredentials: true, transports: ['websocket', 'polling'], reconnectionDelayMax: 30_000 });
      socketRef.current = socket;
      listen(socket);
    });
    const listen = (socket) => {
      const inv = (...keys) => keys.forEach((queryKey) => qc.invalidateQueries({ queryKey }));

      socket.on('connect', () => setConnected(true));
      socket.on('disconnect', (reason) => {
        setConnected(false);
        // The server drops sockets when sessions are revoked (password change, logout everywhere).
        // Try once more: this device may hold a fresh cookie; a revoked one is refused and stays off.
        if (reason === 'io server disconnect') setTimeout(() => !cancelled && socket.connect(), 2000);
      });
      socket.on('connect_error', () => setConnected(false));

      socket.on('notification', (n) => {
        inv(['notifications'], ['unread-count']);
        if (n?.title) toast(n.message ? `${n.title} — ${n.message}` : n.title, { icon: <Bell size={19} strokeWidth={2.5} />, duration: 5000 });
      });
      socket.on('order:updated', (p) => inv(['orders'], ['order', p?.orderId], ['wallet'], ['order-counts']));
      socket.on('offer:updated', (p) => inv(['offers'], ['offer', p?.offerId], ['product'], ['cart'], ['offer-counts']));
      socket.on('case:updated', (p) => inv(['cases'], ['case', p?.caseId], ['order', p?.orderId]));
      socket.on('checkout:updated', (p) => inv(['checkout', p?.checkoutId], ['checkout-pending'], ['orders'], ['cart'], ['cart-count']));
      // Admins also run the Owner Signature shop: its orders and offers refresh with admin updates.
      socket.on('admin:update', () => inv(['admin'], ['owner'], ['orders'], ['order'], ['offers'], ['offer'], ['my-listings'], ['order-counts'], ['offer-counts']));
    };

    return () => {
      cancelled = true;
      socket?.removeAllListeners();
      socket?.disconnect();
      socketRef.current = null;
      setConnected(false);
    };
  }, [user?.id, qc]);

  return <RealtimeContext.Provider value={{ connected }}>{children}</RealtimeContext.Provider>;
}

export const useRealtime = () => useContext(RealtimeContext);
