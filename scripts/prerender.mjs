// Turns the built single-page app into one static HTML file per route (with real content,
// title, description, canonical, social-preview tags and structured data), plus
// sitemap.xml, robots.txt and a 404 page.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const { render, allRoutes, renderHead, sitemapXml, robotsTxt } = await import(pathToFileURL(resolve(root, 'dist-server/entry-server.js')));

const template = readFileSync(resolve(dist, 'index.html'), 'utf8');
if (!template.includes('<!--seo-head-->') || !template.includes('<div id="root"></div>')) {
  throw new Error('index.html template is missing the <!--seo-head--> marker or the empty #root element.');
}
const fonts = readdirSync(resolve(dist, 'assets')).filter((f) => /^(dm-sans|manrope|figtree)-latin-wght-normal-.*\.woff2$/.test(f));

function write(file, contents) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}
function page(pathname, notFound = false) {
  const { route, html } = render(pathname);
  const head = renderHead(notFound ? { ...route, path: '/404.html' } : route, { fonts });
  return template.replace('<!--seo-head-->', head).replace('<div id="root"></div>', `<div id="root">${html}</div>`);
}

const routes = allRoutes();
for (const route of routes) {
  const file = route.path === '/' ? resolve(dist, 'index.html') : resolve(dist, '.' + route.path, 'index.html');
  write(file, page(route.path));
}
const namedGallery = String.raw`<script>const slug=location.pathname.match(/^\/([a-z0-9]+(?:-[a-z0-9]+)+)\/?$/)?.[1];if(slug&&slug.length<=64)fetch("https://sfiqulwxfkqzzrzpvgfs.supabase.co/functions/v1/booth-delivery/alias-status",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({slug}),cache:"no-store"}).then(response=>{if(response.ok)location.replace("/photos/?gallery="+encodeURIComponent(slug));}).catch(()=>{});</script>`;
write(resolve(dist, '404.html'), page('/page-not-found/', true).replace('</head>', namedGallery + '</head>'));

const lastmod = new Date().toISOString().slice(0, 10);
write(resolve(dist, 'sitemap.xml'), sitemapXml(lastmod));
write(resolve(dist, 'robots.txt'), robotsTxt());
console.log(`Prerendered ${routes.length} pages + 404, sitemap.xml (${routes.filter((r) => r.indexable).length} URLs), robots.txt`);
