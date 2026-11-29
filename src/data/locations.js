// Service areas: the 15 largest cities on the original list (by 2020 census population), plus Washington, DC.
// Keeping this list short on purpose: each city gets its own page, so only add places with real events behind them.
export const SITE_URL = 'https://treasurebooths.com';

export const STATES = {
  DC: { code: 'DC', name: 'Washington, DC', label: 'Washington, DC', path: '/photo-booth-rental-washington-dc/' },
  MD: { code: 'MD', name: 'Maryland', label: 'Maryland', path: '/photo-booth-rental-maryland/' },
  VA: { code: 'VA', name: 'Virginia', label: 'Virginia', path: '/photo-booth-rental-virginia/' },
};
export const STATE_ORDER = ['DC', 'MD', 'VA'];

// [city, state, county]. Independent Virginia cities are listed as "City of X".
const RAW = [
  ['Alexandria', 'VA', 'City of Alexandria'],
  ['Arlington', 'VA', 'Arlington County'],
  ['Baltimore', 'MD', 'Baltimore City'],
  ['Bethesda', 'MD', 'Montgomery County'],
  ['Columbia', 'MD', 'Howard County'],
  ['Dundalk', 'MD', 'Baltimore County'],
  ['Ellicott City', 'MD', 'Howard County'],
  ['Frederick', 'MD', 'Frederick County'],
  ['Gaithersburg', 'MD', 'Montgomery County'],
  ['Glen Burnie', 'MD', 'Anne Arundel County'],
  ['Reston', 'VA', 'Fairfax County'],
  ['Rockville', 'MD', 'Montgomery County'],
  ['Silver Spring', 'MD', 'Montgomery County'],
  ['Towson', 'MD', 'Baltimore County'],
  ['Waldorf', 'MD', 'Charles County'],
];

export const slugify = (s) => s.toLowerCase().replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const REGION_BY_COUNTY = {
  'Montgomery County': 'the Maryland suburbs of Washington, DC',
  "Prince George's County": 'the Maryland suburbs of Washington, DC',
  'Anne Arundel County': 'the Baltimore area',
  'Baltimore City': 'the Baltimore area',
  'Baltimore County': 'the Baltimore area',
  'Howard County': 'the Baltimore area',
  'Harford County': 'the Baltimore area',
  'Frederick County': 'Frederick County and Western Maryland',
  'Calvert County': 'Southern Maryland',
  'Charles County': 'Southern Maryland',
  "St. Mary's County": 'Southern Maryland',
  'Talbot County': "Maryland's Eastern Shore",
  "Queen Anne's County": "Maryland's Eastern Shore",
  'Dorchester County': "Maryland's Eastern Shore",
  'Caroline County': "Maryland's Eastern Shore",
  'Kent County': "Maryland's Eastern Shore",
};

export const CITIES = RAW.map(([name, state, county]) => {
  const slug = `${slugify(name)}-${state.toLowerCase()}`;
  let region = REGION_BY_COUNTY[county];
  if (state === 'VA') region = 'Northern Virginia';
  if (state === 'MD' && county === 'Kent County') region = "Maryland's Eastern Shore";
  return { name, state, county, slug, path: `/photo-booth-rental-${slug}/`, region };
});

// Washington, DC is the one city that is also its own hub page.
export const DC = {
  name: 'Washington', state: 'DC', county: 'District of Columbia', slug: 'washington-dc',
  path: STATES.DC.path, region: 'the District of Columbia',
};
export const DC_NEIGHBORHOODS = [
  'Capitol Hill', 'Georgetown', 'Dupont Circle', 'Adams Morgan', 'Navy Yard', 'U Street', 'Shaw', 'NoMa',
  'Foggy Bottom', 'Columbia Heights', 'Brookland', 'Anacostia',
];

export const cityLabel = (c) => (c.state === 'DC' ? 'Washington, DC' : `${c.name}, ${c.state}`);

export function citiesByState(code) {
  return CITIES.filter((c) => c.state === code);
}

// Cities grouped by county, counties sorted by how many cities we serve in them (then A–Z).
export function countiesFor(code) {
  const map = new Map();
  citiesByState(code).forEach((c) => {
    if (!map.has(c.county)) map.set(c.county, []);
    map.get(c.county).push(c);
  });
  return [...map.entries()]
    .map(([county, cities]) => ({ county, slug: slugify(county), cities }))
    .sort((a, b) => b.cities.length - a.cities.length || a.county.localeCompare(b.county));
}

export function nearbyCities(city, max = 8) {
  const same = CITIES.filter((c) => c.county === city.county && c.slug !== city.slug);
  const rest = CITIES.filter((c) => c.state === city.state && c.county !== city.county && c.slug !== city.slug);
  return [...same, ...rest].slice(0, max);
}

export const isIndependentCity = (c) => c.county.startsWith('City of');
export const countyPhrase = (c) => (isIndependentCity(c) ? `the ${c.county}` : c.county);
