import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { AdminShellSkeleton, PageSkeleton } from '../../shared/ui';

/** Signed-in users only. Others go home with the login modal open and come back after. */
export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <PageSkeleton />;
  if (!isAuthenticated) {
    sessionStorage.setItem('auth_redirect', location.pathname + location.search);
    return <Navigate to="/?login=1" replace />;
  }
  return <Outlet />;
}

// Seller pages an admin opens belong to the Owner Signature shop (@spillthebill).
const OWNER_PATH = /^\/(sell|sales|offers)(\/|$)/;
// Public pages an admin may look at (preview a listing or a shop).
const ADMIN_VIEWABLE = /^\/(p|u)\//;

/**
 * Superadmins use the admin panel only; send them there from shopper pages.
 * Seller links (/sell, /sales, /offers) lead to the same page in Owner Signature,
 * /cases/:id to the admin case page; listings and profiles can be previewed.
 * Public pages render straight away (no wait for the session check), which keeps
 * first paint fast; an admin is redirected as soon as the session is known.
 */
export function AdminRedirect({ children }) {
  const { isAdmin, isLoading } = useAuth();
  const { pathname, search } = useLocation();
  if (!isLoading && isAdmin) {
    if (OWNER_PATH.test(pathname)) return <Navigate to={`/admin/owner${pathname}${search}`} replace />;
    const caseId = pathname.match(/^\/cases\/([^/]+)$/)?.[1];
    if (caseId) return <Navigate to={`/admin/cases/${caseId}`} replace />;
    if (!ADMIN_VIEWABLE.test(pathname)) return <Navigate to="/admin" replace />;
  }
  return children ?? <Outlet />;
}

export function AdminRoute() {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  if (isLoading) return <AdminShellSkeleton />;
  if (!isAuthenticated || !isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
