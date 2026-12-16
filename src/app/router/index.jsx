import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { AdminShellSkeleton, AppShellSkeleton, PageSkeleton } from '../../shared/ui';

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

/** Superadmins use the admin panel only; send them there from shopper pages. */
export function AdminRedirect({ children }) {
  const { isAdmin, isLoading } = useAuth();
  if (isLoading) return <AppShellSkeleton />;
  if (isAdmin) return <Navigate to="/admin" replace />;
  return children ?? <Outlet />;
}

export function AdminRoute() {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  if (isLoading) return <AdminShellSkeleton />;
  if (!isAuthenticated || !isAdmin) return <Navigate to="/" replace />;
  return <Outlet />;
}
