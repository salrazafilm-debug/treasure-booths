import React from 'react';
import { renderToString } from 'react-dom/server';
import { RouteView } from './routes.jsx';
import { findRoute, allRoutes } from './data/routes.js';
import { renderHead, sitemapXml, robotsTxt } from './seo.js';

export function render(pathname) {
  const route = findRoute(pathname);
  return { route, html: renderToString(<RouteView route={route} />) };
}
export { allRoutes, renderHead, sitemapXml, robotsTxt };
