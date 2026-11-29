// Service areas. Every place we serve is named on the site, but only the largest cities get a dedicated page
// (a page per tiny town would be thin content). Add a name to PAGE_CITIES to give a place its own page.
export const SITE_URL = 'https://treasurebooths.com';

export const STATES = {
  DC: { code: 'DC', name: 'Washington, DC', label: 'Washington, DC', path: '/photo-booth-rental-washington-dc/' },
  MD: { code: 'MD', name: 'Maryland', label: 'Maryland', path: '/photo-booth-rental-maryland/' },
  VA: { code: 'VA', name: 'Virginia', label: 'Virginia', path: '/photo-booth-rental-virginia/' },
};
export const STATE_ORDER = ['DC', 'MD', 'VA'];

export const PAGE_CITIES = new Set(['Baltimore', 'Arlington', 'Alexandria', 'Columbia', 'Waldorf', 'Silver Spring', 'Frederick', 'Ellicott City', 'Glen Burnie', 'Gaithersburg', 'Bethesda', 'Dundalk', 'Rockville', 'Reston', 'Towson', 'Bowie', 'Annapolis', 'Severn', 'Pasadena', 'Severna Park']);

// [city, state, county]. Independent Virginia cities are listed as "City of X".
const RAW = [
  ['Accokeek', 'MD', "Prince George's County"],
  ['Alexandria', 'VA', 'City of Alexandria'],
  ['Annapolis', 'MD', 'Anne Arundel County'],
  ['Arlington', 'VA', 'Arlington County'],
  ['Arnold', 'MD', 'Anne Arundel County'],
  ['Baltimore', 'MD', 'Baltimore City'],
  ['Bel Air', 'MD', 'Harford County'],
  ['Beltsville', 'MD', "Prince George's County"],
  ['Bethesda', 'MD', 'Montgomery County'],
  ['Bowie', 'MD', "Prince George's County"],
  ['Brandywine', 'MD', "Prince George's County"],
  ['California', 'MD', "St. Mary's County"],
  ['Cambridge', 'MD', 'Dorchester County'],
  ['Catonsville', 'MD', 'Baltimore County'],
  ['Centreville', 'MD', "Queen Anne's County"],
  ['Chesapeake Beach', 'MD', 'Calvert County'],
  ['Chestertown', 'MD', 'Kent County'],
  ['Chevy Chase', 'MD', 'Montgomery County'],
  ['Clinton', 'MD', "Prince George's County"],
  ['College Park', 'MD', "Prince George's County"],
  ['Columbia', 'MD', 'Howard County'],
  ['Crofton', 'MD', 'Anne Arundel County'],
  ['Davidsonville', 'MD', 'Anne Arundel County'],
  ['Denton', 'MD', 'Caroline County'],
  ['Dundalk', 'MD', 'Baltimore County'],
  ['Dunkirk', 'MD', 'Calvert County'],
  ['Easton', 'MD', 'Talbot County'],
  ['Edgewater', 'MD', 'Anne Arundel County'],
  ['Elkridge', 'MD', 'Howard County'],
  ['Ellicott City', 'MD', 'Howard County'],
  ['Essex', 'MD', 'Baltimore County'],
  ['Fairfax', 'VA', 'Fairfax County'],
  ['Falls Church', 'VA', 'City of Falls Church'],
  ['Fort Washington', 'MD', "Prince George's County"],
  ['Frederick', 'MD', 'Frederick County'],
  ['Gaithersburg', 'MD', 'Montgomery County'],
  ['Glen Burnie', 'MD', 'Anne Arundel County'],
  ['Greenbelt', 'MD', "Prince George's County"],
  ['Herndon', 'VA', 'Fairfax County'],
  ['Huntingtown', 'MD', 'Calvert County'],
  ['Hyattsville', 'MD', "Prince George's County"],
  ['La Plata', 'MD', 'Charles County'],
  ['Landover', 'MD', "Prince George's County"],
  ['Largo', 'MD', "Prince George's County"],
  ['Laurel', 'MD', "Prince George's County"],
  ['Leonardtown', 'MD', "St. Mary's County"],
  ['Lexington Park', 'MD', "St. Mary's County"],
  ['Lusby', 'MD', 'Calvert County'],
  ['Manassas', 'VA', 'City of Manassas'],
  ['McLean', 'VA', 'Fairfax County'],
  ['Mitchellville', 'MD', "Prince George's County"],
  ['North Beach', 'MD', 'Calvert County'],
  ['Odenton', 'MD', 'Anne Arundel County'],
  ['Olney', 'MD', 'Montgomery County'],
  ['Owings', 'MD', 'Calvert County'],
  ['Oxon Hill', 'MD', "Prince George's County"],
  ['Pasadena', 'MD', 'Anne Arundel County'],
  ['Potomac', 'MD', 'Montgomery County'],
  ['Prince Frederick', 'MD', 'Calvert County'],
  ['Reston', 'VA', 'Fairfax County'],
  ['Rockville', 'MD', 'Montgomery County'],
  ['Severn', 'MD', 'Anne Arundel County'],
  ['Severna Park', 'MD', 'Anne Arundel County'],
  ['Silver Spring', 'MD', 'Montgomery County'],
  ['Solomons', 'MD', 'Calvert County'],
  ['Springfield', 'VA', 'Fairfax County'],
  ['St. Michaels', 'MD', 'Talbot County'],
  ['Stevensville', 'MD', "Queen Anne's County"],
  ['Suitland', 'MD', "Prince George's County"],
  ['Takoma Park', 'MD', 'Montgomery County'],
  ['Towson', 'MD', 'Baltimore County'],
  ['Upper Marlboro', 'MD', "Prince George's County"],
  ['Vienna', 'VA', 'Fairfax County'],
  ['Waldorf', 'MD', 'Charles County'],
  ['Wheaton', 'MD', 'Montgomery County'],
  ['Woodbridge', 'VA', 'Prince William County'],
];

export const slugify = (s) => s.toLowerCase().replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const REGION_BY_COUNTY = {
  'Montgomery County': 'the Maryland suburbs of Washington, DC',
  "Prince George's County": 'the Maryland suburbs of Washington, DC',
  'Anne Arundel County': 'the Anne Arundel County area',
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

export const ALL_PLACES = RAW.map(([name, state, county]) => {
  const slug = `${slugify(name)}-${state.toLowerCase()}`;
  let region = REGION_BY_COUNTY[county];
  if (state === 'VA') region = 'Northern Virginia';
  if (state === 'MD' && county === 'Kent County') region = "Maryland's Eastern Shore";
  return { name, state, county, slug, path: `/photo-booth-rental-${slug}/`, region, page: PAGE_CITIES.has(name) };
});
// Cities with their own page.
export const CITIES = ALL_PLACES.filter((c) => c.page);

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
  return ALL_PLACES.filter((c) => c.state === code);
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
