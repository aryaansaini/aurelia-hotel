import React, { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { links } from '../data/hotel.js';

export function Wordmark() {
  return <a className="wordmark" href="/" aria-label="Aurelia Hotel home"><span aria-hidden="true">A</span><strong>AURELIA<small>HOTEL · DELHI</small></strong></a>;
}

export default function Header({ path }) {
  const [open, setOpen] = useState(false);
  return <header className="site-header" onKeyDown={event => {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      document.getElementById('guest-menu-toggle')?.focus();
    }
  }}><div className="wrap header-inner">
    <Wordmark />
    <nav id="guest-navigation" className={open ? 'guest-nav is-open' : 'guest-nav'} aria-label="Main navigation">
      {links.guest.map(([name, href]) =>
        <a key={href} href={href} aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}>{name}</a>)}
    </nav>
    <div className="header-actions">
      <a className="button head-cta" href="/#booking">Book your stay <ArrowUpRight size={16} aria-hidden="true" /></a>
      <button id="guest-menu-toggle" className="menu-toggle" type="button" aria-controls="guest-navigation"
        aria-expanded={open} aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(value => !value)}>
        {open ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
      </button>
    </div>
  </div></header>;
}
