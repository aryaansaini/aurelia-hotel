// Advertising measurement is optional. No third-party code runs before consent.
export const CONSENT_KEY = 'aurelia.marketing-consent.v1';
export const SDK_URL = 'https://connect.facebook.net/en_US/fbevents.js';
export const pixelId = validPixelId(import.meta.env?.VITE_META_PIXEL_ID);
const eventNames = new Set(['PageView', 'ViewContent', 'Search', 'Contact']);
const campaignKeys = new Set(['fbclid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']);

export function validPixelId(value) {
  const id = typeof value === 'string' ? value.trim() : '';
  return /^\d{5,25}$/.test(id) ? id : '';
}

export function isMarketingPath(path) {
  return ['/', '/rooms', '/amenities', '/gallery', '/contact'].includes(path)
    || ['/rooms/deluxe-room', '/rooms/premier-suite', '/rooms/royal-residence'].includes(path);
}

export function safeLocation(location) {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  if (!isMarketingPath(path)) return false;
  if (location.hash && location.hash !== '#booking') return false;
  // Permit only expected marketing attribution parameters; never booking query fields.
  for (const [key, value] of new URLSearchParams(location.search)) {
    if (!campaignKeys.has(key) || !/^[a-zA-Z0-9_.~-]{1,300}$/.test(value)) return false;
  }
  return true;
}

export function readConsent(browser = window) {
  try {
    const value = browser.localStorage.getItem(CONSENT_KEY);
    return value === 'accepted' || value === 'declined' ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(choice, browser = window) {
  try {
    browser.localStorage.setItem(CONSENT_KEY, choice);
    return true;
  } catch {
    return false;
  }
}

export function createPixel({ id, browser, document }) {
  let active = false;
  let pageSent = false;

  function canTrack() {
    return Boolean(validPixelId(id) && readConsent(browser) === 'accepted' && safeLocation(browser.location));
  }

  function track(event) {
    if (!active || !canTrack() || !eventNames.has(event)) return false;
    try {
      // Deliberately no custom data, guest information, dates or booking identifiers.
      browser.fbq('track', event);
      return true;
    } catch {
      return false;
    }
  }

  function start() {
    if (!canTrack()) return false;
    if (!active) {
      // Refuse to interfere with an SDK installed by another integration.
      if (browser.fbq || browser._fbq) return false;
      const fbq = function () {
        if (fbq.callMethod) fbq.callMethod.apply(fbq, arguments);
        else fbq.queue.push(arguments);
      };
      fbq.push = fbq;
      fbq.loaded = true;
      fbq.version = '2.0';
      fbq.queue = [];
      browser.fbq = browser._fbq = fbq;
      try {
        fbq('consent', 'grant');
        fbq('set', 'autoConfig', false, id);
        fbq('init', id);
        const script = document.createElement('script');
        script.async = true;
        script.src = SDK_URL;
        document.head.appendChild(script);
        active = true;
      } catch {
        delete browser.fbq;
        delete browser._fbq;
        return false;
      }
    }
    if (!pageSent) {
      pageSent = track('PageView');
      if (browser.location.pathname.startsWith('/rooms/')) track('ViewContent');
    }
    return true;
  }

  function stop(reload = true) {
    if (!active) return false;
    active = false;
    try { browser.fbq('consent', 'revoke'); } catch { /* No booking impact. */ }
    // Reload to remove the SDK completely from the document.
    if (reload) browser.location.reload();
    return true;
  }

  return { start, track, stop };
}

let client;
function getClient() {
  if (typeof window === 'undefined' || !pixelId) return null;
  return client ??= createPixel({ id: pixelId, browser: window, document });
}
export const startPixel = () => getClient()?.start();
export const stopPixel = (reload = true) => getClient()?.stop(reload);
export const trackPixel = event => getClient()?.track(event);
