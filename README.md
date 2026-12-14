# Treasure Booths

Marketing and booking-request website for Treasure Booths, a photo booth company serving DC, Maryland and Virginia. React + Vite, hosted as a static site on GitHub Pages (Vercel config included).

## How booking works

A visitor picks Prints or Digital Only, 2 / 3 / 4 / 5+ hours and a backdrop (white is included; custom is by request), fills in their event details, and the form is **emailed to the business** through [Web3Forms](https://web3forms.com) (free tier) and, once Supabase is configured, **saved to a private bookings database**.

The private admin at `/admin/` (magic-link sign-in, Supabase Row Level Security) lists every request with Accept / Decline / Reschedule / Confirm / Message buttons that email the client (Resend), and a contract builder. Clients get a private `/contract/#<token>` link to review, draw-sign and pay the deposit by card (Square) or Zelle. Setup steps: **[ADMIN_SETUP.md](ADMIN_SETUP.md)**.

Prices (`defaultPricing` in `src/main.jsx`): Digital 2h $325, 3h $365, 4h $420, 5+h $475. Prints 2h $420, 3h $470, 4h $525, 5+h $575. The 5+ hour tier is unlimited time.

### Turning on the email form

1. Create a free access key at web3forms.com using the email address that should receive requests.
2. In GitHub: Settings → Secrets and variables → Actions → **Variables** → New repository variable named `WEB3FORMS_KEY` with the key as its value. (The key is designed to be public in the page source.)
3. Push to `main` (or re-run the workflow). On Vercel, add the same value as the environment variable `VITE_WEB3FORMS_KEY`.

Until a key is set, the Send button falls back to opening a pre-filled text message to 240-601-9451.

## SEO and static pages

`npm run build` builds the app, then prerenders every page (home, pricing, about, FAQs, service areas, booking, 5 occasion pages, Washington DC, Maryland and Virginia hubs, and one page for each of the 21 largest cities served (including Tysons / Tysons Corner) (every other place we serve is named on the site without its own page; add a name to `PAGE_CITIES` in `src/data/locations.js` to give it one)) to static HTML in `dist/` with its own title, description, canonical URL, Open Graph / Twitter preview tags (`public/og-image.jpg`, 1200×630) and JSON-LD structured data. It also writes `sitemap.xml`, `robots.txt` and `404.html`.

- Add or edit cities and counties in `src/data/locations.js`, page copy in `src/data/content.js`, and the page list/meta in `src/data/routes.js`.
- Prices live in `src/data/site.js` and flow into the pages, the structured data and the booking form.

## Run locally

```sh
npm ci
npm run dev       # dev server
npm run build     # production build into dist/
npm test          # Playwright browser tests (set CHROMIUM_PATH if needed)
```

## Deploy

The live site is https://treasurebooths.com (GitHub Pages custom domain; DNS: four A records to GitHub Pages IPs and a `www` CNAME to `salrazafilm-debug.github.io`).

- **GitHub Pages:** `.github/workflows/pages.yml` builds and deploys on every push to `main` (Settings → Pages → Source: GitHub Actions).
- **Vercel:** `vercel.json` builds the same static site at the domain root.

## Contact details on the site

Phone 240-601-9451 · Instagram @treasurebooths

## Images

`public/booth-full.webp` is the booth image used in the hero and booking preview; `public/treasure-booths-logo.webp` is the gold wordmark used as the signature at the bottom. Occasion photos in `public/events/` are inspiration images, not from past Treasure Booths events. The wordmark and icon are provisional.

Travel cost is not part of the listed prices: it is added to the package total based on the event location and confirmed with the customer before booking. The booking email shows the total as "$X + travel".
