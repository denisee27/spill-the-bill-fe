import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { addressApi, errorMessage } from '../../../shared/api';
import { Button, EmptyState, ErrorState, Skeleton } from '../../../shared/ui';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';
import { AddressFormModal } from './AddressFormModal';

export function AddressLines({ address }) {
  return (
    <>
      <p className="font-bold">
        {address.recipientName} <span className="font-medium text-dark-500">· {address.phone}</span>
      </p>
      <p className="text-sm text-dark-600">{address.street}</p>
      <p className="text-sm text-dark-600">
        {address.city}, {address.province} {address.postalCode}
      </p>
    </>
  );
}

export function AddressBadges({ address }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      {address.isDefault && <span className="pill bg-lime-soft text-lime-900">Default delivery</span>}
      {address.isDefaultPickup && <span className="pill bg-lilac-soft text-violet-800">Default pickup</span>}
    </span>
  );
}

/** Full address management: add, edit, delete, choose default delivery and pickup. */
export function AddressBook() {
  const qc = useQueryClient();
  const { data: addresses = [], isLoading, error, refetch } = useQuery({ queryKey: ['addresses'], queryFn: addressApi.list });
  const [editing, setEditing] = useState(null); // address | 'new' | null
  const [deleting, setDeleting] = useState(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['addresses'] });
    qc.invalidateQueries({ queryKey: ['seller-status'] });
  };

  const setDefault = useMutation({
    mutationFn: ({ id, kind }) => addressApi.setDefault(id, kind),
    onSuccess: (_, { kind }) => {
      invalidate();
      toast.success(kind === 'pickup' ? 'Default pickup address updated' : 'Default delivery address updated');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const remove = useMutation({
    mutationFn: (id) => addressApi.remove(id),
    onSuccess: () => {
      invalidate();
      toast.success('Address deleted');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (isLoading) return <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div className="space-y-4">
      {addresses.length === 0 ? (
        <EmptyState icon={MapPin} title="No addresses yet" description="Add where you receive purchases and where you send your sales from." action={<Button onClick={() => setEditing('new')}><Plus size={16} /> Add address</Button>} />
      ) : (
        <>
          <ul className="space-y-3">
            {addresses.map((a) => (
              <li key={a.id} className="card p-4 sm:p-5">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="sticker bg-white">{a.label}</span>
                  <AddressBadges address={a} />
                </div>
                <AddressLines address={a} />
                <div className="mt-4 flex flex-wrap gap-2">
                  {!a.isDefault && (
                    <Button size="sm" variant="outline" loading={setDefault.isPending && setDefault.variables?.id === a.id && setDefault.variables?.kind === 'delivery'} onClick={() => setDefault.mutate({ id: a.id, kind: 'delivery' })}>
                      Use for delivery
                    </Button>
                  )}
                  {!a.isDefaultPickup && (
                    <Button size="sm" variant="outline" loading={setDefault.isPending && setDefault.variables?.id === a.id && setDefault.variables?.kind === 'pickup'} onClick={() => setDefault.mutate({ id: a.id, kind: 'pickup' })}>
                      Use for pickup
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => setEditing(a)}>
                    <Pencil size={14} /> Edit
                  </Button>
                  <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(a)}>
                    <Trash2 size={14} /> Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {addresses.length < 20 && (
            <Button variant="outline" onClick={() => setEditing('new')}>
              <Plus size={16} /> Add another address
            </Button>
          )}
        </>
      )}

      <AddressFormModal isOpen={!!editing} onClose={() => setEditing(null)} address={editing === 'new' ? null : editing} />
      <ConfirmModal
        isOpen={!!deleting}
        variant="danger"
        title="Delete this address?"
        message={deleting && (deleting.isDefault || deleting.isDefaultPickup) ? 'It is one of your defaults — another saved address will take its place.' : 'This cannot be undone.'}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          remove.mutate(deleting.id);
          setDeleting(null);
        }}
      />
    </div>
  );
}

export default AddressBook;
