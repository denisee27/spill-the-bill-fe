import { useCallback, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { cartApi, errorMessage } from '../../shared/api';
import { useAuth } from '../auth/hooks/useAuth';

/** The buyer's bag, grouped by seller: { sellers: [{ seller, items, subtotal, allFreeShipping }], itemCount, subtotal }. */
export function useCart() {
  const { user, isAdmin } = useAuth();
  return useQuery({ queryKey: ['cart'], queryFn: cartApi.get, enabled: !!user && !isAdmin, staleTime: 10_000 });
}

// The buyer's checkbox choices in the bag. We remember what they *unticked* (not what they
// ticked) so anything newly added to the bag starts selected. Kept per tab in sessionStorage
// so going to checkout and back keeps the choice.
const UNSELECTED_KEY = 'stb:bag-unselected';

function readUnselected() {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(UNSELECTED_KEY) || '[]'));
  } catch {
    return new Set();
  }
}

/**
 * Selection state for the bag, keyed by productId.
 * Returns { isSelected, toggle, setMany, selectedItems, selectableItems, selectedCount, selectedSubtotal }.
 */
export function useCartSelection(cart) {
  const [unselected, setUnselected] = useState(readUnselected);

  const selectableItems = useMemo(
    () => (cart?.sellers ?? []).flatMap((g) => g.items.filter((i) => !i.unavailableReason)),
    [cart],
  );

  // Forget products that left the bag so the stored list never grows forever.
  useEffect(() => {
    if (!cart) return;
    const inBag = new Set((cart.sellers ?? []).flatMap((g) => g.items.map((i) => i.productId)));
    setUnselected((prev) => {
      const next = new Set([...prev].filter((id) => inBag.has(id)));
      return next.size === prev.size ? prev : next;
    });
  }, [cart]);

  useEffect(() => {
    try {
      sessionStorage.setItem(UNSELECTED_KEY, JSON.stringify([...unselected]));
    } catch {
      /* storage full or blocked: selection just won't survive a reload */
    }
  }, [unselected]);

  const setMany = useCallback((productIds, on) => {
    setUnselected((prev) => {
      const next = new Set(prev);
      for (const id of productIds) (on ? next.delete(id) : next.add(id));
      return next;
    });
  }, []);

  const isSelected = useCallback((productId) => !unselected.has(productId), [unselected]);
  const toggle = useCallback((productId) => setMany([productId], unselected.has(productId)), [setMany, unselected]);

  const selectedItems = selectableItems.filter((i) => !unselected.has(i.productId));
  return {
    isSelected,
    toggle,
    setMany,
    selectableItems,
    selectedItems,
    selectedCount: selectedItems.reduce((s, i) => s + i.quantity, 0),
    selectedSubtotal: selectedItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0),
  };
}

/** add / update / remove with cache + badge refresh. */
export function useCartMutations() {
  const qc = useQueryClient();
  const onSuccess = (cart) => {
    if (cart) qc.setQueryData(['cart'], cart);
    qc.invalidateQueries({ queryKey: ['cart-count'] });
  };
  const onError = (err) => toast.error(errorMessage(err));
  const add = useMutation({ mutationFn: ({ productId, quantity = 1 }) => cartApi.add(productId, quantity), onSuccess: (cart) => { onSuccess(cart); toast.success('Added to your bag'); }, onError });
  const update = useMutation({ mutationFn: ({ itemId, quantity }) => cartApi.update(itemId, quantity), onSuccess, onError });
  const remove = useMutation({ mutationFn: (itemId) => cartApi.remove(itemId), onSuccess, onError });
  return { add, update, remove };
}
