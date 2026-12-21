import React, { useEffect, useState } from 'react';
import { CONSENT_KEY, pixelId, readConsent, safeLocation, saveConsent, startPixel, stopPixel } from '../lib/metaPixel.js';

export default function MarketingConsent() {
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!pixelId) return;
    const sync = () => {
      const next = readConsent();
      setChoice(next);
      if (next === 'accepted') startPixel();
      else stopPixel();
    };
    sync();
    setOpen(!readConsent() && safeLocation(window.location));
    setReady(true);
    const onStorage = event => {
      if (event.key === CONSENT_KEY || event.key === null) sync();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (!ready) return null;

  function choose(next) {
    if (!saveConsent(next)) {
      // Fail closed: a blocked preference store must never enable tracking.
      setError('Your browser could not save the preference. Tracking is not enabled by this choice. If you previously allowed tracking, clear this site’s saved preferences to remove that choice.');
      if (next === 'declined') stopPixel(false);
      return;
    }
    setChoice(next);
    setOpen(false);
    setError('');
    if (next === 'accepted') startPixel();
    else stopPixel();
  }

  return <>
    <button className="privacy-settings" type="button" onClick={() => setOpen(value => !value)}>Marketing privacy settings</button>
    {open && <section className="marketing-consent" aria-label="Optional marketing cookies">
      <div><h2>Optional marketing cookies</h2>
        <p>Allow Meta Pixel to measure public page visits and booking search activity for advertising measurement? Booking works either way. <a href="/privacy">Privacy policy</a>.</p>
        {choice && <p>Current preference: {choice === 'accepted' ? 'Allowed' : 'Declined'}.</p>}
        {error && <p role="alert">{error}</p>}
      </div>
      <div className="marketing-consent-actions">
        <button type="button" onClick={() => choose('declined')}>Decline</button>
        <button type="button" onClick={() => choose('accepted')}>Allow marketing</button>
      </div>
    </section>}
  </>;
}
