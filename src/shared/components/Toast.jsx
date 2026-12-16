import toast, { Toaster, resolveValue } from 'react-hot-toast';
import { AlertTriangle, Bell, Check, Frown, Info, Megaphone, PartyPopper, ThumbsUp, X, XCircle } from 'lucide-react';
import clsx from 'clsx';
import { Spinner } from '../ui';

// Pop-style toasts that match the app (ink border, hard shadow, candy colours).
// Call sites stay the same: toast.success('…'), toast.error('…'), toast('…'), toast.loading('…').
const LOOK = {
  success: { bg: 'bg-lime', titles: ['Yay!', 'Nice!', 'Slay!', 'Done!'], icons: [Check, ThumbsUp, PartyPopper] },
  error: { bg: 'bg-bubble', titles: ['Oops!', 'Uh-oh!', 'Yikes!', 'Hmm…'], icons: [AlertTriangle, XCircle, Frown] },
  loading: { bg: 'bg-white', titles: ['Hold up…'], icons: [] },
  blank: { bg: 'bg-sky2', titles: ['Heads up'], icons: [Bell, Info, Megaphone] },
};

// Same toast → same title/icon on every re-render.
const pick = (list, id) => list[[...String(id)].reduce((sum, c) => sum + c.charCodeAt(0), 0) % list.length];

function PopToast({ t }) {
  const look = LOOK[t.type] ?? LOOK.blank;
  const Icon = look.icons.length ? pick(look.icons, t.id) : null;
  const isError = t.type === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      className={clsx(
        'group pointer-events-auto relative flex w-[min(92vw,380px)] items-start gap-3 overflow-hidden rounded-2xl border-2 border-ink p-3 pr-10 text-ink shadow-pop',
        look.bg,
        'will-change-[transform,opacity]',
        t.visible ? 'animate-toast-in-y sm:animate-toast-in' : 'animate-toast-out-y sm:animate-toast-out'
      )}
    >
      <span className="grid h-10 w-10 flex-shrink-0 -rotate-6 animate-toast-icon place-items-center rounded-full border-2 border-ink bg-white">
        {t.type === 'loading' ? <Spinner size={18} /> : t.icon ?? (Icon && <Icon size={19} strokeWidth={2.5} />)}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="font-display text-sm font-extrabold uppercase tracking-wide">{pick(look.titles, t.id)}</p>
        <p className="mt-0.5 text-sm font-medium leading-snug">{resolveValue(t.message, t)}</p>
      </div>
      <button
        type="button"
        onClick={() => toast.dismiss(t.id)}
        aria-label="Dismiss"
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full transition-colors hover:bg-ink/10"
      >
        <X size={16} />
      </button>
      {t.type !== 'loading' && Number.isFinite(t.duration) && (
        // Time left; pauses while hovered (react-hot-toast pauses its timer on hover too).
        <span
          aria-hidden
          className="absolute bottom-0 left-0 h-1 w-full origin-left bg-ink/70 animate-toast-bar group-hover:[animation-play-state:paused]"
          style={{ animationDuration: `${t.duration}ms` }}
        />
      )}
    </div>
  );
}

/** Global toast container. Place once at the app root. */
export function ToastContainer() {
  return (
    <Toaster
      position="top-right"
      gutter={10}
      containerClassName="pop-toaster"
      containerStyle={{ top: 76, right: 16, left: 16 }} // below the navbar, so its icons stay clickable
      // removeDelay: keep a dismissed toast mounted just long enough for its exit animation.
      toastOptions={{ duration: 3500, removeDelay: 400, success: { duration: 3500 }, error: { duration: 5000 } }}
    >
      {(t) => <PopToast t={t} />}
    </Toaster>
  );
}

export default ToastContainer;
