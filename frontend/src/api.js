import { API_URL } from './config.js';

const REFRESH_KEY = 'hotel.refreshToken';

// Every failed request becomes one of these, so the screens handle errors in one way.
export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  // { email: 'Enter a valid email address' }, so forms can show each message under its input.
  get fieldErrors() {
    const errors = {};
    for (const d of this.details) {
      if (d.field && !errors[d.field]) errors[d.field] = d.message;
    }
    return errors;
  }
}

// -- session storage: the access token stays in memory only; the refresh token survives a reload
let accessToken = null;
let sessionEndHandler = () => {};

function storeRefresh(token) {
  try {
    if (token) localStorage.setItem(REFRESH_KEY, token);
    else localStorage.removeItem(REFRESH_KEY);
  } catch {
    /* storage can be blocked (private mode); the user simply has to log in again after a reload */
  }
}

export function getRefreshToken() {
  try {
    return localStorage.getItem(REFRESH_KEY);
  } catch {
    return null;
  }
}

export function saveSession({ accessToken: access, refreshToken }) {
  accessToken = access;
  storeRefresh(refreshToken);
}

export function clearSession() {
  accessToken = null;
  storeRefresh(null);
}

// Called when a session can no longer be renewed, so the app can show the logged-out state.
export function setSessionEndHandler(fn) {
  sessionEndHandler = fn;
}

// --- one HTTP call, no retry logic
async function rawRequest(method, path, { body, query, formData, auth = true } = {}) {
  const url = new URL(`${API_URL}${path}`, window.location.origin);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== '' && value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }

  const headers = {};
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  let payload;
  if (formData) {
    payload = formData; // the browser sets the multipart Content-Type itself
  } else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(url, { method, headers, body: payload });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.');
  }

  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(response.status, data?.error ?? 'Something went wrong. Please try again.', data?.details ?? []);
  }
  return data;
}

// -- token refresh. Refresh tokens are one-time use, so two refreshes at the same moment
// would break each other: everyone who needs a refresh shares ONE request.
let refreshing = null;

export function refreshSession() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return Promise.resolve(null);
  if (!refreshing) {
    refreshing = rawRequest('POST', '/api/auth/refresh', { body: { refreshToken }, auth: false })
      .then((session) => {
        saveSession(session);
        return session;
      })
      .catch((err) => {
        // Only a rejected token ends the session. A network failure keeps it for next time.
        if (err.status === 400 || err.status === 401) clearSession();
        return null;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// -- the request every screen uses: on a 401, refresh once and retry once
async function request(method, path, options = {}) {
  try {
    return await rawRequest(method, path, options);
  } catch (err) {
    const canRetry = options.auth !== false && err.status === 401 && getRefreshToken();
    if (!canRetry) throw err;
    const session = await refreshSession();
    if (!session) {
      sessionEndHandler();
      throw err;
    }
    return rawRequest(method, path, options);
  }
}

export const api = {
  get: (path, query) => request('GET', path, { query }),
  post: (path, body, options) => request('POST', path, { body, ...options }),
  patch: (path, body) => request('PATCH', path, { body }),
  del: (path) => request('DELETE', path),
  upload: (path, formData) => request('POST', path, { formData }),
};