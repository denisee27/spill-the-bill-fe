import { useId, useState } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';

/**
 * Password re-check for sensitive actions (withdrawals, bank details, password).
 * Asked even when the session started from an e-mailed login link.
 */
export function PasswordConfirmField({ value, onChange, error, label = 'Your password', hint = 'We ask for it before any money or bank change.', autoFocus }) {
  const id = useId();
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-dark-600">
        <Lock size={12} aria-hidden /> {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? 'text' : 'password'}
          autoComplete="current-password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoFocus={autoFocus}
          aria-invalid={!!error}
          aria-describedby={`${id}-hint`}
          className={`w-full rounded-2xl border-2 bg-white px-4 py-3 pr-11 text-sm focus:outline-none ${error ? 'border-red-500' : 'border-dark-200 focus:border-ink'}`}
        />
        <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-400 hover:text-ink">
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      <p id={`${id}-hint`} className={`text-xs ${error ? 'text-red-600' : 'text-dark-500'}`}>{error || hint}</p>
    </div>
  );
}

export default PasswordConfirmField;
