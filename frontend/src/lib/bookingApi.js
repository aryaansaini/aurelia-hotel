const apiOrigin = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');
const confirmationKey = 'aurelia.confirmation.v1';
let warmupStarted = false;

export function warmBookingService() {
  if (!apiOrigin || warmupStarted) return;
  warmupStarted = true;
  fetch(apiOrigin + '/api/health/', {
    method: 'GET', credentials: 'omit', keepalive: true, cache: 'no-store',
  }).then(response => response.body?.cancel()).catch(() => {});
}

export class BookingError extends Error {
  constructor(message, { code, retryable = false, status } = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

function apiError(response, body) {
  if (response.status >= 500 || response.status === 429 || !body) {
    return new BookingError('The booking service is temporarily unavailable. Please retry.', { retryable: true });
  }
  const detail = typeof body.detail === 'string' ? body.detail : Object.values(body).flat().find(value => typeof value === 'string');
  return new BookingError(detail || 'Please check your details and try again.', { code: body.code, status: response.status });
}

async function request(path, { data, key, signal, token, method } = {}) {
  if (!apiOrigin) throw new BookingError('Set VITE_API_BASE_URL to connect the booking service.');
  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.addEventListener('abort', cancel, { once: true });
  if (signal?.aborted) cancel();
  const timer = setTimeout(cancel, 75000);
  const isForm = data instanceof FormData;
  try {
    const response = await fetch(apiOrigin + '/api/v1/' + path, {
      method: method || (data ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        ...(data && !isForm ? { 'Content-Type': 'application/json' } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
      },
      credentials: 'omit',
      cache: 'no-store',
      body: isForm ? data : data ? JSON.stringify(data) : undefined,
      signal: controller.signal,
    });
    if (response.status === 204) return null;
    const body = await response.json().catch(() => null);
    if (!response.ok || !body) throw apiError(response, body);
    return body;
  } catch (error) {
    if (error instanceof BookingError) throw error;
    throw new BookingError('The booking service did not respond. It may still be starting. Please retry.', { retryable: true });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', cancel);
  }
}

export const bookingApi = {
  rooms: signal => request('rooms/', { signal }),
  availability: (stay, signal) => request('availability/?' + new URLSearchParams(stay), { signal }),
  quote: (stay, signal) => request('quotes/', { data: stay, signal }),
  book: (data, key) => request('bookings/', { data, key }),
  lookup: data => request('bookings/lookup/', { data }),
  cancel: data => request('bookings/cancel/', { data }),
};

export function saveConfirmation(booking) {
  try {
    window.sessionStorage.setItem(confirmationKey, JSON.stringify(booking));
    return true;
  } catch {
    return false;
  }
}

export function readConfirmation() {
  try {
    return JSON.parse(window.sessionStorage.getItem(confirmationKey));
  } catch {
    return null;
  }
}


export function staffApi(token, path, options = {}) {
  return request('staff/' + path, { ...options, token });
}


export function roomPhotoUrl(path) {
  return apiOrigin && /^\/api\/v1\/rooms\/photos\/[a-f0-9-]{36}\/$/.test(path)
    ? apiOrigin + path : null;
}
