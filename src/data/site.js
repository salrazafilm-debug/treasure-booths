export const SITE = {
  name: 'Treasure Booths',
  url: 'https://treasurebooths.com',
  phone: '240-601-9451',
  phoneTel: '+12406019451',
  instagram: 'treasurebooths',
  instagramUrl: 'https://instagram.com/treasurebooths',
  tagline: 'Photos to treasure, forever.',
  ogImage: '/og-image.jpg',
  ogImageAlt: 'Treasure Booths photo booth rentals in Washington DC, Maryland and Virginia',
};

// How clients pay a contract's deposit (shown on their private contract page).
export const PAYMENTS = {
  depositPercent: 20, // default deposit for new contracts; editable per contract in the admin
  zelle: { phone: '240-601-9451', name: 'Anthony Salas' },
};

export const PRICING = {
  digital: { name: 'Digital Treasures', tiers: [295, 350, 405, 460] },
  prints: { name: 'Forever Treasures', tiers: [420, 470, 525, 575] },
};
export const HOURS = [2, 3, 4, 5];
export const hourLabel = (h) => (h === 5 ? '5+ hours' : h + ' hours');
export const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

const shared = ['Custom welcome screen', 'Personalized digital invitation', 'White backdrop / color choice*', 'On-site booth attendant'];
export const PRINTS_FEATURES = ['Unlimited 2×6 photo strip prints', 'Unlimited photo sessions', 'Save photos to your phone!', 'Custom photo strip design', ...shared];
export const DIGITAL_FEATURES = ['Unlimited photo sessions', 'Save photos to your phone!', 'Instant photo sharing', ...shared];

// Holiday promotion. The prices above are already the sale prices; the "regular" price shown
// crossed out is price + amount. It switches itself off at the end date (US Eastern).
export const PROMO = {
  name: 'Christmas Sale',
  amount: 150,
  endsLabel: 'Dec 31st',
  endsLong: 'December 31st',
  endsAt: Date.parse('2027-01-01T05:00:00Z'), // midnight Dec 31 → Jan 1, Eastern time
};
export const promoActiveAt = (time) => time < PROMO.endsAt;
export const regularPrice = (n) => n + PROMO.amount;

// Wording for the two package cards.
export const PACKAGE_COPY = {
  prints: { eyebrow: 'A MEMORY YOU CAN HOLD', chip: 'Prints + digital included', desc: 'Unlimited photo prints for everyone to treasure the memory forever.' },
  digital: { eyebrow: 'CAPTURE. DOWNLOAD. SHARE.', chip: 'Digital only · no prints', desc: 'Every photo sent straight to your phone to download and share.' },
};
