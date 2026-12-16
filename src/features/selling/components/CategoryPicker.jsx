import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Skeleton } from '../../../shared/ui';

/**
 * Two-level category picker: main category, then subcategory. Only leaves can be
 * chosen (a main category with no subcategories is itself a leaf).
 */
export function CategoryPicker({ categories, value, onChange, loading, error }) {
  const owner = categories.find((c) => c.id === value || c.children?.some((ch) => ch.id === value));
  const [parentId, setParentId] = useState(owner?.id ?? null);

  useEffect(() => {
    if (owner && owner.id !== parentId) setParentId(owner.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner?.id]);

  if (loading) return <Skeleton className="h-24" />;
  const parent = categories.find((c) => c.id === parentId);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => {
              setParentId(c.id);
              if (!c.children?.length) onChange(c.id);
              else if (!c.children.some((ch) => ch.id === value)) onChange('');
            }}
            className={clsx('chip', parentId === c.id && 'chip-active')}
          >
            {c.name}
          </button>
        ))}
      </div>
      {parent?.children?.length > 0 && (
        <div className="rounded-2xl bg-dark-50 p-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-dark-500">{parent.name} ›</p>
          <div className="flex flex-wrap gap-2">
            {parent.children.map((ch) => (
              <button key={ch.id} type="button" onClick={() => onChange(ch.id)} className={clsx('chip', value === ch.id && 'chip-active border-ink bg-lime text-ink')} aria-pressed={value === ch.id}>
                {value === ch.id && <Check size={14} />} {ch.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

export default CategoryPicker;
