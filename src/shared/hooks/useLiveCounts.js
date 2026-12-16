import { useQuery } from '@tanstack/react-query';
import { cartApi, notificationApi } from '../api';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { useRealtime } from '../../app/providers/RealtimeProvider';

/** Badge counts for the nav. Polls every 60s only while the realtime socket is down. */
export function useLiveCounts() {
  const { user, isAdmin } = useAuth();
  const { connected } = useRealtime();
  const enabled = !!user && !isAdmin;
  const refetchInterval = connected ? false : 60_000;
  const cart = useQuery({ queryKey: ['cart-count'], queryFn: cartApi.count, enabled, refetchInterval, staleTime: 15_000 });
  const unread = useQuery({ queryKey: ['unread-count'], queryFn: notificationApi.unreadCount, enabled: !!user, refetchInterval, staleTime: 15_000 });
  return { cartCount: cart.data ?? 0, unreadCount: unread.data ?? 0 };
}
