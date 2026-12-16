import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { favoriteApi, errorMessage } from '../../../shared/api';
import { useAuth } from '../../auth/hooks/useAuth';

/** Set of product ids the signed-in user has favourited (shared by every card). */
export function useFavoriteIds() {
  const { user, isAdmin } = useAuth();
  const q = useQuery({
    queryKey: ['favorite-ids'],
    queryFn: favoriteApi.ids,
    enabled: !!user && !isAdmin,
    staleTime: 60_000,
    select: (ids) => new Set(ids ?? []),
  });
  return q.data ?? new Set();
}

/** Toggle a favourite with an optimistic update. */
export function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (productId) => favoriteApi.toggle(productId),
    onMutate: async (productId) => {
      await qc.cancelQueries({ queryKey: ['favorite-ids'] });
      const prev = qc.getQueryData(['favorite-ids']);
      qc.setQueryData(['favorite-ids'], (ids = []) => (ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId]));
      return { prev };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.prev) qc.setQueryData(['favorite-ids'], ctx.prev);
      toast.error(errorMessage(err));
    },
    onSuccess: (res) => {
      toast.success(res?.favorited ? 'Saved to favourites' : 'Removed from favourites', { duration: 1800 });
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ['favorite-ids'] });
      qc.invalidateQueries({ queryKey: ['favorites'] });
    },
  });
}
