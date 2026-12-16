// Common Indonesian banks and e-money issuers for payout accounts.
export const BANKS = [
  'BCA', 'Mandiri', 'BNI', 'BRI', 'BSI (Bank Syariah Indonesia)', 'CIMB Niaga', 'Permata', 'Danamon', 'BTN', 'OCBC',
  'Panin', 'Maybank', 'Bank Mega', 'Bank DKI', 'Bank Jago', 'SeaBank', 'blu by BCA Digital', 'Jenius (SMBC Indonesia)', 'Allo Bank', 'Bank Neo Commerce',
];

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const USERNAME_COOLDOWN_DAYS = 30;
export const RESERVED_USERNAMES = new Set([
  'admin', 'superadmin', 'root', 'support', 'help', 'spillthebill', 'official', 'system',
  'me', 'settings', 'sell', 'orders', 'offers', 'wallet', 'api', 'login', 'register',
]);

/** Same rule as the backend: 08…, 628… or +628…, spaces/dots/dashes ignored. */
export const isValidPhone = (v) => /^(\+62|62|0)8\d{7,12}$/.test(String(v ?? '').replace(/[\s.-]/g, ''));

/** Date the username can next be changed, or null when it can be changed now. */
export const nextUsernameChange = (usernameChangedAt) => {
  if (!usernameChangedAt) return null;
  const next = new Date(new Date(usernameChangedAt).getTime() + USERNAME_COOLDOWN_DAYS * 86400_000);
  return next > new Date() ? next : null;
};
