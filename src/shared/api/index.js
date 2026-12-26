// Every backend endpoint the marketplace uses, in one place. Each call resolves
// to the response's `data` field (the backend wraps everything in { success, data }).
import api from '../services/api';

const d = (p) => p.then((r) => r.data?.data);
const multipart = (onProgress) => ({
  headers: { 'Content-Type': 'multipart/form-data' },
  onUploadProgress: onProgress ? (e) => e.total && onProgress(Math.round((e.loaded / e.total) * 100)) : undefined,
});

/** Human message from an axios error. */
export const errorMessage = (err, fallback = 'Something went wrong. Please try again.') =>
  err?.response?.data?.error || err?.response?.data?.message || (err?.code === 'ERR_NETWORK' ? 'Cannot reach the server. Check your connection.' : null) || err?.message || fallback;

export const configApi = {
  get: () => d(api.get('/config')),
};

export const authApi = {
  me: () => d(api.get('/auth/me')),
};

export const accountApi = {
  updateProfile: (body) => d(api.patch('/me/profile', body)),
  uploadAvatar: (file, onProgress) => {
    const f = new FormData();
    f.append('file', file);
    return d(api.post('/me/avatar', f, multipart(onProgress)));
  },
  sellerStatus: () => d(api.get('/me/seller')),
  activateSeller: (body) => d(api.post('/me/seller/activate', body)),
  /** body includes `password`: bank details need the account password. */
  savePayoutAccount: (body) => d(api.put('/me/payout-account', body)),
  changePassword: (password, newPassword) => d(api.post('/me/password', { password, newPassword })),
  setCouriers: (couriers) => d(api.put('/me/couriers', { couriers })),
  standing: () => d(api.get('/me/standing')),
  acceptTerms: (termsVersion) => d(api.post('/me/terms', { termsVersion })),
  requestReactivation: (message) => d(api.post('/me/reactivation', { message })),
};

export const profileApi = {
  get: (username) => d(api.get(`/profiles/${encodeURIComponent(username)}`)),
  reviews: (username, params) => d(api.get(`/profiles/${encodeURIComponent(username)}/reviews`, { params })),
};

export const addressApi = {
  list: () => d(api.get('/addresses')),
  create: (body) => d(api.post('/addresses', body)),
  update: (id, body) => d(api.patch(`/addresses/${id}`, body)),
  remove: (id) => d(api.delete(`/addresses/${id}`)),
  /** kind: 'delivery' | 'pickup' */
  setDefault: (id, kind = 'delivery') => d(api.patch(`/addresses/${id}/default`, {}, { params: { kind } })),
};

// Region pickers: use the existing <WilayahSelect> (src/shared/components/WilayahSelect.jsx).

export const categoryApi = {
  tree: () => d(api.get('/categories')),
};

export const productApi = {
  /** params: q, category, condition (comma list), size, minPrice, maxPrice, freeShipping, negotiable, sort, seller, sellerId, excludeId, status, page, limit */
  browse: (params) => d(api.get('/products', { params })),
  suggestions: (q) => d(api.get('/products/suggestions', { params: { q } })),
  mine: (params) => d(api.get('/products/mine', { params })),
  get: (idOrSlug) => d(api.get(`/products/${encodeURIComponent(idOrSlug)}`)),
  create: (body) => d(api.post('/products', body)),
  update: (id, body) => d(api.patch(`/products/${id}`, body)),
  setStatus: (id, status) => d(api.patch(`/products/${id}/status`, { status })),
  remove: (id) => d(api.delete(`/products/${id}`)),
  view: (id) => d(api.post(`/products/${id}/view`)),
  report: (id, body) => d(api.post(`/products/${id}/report`, body)),
  reviews: (id, params) => d(api.get(`/products/${id}/reviews`, { params })),
};

export const mediaApi = {
  limits: () => d(api.get('/media/limits')),
  uploadImages: (files, onProgress) => {
    const f = new FormData();
    for (const file of files) f.append('files', file);
    return d(api.post('/media/images', f, multipart(onProgress)));
  },
  uploadVideo: (file, onProgress) => {
    const f = new FormData();
    f.append('file', file);
    return d(api.post('/media/video', f, { ...multipart(onProgress), timeout: 10 * 60_000 }));
  },
  get: (id) => d(api.get(`/media/${id}`)),
  remove: (id) => d(api.delete(`/media/${id}`)),
};

export const attachmentApi = {
  /** purpose: 'case' | 'review'. Resolves { url, type: 'IMAGE'|'VIDEO' }. */
  upload: (file, purpose = 'case', onProgress) => {
    const f = new FormData();
    f.append('file', file);
    return d(api.post('/attachments', f, { ...multipart(onProgress), params: { purpose }, timeout: 10 * 60_000 }));
  },
};

export const favoriteApi = {
  list: () => d(api.get('/favorites')),
  ids: () => d(api.get('/favorites/ids')),
  toggle: (productId) => d(api.post(`/favorites/${productId}/toggle`)),
};

export const cartApi = {
  get: () => d(api.get('/cart')),
  count: () => d(api.get('/cart/count')).then((r) => r?.count ?? 0),
  add: (productId, quantity = 1) => d(api.post('/cart/items', { productId, quantity })),
  update: (itemId, quantity) => d(api.patch(`/cart/items/${itemId}`, { quantity })),
  remove: (itemId) => d(api.delete(`/cart/items/${itemId}`)),
};

export const checkoutApi = {
  /** body: { addressId, items: [{ productId, quantity }] } */
  quote: (body) => d(api.post('/checkout/quote', body)),
  /** body: { addressId, items, packages: [{ sellerId, courierCode, courierService, shippingFee }] } */
  create: (body) => d(api.post('/checkout', body)),
  pending: () => d(api.get('/checkout/pending')),
  get: (id) => d(api.get(`/checkout/${id}`)),
  pay: (id) => d(api.post(`/checkout/${id}/pay`)),
  sync: (id) => d(api.post(`/checkout/${id}/sync`)),
  cancel: (id) => d(api.post(`/checkout/${id}/cancel`)),
};

export const paymentApi = {
  config: () => d(api.get('/payments/config')),
};

export const orderApi = {
  /** params: role ('buying'|'selling'), tab, page, limit */
  list: (params) => d(api.get('/orders', { params })),
  get: (id) => d(api.get(`/orders/${id}`)),
  tracking: (id) => d(api.get(`/orders/${id}/tracking`)),
  label: (id) => d(api.get(`/orders/${id}/label`)),
  accept: (id) => d(api.post(`/orders/${id}/accept`)),
  ship: (id, trackingNumber, proof) => d(api.post(`/orders/${id}/ship`, { trackingNumber, proof })),
  confirm: (id, termsVersion) => d(api.post(`/orders/${id}/confirm`, { termsVersion })),
  extend: (id) => d(api.post(`/orders/${id}/extend`)),
  cancel: (id, reason) => d(api.post(`/orders/${id}/cancel`, { reason })),
  /** body: { type: 'CANCEL'|'RETURN', reason, description, evidence: [url] } */
  openCase: (id, body) => d(api.post(`/orders/${id}/cases`, body)),
  /** body: { seller: { rating, comment }, items: [{ orderItemId, rating, comment, media }] } */
  review: (id, body) => d(api.post(`/orders/${id}/review`, body)),
};

export const offerApi = {
  /** params: role ('buying'|'selling'), status ('active'|'closed'), page */
  list: (params) => d(api.get('/offers', { params })),
  create: (productId, amount) => d(api.post('/offers', { productId, amount })),
  get: (id) => d(api.get(`/offers/${id}`)),
  /** action: ACCEPT | REJECT | COUNTER | END | CANCEL */
  respond: (id, action, amount) => d(api.post(`/offers/${id}/respond`, { action, amount })),
};

export const caseApi = {
  list: () => d(api.get('/cases')),
  reasons: () => d(api.get('/cases/reasons')),
  get: (id) => d(api.get(`/cases/${id}`)),
  message: (id, body) => d(api.post(`/cases/${id}/messages`, body)),
  /** body: { decision: APPROVE|DECLINE|REFUND_NO_RETURN|REJECT, message } */
  decide: (id, body) => d(api.post(`/cases/${id}/decision`, body)),
  withdraw: (id) => d(api.post(`/cases/${id}/withdraw`)),
  /** body: { courier, trackingNumber, postage, receiptUrl } */
  shipReturn: (id, body) => d(api.post(`/cases/${id}/return-shipment`, body)),
  /** body: { received: boolean, message } */
  returnReceived: (id, body) => d(api.post(`/cases/${id}/return-received`, body)),
};

export const walletApi = {
  summary: () => d(api.get('/wallet')),
  ledger: (params) => d(api.get('/wallet/ledger', { params })),
  withdrawals: () => d(api.get('/wallet/withdrawals')),
  /** body: { bucket: 'EARNINGS'|'REFUND', amount, password, termsVersion } */
  withdraw: (body) => d(api.post('/wallet/withdrawals', body)),
};

/** "Still available?" e-mail answers. The token is the only credential, sent in the body. */
export const listingCheckApi = {
  view: (token) => d(api.post('/listing-checks/view', { token })),
  answer: (token, decisions) => d(api.post('/listing-checks/answer', { token, decisions })),
};

export const notificationApi = {
  list: (params) => d(api.get('/notifications', { params })),
  unreadCount: () => d(api.get('/notifications/unread-count')).then((r) => r?.count ?? 0),
  /** ids omitted → mark all read */
  markRead: (ids) => d(api.post('/notifications/read', ids ? { ids } : {})),
};

export const ownerApi = {
  account: () => d(api.get('/admin/owner/account')),
  updateAccount: (body) => d(api.put('/admin/owner/account', body)),
  summary: () => d(api.get('/admin/owner/summary')),
};

export const adminApi = {
  metrics: (params) => d(api.get('/admin/metrics', { params })),
  traffic: (params) => d(api.get('/admin/traffic', { params })),
  transactions: (params) => d(api.get('/admin/transactions', { params })),
  users: (params) => d(api.get('/admin/users', { params })),
  user: (id) => d(api.get(`/admin/users/${id}`)),
  suspend: (id, reason) => d(api.post(`/admin/users/${id}/suspend`, { reason })),
  unsuspend: (id) => d(api.post(`/admin/users/${id}/unsuspend`)),
  reactivations: (params) => d(api.get('/admin/reactivations', { params })),
  decideReactivation: (id, body) => d(api.post(`/admin/reactivations/${id}/decide`, body)),
  listings: (params) => d(api.get('/admin/listings', { params })),
  removeListing: (id, reason) => d(api.post(`/admin/listings/${id}/remove`, { reason })),
  restoreListing: (id) => d(api.post(`/admin/listings/${id}/restore`)),
  dismissReports: (id) => d(api.post(`/admin/listings/${id}/dismiss-reports`)),
  orders: (params) => d(api.get('/admin/orders', { params })),
  order: (id) => d(api.get(`/admin/orders/${id}`)),
  cases: (params) => d(api.get('/admin/cases', { params })),
  case: (id) => d(api.get(`/admin/cases/${id}`)),
  /** body: { body, attachments, askParty?: 'BUYER'|'SELLER' } */
  caseMessage: (id, body) => d(api.post(`/admin/cases/${id}/messages`, body)),
  /** body: { resolution: FULL_REFUND|PARTIAL_REFUND|REJECTED|REQUIRE_RETURN, refundAmount?, note } */
  resolveCase: (id, body) => d(api.post(`/admin/cases/${id}/resolve`, body)),
  withdrawals: (params) => d(api.get('/admin/withdrawals', { params })),
  withdrawal: (id) => d(api.get(`/admin/withdrawals/${id}`)),
  markWithdrawalPaid: (id, file, onProgress) => {
    const f = new FormData();
    f.append('proof', file);
    return d(api.post(`/admin/withdrawals/${id}/paid`, f, multipart(onProgress)));
  },
  rejectWithdrawal: (id, reason) => d(api.post(`/admin/withdrawals/${id}/reject`, { reason })),
  settings: () => d(api.get('/admin/settings')),
  updateSettings: (body) => d(api.put('/admin/settings', body)),
  categories: () => d(api.get('/admin/categories')),
  createCategory: (body) => d(api.post('/categories', body)),
  updateCategory: (id, body) => d(api.patch(`/categories/${id}`, body)),
  deleteCategory: (id) => d(api.delete(`/categories/${id}`)),
};
