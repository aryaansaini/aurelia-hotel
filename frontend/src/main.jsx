import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import { getMetadata, isStaffPath, normalizePath } from './routes.js';
import './style.css';

const path = normalizePath(window.location.pathname);
const search = window.location.search;
const container = document.getElementById('root');
function mount(app, allowHydration = true) {
  if (allowHydration && container.hasChildNodes() && container.dataset.path === path && !search) {
    hydrateRoot(container, app);
  } else {
    document.title = getMetadata(path).title;
    createRoot(container).render(app);
  }
}

if (isStaffPath(path)) {
  import('./pages/Staff.jsx').then(({ StaffConsole }) => {
    mount(<StaffConsole path={path} search={search} />);
  }).catch(() => {
    mount(<main className="wrap section">
      <h1>Staff console unavailable</h1>
      <p>Reload the page to try again.</p>
      <a href={path + search}>Reload staff console</a>
    </main>, false);
  });
} else {
  mount(<App path={path} search={search} />);
}
