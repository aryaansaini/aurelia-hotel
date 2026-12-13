import React from 'react';
import { Wordmark } from './Header.jsx';
import { links } from '../data/hotel.js';

export default function Footer() {
  return <footer className="site-footer"><div className="wrap footer-inner"><Wordmark />
    <nav aria-label="Footer links">{links.guest.map(([label, path]) => <a key={path} href={path}>{label}</a>)}</nav>
    <div className="footer-tools"><a href="/booking-lookup">Find a booking</a><a href="/staff/login">Staff login</a></div>
  </div><div className="wrap footer-end">Aurelia Hotel, Delhi · Demonstration property</div></footer>;
}
