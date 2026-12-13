import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { links } from '../data/hotel.js';

export function Wordmark() {
  return <a className="wordmark" href="/" aria-label="Aurelia Hotel home"><span aria-hidden="true">A</span><strong>AURELIA<small>HOTEL · DELHI</small></strong></a>;
}

export default function Header({ path }) {
  return <header className="site-header"><div className="wrap header-inner">
    <Wordmark />
    <nav aria-label="Main navigation">{links.guest.map(([name, href]) =>
      <a key={href} href={href} aria-current={path === href || path.startsWith(href + '/') ? 'page' : undefined}>{name}</a>)}</nav>
    <a className="button head-cta" href="/#booking">Book your stay <ArrowUpRight size={16} /></a>
  </div></header>;
}
