import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Helmet } from 'react-helmet-async';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { AlertTriangle, Ban, Banknote, Camera, Check, Info, Package, ScanSearch, Tag, Truck } from 'lucide-react';
import { mediaApi, productApi, errorMessage } from '../../../shared/api';
import { useSellerIdentity } from '../../owner/useSellerIdentity';
import { useAppConfig, useCategories } from '../../../shared/hooks/useAppConfig';
import { Button, ErrorState, Field, Input, MoneyInput, Notice, PageHeader, Textarea, Toggle, FormPageSkeleton } from '../../../shared/ui';
import { formatRupiah, formatWeight, mediaUrl } from '../../../shared/lib/format';
import { MediaPicker } from '../components/MediaPicker';
import { CategoryPicker } from '../components/CategoryPicker';
import { CONDITION_HELP, PACKAGE_LABEL, findContactInfo, validateListing } from '../lib/listing';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { TERMS_VERSION } from '../../legal/meta';
import { salesFee, salesFeeLabel, feeSplit, FEE_NOTE } from '../../../shared/lib/fees';

const EMPTY = {
  name: '', description: '', categoryId: '', condition: '', brand: '', size: '',
  hasFlaws: null, flawNotes: '',
  price: '', stock: 1, negotiable: true, freeShipping: false,
  weightGrams: '', packageSize: 'SMALL', lengthCm: '', widthCm: '', heightCm: '',
};

const WEIGHT_HINTS = [['T-shirt', 200], ['Shirt / dress', 350], ['Jeans', 600], ['Jacket', 900], ['Sneakers', 1200]];
const DEFAULT_PRESETS = { SMALL: { lengthCm: 20, widthCm: 15, heightCm: 5 }, MEDIUM: { lengthCm: 30, widthCm: 20, heightCm: 10 }, LARGE: { lengthCm: 40, widthCm: 30, heightCm: 20 } };

function Section({ icon: Icon, title, subtitle, children, id }) {
  return (
    <section id={id} className="card p-5 sm:p-6">
      <h2 className="mb-1 flex items-center gap-2 text-xl font-extrabold">
        <Icon size={20} /> {title}
      </h2>
      {subtitle && <p className="mb-4 text-sm text-dark-500">{subtitle}</p>}
      <div className={clsx(!subtitle && 'mt-4', 'space-y-5')}>{children}</div>
    </section>
  );
}

function ContactWarning({ text }) {
  const kind = findContactInfo(text);
  if (!kind) return null;
  return (
    <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold text-amber-700">
      <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
      Remove the {kind}. Buyers and sellers talk through price negotiation only — listings with contact details are rejected.
    </p>
  );
}

function ListingForm({ id }) {
  const { owner, path } = useSellerIdentity();
  const editing = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { config } = useAppConfig();
  const { categories, isLoading: catsLoading } = useCategories();
  const { data: limits } = useQuery({ queryKey: ['media-limits'], queryFn: mediaApi.limits, staleTime: 10 * 60_000 });
  const existing = useQuery({ queryKey: ['product', id], queryFn: () => productApi.get(id), enabled: editing });

  const [form, setForm] = useState(EMPTY);
  const [photos, setPhotos] = useState([]);
  const [video, setVideo] = useState(null);
  const [defectPhotos, setDefectPhotos] = useState([]);
  const [attachedIds, setAttachedIds] = useState(() => new Set());
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const hydrated = useRef(false);

  // Edit mode: load the listing once.
  useEffect(() => {
    const p = existing.data;
    if (!p || hydrated.current) return;
    hydrated.current = true;
    setForm({
      name: p.name ?? '', description: p.description ?? '', categoryId: p.category?.id ?? '', condition: p.condition ?? '',
      brand: p.brand ?? '', size: p.size ?? '', hasFlaws: p.hasFlaws ?? null, flawNotes: p.flawNotes ?? '', price: p.price ?? '', stock: p.stock ?? 1, negotiable: !!p.negotiable, freeShipping: !!p.freeShipping,
      weightGrams: p.weightGrams ?? '', packageSize: p.packageSize ?? 'CUSTOM', lengthCm: p.lengthCm ?? '', widthCm: p.widthCm ?? '', heightCm: p.heightCm ?? '',
    });
    const media = p.media ?? [];
    setPhotos(media.filter((m) => m.type === 'IMAGE').map((m) => ({ key: m.id, id: m.id, url: m.url, posterUrl: m.posterUrl })));
    const v = media.find((m) => m.type === 'VIDEO');
    setVideo(v ? { key: v.id, id: v.id, status: v.status, url: v.url, posterUrl: v.posterUrl, error: v.error } : null);
    const defects = p.defectPhotos ?? [];
    setDefectPhotos(defects.map((m) => ({ key: m.id, id: m.id, url: m.url, posterUrl: m.posterUrl })));
    setAttachedIds(new Set([...media, ...defects].map((m) => m.id)));
  }, [existing.data]);

  // Warn before leaving with unsaved changes.
  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  const set = (key) => (value) => {
    setDirty(true);
    setForm((f) => ({ ...f, [key]: value }));
  };
  const setPhotosDirty = (u) => { setDirty(true); setPhotos(u); };
  const setVideoDirty = (u) => { setDirty(true); setVideo(u); };
  const setDefectPhotosDirty = (u) => { setDirty(true); setDefectPhotos(u); };

  const uploading = photos.some((p) => p.uploading) || defectPhotos.some((p) => p.uploading) || video?.status === 'UPLOADING';
  const presets = config?.packagePresets ?? DEFAULT_PRESETS;
  const conditions = config?.conditions ?? Object.keys(CONDITION_HELP).map((value) => ({ value, label: value.replace('_', ' ').toLowerCase() }));

  // Re-validate live after the first submit attempt.
  useEffect(() => {
    if (submitted) setErrors(validateListing(form, { photos, video, uploading, defectPhotos }));
  }, [form, photos, video, uploading, defectPhotos, submitted]);

  const price = Number.isInteger(form.price) ? form.price : 0;
  // Owner Signature sells with no platform fee.
  const split = feeSplit(owner ? { commissionPercent: 0 } : config);
  const commission = salesFee(price, split);
  const earnings = price - commission;

  const buildBody = () => {
    const body = {
      name: form.name.trim(),
      description: form.description.trim(),
      categoryId: form.categoryId,
      condition: form.condition,
      brand: form.brand.trim(),
      size: form.size.trim(),
      hasFlaws: form.hasFlaws,
      flawNotes: form.hasFlaws ? form.flawNotes.trim() : null,
      price: form.price,
      stock: Number(form.stock),
      negotiable: form.negotiable,
      freeShipping: form.freeShipping,
      weightGrams: Number(form.weightGrams),
      packageSize: form.packageSize,
      termsVersion: TERMS_VERSION,
      mediaIds: [...photos.filter((p) => p.id && !p.error).map((p) => p.id), ...(video?.id && video.status !== 'FAILED' ? [video.id] : [])],
      defectMediaIds: form.hasFlaws ? defectPhotos.filter((p) => p.id && !p.error).map((p) => p.id) : [],
    };
    if (form.packageSize === 'CUSTOM') Object.assign(body, { lengthCm: Number(form.lengthCm), widthCm: Number(form.widthCm), heightCm: Number(form.heightCm) });
    return body;
  };

  const save = useMutation({
    mutationFn: (body) => (editing ? productApi.update(id, body) : productApi.create(body)),
    onSuccess: (res) => {
      setDirty(false);
      qc.invalidateQueries({ queryKey: ['my-listings'] });
      qc.invalidateQueries({ queryKey: ['products'] });
      qc.invalidateQueries({ queryKey: ['product'] });
      toast.success(editing ? 'Changes saved' : 'Your item is live!');
      navigate(owner ? path('/sell') : `/p/${res.slug}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!acceptedTerms || save.isPending) return;
    setSubmitted(true);
    const next = validateListing(form, { photos, video, uploading, defectPhotos });
    setErrors(next);
    if (Object.keys(next).length) {
      toast.error(Object.values(next)[0]);
      const first = document.querySelector('[data-error="true"]');
      first?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    save.mutate(buildBody());
  };

  const cover = photos.find((p) => !p.error && (p.preview || p.url));
  const coverSrc = cover ? cover.preview || mediaUrl(cover.posterUrl || cover.url) : null;
  const listingAgreement = (
    <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} disabled={save.isPending}>
      I have the right to sell this item, have accurately described its condition and defects, and agree to the
    </TermsCheckbox>
  );

  if (editing && existing.isLoading) return <FormPageSkeleton sections={4} />;
  if (editing && existing.error) return <div className="page"><ErrorState error={existing.error} onRetry={existing.refetch} /></div>;
  if (editing && existing.data && !existing.data.viewer?.isOwner) return <div className="page"><ErrorState title="This is not your listing" error={{ message: 'You can only edit your own listings.' }} /></div>;
  if (editing && existing.data?.status === 'REMOVED') {
    return (
      <div className="page max-w-2xl">
        <PageHeader back={path('/sell')} title="Edit listing" />
        <Notice tone="red" icon={Ban} title="This listing was taken down by Spill the Bill">
          {existing.data.removedReason ? `Reason: ${existing.data.removedReason}. ` : ''}Taken-down listings cannot be edited. Contact support if you think this is a mistake.
        </Notice>
      </div>
    );
  }

  const err = (k) => errors[k];
  const mark = (k) => ({ 'data-error': errors[k] ? 'true' : undefined });

  return (
    <div className="page">
      <Helmet><title>{editing ? 'Edit listing' : 'List an item'} · Spill the Bill</title></Helmet>
      <PageHeader back title={editing ? 'Edit listing' : 'List an item'} subtitle={editing ? existing.data?.name : 'Good photos and an honest description sell faster.'} />

      <form onSubmit={submit} noValidate className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          <div {...mark('media')}>
            <Section icon={Camera} title="Photos & video" subtitle="Up to 8 photos. Show the front, back and labels. Defect close-ups go in the Defects section.">
              <MediaPicker
                photos={photos}
                setPhotos={setPhotosDirty}
                video={video}
                setVideo={setVideoDirty}
                attachedIds={attachedIds}
                videoAvailable={limits?.videoAvailable !== false}
                maxImages={limits?.maxImagesPerListing ?? 8}
                error={err('media')}
              />
            </Section>
          </div>

          <Section icon={Tag} title="Details">
            <div {...mark('name')}>
              <Field label="Title" error={err('name')} hint={`${form.name.trim().length}/80 · e.g. "Vintage Levi's 501 jeans, W30"`}>
                <Input value={form.name} onChange={(e) => set('name')(e.target.value)} maxLength={80} placeholder="What are you selling?" error={err('name')} />
              </Field>
              {!err('name') && <ContactWarning text={form.name} />}
            </div>
            <div {...mark('categoryId')}>
              <span className="label">Category</span>
              <CategoryPicker categories={categories} value={form.categoryId} onChange={set('categoryId')} loading={catsLoading} error={err('categoryId')} />
            </div>
            <div {...mark('condition')}>
              <span className="label">Condition</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {conditions.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => set('condition')(c.value)}
                    aria-pressed={form.condition === c.value}
                    className={clsx('rounded-2xl border-2 p-3 text-left transition-colors', form.condition === c.value ? 'border-ink bg-lime-soft' : 'border-dark-200 hover:border-ink')}
                  >
                    <span className="block text-sm font-extrabold">{c.label}</span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-dark-500">{CONDITION_HELP[c.value]}</span>
                  </button>
                ))}
              </div>
              {err('condition') && <p className="error-text">{err('condition')}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div {...mark('brand')}>
                <Field label="Brand" optional error={err('brand')}>
                  <Input value={form.brand} onChange={(e) => set('brand')(e.target.value)} maxLength={40} placeholder="e.g. Uniqlo, Zara, thrifted" />
                </Field>
              </div>
              <div {...mark('size')}>
                <Field label="Size" optional error={err('size')}>
                  <Input value={form.size} onChange={(e) => set('size')(e.target.value)} maxLength={20} placeholder="e.g. M, 38, W30 L32, One size" />
                </Field>
              </div>
            </div>
            <div {...mark('description')}>
              <Field label="Description" error={err('description')} hint={`${form.description.trim().length}/3000 · Measurements, fabric, fit, why you're selling.`}>
                <Textarea rows={6} value={form.description} onChange={(e) => set('description')(e.target.value)} maxLength={3000} placeholder="Pit to pit 52 cm, length 70 cm. Soft cotton, fits true to size. Tiny mark on the sleeve (see photo 4)." error={err('description')} />
              </Field>
              {!err('description') && <ContactWarning text={form.description} />}
            </div>
          </Section>

          <div {...mark('flaws')}>
            <Section
              icon={ScanSearch}
              title="Defects"
              subtitle="Preloved items can’t be returned for change of mind or fit. Buyers can only claim when the item doesn’t match your listing, so mention every defect and show it in a photo."
            >
              <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Does the item have defects?">
                {[
                  [false, 'No defects', 'I checked: no stains, holes, tears, missing parts or other damage.'],
                  [true, 'Has defects', 'Stains, fabric pilling (small fuzz balls), fading, scratches, missing buttons… anything a buyer should know.'],
                ].map(([value, label, help]) => {
                  const on = form.hasFlaws === value;
                  return (
                    <button
                      key={label}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set('hasFlaws')(value)}
                      className={clsx('flex items-start gap-3 rounded-2xl border-2 p-3 text-left transition-colors', on ? 'border-ink bg-lime-soft' : 'border-dark-200 hover:border-ink')}
                    >
                      <span className={clsx('mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2', on ? 'border-ink bg-ink text-white' : 'border-dark-300')}>
                        {on && <Check size={12} />}
                      </span>
                      <span>
                        <span className="block text-sm font-extrabold">{label}</span>
                        <span className="mt-0.5 block text-[11px] leading-snug text-dark-500">{help}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              {form.hasFlaws && (
                <Field label="What and where" hint={`${form.flawNotes.trim().length}/1000 · One defect per line is easiest to read.`}>
                  <Textarea
                    rows={4}
                    autoFocus={!editing}
                    value={form.flawNotes}
                    onChange={(e) => set('flawNotes')(e.target.value)}
                    maxLength={1000}
                    placeholder={'Small stain on the left sleeve (photo 3)\nSmall fuzz balls (pilling) under the arms\nSecond button replaced with a similar one'}
                    error={err('flaws')}
                  />
                </Field>
              )}
              {err('flaws') && <p className="error-text">{err('flaws')}</p>}
              {form.hasFlaws && (
                <div {...mark('defectPhotos')}>
                  <p className="label">Defect photos</p>
                  <p className="-mt-0.5 mb-2 text-xs text-dark-500">Close-ups of each defect, 1–{limits?.maxDefectPhotos ?? 4} photos. Buyers see them next to your notes.</p>
                  <MediaPicker
                    photos={defectPhotos}
                    setPhotos={setDefectPhotosDirty}
                    attachedIds={attachedIds}
                    videoAvailable={false}
                    maxImages={limits?.maxDefectPhotos ?? 4}
                    showCover={false}
                    photoLabel="Defect photo"
                    addLabel="Add defect photos"
                    hint="Get close and use good light so the defect is easy to see. JPG, PNG or WebP up to 10 MB."
                    error={err('defectPhotos')}
                  />
                </div>
              )}
              {form.hasFlaws === false && (
                <p className="flex items-start gap-1.5 text-xs text-dark-500">
                  <Info size={13} className="mt-0.5 flex-shrink-0" /> If the buyer finds a defect you didn’t mention, they can ask for a refund with an unboxing video or photos.
                </p>
              )}
            </Section>
          </div>

          <Section icon={Banknote} title="Price">
            <div className="grid gap-4 sm:grid-cols-2">
              <div {...mark('price')}>
                <Field label="Price" error={err('price')}>
                  <MoneyInput value={form.price} onChange={set('price')} placeholder="0" error={err('price')} />
                </Field>
              </div>
              <div {...mark('stock')}>
                <Field label="Quantity" error={err('stock')} hint="How many identical items you have (1–99).">
                  <Input type="number" min={1} max={99} value={form.stock} onChange={(e) => set('stock')(e.target.value === '' ? '' : Math.max(0, Math.min(99, Math.floor(Number(e.target.value)))))} error={err('stock')} />
                </Field>
              </div>
            </div>
            <Toggle
              checked={form.negotiable}
              onChange={set('negotiable')}
              label="Allow negotiation"
              description="Buyers can propose their own price, up to 70% off yours. You accept, decline or counter."
            />
          </Section>

          <Section icon={Truck} title="Shipping" subtitle="Used to calculate the shipping cost. Buyers pay shipping unless you make it free.">
            <div {...mark('weightGrams')}>
              <Field label="Weight (packed)" error={err('weightGrams')} hint={form.weightGrams ? `≈ ${formatWeight(Number(form.weightGrams) || 0)}` : 'Weigh it in its packaging if you can.'}>
                <div className="relative">
                  <Input type="number" min={1} max={50000} inputMode="numeric" value={form.weightGrams} onChange={(e) => set('weightGrams')(e.target.value === '' ? '' : Math.floor(Number(e.target.value)))} placeholder="e.g. 400" className="pr-12" error={err('weightGrams')} />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-dark-500">g</span>
                </div>
              </Field>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WEIGHT_HINTS.map(([label, g]) => (
                  <button key={label} type="button" onClick={() => set('weightGrams')(g)} className="rounded-full bg-dark-50 px-2.5 py-1 text-xs font-semibold text-dark-600 hover:bg-dark-100">
                    {label} ~{formatWeight(g)}
                  </button>
                ))}
              </div>
            </div>
            <div {...mark('dimensions')}>
              <span className="label">Package size</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[...Object.keys(presets), 'CUSTOM'].map((key) => {
                  const d = presets[key];
                  return (
                    <button key={key} type="button" onClick={() => set('packageSize')(key)} aria-pressed={form.packageSize === key} className={clsx('rounded-2xl border-2 p-3 text-left transition-colors', form.packageSize === key ? 'border-ink bg-lime-soft' : 'border-dark-200 hover:border-ink')}>
                      <span className="flex items-center gap-1.5 text-sm font-extrabold"><Package size={14} /> {PACKAGE_LABEL[key]?.name ?? 'Custom'}</span>
                      <span className="mt-0.5 block text-[11px] text-dark-500">{d ? `${d.lengthCm}×${d.widthCm}×${d.heightCm} cm` : 'Enter size'}</span>
                      {PACKAGE_LABEL[key] && <span className="block text-[11px] text-dark-400">{PACKAGE_LABEL[key].example}</span>}
                    </button>
                  );
                })}
              </div>
              {form.packageSize === 'CUSTOM' && (
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {[['lengthCm', 'Length'], ['widthCm', 'Width'], ['heightCm', 'Height']].map(([k, label]) => (
                    <Field key={k} label={`${label} (cm)`}>
                      <Input type="number" min={1} max={200} inputMode="numeric" value={form[k]} onChange={(e) => set(k)(e.target.value === '' ? '' : Math.floor(Number(e.target.value)))} />
                    </Field>
                  ))}
                </div>
              )}
              {err('dimensions') && <p className="error-text">{err('dimensions')}</p>}
              <p className="hint">Big, light parcels are charged by size (volume ÷ 6000), so pick the smallest box that fits.</p>
            </div>
            <Toggle
              checked={form.freeShipping}
              onChange={set('freeShipping')}
              label="Free shipping"
              description={owner ? 'Spill the Bill pays the courier. Free-shipping items stand out in search.' : "You pay the shipping cost — it's deducted from your earnings. Free-shipping items stand out in search."}
            />
          </Section>

          <div className="lg:hidden">
            <SummaryCard owner={owner} price={price} fee={{ percent: split.totalPercent, amount: commission }} earnings={earnings} freeShipping={form.freeShipping} coverSrc={coverSrc} name={form.name} />
            <div className="mt-4">{listingAgreement}</div>
            <Button type="submit" size="lg" pop className="mt-4 w-full" loading={save.isPending} disabled={uploading || !acceptedTerms}>
              {uploading ? 'Uploading…' : editing ? 'Save changes' : 'Publish listing'}
            </Button>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-24 space-y-4">
            <SummaryCard owner={owner} price={price} fee={{ percent: split.totalPercent, amount: commission }} earnings={earnings} freeShipping={form.freeShipping} coverSrc={coverSrc} name={form.name} />
            {listingAgreement}
            <Button type="submit" size="lg" pop className="w-full" loading={save.isPending} disabled={uploading || !acceptedTerms}>
              {uploading ? 'Uploading…' : editing ? 'Save changes' : 'Publish listing'}
            </Button>
            {Object.keys(errors).length > 0 && submitted && (
              <Notice tone="red" icon={AlertTriangle} title="Check the highlighted fields">
                <ul className="list-disc pl-4">
                  {Object.values(errors).slice(0, 4).map((m) => <li key={m}>{m}</li>)}
                </ul>
              </Notice>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}

function SummaryCard({ owner, price, fee, earnings, freeShipping, coverSrc, name }) {
  return (
    <div className="card-pop overflow-hidden">
      <div className="flex gap-3 border-b-2 border-dark-100 p-4">
        <div className="h-20 w-16 flex-shrink-0 overflow-hidden rounded-xl bg-dark-50">
          {coverSrc ? <img src={coverSrc} alt="" className="h-full w-full object-cover" /> : <Camera size={18} className="m-auto mt-7 text-dark-300" />}
        </div>
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-bold">{name.trim() || 'Your item'}</p>
          <p className="mt-1 font-display text-xl font-extrabold">{formatRupiah(price)}</p>
        </div>
      </div>
      <div className="space-y-2 p-4 text-sm">
        <div className="flex justify-between"><span className="text-dark-500">Item price</span><span className="font-semibold">{formatRupiah(price)}</span></div>
        {owner ? (
          <div className="flex justify-between gap-3"><span className="text-dark-500">Fees (Owner Signature)</span><span className="whitespace-nowrap font-semibold">Rp0</span></div>
        ) : (
          <div>
            <div className="flex justify-between gap-3"><span className="text-dark-500">{salesFeeLabel(fee.percent)}</span><span className="whitespace-nowrap font-semibold">− {formatRupiah(fee.amount)}</span></div>
            <p className="mt-0.5 text-xs text-dark-500">{FEE_NOTE}</p>
          </div>
        )}
        {freeShipping && <div className="flex justify-between"><span className="text-dark-500">Shipping cost (you pay)</span><span className="font-semibold">− depends on buyer</span></div>}
        <div className="flex items-center justify-between border-t-2 border-dark-100 pt-2">
          <span className="font-bold">{owner ? 'Spill the Bill receives' : 'You earn'}</span>
          <span className="font-display text-lg font-extrabold">{freeShipping ? '≈ ' : ''}{formatRupiah(earnings)}{freeShipping ? ' − shipping cost' : ''}</span>
        </div>
        <p className="flex gap-1.5 pt-1 text-xs text-dark-500">
          <Info size={13} className="mt-0.5 flex-shrink-0" />
          {owner
            ? `${freeShipping ? 'You pay the courier yourself. ' : 'Shipping is paid by the buyer. '}The full amount stays in the Midtrans balance (no wallet, no withdrawal).`
            : `${freeShipping ? 'The shipping cost is taken from this amount when the order completes.' : 'Shipping is paid by the buyer and passed on to you in full.'} You get the money when the buyer confirms the order.`}
        </p>
      </div>
    </div>
  );
}

export default function ListingFormPage() {
  const { id } = useParams();
  const { isSeller } = useSellerIdentity();
  const key = useMemo(() => id ?? 'new', [id]);
  if (!isSeller) return <Navigate to="/sell/setup" replace state={{ notice: 'Set up your seller profile before listing items.' }} />;
  return <ListingForm key={key} id={id} />;
}
