// Small shared UI kit. Styling lives in index.css component classes (.btn, .input, .card, .pill…)
// so every page looks the same. Import from 'src/shared/ui'.
import { createContext, forwardRef, useContext, useEffect, useId, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import clsx from 'clsx';
import { ArrowLeft, Check, Loader2, Minus, PackageSearch, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { formatRupiah, mediaUrl, timeLeft, parseRupiah } from '../lib/format';
import { TONE_CLASS } from '../lib/status';
import { errorMessage } from '../api';

// ── Buttons ──────────────────────────────────────────────────────────────────

/**
 * <Button variant="primary|brand|lime|outline|ghost|danger" size="sm|md|lg" loading pop to="/x">
 * Renders a <Link> when `to` is given.
 */
// Literal class names on purpose: Tailwind only emits component classes it can find
// verbatim in source, so `btn-${size}` would be purged from the production CSS.
const BTN_SIZE = { sm: 'btn-sm', md: 'btn-md', lg: 'btn-lg' };
const BTN_VARIANT = {
  primary: 'btn-primary',
  brand: 'btn-brand',
  lime: 'btn-lime',
  outline: 'btn-outline',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
};

export const Button = forwardRef(function Button(
  { variant = 'primary', size = 'md', loading = false, pop = false, to, className, children, disabled, type = 'button', ...props },
  ref
) {
  const cls = clsx('btn', BTN_SIZE[size] || BTN_SIZE.md, BTN_VARIANT[variant] || BTN_VARIANT.primary, pop && 'btn-pop', className);
  const content = (
    <>
      {loading && <Loader2 size={size === 'sm' ? 14 : 16} className="animate-spin" />}
      {children}
    </>
  );
  if (to) {
    return (
      <Link ref={ref} to={to} className={clsx(cls, (disabled || loading) && 'pointer-events-none opacity-50')} {...props}>
        {content}
      </Link>
    );
  }
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} {...props}>
      {content}
    </button>
  );
});

export function IconButton({ label, className, children, ...props }) {
  return (
    <button type="button" aria-label={label} title={label} className={clsx('inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-dark-100 transition-colors', className)} {...props}>
      {children}
    </button>
  );
}

// ── Form fields ──────────────────────────────────────────────────────────────

// Field gives its control an id, so the label, hint and error are announced with it.
const FieldContext = createContext(null);
const useFieldProps = (props, error) => {
  const field = useContext(FieldContext);
  if (!field) return {};
  return {
    id: props.id ?? field.id,
    'aria-describedby': props['aria-describedby'] ?? field.describedBy,
    'aria-invalid': props['aria-invalid'] ?? (error || field.invalid ? true : undefined),
  };
};

export function Field({ label, error, hint, htmlFor, children, className, optional }) {
  const auto = useId();
  const id = htmlFor ?? auto;
  const noteId = `${id}-note`;
  const note = error || hint;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="label">
          {label} {optional && <span className="font-medium normal-case tracking-normal text-dark-400">(optional)</span>}
        </label>
      )}
      <FieldContext.Provider value={{ id, describedBy: note ? noteId : undefined, invalid: !!error }}>{children}</FieldContext.Provider>
      {error ? <p id={noteId} className="error-text">{error}</p> : hint ? <p id={noteId} className="hint">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, error, ...props }, ref) {
  const a11y = useFieldProps(props, error);
  return <input ref={ref} className={clsx('input', error && 'input-error', className)} {...props} {...a11y} />;
});

export const Textarea = forwardRef(function Textarea({ className, error, rows = 4, ...props }, ref) {
  const a11y = useFieldProps(props, error);
  return <textarea ref={ref} rows={rows} className={clsx('input resize-y', error && 'input-error', className)} {...props} {...a11y} />;
});

export const Select = forwardRef(function Select({ className, error, children, ...props }, ref) {
  const a11y = useFieldProps(props, error);
  return (
    <select ref={ref} className={clsx('input appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10', error && 'input-error', className)}
      style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 24 24' stroke='%230b0b0f' stroke-width='2.5'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")" }}
      {...props} {...a11y}>
      {children}
    </select>
  );
});

/**
 * Rupiah amount input. `value` is a number (or ''), `onChange(number|'')`.
 * Shows "150.000" while typing; the "Rp" prefix is drawn inside the field.
 */
export const MoneyInput = forwardRef(function MoneyInput({ value, onChange, className, error, ...props }, ref) {
  const a11y = useFieldProps(props, error);
  const shown = value === '' || value == null || Number.isNaN(value) ? '' : Number(value).toLocaleString('id-ID');
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-dark-500">Rp</span>
      <input
        ref={ref}
        inputMode="numeric"
        autoComplete="off"
        className={clsx('input pl-11 font-semibold', error && 'input-error', className)}
        value={shown}
        onChange={(e) => {
          const n = parseRupiah(e.target.value);
          onChange?.(Number.isNaN(n) ? '' : n);
        }}
        {...props}
        {...a11y}
      />
    </div>
  );
});

export function Toggle({ checked, onChange, label, description, disabled }) {
  return (
    <label className={clsx('flex items-start gap-3', disabled ? 'opacity-50' : 'cursor-pointer')}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={clsx('relative mt-0.5 h-6 w-11 flex-shrink-0 rounded-full border-2 border-ink transition-colors', checked ? 'bg-lime' : 'bg-white')}
      >
        <span className={clsx('absolute top-0.5 h-4 w-4 rounded-full bg-ink transition-all', checked ? 'left-[22px]' : 'left-0.5')} />
      </button>
      {(label || description) && (
        <span>
          {label && <span className="block text-sm font-semibold">{label}</span>}
          {description && <span className="block text-xs text-dark-500">{description}</span>}
        </span>
      )}
    </label>
  );
}

/**
 * Pop-style checkbox. `checked` may be true | false | 'mixed' (some children selected).
 * Renders a real role="checkbox" button so it works with keyboard and screen readers.
 */
export function Checkbox({ checked, onChange, label, disabled, className, size = 22 }) {
  const on = checked === true;
  const mixed = checked === 'mixed';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={mixed ? 'mixed' : on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!on)}
      style={{ width: size, height: size }}
      className={clsx(
        'inline-flex flex-shrink-0 items-center justify-center rounded-lg border-2 transition-all',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2',
        on || mixed ? 'border-ink bg-lime text-ink shadow-pop-sm' : 'border-dark-300 bg-white hover:border-ink',
        disabled && 'cursor-not-allowed border-dark-200 bg-dark-100 shadow-none hover:border-dark-200',
        className,
      )}
    >
      {on && <Check size={size - 8} strokeWidth={3.5} />}
      {mixed && <Minus size={size - 8} strokeWidth={3.5} />}
    </button>
  );
}

// ── Display ──────────────────────────────────────────────────────────────────

export function Price({ amount, strike, className }) {
  return (
    <span className={clsx('font-display font-extrabold tracking-tight', className)}>
      {formatRupiah(amount)}
      {strike != null && strike > amount && <s className="ml-2 text-[0.7em] font-semibold text-dark-400">{formatRupiah(strike)}</s>}
    </span>
  );
}

const AVATAR_BG = ['bg-lime', 'bg-lilac', 'bg-bubble', 'bg-sky2', 'bg-sun'];
export function Avatar({ user, size = 40, className }) {
  const name = user?.name || user?.username || '?';
  const src = mediaUrl(user?.avatarUrl);
  const bg = AVATAR_BG[(name.charCodeAt(0) + name.length) % AVATAR_BG.length];
  return src ? (
    <img src={src} alt="" width={size} height={size} className={clsx('rounded-full object-cover border-2 border-ink flex-shrink-0', className)} style={{ width: size, height: size }} />
  ) : (
    <span className={clsx('inline-flex items-center justify-center rounded-full border-2 border-ink font-display font-extrabold text-ink flex-shrink-0', bg, className)} style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/** <StatusPill map={ORDER_STATUS} status="PAID" short /> */
export function StatusPill({ map, status, short, className }) {
  const s = map?.[status] ?? { label: status, tone: 'gray' };
  return <span className={clsx('pill', TONE_CLASS[s.tone] ?? TONE_CLASS.gray, className)}>{short && s.short ? s.short : s.label}</span>;
}

/** Live "2d 4h left". Re-renders every 30s. */
export function Countdown({ to, prefix = '', suffix = ' left', expired = 'Time is up', className }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const left = timeLeft(to, now);
  return <span className={className}>{left ? `${prefix}${left}${suffix}` : expired}</span>;
}

/** tabs: [{ value, label, count? }] */
export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={clsx('flex gap-2 overflow-x-auto scrollbar-hide pb-1', className)} role="tablist">
      {tabs.map((t) => (
        <button key={t.value} role="tab" aria-selected={value === t.value} type="button" onClick={() => onChange(t.value)} className={clsx('chip flex-shrink-0', value === t.value && 'chip-active')}>
          {t.label}
          {t.count > 0 && <span className={clsx('rounded-full px-1.5 text-[11px] font-bold', value === t.value ? 'bg-white text-ink' : 'bg-brand-600 text-white')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ title, subtitle, back, actions, className }) {
  const navigate = useNavigate();
  return (
    <div className={clsx('mb-6 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="flex items-start gap-2">
        {back && (
          <button type="button" aria-label="Back" onClick={() => (typeof back === 'string' ? navigate(back) : navigate(-1))} className="mt-1 -ml-2 inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-dark-100">
            <ArrowLeft size={20} />
          </button>
        )}
        <div>
          <h1 className="h-display text-3xl sm:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-dark-500">{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={clsx('animate-spin text-dark-400', className)} aria-label="Loading" />;
}

export function PageSpinner() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Spinner size={32} />
    </div>
  );
}

/** Placeholder block with a soft shimmer. Page-level layouts live in ./skeletons. */
export function Skeleton({ className }) {
  return <div aria-hidden className={clsx('skeleton rounded-2xl', className)} />;
}

export function EmptyState({ icon: Icon = PackageSearch, title = 'Nothing here yet', description, action, className }) {
  return (
    <div className={clsx('flex flex-col items-center justify-center rounded-3xl border-2 border-dashed border-dark-200 px-6 py-14 text-center', className)}>
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-lime-soft">
        <Icon size={26} />
      </div>
      <h3 className="font-display text-lg font-extrabold">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-dark-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, title = 'Could not load this' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border-2 border-red-100 bg-red-50/40 px-6 py-12 text-center">
      <h3 className="font-display text-lg font-extrabold">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-dark-500">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>
          <RefreshCw size={14} /> Try again
        </Button>
      )}
    </div>
  );
}

/** rows: [[label, value], …] — falsy rows are skipped. */
export function KeyValue({ rows, className }) {
  return (
    <dl className={clsx('divide-y divide-dark-100 text-sm', className)}>
      {rows.filter(Boolean).map(([k, v, strong]) => (
        <div key={k} className="flex items-start justify-between gap-4 py-2">
          <dt className="text-dark-500">{k}</dt>
          <dd className={clsx('text-right', strong ? 'font-bold text-ink' : 'font-medium')}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Pagination({ page, totalPages, onChange }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <div className="mt-8 flex items-center justify-center gap-3">
      <button type="button" className="chip" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft size={16} /> Prev
      </button>
      <span className="text-sm font-semibold text-dark-500">
        {page} / {totalPages}
      </span>
      <button type="button" className="chip" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight size={16} />
      </button>
    </div>
  );
}

export function Notice({ tone = 'amber', icon: Icon, title, children, className }) {
  const tones = { amber: 'bg-sun-soft border-sun', lime: 'bg-lime-soft border-lime', red: 'bg-red-50 border-red-200', sky: 'bg-sky2-soft border-sky2', lilac: 'bg-lilac-soft border-lilac', gray: 'bg-dark-50 border-dark-200' };
  return (
    <div className={clsx('flex gap-3 rounded-2xl border-2 p-4 text-sm', tones[tone], className)}>
      {Icon && <Icon size={18} className="mt-0.5 flex-shrink-0" />}
      <div className="min-w-0">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={clsx(title && 'mt-0.5', 'text-dark-700')}>{children}</div>}
      </div>
    </div>
  );
}

export * from './skeletons';
