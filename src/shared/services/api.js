// Small HTTP client for the backend API, shaped like the axios subset the app uses
// (api.get/post/put/patch/delete → { data, status }, errors with error.response.{status,data}),
// built on fetch so the browser doesn't download a 50 KB library on every page.
// Uploads with a progress callback use XMLHttpRequest (fetch has no upload progress).

const BASE_URL = (import.meta.env.VITE_API_URL || '/api/v1').replace(/\/$/, '');
const DEFAULT_TIMEOUT = 60_000;

// Pages anyone can open without signing in.
const PUBLIC_PATH = /^\/($|browse|c\/|p\/|u\/|products\/|about|help|terms$|privacy$|login\/link$|listings\/check$)/;

/** Query string like axios: skips null/undefined/'' values; arrays become repeated keys. */
const queryString = (params) => {
  if (!params) return '';
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) v.forEach((x) => q.append(k, String(x)));
    else q.append(k, v instanceof Date ? v.toISOString() : String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : '';
};

const parseBody = (text, contentType) => {
  if (!text) return '';
  if (/json/.test(contentType ?? '')) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

/** Error with the fields the app reads (err.response.status/data, err.code, err.message). */
const httpError = (message, { code, response, config }) => Object.assign(new Error(message), { isHttpError: true, code, response, config });

const onUnauthorized = (error) => {
  const url = error.config?.url ?? '';
  if (error.response?.status === 401 && !url.includes('/auth/') && !PUBLIC_PATH.test(window.location.pathname)) {
    sessionStorage.setItem('auth_redirect', window.location.pathname + window.location.search);
    window.location.href = '/?login=1';
  }
  return Promise.reject(error);
};

// Owner Signature: on /admin/owner/* pages a superadmin works as the @spillthebill shop, so the
// seller-side endpoints the reused seller pages call go to /admin/owner/* instead.
const OWNER_SCOPED = /^\/(products(\/|$)|media(\/|$)|attachments$|offers(\/|$)|orders(\/|$)|addresses(\/|$)|me\/(seller|couriers)$|shipping\/search$)/;
export const inOwnerScope = () => typeof window !== 'undefined' && window.location.pathname.startsWith('/admin/owner');
const scoped = (url) => {
  const path = url.startsWith('/') ? url : `/${url}`;
  return inOwnerScope() && OWNER_SCOPED.test(path) ? `/admin/owner${path}` : path;
};

const prepare = (method, url, data, config = {}) => {
  const fullUrl = `${/^https?:\/\//.test(url) ? url : `${BASE_URL}${scoped(url)}`}${queryString(config.params)}`;
  const headers = { Accept: 'application/json', ...(config.headers ?? {}) };
  let body;
  if (data instanceof FormData) {
    delete headers['Content-Type']; // the browser adds the multipart boundary
    body = data;
  } else if (data !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(data);
  }
  return { fullUrl, headers, body, cfg: { ...config, url, method } };
};

const viaFetch = async (method, url, data, config) => {
  const { fullUrl, headers, body, cfg } = prepare(method, url, data, config);
  const controller = new AbortController();
  const timeout = config?.timeout ?? DEFAULT_TIMEOUT;
  const timer = setTimeout(() => controller.abort(), timeout);
  let res;
  try {
    res = await fetch(fullUrl, { method: method.toUpperCase(), headers, body, credentials: 'include', signal: controller.signal });
  } catch (err) {
    clearTimeout(timer);
    if (controller.signal.aborted) throw httpError(`timeout of ${timeout}ms exceeded`, { code: 'ECONNABORTED', config: cfg });
    throw httpError('Network Error', { code: 'ERR_NETWORK', config: cfg });
  }
  const text = await res.text().catch(() => '');
  clearTimeout(timer);
  const response = { data: parseBody(text, res.headers.get('content-type')), status: res.status, headers: res.headers, config: cfg };
  if (!res.ok) throw httpError(`Request failed with status code ${res.status}`, { code: 'ERR_BAD_RESPONSE', response, config: cfg });
  return response;
};

const viaXhr = (method, url, data, config) => new Promise((resolve, reject) => {
  const { fullUrl, headers, body, cfg } = prepare(method, url, data, config);
  const xhr = new XMLHttpRequest();
  xhr.open(method.toUpperCase(), fullUrl);
  xhr.withCredentials = true;
  xhr.timeout = config?.timeout ?? DEFAULT_TIMEOUT;
  Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));
  xhr.upload.onprogress = (e) => config.onUploadProgress?.({ loaded: e.loaded, total: e.lengthComputable ? e.total : 0 });
  xhr.onload = () => {
    const response = { data: parseBody(xhr.responseText, xhr.getResponseHeader('content-type')), status: xhr.status, config: cfg };
    if (xhr.status >= 200 && xhr.status < 300) resolve(response);
    else reject(httpError(`Request failed with status code ${xhr.status}`, { code: 'ERR_BAD_RESPONSE', response, config: cfg }));
  };
  xhr.onerror = () => reject(httpError('Network Error', { code: 'ERR_NETWORK', config: cfg }));
  xhr.ontimeout = () => reject(httpError(`timeout of ${xhr.timeout}ms exceeded`, { code: 'ECONNABORTED', config: cfg }));
  xhr.send(body ?? null);
});

const request = (method, url, data, config = {}) =>
  (config.onUploadProgress ? viaXhr : viaFetch)(method, url, data, config).catch(onUnauthorized);

const api = {
  get: (url, config) => request('get', url, undefined, config),
  delete: (url, config) => request('delete', url, undefined, config),
  post: (url, data, config) => request('post', url, data, config),
  put: (url, data, config) => request('put', url, data, config),
  patch: (url, data, config) => request('patch', url, data, config),
};

export default api;
