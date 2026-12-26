// Mirrors CANCEL_REASONS / RETURN_REASONS in the backend case service.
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
  NOT_AS_DESCRIBED: 'It has defects or damage the seller didn’t mention',
  MISSING_PARTS: 'Items or parts shown in the listing are missing',
  COUNTERFEIT: 'The item is not authentic',
  // Legacy (no longer selectable)
  DAMAGED: 'The item arrived damaged',
};

export const reasonLabel = (type, reason) => (type === 'CANCEL' ? CANCEL_REASONS : RETURN_REASONS)[reason] ?? reason;

export const RESOLUTION_LABEL = {
  FULL_REFUND: 'Full refund',
  PARTIAL_REFUND: 'Partial refund',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn by buyer',
  REQUIRE_RETURN: 'Return required',
};

export const SELLER_DECISION_LABEL = {
  APPROVE: 'Approved the cancellation',
  DECLINE: 'Declined the cancellation',
  ACCEPT_RETURN: 'Accepted the return',
  REFUND_NO_RETURN: 'Refunded without return',
  REJECT: 'Replied with their side and proof',
};
