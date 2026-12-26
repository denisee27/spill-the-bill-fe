import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { Check, Landmark, MapPin, Phone, Plus, Rocket, Store, Truck } from 'lucide-react';
import { accountApi, addressApi, errorMessage } from '../../../shared/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { Button, ErrorState, Field, Input, Notice, PageHeader, FormPageSkeleton } from '../../../shared/ui';
import { useReveal } from '../../../shared/hooks/useReveal';
import { AddressFormModal } from '../../account/components/AddressFormModal';
import { AddressLines } from '../../account/components/AddressBook';
import { PayoutAccountForm } from '../../account/components/PayoutAccountForm';
import { CourierPicker } from '../../account/components/CourierPicker';
import { isValidPhone } from '../../account/lib/banks';
import { useAppConfig } from '../../../shared/hooks/useAppConfig';
import { formatRupiah } from '../../../shared/lib/format';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { TERMS_PATH, TERMS_VERSION } from '../../legal/meta';
import { feeSplit, FEE_LABELS, FEE_NOTE } from '../../../shared/lib/fees';

export function Step({ n, icon: Icon, title, done, children, description }) {
  return (
    <section data-reveal className={clsx('card p-5 sm:p-6', done && 'border-lime')}>
      <div className="mb-4 flex items-start gap-3">
        <span className={clsx('flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border-2 border-ink font-display font-extrabold', done ? 'bg-lime' : 'bg-white')}>
          {done ? <Check size={18} /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <Icon size={18} className="text-dark-500" /> {title}
          </h2>
          {description && <p className="text-sm text-dark-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function PhoneStep({ status }) {
  const qc = useQueryClient();
  const { refreshUser } = useAuth();
  const [phone, setPhone] = useState(status.phone ?? '');
  const [err, setErr] = useState('');
  useEffect(() => setPhone(status.phone ?? ''), [status.phone]);
  const save = useMutation({
    mutationFn: () => accountApi.updateProfile({ phone }),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      await refreshUser();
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
  const unchanged = status.phone && phone.replace(/[\s.-]/g, '') === status.phone;
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3 sm:flex-row sm:items-start">
      <Field error={err} className="flex-1">
        <Input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="tel" placeholder="08xxxxxxxxxx" error={err} />
      </Field>
      <Button type="submit" loading={save.isPending} disabled={unchanged}>{status.checklist.phone ? 'Update' : 'Save phone'}</Button>
    </form>
  );
}

export function PickupStep({ status }) {
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const { data: addresses = [] } = useQuery({ queryKey: ['addresses'], queryFn: addressApi.list });
  const choose = useMutation({
    mutationFn: (id) => addressApi.setDefault(id, 'pickup'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['addresses'] });
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      toast.success('Pickup address set');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="space-y-3">
      {addresses.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => {
            const on = status.pickupAddress?.id === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => !on && choose.mutate(a.id)}
                disabled={choose.isPending}
                className={clsx('rounded-2xl border-2 p-4 text-left transition-colors', on ? 'border-ink bg-lime-soft' : 'border-dark-200 hover:border-ink')}
                aria-pressed={on}
              >
                <span className="mb-1 flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wide text-dark-500">
                  {a.label} {on && <span className="pill bg-ink text-white">Pickup</span>}
                </span>
                <AddressLines address={a} />
              </button>
            );
          })}
        </div>
      )}
      <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
        <Plus size={14} /> {addresses.length ? 'Add another address' : 'Add pickup address'}
      </Button>
      <p className="hint">This is printed on your shipping labels and used to calculate shipping costs.</p>
      <AddressFormModal isOpen={adding} onClose={() => setAdding(false)} defaults={{ isDefaultPickup: true }} title="Pickup address" />
    </div>
  );
}

export default function SellerSetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const qc = useQueryClient();
  const { refreshUser } = useAuth();
  const { data: status, isLoading, error, refetch } = useQuery({ queryKey: ['seller-status'], queryFn: accountApi.sellerStatus });
  const ref = useReveal([!!status]);
  const { config, error: configError, refetch: reloadConfig } = useAppConfig();
  const [acceptedFees, setAcceptedFees] = useState(null);
  const fees = config && {
    commissionPercent: config.commissionPercent,
    withdrawalFee: config.withdrawalFee,
    minWithdrawal: config.minWithdrawal,
  };
  const currentFees = fees && JSON.stringify(fees);
  const acceptedTerms = !!currentFees && acceptedFees === currentFees;
  const feeDetails = fees && `Sales fee ${feeSplit(config).totalPercent}% of the item price (${FEE_NOTE.toLowerCase().replace(/\.$/, '')}) · ${FEE_LABELS.withdrawal} fee ${formatRupiah(fees.withdrawalFee)} per withdrawal · Minimum withdrawal ${formatRupiah(fees.minWithdrawal)}`;
  const feeDownload = fees && [
    'Spill the Bill — Seller fees',
    `Terms version ${TERMS_VERSION}`,
    feeDetails,
    `Terms & Conditions: ${window.location.origin}${TERMS_PATH}`,
  ].join('\n\n');

  const activate = useMutation({
    mutationFn: () => accountApi.activateSeller({ termsVersion: TERMS_VERSION, fees }),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['seller-status'] });
      await refreshUser();
      toast.success("You're a seller now! List your first item.");
      navigate('/sell/new');
    },
    onError: (e) => {
      setAcceptedFees(null);
      reloadConfig();
      toast.error(errorMessage(e));
    },
  });

  if (isLoading) return <FormPageSkeleton sections={4} width="max-w-3xl" />;
  if (error) return <div className="page"><ErrorState error={error} onRetry={refetch} /></div>;

  const c = status.checklist;
  const doneCount = Object.values(c).filter(Boolean).length;
  const allDone = doneCount === 4;

  return (
    <div className="page max-w-3xl" ref={ref}>
      <Helmet><title>{status.isSeller ? 'Seller settings' : 'Start selling'} · Spill the Bill</title></Helmet>
      <PageHeader
        back
        title={status.isSeller ? 'Seller settings' : 'Start selling'}
        subtitle={status.isSeller ? 'Keep your selling details up to date.' : 'Four quick things and your shop is open.'}
        actions={status.isSeller && <Button variant="outline" to="/sell"><Store size={16} /> My shop</Button>}
      />

      {location.state?.notice && <Notice tone="sky" className="mb-4" title={location.state.notice} />}

      {!status.isSeller && (
        <div data-reveal className="mb-6">
          <div className="mb-2 flex items-center justify-between text-sm font-bold">
            <span>{doneCount} of 4 done</span>
            {allDone && <span className="text-lime-900">Ready!</span>}
          </div>
          <div className="h-3 overflow-hidden rounded-full border-2 border-ink bg-white">
            <div className="h-full bg-lime transition-all duration-500" style={{ width: `${(doneCount / 4) * 100}%` }} />
          </div>
        </div>
      )}

      <div className="space-y-4">
        <Step n={1} icon={Phone} title="Phone number" done={c.phone} description="Couriers and Spill the Bill support can reach you. Never shown to buyers.">
          <PhoneStep status={status} />
        </Step>
        <Step n={2} icon={MapPin} title="Pickup address" done={c.pickupAddress} description="Where you send parcels from.">
          <PickupStep status={status} />
        </Step>
        <Step n={3} icon={Landmark} title="Bank account for withdrawals" done={c.payoutAccount} description="Your earnings are sent here when you withdraw.">
          <PayoutAccountForm current={status.payoutAccount} />
        </Step>
        <Step n={4} icon={Truck} title="Couriers" done={c.couriers} description="Which couriers can you drop parcels at?">
          <CourierPicker available={status.availableCouriers} selected={status.shippingCouriers} />
        </Step>
      </div>

      {!status.isSeller ? (
        <div data-reveal className="mt-8 flex flex-col items-start gap-3 rounded-3xl bg-ink p-6 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-display text-2xl font-extrabold">{allDone ? 'All set!' : 'Almost there'}</p>
            <p className="text-sm text-white/70">{allDone ? 'Open your shop and list your first item.' : 'Finish the steps above to open your shop.'}</p>
          </div>
          <div className="w-full space-y-3 sm:max-w-md">
            {fees ? (
              <>
                <p className="text-sm text-white/80">{feeDetails}</p>
                <a className="inline-block text-sm font-bold underline" download={`spill-the-bill-seller-fees-${TERMS_VERSION}.txt`}
                  href={`data:text/plain;charset=utf-8,${encodeURIComponent(feeDownload)}`}>Download seller fee details</a>
                <TermsCheckbox checked={acceptedTerms} disabled={activate.isPending || !allDone} onChange={(checked) => setAcceptedFees(checked ? currentFees : null)}>
                  I agree to the seller fees shown above and the
                </TermsCheckbox>
              </>
            ) : configError ? (
              <Button variant="lime" onClick={() => reloadConfig()}>Retry loading seller fees</Button>
            ) : <p className="text-sm text-white/80">Loading seller fees…</p>}
            <Button variant="lime" size="lg" pop disabled={!allDone || !acceptedTerms} loading={activate.isPending} onClick={() => activate.mutate()}>
              <Rocket size={18} /> Start selling
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-8 flex flex-wrap gap-3">
          <Button to="/sell/new" pop>List an item</Button>
          <Link to="/sell" className="btn btn-md btn-ghost">Back to my shop</Link>
        </div>
      )}
    </div>
  );
}
