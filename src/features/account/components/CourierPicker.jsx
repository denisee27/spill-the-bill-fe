import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Check, Truck } from 'lucide-react';
import { accountApi, errorMessage } from '../../../shared/api';
import { Button } from '../../../shared/ui';

/**
 * Couriers the seller can drop parcels at. Buyers only see these options at checkout.
 * available: [{ code, name }], selected: [code]
 */
export function CourierPicker({ available = [], selected = [], onSaved }) {
  const qc = useQueryClient();
  const [picked, setPicked] = useState(selected);
  useEffect(() => setPicked(selected), [selected.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const dirty = [...picked].sort().join(',') !== [...selected].sort().join(',');
  const save = useMutation({
    mutationFn: () => accountApi.setCouriers(picked),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      toast.success('Couriers saved');
      onSaved?.(res?.shippingCouriers ?? picked);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const toggle = (code) => setPicked((p) => (p.includes(code) ? p.filter((c) => c !== code) : [...p, code]));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {available.map((c) => {
          const on = picked.includes(c.code);
          return (
            <button key={c.code} type="button" onClick={() => toggle(c.code)} aria-pressed={on} className={clsx('chip', on && 'chip-active')}>
              {on ? <Check size={14} /> : <Truck size={14} />} {c.name}
            </button>
          );
        })}
      </div>
      <p className="hint">Pick the couriers with a drop-off point near you. Buyers choose from these at checkout.</p>
      <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!picked.length || (!dirty && selected.length > 0)}>
        {picked.length ? 'Save couriers' : 'Pick at least one'}
      </Button>
    </div>
  );
}

export default CourierPicker;
