import { PRICING, money } from './site.js';
import { STATES, STATE_ORDER, citiesByState, countiesFor, cityLabel, countyPhrase, isIndependentCity, DC_NEIGHBORHOODS } from './locations.js';

const P = PRICING.prints.tiers;
const D = PRICING.digital.tiers;
export const priceLine = `Prints + Digital Treasures start at ${money(P[0])} for 2 hours and Digital Photos Only start at ${money(D[0])}. 3 hours is ${money(P[1])} / ${money(D[1])}, 4 hours is ${money(P[2])} / ${money(D[2])}, and 5+ hours is ${money(P[3])} / ${money(D[3])}. A white backdrop is included.`;

// ---------- FAQs ----------
export const HOME_FAQS = [
  ['How does booking work?', 'Pick Prints or Digital Only, choose your hours, and send us your event details and date. We’ll reply by email or text to talk through your date and finalize everything together. Sending a request doesn’t reserve your date or require payment.'],
  ['What’s the difference between digital and prints?', 'Digital Photos Only includes unlimited photo sessions, digital downloads, and instant photo sharing. Prints + Digital Treasures includes unlimited sessions, unlimited 2×6 photo strips, a personalized strip design, and an on-site attendant.'],
  ['How long can I book?', 'Choose 2, 3, 4, or 5+ hours. With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours.'],
  ['What backdrop do you use?', 'A white backdrop is included with every booking. You can bring your own backdrop or ask us about a specific color — just tell us in the booking form.'],
  ['Where do you travel?', 'We serve Washington, DC, Maryland, and Virginia. Enter the full venue address with your request so we can confirm coverage and share any location-related costs before you commit.'],
  ['What does the booth need at the venue?', 'Please plan for a level, sheltered area near a reliable power outlet, with room for the booth and your guests. We’ll confirm the exact footprint, access, and setup schedule with you before the event.'],
];
export const EXTRA_FAQS = [
  ['How much does a photo booth rental cost?', priceLine],
  ['Do you serve Northern Virginia (NOVA) and Tysons?', 'Yes. We serve Northern Virginia, often called NOVA, including Tysons (Tysons Corner), Reston, Arlington, Alexandria and the rest of Fairfax, Arlington, Prince William and Loudoun counties. Tell us your venue address in the booking form and we’ll confirm.'],
  ['Do you serve my city?', 'We serve Washington, DC, Maryland and Virginia, including Fairfax, Montgomery, Prince George’s, Baltimore, Anne Arundel, Prince William, Loudoun, Howard, Frederick and Arlington counties, and many more places. Tell us your venue address in the booking form and we’ll confirm.'],
  ['Which events do you work?', 'Weddings, birthdays, graduations, holiday parties, baby showers, reunions, and corporate events. If you’re planning something else worth celebrating, send us the details.'],
  ['Can I get a custom backdrop color?', 'Yes. White is included. You can bring your own backdrop or ask us about a specific color in the booking form and we’ll let you know what’s possible.'],
];
export const ALL_FAQS = [...HOME_FAQS, ...EXTRA_FAQS];

// ---------- Occasion pages ----------
export const OCCASION_PAGES = [
  {
    key: 'wedding', slug: 'wedding-photo-booth-rental', label: 'Weddings', short: 'Wedding',
    title: 'Wedding Photo Booth Rental in DC, MD & VA',
    description: 'Wedding photo booth rental in DC, Maryland & Virginia. Unlimited sessions, instant sharing and optional printed 2×6 strips. Prints from $420, digital from $325.',
    h1: 'Wedding Photo Booth Rental in DC, Maryland & Virginia',
    intro: 'A wedding is full of moments your photographer can’t be everywhere for. A Treasure Booths photo booth gives guests a place to be silly, sweet and completely themselves, and leaves you with keepsakes you never had to stage.',
    sections: [
      ['Prints or digital for your wedding', ['Prints + Digital Treasures gives guests unlimited 2×6 printed photo strips with a personalized strip design, plus an on-site attendant to keep things moving. Printed strips make easy favors and guest-book keepsakes.', 'Digital Photos Only sends photos straight to guests’ phones with instant sharing and downloads, a simple way to collect everyone’s favorites the same night.']],
      ['How many hours should you book?', ['Our packages run 2, 3, 4 or 5+ hours. A shorter booking can cover cocktail hour and the start of the reception, while longer packages keep the booth going through dinner and the dance floor. With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours.']],
      ['Backdrop and setup', ['A white backdrop is included with every booking. You can bring your own backdrop or ask about a specific color to match your wedding palette. Share your venue address in the booking form and we’ll confirm space, power and access with you before the day.']],
    ],
    faqs: [
      ['Can the booth match our wedding colors?', 'White is included, and you can bring your own backdrop or ask us about a specific color. Tell us in the booking form.'],
      ['Do guests get copies of their photos?', 'Yes. Digital Photos Only includes digital downloads and instant sharing, and Prints + Digital Treasures adds unlimited printed 2×6 strips for guests to take home.'],
      ['Do you stay for the whole reception?', 'Choose 2, 3, 4 or 5+ hours. With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours.'],
    ],
  },
  {
    key: 'birthday', slug: 'birthday-photo-booth-rental', label: 'Birthdays', short: 'Birthday',
    title: 'Birthday Photo Booth Rental in DC, MD & VA',
    description: 'Birthday photo booth rental in DC, Maryland & Virginia for milestone birthdays, sweet sixteens and kids’ parties. Prints from $420, digital from $325.',
    h1: 'Birthday Photo Booth Rental in DC, Maryland & Virginia',
    intro: 'Make the birthday feel like the main event. A photo booth gives every guest something to do between cake and candles, and gives the guest of honor a pile of photos that capture the whole party.',
    sections: [
      ['Fun at every age', ['From kids’ parties to sweet sixteens to milestone birthdays, the booth works for any crowd. Guests step in together, strike a pose, and the photos are ready to share right away.']],
      ['Choosing your package', ['Digital Photos Only is a great fit when you want everyone’s photos on their phones fast: unlimited sessions, downloads and instant sharing. Prints + Digital Treasures adds unlimited 2×6 printed strips with a personalized strip design and an on-site attendant, so guests leave with a keepsake in hand.']],
      ['Hours and setup', ['Book 2, 3, 4 or 5+ hours depending on how long the party runs. We ask for a level, sheltered spot near a power outlet with room for the booth and your guests, and we’ll confirm the details with you ahead of time.']],
    ],
    faqs: [
      ['Is the booth good for kids’ parties?', 'Yes. Guests of all ages can use it, and the booth runs unlimited sessions for the time you book.'],
      ['Can you set up at a home or backyard?', 'We can work at venues, homes and outdoor spaces as long as there is a level, sheltered area near power. We’ll confirm details with you before the event.'],
      ['How long should I book?', 'Choose 2, 3, 4 or 5+ hours. Shorter bookings suit smaller parties. With 5+ hours, you pay one flat rate. Treasure Booths decides when to wrap up after the first five hours.'],
    ],
  },
  {
    key: 'graduation', slug: 'graduation-party-photo-booth-rental', label: 'Graduations', short: 'Graduation',
    title: 'Graduation Photo Booth Rental in DC, MD & VA',
    description: 'Graduation party photo booth rental in DC, Maryland & Virginia. Capture every milestone with unlimited sessions. Prints from $420, digital from $325.',
    h1: 'Graduation Party Photo Booth Rental in DC, Maryland & Virginia',
    intro: 'Celebrate every milestone worth remembering. A graduation party photo booth lets the grad, family and friends take photos together in caps, gowns and party outfits, and keep them forever.',
    sections: [
      ['Photos the whole family wants', ['Graduations bring together classmates, relatives and friends who rarely end up in the same photo. The booth gives everyone a reason to squeeze in together, with unlimited photo sessions for the whole party.']],
      ['Prints or digital', ['Prints + Digital Treasures includes unlimited 2×6 printed strips with a personalized strip design, a natural way to give guests a keepsake from the day. Digital Photos Only sends photos straight to phones with instant sharing and downloads.']],
      ['Planning your booking', ['Pick 2, 3, 4 or 5+ hours, add your venue address, and tell us about the party in the booking form. A white backdrop is included, and you can bring your own or ask about a specific school color.']],
    ],
    faqs: [
      ['Can we use school colors?', 'You can bring your own backdrop or ask about a specific color. Tell us in the booking form and we’ll let you know what’s possible.'],
      ['Do you work outdoor graduation parties?', 'Yes, as long as there is a level, sheltered area near power. We’ll confirm the setup with you in advance.'],
      ['Can guests take the photos home?', 'Digital Photos Only includes digital downloads and instant sharing. Prints + Digital Treasures also includes unlimited 2×6 printed strips.'],
    ],
  },
  {
    key: 'party', slug: 'party-photo-booth-rental', label: 'Parties', short: 'Party',
    title: 'Party Photo Booth Rental in DC, MD & VA',
    description: 'Party photo booth rental in DC, Maryland & Virginia for holiday parties, baby showers and celebrations. Prints from $420, digital from $325. Book online.',
    h1: 'Party Photo Booth Rental in DC, Maryland & Virginia',
    intro: 'Turn up the good times. From holiday parties to baby showers to “just because” celebrations, a photo booth gives your guests something to do, something to laugh about and something to keep.',
    sections: [
      ['A centerpiece for any celebration', ['The booth, with its ring light and simple setup, fits into most spaces and keeps the party moving. Guests take unlimited photos for as long as you book.']],
      ['Pick your experience', ['Digital Photos Only means unlimited sessions, downloads and instant sharing. Prints + Digital Treasures adds unlimited printed 2×6 strips with a personalized strip design and an on-site attendant.']],
      ['Backdrops and details', ['White is included with every booking. Bring your own backdrop or ask about a specific color to match your theme. We’ll confirm the venue, power and timing with you before the party.']],
    ],
    faqs: [
      ['Do you work holiday parties and baby showers?', 'Yes. Choose “Holiday party”, “Baby shower” or “Other celebration” in the booking form and tell us about your event.'],
      ['How many guests can use the booth?', 'The booth runs unlimited sessions for the time you book, so everyone at the party can take photos.'],
      ['How much does it cost?', priceLine],
    ],
  },
  {
    key: 'corporate', slug: 'reunion-photo-booth-rental', label: 'Reunions & more', short: 'Reunion',
    title: 'Reunion & Corporate Photo Booth Rental',
    description: 'Reunion and corporate event photo booth rental in DC, Maryland & Virginia. Unlimited sessions, instant sharing, optional prints. Prints from $420, digital from $325.',
    h1: 'Reunion & Corporate Event Photo Booth Rental in DC, Maryland & Virginia',
    intro: 'Everyone, together again. Reunions, work parties and community gatherings are the perfect place for a photo booth: people reconnect, pose together and take home proof that they were there.',
    sections: [
      ['Great for getting people talking', ['A booth gives guests an easy icebreaker. Groups can step in together, and unlimited sessions mean nobody has to wait for a “perfect” photo.']],
      ['Prints and digital sharing', ['Prints + Digital Treasures includes unlimited 2×6 printed strips with a personalized strip design and an on-site attendant. Digital Photos Only includes instant sharing and digital downloads.']],
      ['Planning your event', ['Book 2, 3, 4 or 5+ hours, share the venue address, and tell us about the gathering. A white backdrop is included, and you can bring your own or ask about a specific color.']],
    ],
    faqs: [
      ['Can the strip design include our event name?', 'Prints + Digital Treasures includes a personalized strip design. Tell us what you have in mind in the booking form.'],
      ['Do you serve offices and venues across the DC area?', 'We serve Washington, DC, Maryland and Virginia. Share your venue address and we’ll confirm.'],
      ['Is there an attendant?', 'Prints + Digital Treasures includes an on-site attendant.'],
    ],
  },
];
export const occasionPath = (o) => `/${o.slug}/`;

// ---------- Location copy ----------
const stateName = (c) => (c.state === 'DC' ? 'Washington, DC' : { MD: 'Maryland', VA: 'Virginia' }[c.state]);

export function cityIntro(c, i) {
  const place = `${c.name}, ${c.state}`;
  const county = countyPhrase(c);
  const variants = [
    `${place} events deserve more than a playlist and a cake. Treasure Booths brings a photo booth with a ring light, a white backdrop and instant sharing, plus optional printed strips, to your ${c.name} venue.`,
    `Looking for a photo booth rental in ${place}? We set up for weddings, birthdays, graduations, reunions and parties across ${county}, with Prints starting at ${money(P[0])} and Digital Only starting at ${money(D[0])}.`,
    `From banquet halls to backyards, Treasure Booths brings the photo booth to you. Book 2, 3, 4 or 5+ hours in ${c.name} and your guests can take unlimited photos for as long as you booked.`,
    `Treasure Booths is a photo booth rental company serving ${c.name} and the rest of ${c.region}. Choose Prints for strips guests can hold, or Digital Only for instant sharing to their phones.`,
  ];
  return variants[i % variants.length] + (c.aka ? ` ${c.name} is also known as ${c.aka}.` : '');
}

export function cityFaqs(c) {
  const place = `${c.name}, ${c.state}`;
  const county = countyPhrase(c);
  return [
    [`Do you offer photo booth rentals in ${place}?`, `Yes. Treasure Booths serves ${c.name} and the surrounding area in ${county}. Share your venue address in the booking form and we’ll confirm availability and any location-related costs before you commit.`],
    [`How much does a photo booth rental in ${c.name} cost?`, priceLine],
    [`What events do you cover in ${c.name}?`, `Weddings, birthdays, graduations, holiday parties, baby showers, reunions and corporate events. Tell us about your ${c.name} event in the booking form.`],
    [`How do I book a photo booth in ${c.name}?`, 'Fill out the booking form on this page with your event details. No payment is due when you send it. We’ll reply by email or text to talk through your date and confirm everything.'],
  ];
}

export function hubIntro(code) {
  if (code === 'DC') return 'Treasure Booths brings photo booth rentals to events all over Washington, DC. From rowhouse parties to ballrooms and rooftops, our booth comes to you with a ring light, a white backdrop, unlimited sessions and your choice of instant sharing or printed strips.';
  if (code === 'MD') return 'Treasure Booths serves events across Maryland, including Montgomery, Prince George’s, Baltimore, Anne Arundel, Howard and Frederick counties, and many more places. Find your city below, or book directly.';
  if (code === 'VA') return 'Treasure Booths serves events across Northern Virginia (NOVA), including Tysons, Reston, Arlington and Alexandria, and Fairfax, Prince William, Loudoun and Arlington counties, plus many more places. Find your city below, or book directly.';
}

export function hubFaqs(code) {
  const name = STATES[code].name;
  return [
    [`Do you offer photo booth rentals in ${name}?`, `Yes. Treasure Booths serves ${name}. Browse the cities below, or tell us your venue address in the booking form and we’ll confirm.`],
    [`How much does a photo booth rental in ${name} cost?`, priceLine],
    ['What’s included?', 'Unlimited photo sessions and a white backdrop with every booking. Digital Photos Only adds downloads and instant sharing; Prints + Digital Treasures adds unlimited 2×6 printed strips, a personalized strip design and an on-site attendant.'],
    ['How do I book?', 'Use the booking form on this page. No payment is due when you send it, and we’ll reply by email or text to confirm your date.'],
  ];
}

export { STATES, STATE_ORDER, citiesByState, countiesFor, cityLabel, isIndependentCity, DC_NEIGHBORHOODS, stateName };
