import { useCallback, useRef, useState } from 'react';
import { ConfirmModal } from '../../../shared/components/ConfirmModal';

/**
 * Promise-based confirmation modal (same API as shared useConfirm, but in a .jsx file).
 *   const { confirm, Dialog } = useConfirmDialog();
 *   if (await confirm({ title, message, confirmLabel, variant })) …
 *   return <>{Dialog}…</>
 */
export function useConfirmDialog() {
  const [state, setState] = useState({ open: false, opts: {} });
  const resolveRef = useRef(null);

  const confirm = useCallback((opts = {}) => new Promise((resolve) => {
    resolveRef.current = resolve;
    setState({ open: true, opts });
  }), []);

  const close = (result) => {
    setState((s) => ({ ...s, open: false }));
    resolveRef.current?.(result);
    resolveRef.current = null;
  };

  const Dialog = <ConfirmModal isOpen={state.open} onConfirm={() => close(true)} onCancel={() => close(false)} {...state.opts} />;
  return { confirm, Dialog };
}

export default useConfirmDialog;
