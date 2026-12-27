import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, Check, Hand, MapPin, ShoppingBag, Store } from 'lucide-react';
import clsx from 'clsx';
import { addressApi } from '../../../shared/api';
import { useAuth } from '../../auth/hooks/useAuth';
import { Button, ErrorState, FormPageSkeleton } from '../../../shared/ui';
import { useReveal } from '../../../shared/hooks/useReveal';
import { AddressFormModal } from '../components/AddressFormModal';
import { AddressLines } from '../components/AddressBook';

function Steps({ step }) {
  return (
    <ol className="mb-8 flex items-center gap-3 text-sm font-bold">
      {['Your address', 'Get going'].map((label, i) => {
        const n = i + 1;
        const done = step > n;
        return (
          <li key={label} className="flex items-center gap-2">
            <span className={clsx('flex h-7 w-7 items-center justify-center rounded-full border-2 border-ink', done ? 'bg-ink text-white' : step === n ? 'bg-lime' : 'bg-white text-dark-400')}>
              {done ? <Check size={14} /> : n}
            </span>
            <span className={step === n ? 'text-ink' : 'text-dark-400'}>{label}</span>
            {n === 1 && <span className="mx-1 h-0.5 w-8 rounded bg-dark-200" />}
          </li>
        );
      })}
    </ol>
  );
}

export default function WelcomePage() {
  const { user } = useAuth();
  const { data: addresses, isLoading, error, refetch } = useQuery({ queryKey: ['addresses'], queryFn: addressApi.list });
  const [step, setStep] = useState(null);
  const [adding, setAdding] = useState(false);
  const ref = useReveal([step]);

  useEffect(() => {
    if (step === null && addresses) setStep(addresses.length ? 2 : 1);
  }, [addresses, step]);

  if (isLoading || step === null) return error ? <div className="page"><ErrorState error={error} onRetry={refetch} /></div> : <FormPageSkeleton sections={2} />;

  const first = addresses?.[0];

  return (
    <div className="page max-w-2xl" ref={ref}>
      <Helmet><title>Welcome · Spill the Bill</title></Helmet>
      <div data-reveal className="mb-6">
        <span className="sticker bg-lime"><Hand size={12} className="mr-1" /> New here</span>
        <h1 className="h-display mt-3 text-4xl sm:text-5xl">Hey {user?.name?.split(' ')[0] || 'there'}, welcome in!</h1>
        <p className="mt-2 text-dark-600">Your shop link is <span className="font-bold text-ink">spillthebill.com/u/{user?.username}</span> — you can change your username later in settings.</p>
      </div>

      <div data-reveal><Steps step={step} /></div>

      {step === 1 && (
        <div data-reveal className="card-pop p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-bubble-soft"><MapPin size={22} /></span>
          <h2 className="mt-4 text-2xl font-extrabold">Where should parcels go?</h2>
          <p className="mt-2 text-sm text-dark-600">
            Add your address once. We use it as your <strong>delivery address</strong> for things you buy and as your <strong>pickup address</strong> for things you sell — so shipping prices are right from the start. You can add more addresses (each with its own phone number) any time.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" pop onClick={() => setAdding(true)}>Add my address</Button>
            <Button size="lg" variant="ghost" onClick={() => setStep(2)}>Skip for now</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          {first ? (
            <div data-reveal className="flex items-start gap-3 rounded-3xl bg-lime-soft p-4">
              <Check size={18} className="mt-1 flex-shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold">Address saved</p>
                <div className="mt-1"><AddressLines address={first} /></div>
              </div>
            </div>
          ) : (
            <div data-reveal className="rounded-3xl bg-sun-soft p-4 text-sm">
              No address yet — you will be asked for one at checkout. <button type="button" className="link" onClick={() => setAdding(true)}>Add it now</button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Link data-reveal to="/" className="card-pop group flex flex-col p-6 transition-transform hover:-translate-y-1">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-sky2-soft"><ShoppingBag size={22} /></span>
              <h3 className="mt-4 text-xl font-extrabold">Start shopping</h3>
              <p className="mt-1 flex-1 text-sm text-dark-600">Browse fresh drops, save favourites and negotiate prices.</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold">Explore <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
            </Link>
            <Link data-reveal to="/sell/setup" className="card-pop group flex flex-col bg-lime p-6 transition-transform hover:-translate-y-1">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white"><Store size={22} /></span>
              <h3 className="mt-4 text-xl font-extrabold">Set up selling</h3>
              <p className="mt-1 flex-1 text-sm text-ink/80">Takes 2 minutes: phone, pickup address, bank account and couriers.</p>
              <span className="mt-4 inline-flex items-center gap-1 text-sm font-bold">Let&apos;s go <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" /></span>
            </Link>
          </div>
        </div>
      )}

      <AddressFormModal
        isOpen={adding}
        onClose={() => setAdding(false)}
        defaults={{ isDefault: true, isDefaultPickup: true }}
        title="Your address"
        onSaved={() => setStep(2)}
      />
    </div>
  );
}
