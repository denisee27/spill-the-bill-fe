import clsx from 'clsx';
import { Star } from 'lucide-react';

/** Read-only star rating (supports halves visually by rounding to nearest whole). */
export function RatingStars({ value, size = 14, className }) {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span className={clsx('inline-flex items-center gap-0.5', className)} aria-label={value != null ? `${value} out of 5 stars` : 'No ratings yet'}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={size} className={n <= rounded ? 'fill-sun text-sun' : 'fill-dark-100 text-dark-200'} />
      ))}
    </span>
  );
}

export default RatingStars;
