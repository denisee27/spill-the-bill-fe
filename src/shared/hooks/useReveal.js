import { useLayoutEffect, useRef } from 'react';

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const canAnimate = (el) => typeof el?.animate === 'function' && !prefersReducedMotion();
const EASE_OUT = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Subtle entrance animation: children marked with `data-reveal` fade up in a
 * short stagger when the container mounts (and when `deps` change).
 * Uses the browser's Web Animations API (no animation library to download).
 * Does nothing for users who prefer reduced motion.
 *
 *   const ref = useReveal([items.length]);
 *   <div ref={ref}><Card data-reveal />…</div>
 *
 * `skipFirst`: content already on screen at the first paint (e.g. rendered from server data)
 * appears without animation, so it is not hidden while the page loads.
 */
export function useReveal(deps = [], { skipFirst = false } = {}) {
  const ref = useRef(null);
  const first = useRef(true);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const targets = [...el.querySelectorAll('[data-reveal]:not([data-revealed])')];
    const skip = (skipFirst && first.current) || !canAnimate(el);
    first.current = false;
    if (skip) {
      targets.forEach((t) => t.setAttribute('data-revealed', ''));
      return undefined;
    }
    const animations = targets.map((t, i) => {
      t.setAttribute('data-revealed', '');
      return t.animate(
        [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 450, delay: Math.min(i, 12) * 40, easing: EASE_OUT, fill: 'backwards' }
      );
    });
    return () => animations.forEach((a, i) => {
      if (a.playState !== 'finished') targets[i].removeAttribute('data-revealed');
      a.cancel();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** Quick "pop" for a button/badge after an action (e.g. favourite, add to bag). */
export function pop(el) {
  if (!canAnimate(el)) return;
  el.animate(
    [{ transform: 'scale(0.85)' }, { transform: 'scale(1.06)', offset: 0.6 }, { transform: 'scale(1)' }],
    { duration: 350, easing: EASE_OUT }
  );
}
