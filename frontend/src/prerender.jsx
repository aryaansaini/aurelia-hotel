import React from 'react';
import { renderToString } from 'react-dom/server';
import App from './App.jsx';
import { StaffConsole } from './pages/Staff.jsx';
import { isStaffPath } from './routes.js';

export { allPaths, publicPaths, getMetadata } from './routes.js';
export const render = path => renderToString(isStaffPath(path) ? <StaffConsole path={path} /> : <App path={path} />);
