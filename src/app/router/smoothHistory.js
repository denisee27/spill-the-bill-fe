// Every in-app page change (links, buttons, redirects after login/register) cross-fades
// instead of swapping abruptly. The router uses this history object; push/replace start a
// View Transition, the old page stays on screen until the new one has rendered (lazy code
// included, thanks to v7_startTransition), then the two fade. The header and tab bar have
// their own view-transition-name, so they stay still.
//
// Skipped when: the browser lacks the API or the user prefers reduced motion; only the query
// string changes (filters, search, ?login=1); another transition (card → product) is running.
import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { createBrowserHistory } from '@remix-run/router';
import { canTransition } from '../../shared/lib/viewTransition';

export const history = createBrowserHistory({ v5Compat: true });

let pageCommitted = null;
const MAX_WAIT_MS = 450; // a slow page never freezes the screen longer than this

const pathOf = (to) => (typeof to === 'string' ? new URL(to, window.location.href).pathname : to?.pathname ?? window.location.pathname);

const smooth = (go) => (to, state) => {
  const root = document.documentElement;
  if (!canTransition() || root.dataset.vt || document.visibilityState !== 'visible' || pathOf(to) === window.location.pathname) return go(to, state);
  root.dataset.vt = 'page';
  const t = document.startViewTransition(() => new Promise((resolve) => {
    const done = () => { clearTimeout(timer); pageCommitted = null; resolve(); };
    const timer = setTimeout(done, MAX_WAIT_MS);
    pageCommitted = done;
    go(to, state);
  }));
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => { if (root.dataset.vt === 'page') delete root.dataset.vt; });
};

history.push = smooth(history.push.bind(history));
history.replace = smooth(history.replace.bind(history));

/** Rendered after <Routes>: its layout effect runs once the new page is in the DOM. */
export function PageCommitted() {
  const { key } = useLocation();
  useLayoutEffect(() => { pageCommitted?.(); }, [key]);
  return null;
}
