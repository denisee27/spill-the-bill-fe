import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';
import { CONDITION_LABEL } from '../../discover/constants';
import { DefectPhotos } from '../../discover/components/DefectPhotos';

/**
 * What the listing promised when the buyer paid (condition + listed defects), snapshotted
 * on the order. This is the yardstick for "not as described": defects listed here can't be claimed.
 */
export function PromisedListing({ items = [], className = '' }) {
  if (!items.length) return null;
  return (
    <div className={`rounded-3xl border-2 border-dark-100 bg-white p-4 ${className}`}>
      <p className="label">Listing at the time of purchase</p>
      <ul className="space-y-3 text-sm">
        {items.map((i) => (
          <li key={i.id}>
            <p className="font-semibold">
              {i.name}
              {i.condition && <span className="pill ml-2 bg-dark-100 text-dark-600">{CONDITION_LABEL[i.condition] ?? i.condition}</span>}
            </p>
            {i.hasFlaws ? (
              <p className="mt-1 flex gap-1.5 whitespace-pre-line text-amber-800">
                <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" />
                <span><strong>Defects listed by the seller:</strong> {i.flawNotes}</span>
              </p>
            ) : null}
            {i.hasFlaws ? (
              <DefectPhotos photos={i.defectPhotos} name={i.name} size={72} className="ml-5 mt-2" />
            ) : i.hasFlaws === false ? (
              <p className="mt-1 flex items-center gap-1.5 text-dark-700">
                <CheckCircle2 size={15} className="flex-shrink-0 text-emerald-600" /> Seller said there are no defects
              </p>
            ) : (
              <p className="mt-1 flex items-center gap-1.5 text-dark-500">
                <HelpCircle size={15} className="flex-shrink-0" /> Listed before defect notes existed: judge by the photos and description
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default PromisedListing;
