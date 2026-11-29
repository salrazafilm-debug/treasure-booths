import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { RouteView } from './routes.jsx';
import { findRoute } from './data/routes.js';

// Pages are prerendered to static HTML at build time; the browser hydrates them so they become interactive.
document.documentElement.classList.add('js');
const route = findRoute(window.location.pathname);
const el = document.getElementById('root');
const app = <RouteView route={route} />;
if (el.hasChildNodes()) hydrateRoot(el, app);
else createRoot(el).render(app);
