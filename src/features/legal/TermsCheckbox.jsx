import { useId } from 'react';
import { Link } from 'react-router-dom';
import { PRIVACY_PATH, TERMS_PATH } from './meta';

export function TermsCheckbox({ checked, onChange, disabled, children }) {
  const id = useId();
  const linkId = `${id}-terms`;
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-dark-200 bg-white p-3 text-left text-sm text-ink">
      <input
        id={id}
        type="checkbox"
        aria-describedby={linkId}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-ink"
      />
      <span>
        <label htmlFor={id} className="cursor-pointer">{children}</label>{' '}
        <span id={linkId}>
          <Link className="font-bold underline underline-offset-2" to={TERMS_PATH} target="_blank" rel="noopener">Terms &amp; Conditions</Link>
          {' '}and{' '}
          <Link className="font-bold underline underline-offset-2" to={PRIVACY_PATH} target="_blank" rel="noopener">Privacy Policy</Link>
        </span>
      </span>
    </div>
  );
}
