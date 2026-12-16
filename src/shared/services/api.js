import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api/v1',
  withCredentials: true,
  timeout: 60_000,
  headers: { 'Content-Type': 'application/json' },
});

// Pages anyone can open without signing in.
const PUBLIC_PATH = /^\/($|browse|c\/|p\/|u\/|products\/|about|help)/;

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url ?? '';
    const isAuthEndpoint = url.includes('/auth/');
    if (error.response?.status === 401 && !isAuthEndpoint && !PUBLIC_PATH.test(window.location.pathname)) {
      sessionStorage.setItem('auth_redirect', window.location.pathname + window.location.search);
      window.location.href = '/?login=1';
    }
    return Promise.reject(error);
  }
);

export default api;
