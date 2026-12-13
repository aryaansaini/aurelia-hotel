import React from 'react';
import { ArrowRight } from 'lucide-react';

export function Photo({ name, alt, eager = false, className }) {
  return <img src={'/images/' + name + '.webp'} alt={alt} className={className}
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
