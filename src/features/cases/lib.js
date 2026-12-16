import { formatRupiah, formatWIB } from '../../shared/lib/format';

// Fallback labels (the backend also serves them at GET /cases/reasons).
export const CANCEL_REASONS = {
  CHANGED_MIND: 'I changed my mind',
  WRONG_ADDRESS: 'I entered the wrong address',
  FOUND_CHEAPER: 'I found it cheaper elsewhere',
  SELLER_ASKED: 'The seller asked me to cancel',
  OTHER: 'Other reason',
};
export const RETURN_REASONS = {
  NOT_RECEIVED: 'I did not receive the parcel',
  WRONG_ITEM: 'I received a different item',
  EMPTY_PARCEL: 'The parcel was empty',
  NOT_AS_DESCRIBED: 'It has flaws or damage the seller did not mention',
  MISSING_PARTS: 'Items or parts shown in the listing are missing',
  COUNTERFEIT: 'The item is not authentic',
  // Legacy (no longer selectable)
  DAMAGED: 'The item arrived damaged',
};

export const caseTypeLabel = (type) => (type === 'CANCEL' ? 'Cancellation request' : 'Problem report');
export const reasonLabel = (type, reason) => (type === 'CANCEL' ? CANCEL_REASONS : RETURN_REASONS)[reason] ?? reason;

export const isVideoUrl = (url) => /\.(mp4|mov|webm)(\?|$)/i.test(url ?? '');

export const RESOLUTION_LABEL = {
  FULL_REFUND: 'Full refund',
  PARTIAL_REFUND: 'Partial refund',
  REJECTED: 'Request declined',
  WITHDRAWN: 'Withdrawn by the buyer',
};

/** The deadline that matters right now, with a label. */
export const activeDeadline = (c) => {
  if (c.status === 'OPEN' && c.respondBy && !c.sellerDecision) return { at: c.respondBy, label: 'Seller must respond' };
  if (c.status === 'AWAITING_RETURN' && c.returnShipBy) return { at: c.returnShipBy, label: 'Ship the return' };
  if (c.turn && c.turnDeadline) return { at: c.turnDeadline, label: c.turn === 'BUYER' ? 'Buyer to reply' : 'Seller to reply' };
  return null;
};

/** Plain-language "what happens next" for the viewer. */
export const nextSteps = (c) => {
  const role = c.role;
  const isCancel = c.type === 'CANCEL';
  const by = (d) => (d ? formatWIB(d) : 'the deadline');
  switch (c.status) {
    case 'OPEN':
      if (role === 'SELLER') {
        return isCancel
          ? `The buyer wants to cancel. Please don’t ship while this is open. Approve to refund them, or decline with a reason before ${by(c.respondBy)} — if you decline or don’t answer, Spill the Bill reviews it.`
          : `The buyer says the item doesn’t match your listing. Watch their unboxing video, then before ${by(c.respondBy)}: accept a return, refund without asking for the item back, or reject it with your own proof (packing video or photos). If you reject, Spill the Bill compares both sides. If you don’t answer, Spill the Bill decides.`;
      }
      return isCancel
        ? `The seller has until ${by(c.respondBy)} to approve or decline. If they approve, you get a full refund to your refund balance. If they decline or don’t answer, Spill the Bill reviews it.`
        : `The seller has until ${by(c.respondBy)} to accept a return, refund you, or reject with their own proof. If they reject or don’t answer, Spill the Bill compares your unboxing video with the seller’s proof and the listing, then decides. The order won’t auto-complete while this is open.`;
    case 'ESCALATED':
      return role === 'ADMIN'
        ? 'Review the evidence, ask either side for details, then decide.'
        : 'Appeal in review. Spill the Bill is comparing both sides’ proof with the listing at the time of purchase and usually decides within 2 business days. We may ask you for more details here, so reply when it’s your turn.';
    case 'AWAITING_RETURN':
      return role === 'BUYER'
        ? `Pack the item and ship it to the return address before ${by(c.returnShipBy)}, then enter the tracking number. Keep the receipt — postage is reimbursed when the return completes. If it isn’t shipped in time, the return closes and the order continues.`
        : `The buyer has until ${by(c.returnShipBy)} to ship the item back. You’ll be notified when they enter the tracking number.`;
    case 'RETURN_SHIPPED':
      return role === 'SELLER'
        ? 'The item is on its way back to you. Confirm when it arrives to refund the buyer, or report a problem with the returned item. If you don’t respond within 10 days of it being shipped, the buyer is refunded automatically.'
        : 'Your return is on its way. You’ll be refunded (plus postage) when the seller confirms they received it — automatically after 10 days if they don’t respond.';
    case 'RESOLVED':
    case 'CLOSED':
      return resolutionText(c);
    default:
      return null;
  }
};

export const resolutionText = (c) => {
  switch (c.resolution) {
    case 'FULL_REFUND':
      return `The buyer was refunded ${formatRupiah(c.refundAmount ?? c.order?.total)} to their refund balance${c.returnPostage && c.returnReceivedAt ? `, plus ${formatRupiah(c.returnPostage)} return postage` : ''}.`;
    case 'PARTIAL_REFUND':
      return `The buyer was refunded ${formatRupiah(c.refundAmount)} and the order was completed.`;
    case 'REJECTED':
      return 'The request was declined and the order continues as normal.';
    case 'WITHDRAWN':
      return 'The buyer withdrew the request. The order continues as normal.';
    default:
      return 'This request is closed.';
  }
};
