import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import clsx from 'clsx';
import { AlertTriangle, Check, CheckCircle2, Video } from 'lucide-react';
import { Modal } from '../../../shared/components/Modal';
import { caseApi, errorMessage, orderApi } from '../../../shared/api';
import { Button, Field, Notice, Spinner, Textarea } from '../../../shared/ui';
import { AttachmentPicker } from './AttachmentPicker';
import { TermsCheckbox } from '../../legal/TermsCheckbox';
import { SUPPORT_EMAIL, TERMS_VERSION } from '../../legal/meta';
import { DefectPhotos } from '../../discover/components/DefectPhotos';

const COPY = {
  CANCEL: {
    title: 'Ask to cancel',
    intro: 'The seller already accepted this order, so they need to agree. Please don’t worry — they can’t ship while your request is open.',
    steps: ['The seller has 24 hours to approve or decline.', 'Approved → full refund to your refund balance.', 'Declined or no answer → Spill the Bill reviews it and decides.'],
    submit: 'Send cancellation request',
  },
  RETURN: {
    title: 'Request a refund',
    intro: 'Tell us if your parcel is missing or the item differs from the listing. Examples include a wrong item, undisclosed damage, missing parts or a suspected fake.',
    steps: [
      'The seller has 2 days to refund you or reply with their side.',
      'If the seller disagrees or doesn’t reply, Spill the Bill reviews the listing and evidence from both sides.',
      'Approved claims may receive a full or partial refund to your refund balance.',
    ],
    submit: 'Send claim',
  },
};

/** Opens a cancellation (after acceptance) or refund claim, then goes to the case page. */
export function OpenCaseModal({ isOpen, onClose, order, type }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const copy = COPY[type] ?? COPY.RETURN;
  const { data: reasons, isLoading } = useQuery({ queryKey: ['case-reasons'], queryFn: caseApi.reasons, staleTime: Infinity, enabled: isOpen });
  const [reason, setReason] = useState('');
  const [description, setDescription] = useState('');
  const [evidence, setEvidence] = useState([]);
  const [errors, setErrors] = useState({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  useEffect(() => {
    if (isOpen) { setReason(''); setDescription(''); setEvidence([]); setErrors({}); setAcceptedTerms(false); }
  }, [isOpen, type]);

  const list = Object.entries((type === 'CANCEL' ? reasons?.cancel : reasons?.return) ?? {});
  const needsEvidence = type === 'RETURN' && !!reason && reason !== 'NOT_RECEIVED';
  const promised = type === 'RETURN' ? (order?.items ?? []) : [];

  const open = useMutation({
    mutationFn: () => orderApi.openCase(order.id, { type, reason, description: description.trim(), evidence: evidence.map((e) => e.url), termsVersion: TERMS_VERSION }),
    onSuccess: (c) => {
      qc.invalidateQueries({ queryKey: ['order', order.id] });
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['cases'] });
      toast.success('Request sent. We’ll keep you posted.');
      onClose();
      if (c?.id) navigate(`/cases/${c.id}`);
    },
    onError: (err) => toast.error(errorMessage(err)),
  });

  const submit = (e) => {
    e.preventDefault();
    if (!acceptedTerms || open.isPending) return;
    const next = {};
    if (!reason) next.reason = 'Choose a reason.';
    if (description.trim().length < 10) next.description = 'Describe what happened in at least 10 characters.';
    if (needsEvidence && !evidence.length) next.evidence = 'Add an unboxing video or photos of the issue.';
    setErrors(next);
    if (!Object.keys(next).length) open.mutate();
  };

  return (
    <Modal isOpen={isOpen} onClose={open.isPending ? undefined : onClose} title={copy.title} size="lg" sheet>
      <form noValidate onSubmit={submit} className="space-y-5 pb-2">
        <p className="text-sm text-dark-600">{copy.intro}</p>

        {promised.length > 0 && (
          <div className="rounded-2xl border-2 border-dark-100 p-4">
            <p className="label">What the seller listed when you bought it</p>
            <ul className="space-y-2 text-sm">
              {promised.map((i) => (
                <li key={i.id}>
                  <p className="font-semibold">{i.name}</p>
                  {i.hasFlaws ? (
                    <p className="mt-0.5 flex gap-1.5 whitespace-pre-line text-amber-800"><AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />{i.flawNotes}</p>
                  ) : null}
                  {i.hasFlaws ? (
                    <DefectPhotos photos={i.defectPhotos} name={i.name} size={64} className="mt-1.5" />
                  ) : i.hasFlaws === false ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-dark-600"><CheckCircle2 size={14} className="text-emerald-600" />No defects listed</p>
                  ) : (
                    <p className="mt-0.5 text-dark-500">The seller didn’t add defect notes. The photos and description count.</p>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-dark-500">Defects listed here can’t be claimed.</p>
          </div>
        )}

        <Field label="Reason" error={errors.reason}>
          {isLoading ? (
            <Spinner />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
              {list.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={reason === key}
                  onClick={() => { setReason(key); setErrors((x) => ({ ...x, reason: undefined, evidence: undefined })); }}
                  className={clsx('flex items-center gap-2 rounded-2xl border-2 px-3 py-2.5 text-left text-sm font-semibold transition-colors', reason === key ? 'border-ink bg-lime-soft' : 'border-dark-100 hover:border-dark-300')}
                >
                  <span className={clsx('flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full border-2', reason === key ? 'border-ink bg-ink text-white' : 'border-dark-300')}>
                    {reason === key && <Check size={10} />}
                  </span>
                  {label}
                </button>
              ))}
            </div>
          )}
        </Field>

        <Field label="What happened?" error={errors.description} hint="Be specific. Contact details (phone, social media) are hidden automatically.">
          <Textarea rows={4} maxLength={2000} value={description} onChange={(e) => { setDescription(e.target.value); setErrors((x) => ({ ...x, description: undefined })); }} placeholder={type === 'CANCEL' ? 'e.g. I entered the wrong address and need to cancel.' : 'e.g. The jacket has a large stain on the back that wasn’t in the photos.'} />
        </Field>

        {type === 'RETURN' && (
          <Field
            label="Evidence"
            optional={!needsEvidence}
            error={errors.evidence}
          >
            {needsEvidence && (
              <Notice tone="amber" icon={Video} className="mb-3">
                Add an unboxing video showing the sealed parcel and label, or photos of the issue. If you cannot upload evidence here, <a className="font-bold underline" href={`mailto:${SUPPORT_EMAIL}`}>email support</a> with your order code.
              </Notice>
            )}
            <AttachmentPicker purpose="case" value={evidence} onChange={(v) => { setEvidence(v); setErrors((x) => ({ ...x, evidence: undefined })); }} max={6} label="Add file" />
          </Field>
        )}

        <div className="rounded-2xl bg-dark-50 p-4">
          <p className="label">What happens next</p>
          <ol className="list-decimal space-y-1 pl-4 text-sm text-dark-700">
            {copy.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
        </div>

        <TermsCheckbox checked={acceptedTerms} onChange={setAcceptedTerms} disabled={open.isPending}>
          I confirm that the information I’m providing is accurate and have read the claims rules in the
        </TermsCheckbox>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={open.isPending}>Not now</Button>
          <Button type="submit" loading={open.isPending} disabled={!acceptedTerms}>{copy.submit}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default OpenCaseModal;
