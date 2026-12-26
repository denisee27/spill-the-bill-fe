import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation } from '@tanstack/react-query';
import { KeyRound, LinkIcon, LogIn } from 'lucide-react';
import { verifyLoginLink } from '../services/auth.service';
import { useAuth } from '../hooks/useAuth';
import { useAuthModal } from '../../../app/providers/AuthModalProvider';
import { errorMessage } from '../../../shared/api';
import { Button, Notice, Spinner } from '../../../shared/ui';

const safePath = (p) => (p && p.startsWith('/') && !p.startsWith('//') && !p.startsWith('/login/link') ? p : null);

/**
 * Landing page for the button in a notification e-mail. The URL carries the
 * page to open (?next=) and a one-time login token in the fragment, which is
 * never sent to servers. We only use the token when the person taps "Log in",
 * so link scanners in mail apps cannot burn it. Someone already logged in goes
 * straight to the page.
 */
export default function LoginLinkPage() {
  const navigate = useNavigate();
  const { setUser, isAuthenticated, isLoading } = useAuth();
  const { openAuth } = useAuthModal();
  const [token] = useState(() => window.location.hash.replace(/^#/, ''));
  const [next] = useState(() => safePath(new URLSearchParams(window.location.search).get('next')) ?? '/');

  useEffect(() => {
    // Drop the token from the address bar and history.
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  useEffect(() => {
    if (!isLoading && isAuthenticated) navigate(next, { replace: true });
  }, [isLoading, isAuthenticated, next, navigate]);

  const login = useMutation({
    mutationFn: () => verifyLoginLink(token),
    onSuccess: (res) => {
      const u = res?.data?.user;
      if (u?.id) setUser(u);
      navigate(next, { replace: true });
    },
  });

  const loginWithPassword = () => {
    sessionStorage.setItem('auth_redirect', next);
    openAuth('login');
  };

  const valid = /^[A-Za-z0-9_-]{43}$/.test(token);

  return (
    <div className="page flex min-h-[60vh] max-w-md flex-col justify-center">
      <Helmet>
        <title>Log in · Spill the Bill</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      {isLoading || isAuthenticated ? (
        <div className="flex justify-center py-10"><Spinner /></div>
      ) : (
        <div className="card-pop p-6 text-center sm:p-8">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-lime-soft">
            <LinkIcon size={24} aria-hidden />
          </div>
          <h1 className="font-display text-2xl font-extrabold">Continue to Spill the Bill</h1>
          {!valid ? (
            <>
              <p className="mt-2 text-sm text-dark-600">This button is incomplete. Log in with your password to continue.</p>
              <Button className="mt-5 w-full" onClick={loginWithPassword}><KeyRound size={16} /> Log in</Button>
            </>
          ) : login.isError ? (
            <>
              <Notice tone="red" className="mt-4 text-left" title="This button no longer works">{errorMessage(login.error)}</Notice>
              <Button className="mt-5 w-full" onClick={loginWithPassword}><KeyRound size={16} /> Log in with password</Button>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-dark-600">Tap the button to log in on this device and open the page from your email.</p>
              <Button className="mt-5 w-full" size="lg" loading={login.isPending} onClick={() => login.mutate()}><LogIn size={16} /> Log in</Button>
              <p className="mt-3 text-xs text-dark-500">We still ask for your password before withdrawals or bank changes.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
