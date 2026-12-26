import { useEffect, useState } from 'react';

export const EXIT_MS = 180;

/**
 * Keeps a dialog mounted for a moment after it closes so it can animate out.
 * `mounted`: render it at all; `closing`: play the exit animation (and ignore clicks).
 */
export function usePresence(isOpen, ms = EXIT_MS) {
  const [mounted, setMounted] = useState(isOpen);
  useEffect(() => {
    if (isOpen) { setMounted(true); return undefined; }
    const t = setTimeout(() => setMounted(false), ms);
    return () => clearTimeout(t);
  }, [isOpen, ms]);
  return { mounted: isOpen || mounted, closing: !isOpen };
}
