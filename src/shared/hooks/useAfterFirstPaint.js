import { useEffect, useState } from 'react';

const nextFrame = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
const capped = (promise, ms) => Promise.race([promise, new Promise((resolve) => setTimeout(resolve, ms))]);

// Resolves once the first screen's text has painted in its final fonts (or after 1 s at most).
// Shared by every caller and created on first use, i.e. when the first page renders.
let ready = null;
let done = false;
const firstPaint = () => {
  ready ??= capped(document.fonts?.ready ?? Promise.resolve(), 1000)
    .then(nextFrame)
    .then(() => {
      done = true;
    });
  return ready;
};

/**
 * False until the page's first screen has painted, then true. Used to start secondary
 * downloads (e.g. photos further down) without competing with what people see first.
 */
export function useAfterFirstPaint() {
  const [painted, setPainted] = useState(done);
  useEffect(() => {
    if (painted) return undefined;
    let alive = true;
    firstPaint().then(() => alive && setPainted(true));
    return () => {
      alive = false;
    };
  }, [painted]);
  return painted;
}
