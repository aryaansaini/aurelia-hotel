import test from 'node:test';
import assert from 'node:assert/strict';
import { CONSENT_KEY, SDK_URL, createPixel, safeLocation, validPixelId } from '../src/lib/metaPixel.js';

function fixture(url = 'https://hotel.example/', consent = null, id = '123456789012345') {
  const store = new Map(consent ? [[CONSENT_KEY, consent]] : []);
  const scripts = [];
  let reloads = 0;
  const browser = { location: Object.assign(new URL(url), { reload: () => reloads++ }),
    localStorage: { getItem: k => store.get(k), setItem: (k,v) => store.set(k,v) } };
  const document = { createElement: () => ({}), head: { appendChild: script => scripts.push(script) } };
  const pixel = createPixel({id, browser, document});
  return {pixel, browser, store, scripts, reloads: () => reloads,
    calls: () => browser.fbq?.queue.map(call => Array.from(call)) || [] };
}

test('blank and invalid IDs disable tracking', () => {
  for (const id of ['', 'abc', '<script>']) {
    assert.equal(validPixelId(id), '');
    const f = fixture(undefined, 'accepted', id);
    assert.equal(f.pixel.start(), false);
    assert.equal(f.scripts.length, 0);
  }
});
test('no consent and explicit decline load nothing', () => {
  for (const consent of [null, 'declined']) {
    const f = fixture(undefined, consent);
    assert.equal(f.pixel.start(), false);
    assert.equal(f.pixel.track('Search'), false);
    assert.equal(f.scripts.length, 0);
  }
});
test('accepted room view initializes once, disables auto-config, and sends only allowlisted events', () => {
  const f = fixture('https://hotel.example/rooms/deluxe-room?utm_source=facebook&fbclid=abc123', 'accepted');
  assert.equal(f.pixel.start(), true);
  assert.equal(f.pixel.start(), true);
  assert.equal(f.scripts.length, 1);
  assert.equal(f.scripts[0].src, SDK_URL);
  assert.equal(f.scripts[0].async, true);
  assert.equal(f.pixel.track('Search'), true);
  assert.equal(f.pixel.track('Contact'), true);
  assert.equal(f.pixel.track('Purchase'), false);
  assert.deepEqual(f.calls(), [
    ['consent', 'grant'], ['set', 'autoConfig', false, '123456789012345'], ['init', '123456789012345'],
    ['track', 'PageView'], ['track', 'ViewContent'], ['track', 'Search'], ['track', 'Contact'],
  ]);
});
test('staff, checkout, lookup, confirmation, availability and unsafe URLs never initialize', () => {
  for (const path of ['/staff/login','/staff/guests','/checkout','/confirmation','/booking-lookup','/availability?arrival=2027-01-01','/?email=a@example.com','/rooms?arrival=2027-01-01','/?utm_source=a%40b.com','/#private','/unknown']) {
    const f = fixture('https://hotel.example' + path, 'accepted');
    assert.equal(f.pixel.start(), false, path);
    assert.equal(f.scripts.length, 0);
  }
  assert.equal(safeLocation(new URL('https://hotel.example/#booking')), true);
});
test('withdrawal immediately blocks events, revokes SDK and reloads', () => {
  const f = fixture(undefined, 'accepted');
  f.pixel.start();
  f.store.set(CONSENT_KEY, 'declined');
  assert.equal(f.pixel.track('Search'), false);
  assert.equal(f.pixel.stop(), true);
  assert.deepEqual(f.calls().at(-1), ['consent','revoke']);
  assert.equal(f.reloads(), 1);
});
test('blocked storage fails closed', () => {
  const f = fixture(undefined, 'accepted');
  f.browser.localStorage.getItem = () => { throw Error('blocked'); };
  assert.equal(f.pixel.start(), false);
  assert.equal(f.scripts.length, 0);
});
