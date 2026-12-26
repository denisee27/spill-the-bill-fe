import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { AlertCircle, Clock, Minus, Plus, ShoppingBag, Trash2, Truck } from 'lucide-react';
import { useCart, useCartMutations, useCartSelection } from '../../cart';
import { Avatar, Button, Checkbox, EmptyState, ErrorState, PageHeader, Price, ListPageSkeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { formatRupiah, mediaUrl, plural } from '../../../shared/lib/format';
import { useReveal } from '../../../shared/hooks/useReveal';
import { PendingCheckoutBanner } from '../components/PendingCheckoutBanner';
import { CONDITION_LABEL } from '../lib';

function QuantityStepper({ item, onChange, busy }) {
  if (item.stock <= 1 && item.quantity <= 1) return <span className="text-xs font-semibold text-dark-500">1 item · one of a kind</span>;
  return (
    <div className="inline-flex items-center rounded-full border-2 border-dark-200">
      <button type="button" aria-label="Decrease quantity" disabled={busy || item.quantity <= 1} onClick={() => onChange(item.quantity - 1)} className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30">
        <Minus size={14} />
      </button>
      <span className="w-7 text-center text-sm font-bold" aria-live="polite">{item.quantity}</span>
      <button type="button" aria-label="Increase quantity" disabled={busy || item.quantity >= item.stock} onClick={() => onChange(item.quantity + 1)} className="flex h-8 w-8 items-center justify-center rounded-full disabled:opacity-30">
        <Plus size={14} />
      </button>
    </div>
  );
}

function CartItem({ item, selected, onSelect, onRemove, onQuantity, busy }) {
  const unavailable = !!item.unavailableReason;
  // Held by the viewer's own unpaid order: not "unavailable", just waiting for their payment.
  const paying = !!item.pendingCheckoutId;
  return (
    <li className="flex items-start gap-3 py-4" data-reveal>
      <div className="flex h-24 items-center">
        <Checkbox
          checked={!unavailable && selected}
          disabled={unavailable}
          onChange={onSelect}
          label={paying ? `${item.name} is in your unpaid order` : unavailable ? `${item.name} can't be checked out` : `Select ${item.name} for checkout`}
        />
      </div>
      <Link to={`/p/${item.slug}`} className="flex-shrink-0">
        {item.image ? (
          <img src={mediaUrl(item.image)} alt="" className={`h-24 w-24 rounded-2xl border-2 border-dark-100 object-cover ${unavailable && !paying ? 'opacity-50 grayscale' : ''}`} />
        ) : (
          <div className="h-24 w-24 rounded-2xl bg-dark-100" />
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link to={`/p/${item.slug}`} className="line-clamp-2 text-sm font-semibold hover:underline">{item.name}</Link>
          <button type="button" aria-label={`Remove ${item.name}`} onClick={onRemove} className="-mr-1 -mt-1 inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full text-dark-400 hover:bg-red-50 hover:text-red-600">
            <Trash2 size={16} />
          </button>
        </div>
        <p className="mt-0.5 text-xs text-dark-500">{[item.size && `Size ${item.size}`, CONDITION_LABEL[item.condition]].filter(Boolean).join(' · ')}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Price amount={item.unitPrice} strike={item.dealOfferId ? item.listPrice : null} className="text-base" />
          {item.dealOfferId && <span className="pill bg-lime-soft text-lime-900">Your accepted price</span>}
          {item.freeShipping && <span className="pill bg-sky2-soft text-sky-800">Free shipping</span>}
        </div>
        {paying ? (
          <p className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-dark-700">
            <Clock size={14} /> Waiting for your payment
            <Link to={`/checkout/${item.pendingCheckoutId}`} className="btn btn-sm btn-primary">Pay now</Link>
          </p>
        ) : unavailable ? (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600"><AlertCircle size={14} /> {item.unavailableReason}</p>
        ) : (
          <div className="mt-2"><QuantityStepper item={item} busy={busy} onChange={onQuantity} /></div>
        )}
      </div>
    </li>
  );
}

/** true when every item is selected, false when none, 'mixed' in between. */
function triState(items, isSelected) {
  const n = items.filter((i) => isSelected(i.productId)).length;
  if (!items.length || n === 0) return false;
  return n === items.length ? true : 'mixed';
}

const sellerOf = (sellers, item) => sellers.find((g) => g.items.includes(item))?.seller.id;

export default function CartPage() {
  const navigate = useNavigate();
  const { data: cart, isLoading, error, refetch } = useCart();
  const { update, remove } = useCartMutations();
  const selection = useCartSelection(cart);
  const [toRemove, setToRemove] = useState(null);
  const ref = useReveal([cart?.sellers?.length]);

  if (isLoading) return <ListPageSkeleton rows={3} aside />;
  if (error) return <div className="page"><ErrorState error={error} onRetry={refetch} /></div>;

  const sellers = cart?.sellers ?? [];
  const { selectableItems, selectedItems, selectedCount, selectedSubtotal, isSelected, toggle, setMany } = selection;
  const busy = update.isPending || remove.isPending;
  const allState = triState(selectableItems, isSelected);
  const selectedSellers = new Set(selectedItems.map((i) => sellerOf(sellers, i)));

  const checkout = () => {
    const ids = selectedItems.map((i) => i.productId);
    navigate(ids.length === selectableItems.length ? '/checkout' : `/checkout?items=${ids.join(',')}`);
  };

  return (
    <div className="page" ref={ref}>
      <Helmet><title>Your bag · Spill the Bill</title></Helmet>
      <PageHeader title="Your bag" subtitle={sellers.length ? `${plural(cart.itemCount, 'item')} from ${plural(sellers.length, 'seller')}` : null} />
      <PendingCheckoutBanner />

      {!sellers.length ? (
        <EmptyState icon={ShoppingBag} title="Your bag is empty" description="Find something you love — every item is one of a kind, so don’t wait too long." action={<Button to="/browse" pop>Start browsing</Button>} />
      ) : (
        <div className="grid gap-6 pb-20 lg:grid-cols-[1fr_340px] lg:pb-0">
          <div className="space-y-5">
            <div className="card flex items-center gap-3 px-4 py-3 sm:px-5" data-reveal>
              <Checkbox
                checked={allState}
                disabled={!selectableItems.length}
                onChange={(on) => setMany(selectableItems.map((i) => i.productId), on)}
                label="Select all items"
              />
              <span className="flex-1 text-sm font-semibold">
                Select all <span className="font-medium text-dark-500">({selectableItems.length})</span>
              </span>
              {selectedItems.length > 0 && selectedItems.length < selectableItems.length && (
                <span className="text-xs font-semibold text-dark-500">{plural(selectedItems.length, 'item')} picked</span>
              )}
            </div>

            {sellers.map((group) => {
              const groupAvailable = group.items.filter((i) => !i.unavailableReason);
              const groupState = triState(groupAvailable, isSelected);
              const groupSelected = groupAvailable.filter((i) => isSelected(i.productId));
              const groupSubtotal = groupSelected.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
              return (
                <section key={group.seller.id} className="card p-4 sm:p-5" data-reveal>
                  <header className="flex items-center gap-3 border-b-2 border-dark-100 pb-3">
                    <Checkbox
                      checked={groupState}
                      disabled={!groupAvailable.length}
                      onChange={(on) => setMany(groupAvailable.map((i) => i.productId), on)}
                      label={`Select all items from @${group.seller.username}`}
                    />
                    <Avatar user={group.seller} size={36} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/u/${group.seller.username}`} className="font-bold hover:underline">@{group.seller.username}</Link>
                      <p className="text-xs text-dark-500">Ships separately</p>
                    </div>
                    {group.allFreeShipping && <span className="sticker bg-lime"><Truck size={12} className="mr-1" /> Free shipping</span>}
                  </header>
                  <ul className="divide-y-2 divide-dark-100">
                    {group.items.map((item) => (
                      <CartItem
                        key={item.id}
                        item={item}
                        busy={busy}
                        selected={isSelected(item.productId)}
                        onSelect={() => toggle(item.productId)}
                        onRemove={() => setToRemove(item)}
                        onQuantity={(quantity) => update.mutate({ itemId: item.id, quantity })}
                      />
                    ))}
                  </ul>
                  {groupAvailable.length > 0 && (
                    <footer className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-dark-100 pt-3 text-sm">
                      <span className="text-dark-500">
                        {groupSelected.length ? `${groupSelected.length} of ${plural(groupAvailable.length, 'item')} selected` : 'Nothing selected from this seller'}
                      </span>
                      <span>
                        <strong>{formatRupiah(groupSubtotal)}</strong>
                        <span className="text-dark-500"> + shipping</span>
                      </span>
                    </footer>
                  )}
                </section>
              );
            })}
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card-pop p-5">
              <h2 className="font-display text-xl font-extrabold">Summary</h2>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-dark-500">Selected items ({selectedCount})</dt><dd className="font-semibold">{formatRupiah(selectedSubtotal)}</dd></div>
                <div className="flex justify-between"><dt className="text-dark-500">Shipping</dt><dd className="text-dark-500">{selectedSellers.size > 1 ? `${selectedSellers.size} parcels · at checkout` : 'At checkout'}</dd></div>
              </dl>
              <Button size="lg" pop className="mt-5 w-full" disabled={!selectedItems.length} onClick={checkout}>
                {selectedItems.length ? `Check out (${selectedCount})` : 'Select items to check out'}
              </Button>
              <p className="mt-3 text-xs text-dark-500">
                {selectedItems.length < selectableItems.length && selectedItems.length > 0
                  ? 'Items you didn’t select stay in your bag for later. '
                  : ''}
                One QRIS payment for all selected sellers. Each seller ships their own parcel, and your money is held safely until you confirm you got your items.
              </p>
            </div>
          </aside>
        </div>
      )}

      {/* Phones/tablets: the summary sits below the list, so keep the checkout action in reach while ticking items. */}
      {sellers.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-30 border-t-2 border-ink bg-white px-4 py-3 sm:bottom-0 sm:pb-[calc(0.75rem+env(safe-area-inset-bottom))] lg:hidden no-print">
          <div className="mx-auto flex max-w-3xl items-center gap-3">
            <Checkbox
              checked={allState}
              disabled={!selectableItems.length}
              onChange={(on) => setMany(selectableItems.map((i) => i.productId), on)}
              label="Select all items"
            />
            <div className="min-w-0 flex-1 leading-tight">
              <p className="text-[11px] font-semibold text-dark-500">{selectedCount ? `${plural(selectedCount, 'item')} selected` : 'Select all'}</p>
              <p className="truncate font-display text-lg font-extrabold">{formatRupiah(selectedSubtotal)}</p>
            </div>
            <Button pop disabled={!selectedItems.length} onClick={checkout}>
              Check out{selectedCount ? ` (${selectedCount})` : ''}
            </Button>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!toRemove}
        variant="danger"
        title="Remove from bag?"
        message={toRemove ? `“${toRemove.name}” will be removed. Someone else might buy it.` : ''}
        confirmLabel="Remove"
        onCancel={() => setToRemove(null)}
        onConfirm={() => { remove.mutate(toRemove.id); setToRemove(null); }}
      />
    </div>
  );
}
