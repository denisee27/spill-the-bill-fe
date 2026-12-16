import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Modal } from '../../../shared/components/Modal';
import { WilayahSelect } from '../../../shared/components/WilayahSelect';
import { addressApi, errorMessage } from '../../../shared/api';
import { Button, Field, Input, Textarea, Toggle } from '../../../shared/ui';
import { useAuth } from '../../auth/hooks/useAuth';

const titleCase = (s) => (s ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s);

/**
 * Add or edit an address. Every address has its own phone number.
 * `address` (optional) = edit mode. `onSaved(address)` receives the saved row.
 * `defaults` lets callers pre-tick { isDefault, isDefaultPickup } for new addresses.
 */
export function AddressFormModal({ isOpen, onClose, address, onSaved, defaults = {}, title }) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const editing = !!address?.id;
  const { register, handleSubmit, reset, formState: { errors } } = useForm();
  const [region, setRegion] = useState({});
  const [regionError, setRegionError] = useState('');
  const [flags, setFlags] = useState({ isDefault: false, isDefaultPickup: false });

  useEffect(() => {
    if (!isOpen) return;
    reset({
      label: address?.label ?? 'Home',
      recipientName: address?.recipientName ?? user?.name ?? '',
      phone: address?.phone ?? user?.phone ?? '',
      street: address?.street ?? '',
      postalCode: address?.postalCode ?? '',
    });
    setFlags({ isDefault: address?.isDefault ?? !!defaults.isDefault, isDefaultPickup: address?.isDefaultPickup ?? !!defaults.isDefaultPickup });
    setRegion({});
    setRegionError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, address?.id]);

  const save = useMutation({
    mutationFn: (body) => (editing ? addressApi.update(address.id, body) : addressApi.create(body)),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: ['addresses'] });
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      toast.success(editing ? 'Address updated' : 'Address saved');
      onSaved?.(saved);
      onClose?.();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const onSubmit = (values) => {
    const changedRegion = !!region.regency;
    if (!editing && (!region.province || !region.regency || !region.district)) {
      setRegionError('Choose the province, city and district.');
      return;
    }
    const body = {
      ...values,
      ...flags,
      ...(changedRegion
        ? {
            province: titleCase(region.province?.name),
            city: titleCase(region.regency?.name),
            provinceCode: region.province?.id ?? null,
            regencyCode: region.regency?.id ?? null,
            districtCode: region.district?.id ?? null,
            villageCode: region.village?.id ?? null,
            street: [values.street, region.village?.name && `Kel. ${titleCase(region.village.name)}`, region.district?.name && `Kec. ${titleCase(region.district.name)}`]
              .filter(Boolean)
              .filter((part, i, arr) => i === 0 || !arr[0].toLowerCase().includes(part.toLowerCase()))
              .join(', '),
          }
        : {}),
    };
    save.mutate(body);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title ?? (editing ? 'Edit address' : 'New address')} size="lg" sheet>
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4 pb-2">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Label" error={errors.label?.message}>
            <Input placeholder="Home, Office, Kos…" {...register('label', { required: 'Give this address a name' })} />
          </Field>
          <Field label="Recipient name" error={errors.recipientName?.message}>
            <Input autoComplete="name" {...register('recipientName', { required: 'Who receives parcels here?' })} />
          </Field>
        </div>
        <Field label="Phone number" hint="Couriers call this number. Each address can have its own." error={errors.phone?.message}>
          <Input inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" {...register('phone', { required: 'Add a phone number', pattern: { value: /^(\+62|62|0)8[\d\s.-]{7,15}$/, message: 'Enter a valid Indonesian mobile number (08…)' } })} />
        </Field>
        <div>
          {editing && !region.regency && (
            <p className="mb-2 text-sm text-dark-600">
              Current area: <strong>{address.city}, {address.province}</strong>. Pick a new area below only if you want to change it.
            </p>
          )}
          <WilayahSelect onChange={(r) => { setRegion(r); setRegionError(''); }} showVillage />
          {regionError && <p className="error-text">{regionError}</p>}
        </div>
        <Field label="Street address" hint="Street, house number, RT/RW, landmarks." error={errors.street?.message}>
          <Textarea rows={2} autoComplete="street-address" {...register('street', { required: 'Add the street address', minLength: { value: 5, message: 'Add the street address' } })} />
        </Field>
        <Field label="Postal code" optional>
          <Input inputMode="numeric" maxLength={10} autoComplete="postal-code" {...register('postalCode')} />
        </Field>
        <div className="space-y-3 rounded-2xl bg-dark-50 p-4">
          <Toggle checked={flags.isDefault} onChange={(v) => setFlags((f) => ({ ...f, isDefault: v }))} label="Default delivery address" description="Where your purchases are sent." />
          <Toggle checked={flags.isDefaultPickup} onChange={(v) => setFlags((f) => ({ ...f, isDefaultPickup: v }))} label="Default pickup address" description="Where you send your sales from (shown on shipping labels)." />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>{editing ? 'Save changes' : 'Save address'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default AddressFormModal;
