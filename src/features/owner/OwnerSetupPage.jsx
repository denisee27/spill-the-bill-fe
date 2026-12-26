import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import { MapPin, Phone, Truck } from 'lucide-react';
import { accountApi, errorMessage, ownerApi } from '../../shared/api';
import { Button, ErrorState, Field, Input, Notice, FormPageSkeleton } from '../../shared/ui';
import { CourierPicker } from '../account/components/CourierPicker';
import { isValidPhone } from '../account/lib/banks';
import { PickupStep, Step } from '../selling/pages/SellerSetupPage';

function OwnerPhoneStep({ phone: current }) {
  const qc = useQueryClient();
  const [phone, setPhone] = useState(current ?? '');
  const [err, setErr] = useState('');
  useEffect(() => setPhone(current ?? ''), [current]);
  const save = useMutation({
    mutationFn: () => ownerApi.updateAccount({ phone: phone.replace(/[\s.-]/g, '') }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['owner'] });
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      toast.success('Phone number saved');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const submit = (e) => {
    e.preventDefault();
    if (!isValidPhone(phone)) return setErr('Enter a valid Indonesian mobile number (08…)');
    setErr('');
    save.mutate();
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <Field error={err} className="flex-1">
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="08xxxxxxxxxx" error={err} />
      </Field>
      <Button type="submit" loading={save.isPending} disabled={!!current && phone.replace(/[\s.-]/g, '') === current}>{current ? 'Update' : 'Save phone'}</Button>
    </form>
  );
}

/** Pickup address, phone and couriers of the @spillthebill shop. No bank account: the money stays in Midtrans. */
export default function OwnerSetupPage() {
  const qc = useQueryClient();
  const { data: status, isLoading, error, refetch } = useQuery({ queryKey: ['seller-status'], queryFn: accountApi.sellerStatus });
  if (isLoading) return <FormPageSkeleton sections={3} width="max-w-3xl" />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const c = status.checklist;

  return (
    <div className="max-w-3xl">
      <Helmet><title>Shop settings · Owner Signature</title></Helmet>
      <h1 className="h-display mb-1 text-3xl">Shop settings</h1>
      <p className="mb-5 text-sm text-dark-500">Shared by every superadmin. The pickup address is printed on shipping labels and used for shipping costs.</p>
      <div className="space-y-4">
        <Step n={1} icon={Phone} title="Phone number" done={c.phone} description="For couriers. Printed on shipping labels, never shown to buyers.">
          <OwnerPhoneStep phone={status.phone} />
        </Step>
        <Step n={2} icon={MapPin} title="Pickup address" done={c.pickupAddress} description="Where the team sends parcels from.">
          <PickupStep status={status} />
        </Step>
        <Step n={3} icon={Truck} title="Couriers" done={c.couriers} description="Couriers the team can drop parcels at.">
          <CourierPicker available={status.availableCouriers} selected={status.shippingCouriers} onSaved={() => qc.invalidateQueries({ queryKey: ['owner'] })} />
        </Step>
      </div>
      <Notice tone="gray" className="mt-6" title="No bank account needed">
        Owner Signature sales have no fee and are not added to a wallet. The full amount stays in the Midtrans balance. Refunds still go to the buyer’s refund balance.
      </Notice>
    </div>
  );
}
