import React from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.jsx';

export { allPaths, publicPaths, getMetadata } from './routes.js';
export const render = path => renderToString(<App path={path} />);
