import { useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/hooks/useAuth';
import { ownerApi } from '../../shared/api';

export const OWNER_BASE = '/admin/owner';

/** True on /admin/owner/* pages, where a superadmin runs the Owner Signature shop. */
export function useOwnerScope() {
  const { pathname } = useLocation();
  return pathname.startsWith(OWNER_BASE);
}

export const ownerAccountQuery = { queryKey: ['owner', 'account'], queryFn: ownerApi.account, staleTime: 60_000 };

/**
 * Who is selling on the current page. Seller pages are reused for Owner Signature:
 * there the shop is @spillthebill (not the signed-in admin), it sells with no fee,
 * and links stay inside /admin/owner.
 */
export function useSellerIdentity() {
  const owner = useOwnerScope();
  const auth = useAuth();
  const q = useQuery({ ...ownerAccountQuery, enabled: owner });
  if (!owner) return { owner: false, user: auth.user, isSeller: auth.isSeller, loading: false, base: '', path: (p) => p };
  return { owner: true, user: q.data ?? null, isSeller: true, loading: q.isLoading, base: OWNER_BASE, path: (p) => `${OWNER_BASE}${p}` };
}
