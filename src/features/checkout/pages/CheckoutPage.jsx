import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { AlertTriangle, Check, MapPin, Plus, QrCode, ShieldCheck, Truck, Wallet } from 'lucide-react';
import { addressApi, checkoutApi, errorMessage } from '../../../shared/api';
import { Avatar, Button, Checkbox, EmptyState, ErrorState, Notice, PageHeader, Price, Skeleton, FormPageSkeleton } from '../../../shared/ui';
import { Modal } from '../../../shared/components/Modal';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { formatRupiah, formatWeight, mediaUrl, plural } from '../../../shared/lib/format';
import { AddressFormModal } from '../../account/components/AddressFormModal';
import { useCart } from '../../cart';
import { PendingCheckoutBanner } from '../components/PendingCheckoutBanner';
import { etdLabel } from '../lib';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { TERMS_VERSION } from '../../legal/meta';

const optionKey = (o) => `${o.code}|${o.service}`;

function AddressCard({ address, onChange }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-bubble-soft"><MapPin size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="label mb-0.5">Deliver to</p>
          <p className="font-bold">{address.recipientName} <span className="font-medium text-dark-500">· {address.phone}</span></p>
          <p className="mt-0.5 text-sm text-dark-600">{[address.street, address.city, address.province, address.postalCode].filter(Boolean).join(', ')}</p>
        </div>
        <Button variant="outline" size="sm" onClick={onChange}>Change</Button>
      </div>
    </section>
  );
}

function AddressPicker({ isOpen, onClose, addresses, selectedId, onSelect, onAdd }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Choose delivery address" size="md" sheet>
      <div className="space-y-2 pb-2">
        {addresses.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => { onSelect(a.id); onClose(); }}
            className={clsx('flex w-full items-start gap-3 rounded-2xl border-2 p-4 text-left transition-colors', a.id === selectedId ? 'border-ink bg-lime-soft' : 'border-dark-100 hover:border-dark-300')}
          >
            <span className={clsx('mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2', a.id === selectedId ? 'border-ink bg-ink text-white' : 'border-dark-300')}>
              {a.id === selectedId && <Check size={12} />}
            </span>
            <span className="min-w-0 text-sm">
              <span className="block font-bold">{a.label} {a.isDefault && <span className="pill ml-1 bg-dark-100 text-dark-600">Default</span>}</span>
              <span className="block">{a.recipientName} · {a.phone}</span>
              <span className="block text-dark-500">{[a.street, a.city, a.province].filter(Boolean).join(', ')}</span>
            </span>
          </button>
        ))}
        <Button variant="outline" className="w-full" onClick={onAdd}><Plus size={16} /> Add a new address</Button>
      </div>
    </Modal>
  );
}

function PackageCard({ pkg, index, total, choice, onChoose }) {
  const options = [...pkg.courierOptions].sort((a, b) => a.fee - b.fee || a.cost - b.cost);
  return (
    <section className="card p-4 sm:p-5" data-reveal>
      <header className="flex items-center gap-3">
        <Avatar user={pkg.seller} size={36} />
        <div className="min-w-0 flex-1">
          <p className="font-bold">@{pkg.seller.username}</p>
          <p className="text-xs text-dark-500">Parcel {index + 1} of {total} · ships from {pkg.shipFromCity} · {formatWeight(pkg.chargeableWeightGrams)}</p>
        </div>
        {pkg.freeShipping && <span className="sticker bg-lime">Free shipping</span>}
      </header>

      <ul className="mt-4 space-y-3">
        {pkg.items.map((i) => (
          <li key={i.productId} className="flex items-center gap-3">
            {i.image ? <img src={mediaUrl(i.image)} alt="" className="h-14 w-14 rounded-xl object-cover" /> : <div className="h-14 w-14 rounded-xl bg-dark-100" />}
            <div className="min-w-0 flex-1">
              <p className="line-clamp-1 text-sm font-semibold">{i.name}</p>
              <p className="text-xs text-dark-500">Qty {i.quantity}{i.offerId ? ' · your accepted price' : ''}</p>
            </div>
            <Price amount={i.unitPrice * i.quantity} strike={i.offerId ? i.listPrice * i.quantity : null} className="text-sm" />
          </li>
        ))}
      </ul>

      <div className="mt-4">
        <p className="label flex items-center gap-1.5"><Truck size={14} /> Courier</p>
        {pkg.shippingError && !options.length ? (
          <Notice tone="red" icon={AlertTriangle}>{pkg.shippingError}</Notice>
        ) : (
          <div className="space-y-2" role="radiogroup" aria-label={`Courier for @${pkg.seller.username}`}>
            {options.map((o) => {
              const selected = choice === optionKey(o);
              return (
                <button
                  key={optionKey(o)}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onChoose(optionKey(o))}
                  className={clsx('flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors', selected ? 'border-ink bg-lime-soft' : 'border-dark-100 hover:border-dark-300')}
                >
                  <span className={clsx('flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2', selected ? 'border-ink bg-ink text-white' : 'border-dark-300')}>
                    {selected && <Check size={12} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold">{o.name} {o.service}</span>
                    <span className="block text-xs text-dark-500">{[o.description, etdLabel(o.etd) && `arrives in ${etdLabel(o.etd)}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className="text-right">
                    {pkg.freeShipping ? (
                      <>
                        <span className="block text-sm font-bold">Rp0</span>
                        <span className="block text-[11px] text-dark-500">Seller pays</span>
                      </>
                    ) : (
                      <span className="text-sm font-bold">{formatRupiah(o.fee)}</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

export default function CheckoutPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const buyId = params.get('buy');
  const sellerFilter = params.get('seller');
  const pickedParam = params.get('items'); // comma-separated productIds ticked in the bag

  const cart = useCart();
  const addresses = useQuery({ queryKey: ['addresses'], queryFn: addressApi.list });
  const [addressId, setAddressId] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [choices, setChoices] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [acceptedCheckout, setAcceptedCheckout] = useState(null);

  // Items: "Buy now" (one listing), or the available bag items — only the ticked ones when
  // the bag sent ?items=, otherwise everything (optionally one seller via ?seller=).
  const items = useMemo(() => {
    if (buyId) return [{ productId: buyId, quantity: 1 }];
    const picked = pickedParam ? new Set(pickedParam.split(',').filter(Boolean)) : null;
    const groups = (cart.data?.sellers ?? []).filter((g) => !sellerFilter || g.seller.id === sellerFilter);
    return groups.flatMap((g) =>
      g.items
        .filter((i) => !i.unavailableReason && (!picked || picked.has(i.productId)))
        .map((i) => ({ productId: i.productId, quantity: i.quantity })),
    );
  }, [buyId, sellerFilter, pickedParam, cart.data]);
  const itemsKey = items.map((i) => `${i.productId}:${i.quantity}`).sort().join(',');

  useEffect(() => {
    if (addressId || !addresses.data?.length) return;
    setAddressId((addresses.data.find((a) => a.isDefault) ?? addresses.data[0]).id);
  }, [addresses.data, addressId]);
  const address = addresses.data?.find((a) => a.id === addressId);

  const quote = useQuery({
    queryKey: ['checkout-quote', addressId, itemsKey],
    queryFn: () => checkoutApi.quote({ addressId, items }),
    enabled: !!addressId && items.length > 0,
    staleTime: 60_000,
    retry: false,
  });

  // Default each parcel to its cheapest courier; keep the buyer's choice when it is still offered.
  useEffect(() => {
    if (!quote.data) return;
    setChoices((prev) => {
      const next = {};
      for (const pkg of quote.data.packages) {
        const opts = [...pkg.courierOptions].sort((a, b) => a.fee - b.fee || a.cost - b.cost);
        const kept = opts.find((o) => optionKey(o) === prev[pkg.seller.id]);
        if (kept || opts[0]) next[pkg.seller.id] = optionKey(kept ?? opts[0]);
      }
      return next;
    });
  }, [quote.data]);

  const packages = quote.data?.packages ?? [];
  const chosen = packages.map((pkg) => ({ pkg, option: pkg.courierOptions.find((o) => optionKey(o) === choices[pkg.seller.id]) }));
  const shippingTotal = chosen.reduce((s, c) => s + (c.option?.fee ?? 0), 0);
  const itemsTotal = quote.data?.itemsTotal ?? 0;
  const grandTotal = itemsTotal + shippingTotal;
  const available = quote.data?.balance?.total ?? 0;
  const [useBalance, setUseBalance] = useState(true);
  const balanceApplied = useBalance ? Math.min(available, grandTotal) : 0;
  const amountDue = grandTotal - balanceApplied;
  const paidByBalance = grandTotal > 0 && amountDue === 0;
  const blocked = !packages.length || chosen.some((c) => !c.option);
  const expiryMinutes = quote.data?.paymentExpiryMinutes ?? 30;
  const checkoutDetails = JSON.stringify([addressId, items, choices, grandTotal, balanceApplied]);
  const acceptedTerms = acceptedCheckout === checkoutDetails;

  const create = useMutation({
    mutationFn: () =>
      checkoutApi.create({
        addressId,
        items,
        termsVersion: TERMS_VERSION,
        useBalance: balanceApplied > 0,
        packages: chosen.map(({ pkg, option }) => ({ sellerId: pkg.seller.id, courierCode: option.code, courierService: option.service, shippingFee: option.fee })),
      }),
    onSuccess: (checkout) => {
      qc.invalidateQueries({ queryKey: ['checkout-pending'] });
      qc.invalidateQueries({ queryKey: ['cart'] });
      qc.invalidateQueries({ queryKey: ['product'] });
      qc.invalidateQueries({ queryKey: ['wallet'] });
      if (checkout.status === 'PAID') {
        toast.success('Paid with your balance. The seller has been told to ship.');
        navigate(`/checkout/${checkout.id}`, { replace: true });
        return;
      }
      navigate(`/checkout/${checkout.id}?pay=1`, { replace: true });
    },
    onError: (err) => {
      setConfirmOpen(false);
      toast.error(errorMessage(err));
      if (err?.response?.status === 409 || err?.response?.status === 400) {
        qc.invalidateQueries({ queryKey: ['checkout-quote'] });
        qc.invalidateQueries({ queryKey: ['cart'] });
      }
    },
  });

  const loading = addresses.isLoading || (!buyId && cart.isLoading);
  if (loading) return <FormPageSkeleton sections={2} aside />;

  const header = <PageHeader title="Checkout" back={buyId ? -1 : '/cart'} subtitle={packages.length ? `${plural(packages.length, 'parcel')} · one payment` : null} />;

  if (!items.length) {
    return (
      <div className="page">
        <Helmet><title>Checkout · Spill the Bill</title></Helmet>
        {header}
        <EmptyState title="Nothing to check out" description={pickedParam ? 'The items you picked are no longer in your bag or can’t be bought right now.' : 'Your bag has no items that can be bought right now.'} action={<Button to="/cart">Back to bag</Button>} />
      </div>
    );
  }

  if (!addresses.data?.length) {
    return (
      <div className="page">
        <Helmet><title>Checkout · Spill the Bill</title></Helmet>
        {header}
        <EmptyState icon={MapPin} title="Where should we send it?" description="Add a delivery address to see shipping prices." action={<Button onClick={() => setAddOpen(true)} pop><Plus size={16} /> Add address</Button>} />
        <AddressFormModal isOpen={addOpen} onClose={() => setAddOpen(false)} defaults={{ isDefault: true }} onSaved={(a) => setAddressId(a?.id ?? null)} />
      </div>
    );
  }

  return (
    <div className="page">
      <Helmet><title>Checkout · Spill the Bill</title></Helmet>
      {header}
      <PendingCheckoutBanner />

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          {address && <AddressCard address={address} onChange={() => setPickerOpen(true)} />}

          {quote.isLoading ? (
            <div className="space-y-4"><Skeleton className="h-64" /><Skeleton className="h-40" /></div>
          ) : quote.error ? (
            <ErrorState title="We couldn’t price this order" error={quote.error} onRetry={quote.refetch} />
          ) : (
            packages.map((pkg, i) => (
              <PackageCard key={pkg.seller.id} pkg={pkg} index={i} total={packages.length} choice={choices[pkg.seller.id]} onChoose={(k) => setChoices((c) => ({ ...c, [pkg.seller.id]: k }))} />
            ))
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card-pop p-5">
            <h2 className="font-display text-xl font-extrabold">Order summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-dark-500">Items</dt><dd className="font-semibold">{formatRupiah(itemsTotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-dark-500">Shipping ({plural(packages.length, 'parcel')})</dt><dd className="font-semibold">{formatRupiah(shippingTotal)}</dd></div>
              <div className="flex justify-between border-t-2 border-dark-100 pt-2 text-base"><dt className="font-bold">Total</dt><dd><Price amount={grandTotal} className="text-xl" /></dd></div>
              {balanceApplied > 0 && (
                <>
                  <div className="flex justify-between text-emerald-700"><dt>Paid with balance</dt><dd className="font-semibold">−{formatRupiah(balanceApplied)}</dd></div>
                  <div className="flex justify-between text-base"><dt className="font-bold">{paidByBalance ? 'Left to pay' : 'Pay with QRIS'}</dt><dd className="font-display text-lg font-extrabold">{formatRupiah(amountDue)}</dd></div>
                </>
              )}
            </dl>
            {available > 0 && (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-dark-100 p-3 hover:border-ink">
                <Checkbox checked={useBalance} onChange={setUseBalance} label="Use my balance" />
                <span className="min-w-0 text-sm">
                  <span className="flex items-center gap-1.5 font-bold"><Wallet size={15} /> Use my balance</span>
                  <span className="block text-xs text-dark-500">{formatRupiah(available)} available. Refund money is used first, then earnings.</span>
                </span>
              </label>
            )}
            <Button size="lg" pop className="mt-5 w-full" disabled={blocked || quote.isFetching || !!quote.error} onClick={() => { setAcceptedCheckout(null); setConfirmOpen(true); }}>
              {paidByBalance ? <><Wallet size={18} /> Pay with balance</> : <><QrCode size={18} /> Pay {balanceApplied > 0 ? `${formatRupiah(amountDue)} ` : ''}with QRIS</>}
            </Button>
            <ul className="mt-4 space-y-2 text-xs text-dark-600">
              <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 flex-shrink-0 text-emerald-600" /> The seller gets paid when the order completes, either after you confirm receipt or at the automatic completion deadline.</li>
              <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 flex-shrink-0 text-emerald-600" /> Items are reserved for {expiryMinutes} minutes while you pay.</li>
              <li className="flex gap-2"><ShieldCheck size={14} className="mt-0.5 flex-shrink-0 text-emerald-600" /> Sellers must ship within 3 days, or you get a full refund.</li>
            </ul>
            <p className="mt-3 text-[11px] text-dark-500"><Link to="/cart" className="underline">Back to bag</Link></p>
          </div>
        </aside>
      </div>

      <AddressPicker isOpen={pickerOpen} onClose={() => setPickerOpen(false)} addresses={addresses.data ?? []} selectedId={addressId} onSelect={setAddressId} onAdd={() => { setPickerOpen(false); setAddOpen(true); }} />
      <AddressFormModal isOpen={addOpen} onClose={() => setAddOpen(false)} onSaved={(a) => a?.id && setAddressId(a.id)} />
      <ConfirmModal
        isOpen={confirmOpen}
        variant="primary"
        title={paidByBalance ? `Pay ${formatRupiah(grandTotal)} from your balance?` : `Pay ${formatRupiah(amountDue)}?`}
        message={
          <span>
            {paidByBalance
              ? 'The order is paid right away from your balance. No QRIS needed.'
              : `We’ll reserve ${plural(items.reduce((s, i) => s + i.quantity, 0), 'item')} for ${expiryMinutes} minutes and open the QRIS payment window.${balanceApplied > 0 ? ` ${formatRupiah(balanceApplied)} comes from your balance and goes back to it if you don’t pay.` : ''}`}
            {packages.length > 1 ? ` This creates ${packages.length} orders, one per seller.` : ''}
          </span>
        }
        confirmation={<TermsCheckbox checked={acceptedTerms} onChange={(checked) => setAcceptedCheckout(checked ? checkoutDetails : null)} disabled={create.isPending}>
          I have checked the items, delivery details and total, and agree to the
        </TermsCheckbox>}
        confirmDisabled={!acceptedTerms || blocked || quote.isFetching || !!quote.error || create.isPending}
        confirmLabel={create.isPending ? 'Placing order…' : paidByBalance ? 'Place order' : 'Place order & pay'}
        onCancel={() => !create.isPending && setConfirmOpen(false)}
        onConfirm={() => acceptedTerms && !blocked && !quote.isFetching && !quote.error && !create.isPending && create.mutate()}
      />
    </div>
  );
}
