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

export const PRICING = {
  digital: { name: 'Digital Treasures', tiers: [250, 290, 345, 400] },
  prints: { name: 'Forever Treasures', tiers: [345, 395, 450, 550] },
};
export const HOURS = [2, 3, 4, 5];
export const hourLabel = (h) => (h === 5 ? '5+ hours' : h + ' hours');
export const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);

export const PRINTS_FEATURES = ['Unlimited photo sessions', 'Unlimited 2×6 printed photo strips', 'Personalized strip design', 'On-site attendant'];
export const DIGITAL_FEATURES = ['Unlimited photo sessions', 'Digital downloads', 'Instant photo sharing'];

// Holiday promotion. The prices above are already the sale prices; the "regular" price shown
// crossed out is price + amount. It switches itself off at the end date (US Eastern).
export const PROMO = {
  name: 'Christmas Sale',
  amount: 125,
  endsLabel: 'Dec 31st',
  endsLong: 'December 31st',
  endsAt: Date.parse('2027-01-01T05:00:00Z'), // midnight Dec 31 → Jan 1, Eastern time
};
export const promoActiveAt = (time) => time < PROMO.endsAt;
export const regularPrice = (n) => n + PROMO.amount;
