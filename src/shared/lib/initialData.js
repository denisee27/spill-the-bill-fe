// Data the backend embedded in the first HTML response (see the backend's src/api/seo),
// so the first screen can render without waiting for an API round trip.
// Each entry ({ kind, key, data }) is handed out once, then discarded.
let embedded;

const read = () => {
  const el = typeof document !== 'undefined' ? document.getElementById('initial-data') : null;
  try {
    const parsed = el ? JSON.parse(el.textContent) : [];
    embedded = Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    embedded = [];
  }
  el?.remove();
};

/** Returns the embedded data for `kind`/`key` (e.g. 'product', slug) once, else undefined. */
export function takeInitialData(kind, key) {
  if (embedded === undefined) read();
  const i = embedded.findIndex((e) => e?.kind === kind && e?.key === key);
  if (i === -1) return undefined;
  const [{ data }] = embedded.splice(i, 1);
  return data;
}

/**
 * Stable key for a product-browse query, so the page and the server agree on which results
 * were embedded. Must match browseKey() in the backend's src/api/seo/seo.router.js.
 */
export const browseKey = (params) =>
  JSON.stringify(Object.keys(params).filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '').sort().map((k) => [k, String(params[k])]));
