import React, { useEffect, useRef, useState } from 'react';
import { Notice } from '../components/UI.jsx';

export function StaffTable({ title, headings, rows }) {
  if (!rows.length) return <Notice title={'No ' + title.toLowerCase() + ' to show'} />;
  return <div className="table-scroll" role="region" aria-label={title} tabIndex={0}>
    <table><caption className="sr-only">{title}</caption><thead><tr>{headings.map(heading => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
      <tbody>{rows.map(([key, ...cells]) => <tr key={key}>{cells.map((cell, index) => <td key={headings[index]}>{cell}</td>)}</tr>)}</tbody>
    </table>
  </div>;
}

export function StaffLink({ to, navigate, children, ...props }) {
  return <a href={to} {...props} onClick={event => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate(to);
  }}>{children}</a>;
}

export function useStaffData(api, endpoint, refreshMs = 0) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
      let stopped = false;
    let running = false;
    const controller = new AbortController();
    async function load() {
      if (running) return;
      running = true;
      try {
        const data = await api(endpoint, { signal: controller.signal });
        if (!stopped) setState({ data, error: null, loading: false });
      } catch (error) {
        if (!stopped) setState(state => ({ ...state, error, loading: false }));
      } finally {
        running = false;
      }
    }
    load();
    const timer = refreshMs && setInterval(load, refreshMs);
    if (refreshMs) window.addEventListener('focus', load);
    return () => {
      stopped = true;
      controller.abort();
      if (timer) clearInterval(timer);
      window.removeEventListener('focus', load);
    };
  }, [api, endpoint, refreshMs, revision]);
  return { ...state, reload: () => setRevision(value => value + 1) };
}

export function StaffData({ state, children }) {
  return <>
    {state.loading && <Notice title="Loading hotel data…" />}
    {state.error && <Notice title="Unable to load hotel data" kind="error">
      <p>{state.error.message}</p><button type="button" className="button" onClick={state.reload}>Retry</button>
    </Notice>}
    {state.data && children(state.data)}
  </>;
}

export function StaffAction({ title, submit, fields, button = 'Save', onDone, confirm, onChange, beforeButton, disabled = false, resetOnSuccess = false }) {
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [working, setWorking] = useState(false);
  const busy = useRef(false);
  return <form className="panel form-stack" onChange={onChange} onSubmit={async event => {
    event.preventDefault();
    if (disabled || busy.current || (confirm && !window.confirm(confirm))) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const values = Object.fromEntries(data);
    for (const field of fields.filter(item => item.type === 'file' && item.multiple)) {
      values[field.name] = data.getAll(field.name).filter(file => file.size > 0);
    }
    busy.current = true;
    setWorking(true);
    setError('');
    setMessage('');
    try {
      const result = await submit(values);
      if (resetOnSuccess) form.reset();
      setMessage('Saved.');
      onDone?.(result);
    } catch (failure) {
      setError(failure.message);
    } finally {
      busy.current = false;
      setWorking(false);
    }
  }}>
    <h2>{title}</h2>
    <fieldset disabled={working} className="staff-fields">
      {fields.map(({ name, label, options, type = 'text', value = '', optional, ...props }) => <label key={name}>{label}
        {options ? <select name={name} defaultValue={value} required={!optional}>
          {options.map(([option, caption]) => <option value={option} key={option}>{caption}</option>)}
        </select> : <input name={name} type={type} defaultValue={type === 'file' ? undefined : value} required={!optional} {...props} />}
      </label>)}
    </fieldset>
    {beforeButton}
    <button className="button" disabled={working || disabled}>{working ? 'Saving…' : button}</button>
    {error && <Notice title={error} kind="error" />}
    {message && <p role="status">{message}</p>}
  </form>;
}
