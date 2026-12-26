// Next-step copy for orders, from the viewer's side. Used by cards and the detail page.
import { formatRupiah } from '../../shared/lib/format';

export const CASE_TYPE_LABEL = { CANCEL: 'Cancellation request', RETURN: 'Problem report' };

/**
 * { title, text, deadline?, deadlineLabel?, tone, urgent? } describing what happens next.
 * role: 'BUYER' | 'SELLER'
 */
export function nextStep(o, role) {
  const seller = o.seller?.username ? `@${o.seller.username}` : 'The seller';
  const buyer = o.buyer?.username ? `@${o.buyer.username}` : 'The buyer';
  if (o.openCase) {
    return {
      title: o.openCase.type === 'CANCEL' ? 'Cancellation requested' : 'Problem reported',
      text: role === 'SELLER' ? `${buyer} opened a request. Open it to respond — timers are paused meanwhile.` : 'Your request is open. Timers are paused until it is resolved.',
      tone: 'lilac',
      urgent: role === 'SELLER' && o.openCase.status === 'OPEN',
    };
  }
  if (role === 'BUYER') {
    switch (o.status) {
      case 'PENDING_PAYMENT':
        return { title: 'Waiting for your payment', text: 'Finish paying with QRIS or the items go back on sale.', tone: 'amber', urgent: true };
      case 'PAID':
        return { title: `Waiting for ${seller} to accept`, text: 'You can still cancel for a full refund until the seller accepts.', deadline: o.shipDeadline, deadlineLabel: 'Must ship by', tone: 'sky' };
      case 'ACCEPTED':
        return { title: `${seller} is packing your order`, text: 'If it isn’t shipped in time, it’s cancelled and you’re refunded automatically.', deadline: o.shipDeadline, deadlineLabel: 'Must ship by', tone: 'lilac' };
      case 'SHIPPED':
        return { title: 'On the way', text: 'Record an unboxing video when you open the parcel. If the item doesn’t match the listing, report it before the order completes.', deadline: o.autoCompleteAt, deadlineLabel: 'Completes automatically', tone: 'sky' };
      case 'DELIVERED':
        return { title: 'Delivered — please check your item', text: 'If everything is as described, confirm receipt. If there’s a problem, open a refund claim and add relevant evidence.', deadline: o.autoCompleteAt, deadlineLabel: 'Completes automatically', tone: 'lime', urgent: true };
      case 'COMPLETED':
        return o.actions?.includes('REVIEW')
          ? { title: 'Completed — how was it?', text: `Leave a review for ${seller} (within 30 days).`, tone: 'green' }
          : { title: 'Completed', text: o.reviewed ? 'Thanks for your review!' : 'This order is done.', tone: 'green' };
      case 'REFUNDED':
        return { title: 'Refunded', text: `${formatRupiah(o.refundedAmount ?? o.total)} was added to your refund balance. Withdraw it any time from your wallet.`, tone: 'gray' };
      case 'CANCELLED':
        return { title: 'Cancelled', text: o.paidAt ? `${o.cancelReasonLabel ?? 'Order cancelled'}. ${formatRupiah(o.refundedAmount ?? o.total)} was refunded to your refund balance.` : `${o.cancelReasonLabel ?? 'Order cancelled'}. Nothing was charged.`, tone: 'gray' };
      default:
        return { title: o.statusLabel ?? o.status, text: '', tone: 'gray' };
    }
  }
  switch (o.status) {
    case 'PAID':
      return { title: 'New order: accept it', text: 'You have 3 days to ship. If you miss the deadline the order is cancelled, the buyer is refunded and you get a penalty point.', deadline: o.shipDeadline, deadlineLabel: 'Ship by', tone: 'amber', urgent: true };
    case 'ACCEPTED':
      return { title: 'Pack & ship it', text: 'Record a short packing video showing the item and any defects, then print the label, drop the parcel at the courier and enter the tracking number (resi). The video is your proof if the buyer reports a problem.', deadline: o.shipDeadline, deadlineLabel: 'Ship by', tone: 'amber', urgent: true };
    case 'SHIPPED':
      return { title: 'On the way', text: `You get ${formatRupiah(o.sellerEarnings)} when the buyer confirms, or automatically when the order completes.`, deadline: o.autoCompleteAt, deadlineLabel: 'Completes automatically', tone: 'sky' };
    case 'DELIVERED':
      return { title: 'Delivered', text: `Waiting for the buyer to confirm. ${formatRupiah(o.sellerEarnings)} is added to your earnings when the order completes.`, deadline: o.autoCompleteAt, deadlineLabel: 'Completes automatically', tone: 'lime' };
    case 'COMPLETED':
      return { title: 'Completed — you got paid', text: `${formatRupiah(o.sellerEarnings)} was added to your earnings.`, tone: 'green' };
    case 'REFUNDED':
      return { title: 'Refunded to the buyer', text: 'This order was refunded after a problem report.', tone: 'gray' };
    case 'CANCELLED':
      return { title: 'Cancelled', text: `${o.cancelReasonLabel ?? 'Order cancelled'}.${o.cancelNote ? ` “${o.cancelNote}”` : ''}`, tone: 'gray' };
    default:
      return { title: o.statusLabel ?? o.status, text: '', tone: 'gray' };
  }
}

export const NEXT_TONE = {
  amber: 'bg-sun-soft border-sun',
  sky: 'bg-sky2-soft border-sky2',
  lilac: 'bg-lilac-soft border-lilac',
  lime: 'bg-lime-soft border-lime',
  green: 'bg-emerald-50 border-emerald-200',
  gray: 'bg-dark-50 border-dark-200',
};

export const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/**
 * One line of help under the other party's name on the order page, matched to what the
 * viewer can actually do right now. null → show only the support e-mail.
 */
export function orderHelp(o, role) {
  const actions = o.actions ?? [];
  if (o.openCase) {
    if (o.openCase.type === 'CANCEL') return role === 'SELLER' ? 'The buyer asked to cancel. Answer the cancellation request above.' : 'Follow your cancellation request above.';
    return role === 'SELLER'
      ? 'The buyer reported a problem. Reply to the report above. Spill the Bill Support steps in if you can’t agree.'
      : 'Follow your problem report above. Spill the Bill Support steps in if you and the seller can’t agree.';
  }
  if (role === 'SELLER') {
    if (o.status === 'PAID') return 'Accept the order to start packing. If you can’t sell it, cancel it so the buyer is refunded (this gives you a penalty point).';
    if (o.status === 'ACCEPTED') return 'Can’t ship it after all? Cancel the order so the buyer is refunded sooner (this gives you a penalty point).';
    if (['SHIPPED', 'DELIVERED'].includes(o.status)) return 'If the buyer reports a problem, you’ll be able to reply with your side before anything is decided.';
    return null;
  }
  if (actions.includes('CANCEL') && o.status === 'PAID') return 'Changed your mind? You can cancel for a full refund until the seller accepts the order.';
  if (actions.includes('REQUEST_CANCEL')) return 'Need to cancel? Use Ask to cancel above. The seller decides.';
  if (actions.includes('OPEN_RETURN')) return 'Something wrong with the item? Use Report a problem above before you confirm you received it.';
  return null;
}
