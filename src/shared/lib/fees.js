// Mirrors src/core/domain/money.js: one platform fee, shown to sellers as one "Sales fee".
export const PAYMENT_PROCESSING_PERCENT = 0.7;
export const FEE_LABELS = {
  sales: 'Sales fee',
  processing: 'Payment processing (QRIS)',
  service: 'Buyer protection & service',
  withdrawal: 'Bank transfer (BI-FAST)',
};

const round2 = (n) => Math.round(n * 100) / 100;

export const feeSplit = (config) => {
  if (config?.fees) return config.fees;
  const total = Math.max(0, Number(config?.commissionPercent ?? 5) || 0);
  const processing = Math.min(total, PAYMENT_PROCESSING_PERCENT);
  return { totalPercent: total, processingPercent: processing, servicePercent: round2(total - processing) };
};

export const FEE_NOTE = 'Covers payment processing, buyer protection and support. Never charged on shipping.';

/** Sales fee in Rupiah for an item price. */
export const salesFee = (itemsSubtotal, split) => Math.round((Math.max(0, itemsSubtotal) * split.totalPercent) / 100);

/** "Sales fee (5% of items)" */
export const salesFeeLabel = (percent) => `${FEE_LABELS.sales} (${percent}% of items)`;
