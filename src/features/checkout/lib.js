export const CONDITION_LABEL = { NEW: 'Brand new', LIKE_NEW: 'Like new', GOOD: 'Good', FAIR: 'Fair' };

/** "2-3" → "2–3 days", "1" → "1 day". */
export const etdLabel = (etd) => {
  const s = String(etd ?? '').replace(/\s*(hari|days?|day)\s*/gi, '').trim();
  if (!s) return null;
  return `${s.replace('-', '–')} ${s === '1' ? 'day' : 'days'}`;
};
