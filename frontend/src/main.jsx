import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import App from './App.jsx';
import { getMetadata, normalizePath } from './routes.js';
import './style.css';

const path = normalizePath(window.location.pathname);
const search = window.location.search;
const container = document.getElementById('root');
const app = <App path={path} search={search} />;

if (container.hasChildNodes() && container.dataset.path === path && !search) {
  hydrateRoot(container, app);
} else {
  document.title = getMetadata(path).title;
  createRoot(container).render(app);
}
