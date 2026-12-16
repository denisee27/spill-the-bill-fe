import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, FolderTree, ChevronDown, ChevronRight, EyeOff } from 'lucide-react';
import { adminApi, errorMessage } from '../../../shared/api';
import { PageHeader, ErrorState, EmptyState, Button, Field, Input, Textarea, Toggle, ListPageSkeleton } from '../../../shared/ui';
import { Modal } from '../../../shared/components/Modal';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';

function CategoryForm({ state, onClose }) {
  const qc = useQueryClient();
  const editing = state?.category;
  const parent = state?.parent;
  const [form, setForm] = useState({ name: '', description: '', sortOrder: 0, isActive: true });

  useEffect(() => {
    if (!state) return;
    setForm({
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      sortOrder: editing?.sortOrder ?? 0,
      isActive: editing?.isActive ?? true,
    });
  }, [state, editing]);

  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        sortOrder: Number(form.sortOrder) || 0,
        isActive: form.isActive,
      };
      return editing ? adminApi.updateCategory(editing.id, body) : adminApi.createCategory({ ...body, parentId: parent?.id ?? null });
    },
    onSuccess: () => {
      toast.success(editing ? 'Category updated' : 'Category created');
      qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      qc.invalidateQueries({ queryKey: ['categories'] });
      onClose();
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const nameError = form.name.trim().length < 2 ? 'At least 2 characters.' : form.name.trim().length > 50 ? 'Up to 50 characters.' : null;
  const sortError = Number(form.sortOrder) < 0 || Number(form.sortOrder) > 999 || !Number.isInteger(Number(form.sortOrder)) ? 'Whole number 0–999.' : null;
  const title = editing ? `Edit “${editing.name}”` : parent ? `New subcategory in ${parent.name}` : 'New top-level category';

  return (
    <Modal isOpen={!!state} onClose={onClose} title={title} size="md">
      <form noValidate className="space-y-4 pb-2" onSubmit={(e) => { e.preventDefault(); if (!nameError && !sortError) save.mutate(); }}>
        <Field label="Name" error={form.name ? nameError : null} hint={editing ? 'The URL slug stays the same when you rename.' : undefined}>
          <Input autoFocus value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={50} />
        </Field>
        <Field label="Description" optional>
          <Textarea rows={2} maxLength={200} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
        </Field>
        <Field label="Sort order" error={sortError} hint="Lower numbers show first.">
          <Input type="number" min={0} max={999} value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} className="max-w-[140px]" />
        </Field>
        <Toggle checked={form.isActive} onChange={(v) => setForm((f) => ({ ...f, isActive: v }))} label="Visible" description="Hidden categories cannot be chosen for new listings and disappear from browse filters." />
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={!!nameError || !!sortError} loading={save.isPending}>{editing ? 'Save' : 'Create'}</Button>
        </div>
      </form>
    </Modal>
  );
}

function Row({ c, isChild, onEdit, onDelete, onToggle, onAddChild, expanded, onExpand }) {
  return (
    <div className={clsx('flex items-center gap-3 px-4 py-3', isChild && 'pl-12', !c.isActive && 'opacity-60')}>
      {!isChild ? (
        <button type="button" aria-label={expanded ? 'Collapse' : 'Expand'} onClick={onExpand} className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-dark-100">
          {expanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        </button>
      ) : null}
      <div className="min-w-0 flex-1">
        <p className={clsx('truncate', isChild ? 'text-sm font-semibold' : 'font-bold')}>
          {c.name}
          {!c.isActive && <span className="pill ml-2 bg-dark-100 text-dark-600"><EyeOff size={11} /> Hidden</span>}
        </p>
        <p className="truncate text-xs text-dark-500">/{c.slug} · {c.listingCount} active {c.listingCount === 1 ? 'listing' : 'listings'}{!isChild && ` · ${c.children.length} subcategories`} · order {c.sortOrder}</p>
      </div>
      <div className="flex flex-shrink-0 items-center gap-1">
        {!isChild && (
          <Button variant="ghost" size="sm" onClick={onAddChild} className="hidden sm:inline-flex"><Plus size={14} /> Sub</Button>
        )}
        <button type="button" onClick={onToggle} className="hidden rounded-full px-2.5 py-1 text-xs font-semibold hover:bg-dark-100 sm:inline-flex">{c.isActive ? 'Hide' : 'Show'}</button>
        <button type="button" aria-label={`Edit ${c.name}`} onClick={onEdit} className="inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-dark-100"><Pencil size={15} /></button>
        <button type="button" aria-label={`Delete ${c.name}`} onClick={onDelete} className="inline-flex h-8 w-8 items-center justify-center rounded-full text-red-600 hover:bg-red-50"><Trash2 size={15} /></button>
      </div>
    </div>
  );
}

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const { data: tree = [], isLoading, error, refetch } = useQuery({ queryKey: ['admin', 'categories'], queryFn: adminApi.categories });
  const [formState, setFormState] = useState(null); // { category?, parent? }
  const [deleting, setDeleting] = useState(null);
  const [collapsed, setCollapsed] = useState({});

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
    qc.invalidateQueries({ queryKey: ['categories'] });
  };
  const toggle = useMutation({
    mutationFn: (c) => adminApi.updateCategory(c.id, { isActive: !c.isActive }),
    onSuccess: (_, c) => { toast.success(c.isActive ? `“${c.name}” hidden` : `“${c.name}” visible`); invalidate(); },
    onError: (err) => toast.error(errorMessage(err)),
  });
  const remove = useMutation({
    mutationFn: (c) => adminApi.deleteCategory(c.id),
    onSuccess: () => { toast.success('Category deleted'); invalidate(); setDeleting(null); },
    onError: (err) => { toast.error(errorMessage(err)); setDeleting(null); },
  });

  if (isLoading) return <ListPageSkeleton admin rows={6} />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div>
      <Helmet><title>Categories · Admin · Spill the Bill</title></Helmet>
      <PageHeader
        title="Categories"
        subtitle="Two levels. Listings use a subcategory (or a top-level category without subcategories)."
        actions={<Button onClick={() => setFormState({})}><Plus size={16} /> New category</Button>}
      />
      {!tree.length ? (
        <EmptyState icon={FolderTree} title="No categories yet" description="Create the top-level categories first, then add subcategories." action={<Button onClick={() => setFormState({})}>New category</Button>} />
      ) : (
        <div className="space-y-3">
          {tree.map((top) => {
            const expanded = !collapsed[top.id];
            return (
              <div key={top.id} className="card divide-y divide-dark-100 overflow-hidden">
                <Row
                  c={top}
                  expanded={expanded}
                  onExpand={() => setCollapsed((s) => ({ ...s, [top.id]: expanded }))}
                  onEdit={() => setFormState({ category: top })}
                  onDelete={() => setDeleting(top)}
                  onToggle={() => toggle.mutate(top)}
                  onAddChild={() => setFormState({ parent: top })}
                />
                {expanded && top.children.map((child) => (
                  <Row key={child.id} c={child} isChild onEdit={() => setFormState({ category: child })} onDelete={() => setDeleting(child)} onToggle={() => toggle.mutate(child)} />
                ))}
                {expanded && (
                  <button type="button" onClick={() => setFormState({ parent: top })} className="flex w-full items-center gap-2 py-2.5 pl-12 text-left text-sm font-semibold text-dark-500 hover:bg-dark-50 hover:text-ink">
                    <Plus size={14} /> Add subcategory
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CategoryForm state={formState} onClose={() => setFormState(null)} />
      <ConfirmModal
        isOpen={!!deleting}
        variant="danger"
        title={`Delete “${deleting?.name}”?`}
        message={deleting && (deleting.children?.length || deleting.listingCount)
          ? 'This category still has subcategories or listings, so it cannot be deleted. Hide it instead.'
          : 'This cannot be undone. Categories that were ever used by a listing cannot be deleted — hide them instead.'}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting)}
      />
    </div>
  );
}
