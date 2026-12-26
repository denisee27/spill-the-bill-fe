import { useEffect, useState } from 'react';
import clsx from 'clsx';
import { Check } from 'lucide-react';
import { Button, Input, MoneyInput, Toggle } from '../../../shared/ui';
import { CONDITIONS, CONDITION_LABEL, SIZE_CHIPS } from '../constants';

function Group({ title, children }) {
  return (
    <div className="border-b-2 border-dark-100 py-5 first:pt-0 last:border-0">
      <p className="label mb-3">{title}</p>
      {children}
    </div>
  );
}

/**
 * Filter controls. `filters` is the parsed URL state; `onChange(patch)` merges into the URL
 * (keys: category, condition, size, minPrice, maxPrice, official, freeShipping, negotiable).
 */
export function BrowseFilters({ filters, categories, onChange, onCategory, className }) {
  const [price, setPrice] = useState({ min: filters.minPrice ?? '', max: filters.maxPrice ?? '' });
  const [size, setSize] = useState(filters.size ?? '');
  useEffect(() => setPrice({ min: filters.minPrice ?? '', max: filters.maxPrice ?? '' }), [filters.minPrice, filters.maxPrice]);
  useEffect(() => setSize(filters.size ?? ''), [filters.size]);

  const conditions = filters.condition ? filters.condition.split(',') : [];
  const toggleCondition = (c) => {
    const next = conditions.includes(c) ? conditions.filter((x) => x !== c) : [...conditions, c];
    onChange({ condition: next.length ? next.join(',') : undefined });
  };

  const applyPrice = () => {
    const min = price.min === '' ? undefined : price.min;
    let max = price.max === '' ? undefined : price.max;
    if (min != null && max != null && max < min) max = min;
    onChange({ minPrice: min, maxPrice: max });
  };

  return (
    <div className={className}>
      <Group title="Category">
        <div className="space-y-0.5">
          <button type="button" onClick={() => onCategory(undefined)} className={clsx('flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-dark-50', !filters.category && 'bg-dark-100')}>
            Everything {!filters.category && <Check size={15} />}
          </button>
          {categories.map((top) => {
            const open = filters.category === top.slug || top.children?.some((c) => c.slug === filters.category);
            return (
              <div key={top.id}>
                <button type="button" onClick={() => onCategory(top.slug)} className={clsx('flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-semibold hover:bg-dark-50', filters.category === top.slug && 'bg-dark-100')}>
                  <span>{top.name}</span>
                  <span className="text-xs font-medium text-dark-400">{top.listingCount || ''}</span>
                </button>
                {open && top.children?.length > 0 && (
                  <div className="ml-3 border-l-2 border-dark-100 pl-2">
                    {top.children.map((c) => (
                      <button key={c.id} type="button" onClick={() => onCategory(c.slug)} className={clsx('flex w-full items-center justify-between rounded-xl px-3 py-1.5 text-left text-sm hover:bg-dark-50', filters.category === c.slug ? 'bg-dark-100 font-semibold' : 'text-dark-700')}>
                        <span>{c.name}</span>
                        <span className="text-xs text-dark-400">{c.listingCount || ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Group>

      <Group title="Condition">
        <div className="flex flex-wrap gap-2">
          {CONDITIONS.map((c) => (
            <button key={c} type="button" onClick={() => toggleCondition(c)} className={clsx('chip', conditions.includes(c) && 'chip-active')}>
              {CONDITION_LABEL[c]}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Size">
        <div className="mb-3 flex flex-wrap gap-2">
          {SIZE_CHIPS.map((s) => (
            <button key={s} type="button" onClick={() => onChange({ size: filters.size?.toLowerCase() === s.toLowerCase() ? undefined : s })} className={clsx('chip', filters.size?.toLowerCase() === s.toLowerCase() && 'chip-active')}>
              {s}
            </button>
          ))}
        </div>
        <form noValidate onSubmit={(e) => { e.preventDefault(); onChange({ size: size.trim() || undefined }); }}>
          <Input name="size" value={size} onChange={(e) => setSize(e.target.value)} onBlur={() => size.trim() !== (filters.size ?? '') && onChange({ size: size.trim() || undefined })} placeholder="Other size, e.g. 38 or 28/30" aria-label="Size" />
        </form>
      </Group>

      <Group title="Price">
        <div className="grid grid-cols-2 gap-2">
          <MoneyInput name="minPrice" value={price.min} onChange={(v) => setPrice((p) => ({ ...p, min: v }))} placeholder="Min" aria-label="Minimum price" />
          <MoneyInput name="maxPrice" value={price.max} onChange={(v) => setPrice((p) => ({ ...p, max: v }))} placeholder="Max" aria-label="Maximum price" />
        </div>
        <Button variant="outline" size="sm" className="mt-3 w-full" onClick={applyPrice}>Apply price</Button>
      </Group>

      <Group title="More">
        <div className="space-y-4">
          <Toggle checked={!!filters.official} onChange={(v) => onChange({ official: v ? 'true' : undefined })} label="✦ Owner Signature" description="Sold and shipped by the Spill the Bill team." />
          <Toggle checked={!!filters.freeShipping} onChange={(v) => onChange({ freeShipping: v ? 'true' : undefined })} label="Free shipping" description="The seller pays for delivery." />
          <Toggle checked={!!filters.negotiable} onChange={(v) => onChange({ negotiable: v ? 'true' : undefined })} label="Negotiable" description="Items where you can negotiate the price." />
        </div>
      </Group>
    </div>
  );
}

export default BrowseFilters;
