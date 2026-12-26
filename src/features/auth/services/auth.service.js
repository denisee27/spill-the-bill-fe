import api from '../../../shared/services/api';

/**
 * Auth API service functions
 */

export async function login({ email, password }) {
  const res = await api.post('/auth/login', { email, password });
  return res.data;
}

export async function register({ name, email, password, phone, otp, termsVersion }) {
  const res = await api.post('/auth/register', { name, email, password, phone, otp, termsVersion });
  return res.data;
}

export async function sendOtp(email, type) {
  const res = await api.post('/auth/send-otp', { email, ...(type ? { type } : {}) });
  return res.data;
}

export async function verifyOtp(email, otp) {
  const res = await api.post('/auth/verify-otp', { email, otp });
  return res.data;
}

export async function logout() {
  try {
    await api.post('/auth/logout');
  } catch {
    // ignore
  }
}

/** The signed-in user, or null for guests. */
export async function getMe() {
  const res = await api.get('/auth/session');
  return res.data?.data ?? null;
}

export async function updateProfile({ phone }) {
  const res = await api.patch('/auth/me', { phone });
  return res.data;
}

export async function resetPassword({ email, otp, newPassword }) {
  const res = await api.post('/auth/reset-password', { email, otp, newPassword });
  return res.data;
}

export async function verifyAdmin2fa(tempToken, code) {
  const res = await api.post('/auth/admin/verify-2fa', { tempToken, code });
  return res.data;
}

export async function verifyLoginLink(token) {
  const res = await api.post('/auth/login-link/verify', { token });
  return res.data;
}
