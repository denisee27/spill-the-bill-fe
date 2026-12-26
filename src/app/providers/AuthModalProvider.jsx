import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../features/auth/hooks/useAuth';

// Loaded the first time someone opens it, so guests browsing don't download the forms.
const LoginModal = lazy(() => import('../../features/auth/components/LoginModal').then((m) => ({ default: m.LoginModal })));

const AuthModalContext = createContext({ openAuth: () => {}, requireAuth: () => false });

/**
 * One login/sign-up modal for the whole app.
 *   const { openAuth, requireAuth } = useAuthModal();
 *   openAuth('register');
 *   if (!requireAuth(() => addToBag())) return;   // opens login, runs the callback after success
 * `/?login=1` (set by the 401 handler) also opens it.
 */
export function AuthModalProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState({ open: false, tab: 'login' });
  const afterRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();

  const openAuth = useCallback((tab = 'login', after = null) => {
    afterRef.current = after;
    setState({ open: true, tab, loaded: true });
  }, []);

  const requireAuth = useCallback((after) => {
    if (isAuthenticated) return true;
    openAuth('login', after);
    return false;
  }, [isAuthenticated, openAuth]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('login') === '1' && !isAuthenticated) {
      openAuth(params.get('tab') === 'register' ? 'register' : 'login');
      params.delete('login');
      params.delete('tab');
      navigate({ pathname: location.pathname, search: params.toString() }, { replace: true });
    }
  }, [location.search, location.pathname, isAuthenticated, openAuth, navigate]);

  const onSuccess = () => {
    const redirect = sessionStorage.getItem('auth_redirect');
    if (redirect) {
      sessionStorage.removeItem('auth_redirect');
      navigate(redirect);
    }
    const after = afterRef.current;
    afterRef.current = null;
    if (after) setTimeout(after, 0);
  };

  return (
    <AuthModalContext.Provider value={{ openAuth, requireAuth }}>
      {children}
      {(state.open || state.loaded) && (
        <Suspense fallback={null}>
          <LoginModal isOpen={state.open} initialTab={state.tab} onClose={() => setState((s) => ({ ...s, open: false }))} onSuccess={onSuccess} />
        </Suspense>
      )}
    </AuthModalContext.Provider>
  );
}

export const useAuthModal = () => useContext(AuthModalContext);
