import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

export const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Subtle entrance animation: children marked with `data-reveal` fade up in a
 * short stagger when the container mounts (and when `deps` change).
 * Does nothing for users who prefer reduced motion.
 *
 *   const ref = useReveal([items.length]);
 *   <div ref={ref}><Card data-reveal />…</div>
 */
export function useReveal(deps = []) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    const targets = el.querySelectorAll('[data-reveal]:not([data-revealed])');
    if (!targets.length) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        targets,
        { autoAlpha: 0, y: 14 },
        { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power3.out', stagger: { each: 0.04, from: 'start' }, clearProps: 'transform,opacity,visibility', onComplete: () => targets.forEach((t) => t.setAttribute('data-revealed', '')) }
      );
    }, el);
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return ref;
}

/** Quick "pop" for a button/badge after an action (e.g. favourite, add to bag). */
export function pop(el) {
  if (!el || prefersReducedMotion()) return;
  gsap.fromTo(el, { scale: 0.85 }, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
}
