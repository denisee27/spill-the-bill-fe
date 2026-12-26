// Card → product page "zoom into the card" transition (View Transitions API).
// The clicked card's photo box and the product page's main photo box share one
// view-transition-name, so the browser morphs one into the other while the rest
// of the page cross-fades. Browsers without the API (or with reduced motion)
// just navigate normally.

export const HERO = 'product-hero';

export const canTransition = () =>
  typeof document !== 'undefined' &&
  typeof document.startViewTransition === 'function' &&
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Polls with setTimeout: the browser pauses rendering (and requestAnimationFrame) while the
// transition waits for the new DOM, so rAF here would never fire.
const waitFor = (test, ms) =>
  new Promise((resolve) => {
    const end = Date.now() + ms;
    const tick = () => (test() || Date.now() > end ? resolve() : setTimeout(tick, 16));
    tick();
  });

// The new page is ready to be captured once its hero box (real gallery or the
// preview skeleton) is in the DOM. Capped so a slow network never freezes the screen.
const heroMounted = () => [...document.querySelectorAll('[data-vt-hero]')].some((el) => el.style.viewTransitionName === HERO);

export function navigateWithHero(navigate, to, { heroEl, state } = {}) {
  if (!canTransition()) return navigate(to, { state });
  // Only the clicked card may carry the name in the old view (e.g. the current product page's photo must not).
  document.querySelectorAll('[data-vt-hero]').forEach((el) => { el.style.viewTransitionName = 'none'; });
  if (heroEl) heroEl.style.viewTransitionName = HERO;
  document.documentElement.dataset.vt = 'product';
  const t = document.startViewTransition(async () => {
    if (heroEl) heroEl.style.viewTransitionName = '';
    navigate(to, { state });
    await waitFor(heroMounted, 600);
  });
  // A skipped/aborted transition rejects these; the navigation itself has already happened.
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => { delete document.documentElement.dataset.vt; });
  return t;
}

// The card for this listing in the page we return to, preferring one that is on screen.
const findCard = (slug) => {
  const all = [...document.querySelectorAll(`a[href="/p/${CSS.escape(slug)}"] .card-photo`)];
  return all.find((el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; }) ?? all[0] ?? null;
};

/**
 * Back from a product page: the main photo shrinks back into its card in the list
 * (scroll position is restored by AppLayout). With no earlier page in this tab
 * (opened from a shared link), go to `fallback` instead.
 */
export function goBackWithHero(navigate, { slug, canGoBack, fallback = '/browse' }) {
  if (!canGoBack) return navigate(fallback);
  if (!canTransition()) return navigate(-1);
  document.documentElement.dataset.vt = 'back';
  let card = null;
  const t = document.startViewTransition(async () => {
    navigate(-1);
    await waitFor(() => findCard(slug), 600);
    await new Promise((r) => setTimeout(r, 40)); // let the list restore its scroll first
    card = findCard(slug);
    if (card) card.style.viewTransitionName = HERO;
  });
  t.ready.catch(() => {});
  t.updateCallbackDone.catch(() => {});
  t.finished.catch(() => {}).finally(() => {
    if (card) card.style.viewTransitionName = '';
    delete document.documentElement.dataset.vt;
  });
  return t;
}
