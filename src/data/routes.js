import { SITE, PRICING, money } from './site.js';
import { STATES, STATE_ORDER, CITIES, DC, cityLabel } from './locations.js';
import { OCCASION_PAGES, occasionPath, ALL_FAQS, cityFaqs, hubFaqs } from './content.js';

const brand = ' | Treasure Booths';
const home = ['Home', '/'];
const P0 = money(PRICING.prints.tiers[0]);
const D0 = money(PRICING.digital.tiers[0]);

// Every page on the site. `indexable: false` pages are left out of the sitemap and marked noindex.
export function allRoutes() {
  const routes = [];
  routes.push({ path: '/hub/', type: 'cardHub', title: 'Photo Booth Packages & Booking' + brand, description: 'Compare photo booth packages and request your date in DC, Maryland or Virginia.', indexable: false, crumbs: [] });
  routes.push({ path: '/', type: 'home', title: 'Photo Booth Rental in DC, MD & VA' + brand, description: `Photo booth rentals for weddings, birthdays, graduations & parties in DC, Maryland & Northern Virginia (NOVA). Prints from ${P0}, digital from ${D0}. Book online.`, crumbs: [] });
  routes.push({ path: '/pricing/', type: 'pricing', title: 'Photo Booth Rental Prices in DC, MD & VA' + brand, description: `Simple photo booth rental pricing: prints from ${P0}, digital from ${D0}. 2, 3, 4 or 5+ hours with a white backdrop included. Serving DC, Maryland & Virginia.`, crumbs: [home, ['Pricing']] });
  routes.push({ path: '/about/', type: 'about', title: 'About Treasure Booths | Photo Booths in DC, MD & VA', description: 'Meet Bruce & Elena, the soulmates behind Treasure Booths. Honest pricing, clear communication and people-first photo booth rentals in DC, Maryland & Virginia.', crumbs: [home, ['About']] });
  routes.push({ path: '/faq/', type: 'faq', title: 'Photo Booth Rental FAQs' + brand, description: 'Answers about booking, pricing, prints vs digital, backdrops and travel for Treasure Booths photo booth rentals in DC, Maryland & Virginia.', crumbs: [home, ['FAQs']], faqs: ALL_FAQS });
  routes.push({ path: '/service-areas/', type: 'areas', title: 'Photo Booth Rental Service Areas: DC, MD & VA' + brand, description: 'Treasure Booths provides photo booth rentals in Washington DC, Maryland and Virginia. Find your city and book your date.', crumbs: [home, ['Service areas']] });
  routes.push({ path: '/book/', type: 'book', title: 'Book a Photo Booth Rental in DC, MD & VA' + brand, description: 'Request your date with Treasure Booths. Choose prints or digital, 2 to 5+ hours and your backdrop. No payment is due when you send the form.', crumbs: [home, ['Book']] });

  OCCASION_PAGES.forEach((o) => routes.push({
    path: occasionPath(o), type: 'occasion', occasion: o, title: o.title + brand, description: o.description,
    crumbs: [home, [o.label]], faqs: o.faqs,
  }));

  // Washington, DC (city + hub in one)
  routes.push({
    path: DC.path, type: 'dc', city: DC, title: 'Photo Booth Rental in Washington, DC' + brand,
    description: `Photo booth rental in Washington, DC for weddings, birthdays, graduations & parties. Prints from ${P0}, digital from ${D0}. Book Treasure Booths today.`,
    crumbs: [home, ['Service areas', '/service-areas/'], ['Washington, DC']], faqs: cityFaqs({ name: 'Washington', state: 'DC', county: 'Washington, DC' }),
  });
  ['MD', 'VA'].forEach((code) => routes.push({
    path: STATES[code].path, type: 'hub', code,
    title: (code === 'VA' ? 'Photo Booth Rental in Northern Virginia (NOVA) & VA' : `Photo Booth Rental in ${STATES[code].name}`) + brand,
    description: code === 'VA' ? `Photo booth rental in Northern Virginia (NOVA) and Virginia: Tysons, Reston, Arlington, Alexandria & more. Prints from ${P0}, digital from ${D0}. Book online.` : `Photo booth rental in ${STATES[code].name}: weddings, birthdays, graduations & parties. Find your city, then book Treasure Booths. Prints from ${P0}, digital from ${D0}.`,
    crumbs: [home, ['Service areas', '/service-areas/'], [STATES[code].name]], faqs: hubFaqs(code),
  }));
  CITIES.forEach((city, index) => routes.push({
    path: city.path, type: 'city', city, index,
    title: `Photo Booth Rental in ${cityLabel(city)}` + brand,
    description: `Photo booth rental in ${cityLabel(city)}${city.aka ? ` (${city.aka})` : ''} for weddings, birthdays, graduations & parties. Prints from ${P0}, digital from ${D0}. Book Treasure Booths today.`,
    crumbs: [home, ['Service areas', '/service-areas/'], [STATES[city.state].name, STATES[city.state].path], [city.name]],
    faqs: cityFaqs(city),
  }));
  routes.push({ path: '/privacy/', type: 'privacy', title: 'Privacy notice' + brand, description: 'How Treasure Booths handles the details you send with a booking request.', indexable: false, crumbs: [] });
  routes.push({ path: '/terms/', type: 'terms', title: 'Booking terms' + brand, description: 'Booking terms for Treasure Booths photo booth rentals.', indexable: false, crumbs: [] });
  // Private app pages: prerendered as empty shells that load their code on demand. Never indexed or followed.
  routes.push({ path: '/admin/', type: 'admin', title: 'Bookings admin' + brand, description: 'Private bookings admin for Treasure Booths.', indexable: false, private: true, crumbs: [] });
  routes.push({ path: '/contract/', type: 'contract', title: 'Your photo booth contract' + brand, description: 'Your Treasure Booths booking contract.', indexable: false, private: true, crumbs: [] });
  return routes.map((r) => ({ indexable: true, ...r }));
}

export function findRoute(pathname) {
  let p = pathname.split('?')[0].split('#')[0];
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return allRoutes().find((r) => r.path === p) || { path: p, type: 'notfound', title: 'Page not found' + brand, description: 'This page could not be found.', indexable: false, crumbs: [] };
}

export { SITE, STATE_ORDER };
