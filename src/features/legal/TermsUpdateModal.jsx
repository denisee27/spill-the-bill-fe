import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CheckCircle2, LogOut, ScrollText } from 'lucide-react';
import { Modal } from '../../shared/components/Modal';
import { Button } from '../../shared/ui';
import { accountApi, errorMessage } from '../../shared/api';
import { useAuth } from '../auth/hooks/useAuth';
import { PRIVACY_PATH, TERMS_CHANGES, TERMS_PATH, TERMS_VERSION } from './meta';
import { TermsCheckbox } from './TermsCheckbox';

/**
 * Existing users accept updated Terms & Privacy Policy on their next visit.
 * It cannot be dismissed: accept, read the documents first, or log out.
 */
export function TermsUpdateModal() {
  const { user, isAdmin, setUser, logout } = useAuth();
  const { pathname } = useLocation();
  const [checked, setChecked] = useState(false);

  const accept = useMutation({
    mutationFn: () => accountApi.acceptTerms(TERMS_VERSION),
    onSuccess: ({ termsVersion }) => {
      setUser((u) => ({ ...u, termsVersion }));
      toast.success('Thanks! You’re all set.');
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const outdated = !!user && !isAdmin && 'termsVersion' in user && user.termsVersion !== TERMS_VERSION;
  // Let people read the documents before accepting.
  if (!outdated || pathname === TERMS_PATH || pathname === PRIVACY_PATH) return null;

  return (
    <Modal isOpen onClose={() => {}} showClose={false} title="We updated our terms" size="md">
      <div className="space-y-4 px-6 pb-6 pt-4">
        <p className="flex items-start gap-2 text-sm text-dark-700">
          <ScrollText size={18} className="mt-0.5 flex-shrink-0" aria-hidden />
          Please review the new Terms &amp; Conditions and our new Privacy Policy to keep using Spill the Bill. The main changes:
        </p>
        <ul className="space-y-2 rounded-2xl bg-dark-50 p-4 text-sm">
          {TERMS_CHANGES.map((c) => (
            <li key={c} className="flex gap-2"><CheckCircle2 size={16} className="mt-0.5 flex-shrink-0 text-emerald-600" aria-hidden />{c}</li>
          ))}
        </ul>
        <p className="text-xs text-dark-500">
          Read the full <Link to={TERMS_PATH} className="font-bold underline">Terms</Link> and <Link to={PRIVACY_PATH} className="font-bold underline">Privacy Policy</Link> (version {TERMS_VERSION}).
        </p>
        <TermsCheckbox checked={checked} onChange={setChecked} disabled={accept.isPending}>I have read and agree to the updated</TermsCheckbox>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => logout()} disabled={accept.isPending}><LogOut size={16} /> Log out</Button>
          <Button disabled={!checked} loading={accept.isPending} onClick={() => accept.mutate()}>Accept and continue</Button>
        </div>
      </div>
    </Modal>
  );
}

export default TermsUpdateModal;
