import React from 'react';
import { MapPin } from 'lucide-react';
import { trackPixel } from '../lib/metaPixel.js';
import MarketingConsent from './MarketingConsent.jsx';
import { Wordmark } from './Header.jsx';
import { demoLocation, guestContact, links } from '../data/hotel.js';

export default function Footer() {
  return <footer className="site-footer">
    <div className="wrap footer-inner">
      <div className="footer-brand"><Wordmark />
        <a href="/contact" className="footer-location"><MapPin size={16} aria-hidden="true" />
          <span>Connaught Place, New Delhi<br /><small>Demo map location · {demoLocation.landmark}</small></span></a>
      </div>
      <nav aria-label="Explore Aurelia">{links.guest.map(([label, path]) => <a key={path} href={path}>{label}</a>)}</nav>
      <div className="footer-tools"><a href="/policies">Hotel policies</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a><a href="/booking-lookup">Find a booking</a><a href="/staff/login">Staff login</a><MarketingConsent /></div>
    </div>
    <div className="wrap footer-end">Aurelia Hotel, Delhi · Demonstration property
      {guestContact.email && <a href={'mailto:' + guestContact.email} onClick={() => trackPixel('Contact')}>{guestContact.email}</a>}
      {guestContact.phone && <a href={guestContact.phoneHref} onClick={() => trackPixel('Contact')}>{guestContact.phone}</a>}
    </div>
  </footer>;
}
