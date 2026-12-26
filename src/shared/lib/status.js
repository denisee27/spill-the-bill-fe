// Labels and colours for statuses shown across the app (buyer, seller and admin views).

export const ORDER_STATUS = {
  PENDING_PAYMENT: { label: 'Waiting for payment', short: 'Unpaid', tone: 'amber' },
  PAID: { label: 'Paid — waiting for seller', short: 'Paid', tone: 'sky' },
  ACCEPTED: { label: 'Seller is packing', short: 'Packing', tone: 'lilac' },
  SHIPPED: { label: 'On the way', short: 'Shipped', tone: 'sky' },
  DELIVERED: { label: 'Delivered', short: 'Delivered', tone: 'lime' },
  COMPLETED: { label: 'Completed', short: 'Completed', tone: 'green' },
  CANCELLED: { label: 'Cancelled', short: 'Cancelled', tone: 'gray' },
  REFUNDED: { label: 'Refunded', short: 'Refunded', tone: 'gray' },
};

export const OFFER_STATUS = {
  PENDING_SELLER: { label: 'Waiting for seller', tone: 'amber' },
  PENDING_BUYER: { label: 'Waiting for buyer', tone: 'amber' },
  ACCEPTED: { label: 'Offer accepted', tone: 'lime' },
  REJECTED: { label: 'Declined', tone: 'red' },
  ENDED: { label: 'Ended', tone: 'gray' },
  CANCELLED: { label: 'Cancelled', tone: 'gray' },
  EXPIRED: { label: 'Expired', tone: 'gray' },
  COMPLETED: { label: 'Bought', tone: 'green' },
};

export const CASE_STATUS = {
  OPEN: { label: 'Waiting for seller', tone: 'amber' },
  ESCALATED: { label: 'Under review by Spill the Bill', tone: 'lilac' },
  AWAITING_RETURN: { label: 'Waiting for return shipment', tone: 'sky' },
  RETURN_SHIPPED: { label: 'Return on its way', tone: 'sky' },
  RESOLVED: { label: 'Resolved', tone: 'green' },
  CLOSED: { label: 'Closed', tone: 'gray' },
};

export const WITHDRAWAL_STATUS = {
  PENDING: { label: 'Processing', tone: 'amber' },
  PAID: { label: 'Sent', tone: 'green' },
  REJECTED: { label: 'Returned', tone: 'red' },
};

export const LISTING_STATUS = {
  ACTIVE: { label: 'Active', tone: 'green' },
  INACTIVE: { label: 'Hidden', tone: 'gray' },
  SOLD_OUT: { label: 'Sold', tone: 'ink' },
  REMOVED: { label: 'Removed', tone: 'red' },
};

export const TONE_CLASS = {
  amber: 'bg-sun-soft text-amber-800',
  sky: 'bg-sky2-soft text-sky-800',
  lilac: 'bg-lilac-soft text-violet-800',
  lime: 'bg-lime-soft text-lime-900',
  green: 'bg-emerald-50 text-emerald-700',
  red: 'bg-red-50 text-red-700',
  gray: 'bg-dark-100 text-dark-600',
  ink: 'bg-ink text-white',
};
