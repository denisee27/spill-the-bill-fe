import { useEffect } from 'react';
import { usePresence } from '../hooks/usePresence';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import clsx from 'clsx';

/**
 * Reusable modal wrapper with backdrop and close button.
 */
export function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = 'md',
  showClose = true,
  sheet = false,
}) {
  // Lock body scroll when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'Escape' && isOpen) onClose?.();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  // Stays mounted briefly after closing so the dialog animates out instead of vanishing.
  const { mounted, closing } = usePresence(isOpen);
  if (!mounted) return null;

  const sizes = {
    sm: 'max-w-md',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  };

  return createPortal(
    <div className={clsx(
      'fixed inset-0 z-50 flex justify-center',
      closing && 'pointer-events-none',
      // Sheet: docked to the bottom edge on phones, centred like a normal dialog from sm up.
      sheet ? 'items-end p-0 sm:items-center sm:p-4' : 'items-center p-4',
    )}>
      {/* Backdrop */}
      <div
        className={clsx('absolute inset-0 bg-black/50 backdrop-blur-sm', closing ? 'animate-fade-out' : 'animate-fade-in')}
        onClick={closing ? undefined : onClose}
      />
      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        className={clsx(
          'relative w-full bg-white shadow-2xl z-10 max-h-[90vh] flex flex-col',
          closing ? 'animate-modal-out pointer-events-none' : 'animate-modal-in',
          sheet ? 'rounded-t-3xl sm:rounded-3xl border-2 border-ink' : 'rounded-3xl border-2 border-ink',
          sizes[size]
        )}
      >
        {/* Header */}
        {(title || showClose) && (
          <div className="flex items-center justify-between px-6 py-4 border-b-2 border-dark-100">
            {title && (
              <h2 id="modal-title" className="font-display text-xl font-extrabold text-ink">{title}</h2>
            )}
            {showClose && (
              <button
                onClick={onClose}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg text-dark-400 hover:text-dark-700 hover:bg-dark-100 transition-colors ml-auto"
              >
                <X size={18} />
              </button>
            )}
          </div>
        )}
        {/* Content */}
        <div className="overflow-y-auto flex-1 px-6 py-4">{children}</div>
      </div>
    </div>,
    document.body
  );
}

export default Modal;
