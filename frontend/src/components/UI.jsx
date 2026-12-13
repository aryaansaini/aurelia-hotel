import React from 'react';
import { ArrowRight } from 'lucide-react';

const photoSizes = {
  hero: [1440, 960],
  deluxe: [1050, 700],
  suite: [1050, 788],
  residence: [1050, 788],
  dining: [1050, 700],
};

export function Photo({ name, alt, eager = false, className, sizes = '(max-width: 680px) 92vw, (max-width: 900px) 46vw, 370px' }) {
  const [width, height] = photoSizes[name];
  const base = '/images/' + name;
  return <img src={base + '.webp'}
    srcSet={base + '-440.webp 440w, ' + base + '-800.webp 800w, ' + base + '.webp ' + width + 'w'}
    sizes={sizes} width={width} height={height} alt={alt} className={className}
    loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} decoding="async" />;
}

export function SectionTitle({ title, copy, action }) {
  return <div className="section-title"><div><h1>{title}</h1>{copy && <p>{copy}</p>}</div>{action}</div>;
}

export function TextLink({ to, children }) {
  return <a className="text-link" href={to}>{children} <ArrowRight size={16} /></a>;
}

export function Notice({ title, children, kind = 'empty' }) {
  return <div className={'notice ' + kind} role={kind === 'error' ? 'alert' : 'status'}><strong>{title}</strong>{children && <div>{children}</div>}</div>;
}
