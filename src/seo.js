import { SITE, PRICING } from './data/site.js';
import { SITE_URL, STATES, STATE_ORDER, ALL_PLACES, TOP_COUNTIES, cityLabel } from './data/locations.js';
import { allRoutes } from './data/routes.js';
import { ALL_FAQS } from './data/content.js';

const BUSINESS_ID = `${SITE_URL}/#business`;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const abs = (p) => (p.startsWith('http') ? p : SITE_URL + p);

const offers = () => [
  ...['prints', 'digital'].flatMap((kind) => PRICING[kind].tiers.map((price, i) => ({
    '@type': 'Offer',
    name: `${PRICING[kind].name} photo booth rental, ${[2, 3, 4, '5+'][i]} hours`,
    price: String(price),
    priceCurrency: 'USD',
    url: `${SITE_URL}/pricing/`,
  }))),
];
const lowOffers = () => ['prints', 'digital'].map((kind) => ({
  '@type': 'Offer', name: `${PRICING[kind].name} photo booth rental (from 2 hours)`, price: String(PRICING[kind].tiers[0]), priceCurrency: 'USD', url: `${SITE_URL}/pricing/`,
}));

function businessNode(full) {
  const node = {
    '@type': 'LocalBusiness', '@id': BUSINESS_ID, name: SITE.name, url: SITE_URL + '/', telephone: '+1-240-601-9451',
    image: abs(SITE.ogImage), logo: abs('/logo-512.png'), sameAs: [SITE.instagramUrl], priceRange: '$$',
  };
  if (full) {
    node.description = 'Photo booth rentals for weddings, birthdays, graduations, reunions and parties in Washington, DC, Maryland and Virginia. Prints and digital packages, 2 to 5+ hours.';
    node.founder = [{ '@type': 'Person', name: 'Bruce' }, { '@type': 'Person', name: 'Elena' }];
    node.contactPoint = { '@type': 'ContactPoint', telephone: '+1-240-601-9451', contactType: 'customer service', areaServed: 'US', availableLanguage: 'English' };
    node.areaServed = [
      { '@type': 'AdministrativeArea', name: 'Washington, DC' },
      { '@type': 'State', name: 'Maryland' },
      { '@type': 'State', name: 'Virginia' },
      { '@type': 'AdministrativeArea', name: 'Northern Virginia (NOVA)' },
      ...TOP_COUNTIES.map((c) => ({ '@type': 'AdministrativeArea', name: `${c.name}, ${c.state}` })),
      ...ALL_PLACES.map((c) => ({ '@type': 'City', name: cityLabel(c) })),
    ];
    node.makesOffer = offers();
  }
  return node;
}

function breadcrumbs(route) {
  const items = route.crumbs && route.crumbs.length ? route.crumbs : [];
  if (!items.length) return null;
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, href], i) => {
      const last = i === items.length - 1;
      const el = { '@type': 'ListItem', position: i + 1, name };
      if (!last && href) el.item = abs(href); else if (last) el.item = abs(route.path);
      return el;
    }),
  };
}

const faqNode = (faqs) => ({
  '@type': 'FAQPage',
  mainEntity: faqs.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
});

function serviceNode(route, areaServed, name) {
  return {
    '@type': 'Service', '@id': abs(route.path) + '#service', name, serviceType: 'Photo booth rental',
    provider: { '@id': BUSINESS_ID }, areaServed, url: abs(route.path), offers: lowOffers(),
  };
}

export function jsonLd(route) {
  const graph = [];
  if (route.type === 'home') {
    graph.push(businessNode(true));
    graph.push({ '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL + '/', name: SITE.name, publisher: { '@id': BUSINESS_ID } });
  } else {
    graph.push(businessNode(false));
  }
  const bc = breadcrumbs(route);
  if (bc) graph.push(bc);
  if (route.type === 'city') graph.push(serviceNode(route, { '@type': 'City', name: cityLabel(route.city) }, `Photo booth rental in ${cityLabel(route.city)}`));
  if (route.type === 'dc') graph.push(serviceNode(route, { '@type': 'AdministrativeArea', name: 'Washington, DC' }, 'Photo booth rental in Washington, DC'));
  if (route.type === 'hub') graph.push(serviceNode(route, { '@type': 'State', name: STATES[route.code].name }, `Photo booth rental in ${STATES[route.code].name}`));
  if (route.type === 'occasion') graph.push(serviceNode(route, STATE_ORDER.map((c) => ({ '@type': c === 'DC' ? 'AdministrativeArea' : 'State', name: STATES[c].name })), `${route.occasion.short} photo booth rental`));
  if (route.type === 'pricing') graph.push({ '@type': 'Service', '@id': abs(route.path) + '#service', name: 'Photo booth rental', serviceType: 'Photo booth rental', provider: { '@id': BUSINESS_ID }, url: abs(route.path), hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Photo booth rental packages', itemListElement: offers() } });
  if (route.type === 'faq') graph.push(faqNode(ALL_FAQS));
  else if (route.faqs && ['city', 'dc', 'hub', 'occasion'].includes(route.type)) graph.push(faqNode(route.faqs));
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function renderHead(route, { fonts = [] } = {}) {
  const url = abs(route.path);
  const robots = route.private ? 'noindex,nofollow' : route.indexable ? 'index,follow,max-image-preview:large,max-snippet:-1' : 'noindex,follow';
  const img = abs(SITE.ogImage);
  const tags = [
    `<title>${esc(route.title)}</title>`,
    `<meta name="description" content="${esc(route.description)}"/>`,
    `<meta name="robots" content="${robots}"/>`,
    `<link rel="canonical" href="${url}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="${SITE.name}"/>`,
    `<meta property="og:locale" content="en_US"/>`,
    `<meta property="og:title" content="${esc(route.title)}"/>`,
    `<meta property="og:description" content="${esc(route.description)}"/>`,
    `<meta property="og:url" content="${url}"/>`,
    `<meta property="og:image" content="${img}"/>`,
    `<meta property="og:image:secure_url" content="${img}"/>`,
    `<meta property="og:image:type" content="image/jpeg"/>`,
    `<meta property="og:image:width" content="1200"/>`,
    `<meta property="og:image:height" content="630"/>`,
    `<meta property="og:image:alt" content="${esc(SITE.ogImageAlt)}"/>`,
    `<meta name="twitter:card" content="summary_large_image"/>`,
    `<meta name="twitter:title" content="${esc(route.title)}"/>`,
    `<meta name="twitter:description" content="${esc(route.description)}"/>`,
    `<meta name="twitter:image" content="${img}"/>`,
    `<meta name="twitter:image:alt" content="${esc(SITE.ogImageAlt)}"/>`,
    `<meta name="theme-color" content="#fffdf7"/>`,
    `<meta name="format-detection" content="telephone=yes"/>`,
    `<link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"/>`,
    `<link rel="icon" href="/favicon-192.png" sizes="192x192" type="image/png"/>`,
    `<link rel="apple-touch-icon" href="/apple-touch-icon.png"/>`,
    `<link rel="manifest" href="/site.webmanifest"/>`,
  ];
  if (route.type === 'home') {
    tags.push(`<link rel="preload" as="image" href="/hero-mobile.webp" media="(max-width: 560px)" fetchpriority="high"/>`);
    tags.push(`<link rel="preload" as="image" href="/hero-scene.webp" media="(min-width: 561px)" fetchpriority="high"/>`);
  }
  fonts.forEach((f) => tags.push(`<link rel="preload" as="font" type="font/woff2" href="/assets/${f}" crossorigin/>`));
  tags.push(`<script type="application/ld+json">${JSON.stringify(jsonLd(route)).replace(/</g, '\\u003c')}</script>`);
  return tags.join('\n    ');
}

export function sitemapXml(lastmod) {
  const urls = allRoutes().filter((r) => r.indexable).map((r) => `  <url><loc>${abs(r.path)}</loc><lastmod>${lastmod}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robotsTxt() {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
}
