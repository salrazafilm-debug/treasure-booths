# Bookings admin, emails, contracts and deposits: setup

The code for all of this is in the repo. It only works once these one-time steps are done in Supabase, Resend, Stripe and GitHub. Nothing secret goes in the repo or in chat: secret keys go straight into Supabase.

| What | Where it lives |
| --- | --- |
| Database tables, security rules, contract functions | `supabase/migrations/` (two files, run in order) |
| Client emails (received, accepted, declined, rescheduled, confirmed, contract, message, deposit receipt) | `supabase/functions/booking-received`, `supabase/functions/send-booking-email` |
| Signed-copy email to the client, and alerts to you (contract signed, Zelle reported, card deposit paid) | `supabase/functions/contract-notify`, `supabase/functions/stripe-webhook`, `supabase/functions/_shared/notify.ts` |
| Card deposits | `supabase/functions/stripe-checkout`, `supabase/functions/stripe-webhook` (old Square functions are kept but unused) |
| Admin page | https://treasurebooths.com/admin/ (`src/admin/`) |
| Client contract page | `https://treasurebooths.com/contract/#<token>` (`src/contract/`) |
| Zelle details and default deposit % | `PAYMENTS` in `src/data/site.js` |
| Default contract terms | `src/contract/terms.js` (review these; each contract keeps its own copy and can be edited) |

## 1. Database (Supabase, project `sfiqulwxfkqzzrzpvgfs`)

1. Open the Supabase dashboard → **SQL Editor** → New query.
2. Paste the whole file `supabase/migrations/20261213000000_admin_bookings.sql` and **Run**, then do the same with `20261213000100_service_role_grants.sql`.
3. Add yourself as the admin (use the email you will sign in with):
   ```sql
   insert into public.admin_users (email) values ('your-email@example.com');
   ```
   The admin list is only readable by Supabase itself, so your email is never in the website or the repo.

Or, with the Supabase MCP connected in Claude Code, ask Claude to apply the migration.

## 2. Admin sign-in (magic link)

1. **Authentication → Users → Add user → Create new user** with the same admin email (tick *Auto confirm*).
2. **Authentication → Sign In / Providers**: keep **Email** on, and turn **off** "Allow new users to sign up". The admin page never creates accounts, and only emails in `admin_users` can see anything even if someone did sign up.
3. **Authentication → URL Configuration**: Site URL `https://treasurebooths.com`, and add these Redirect URLs:
   - `https://treasurebooths.com/admin/`
   - `http://localhost:5173/admin/` (only if you test locally)

## 3. Website build variables (GitHub)

Repo → **Settings → Secrets and variables → Actions → Variables** → New repository variable:

- `SUPABASE_ANON_KEY` = the **anon / publishable** key from Supabase → Project Settings → API Keys. It is public by design.
- `SUPABASE_URL` (optional) = `https://sfiqulwxfkqzzrzpvgfs.supabase.co`

Then re-run the "Deploy Treasure Booths to GitHub Pages" workflow (or push to `main`). Until the anon key is set, the site keeps working exactly as before (Web3Forms email only) and `/admin/` says it is not set up.

Never put the **service_role** key anywhere in the website or GitHub.

## 4. Emails (Resend)

1. Revoke the Resend key that was pasted in chat earlier: resend.com → API Keys.
2. resend.com → **Domains → Add domain** → `mail.treasurebooths.com`. Add the DNS records Resend shows at your DNS provider and wait for **Verified**.
3. Create a new API key with **Sending access** for that domain only.
4. Supabase → **Edge Functions → Secrets** (Project Settings → Edge Functions), add:
   - `RESEND_API_KEY` = the new key
   - `EMAIL_FROM` = `Treasure Booths <bookings@mail.treasurebooths.com>` (optional; this is the default)
   - `EMAIL_REPLY_TO` = the inbox where client replies should go (optional but recommended)
   - `ADMIN_NOTIFY_EMAIL` = where your own alerts go: contract signed, Zelle reported, deposit paid (optional; defaults to `EMAIL_REPLY_TO`)
   - `SITE_URL` = `https://treasurebooths.com` (optional; default)

Web3Forms stays on as your "new request" alert email.

## 5. Card deposits (Stripe)

Each card checkout charges that contract's own deposit (whatever you set in the contract editor), read from the database, so the price always matches the contract.

1. Stripe Dashboard → **Developers → API keys**. Copy the **Secret key** (`sk_test_…` while testing, `sk_live_…` when live).
2. Add Supabase Edge Function secret `STRIPE_SECRET_KEY` = that key.
3. Stripe Dashboard → **Developers → Webhooks → Add endpoint**:
   - URL: `https://sfiqulwxfkqzzrzpvgfs.supabase.co/functions/v1/stripe-webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`
   - Copy the endpoint's **Signing secret** (`whsec_…`) and add secret `STRIPE_WEBHOOK_SECRET` = it.
4. Optional sales tax: once Stripe Tax has your origin address and registrations, add secret `STRIPE_AUTOMATIC_TAX` = `true`. Stripe then adds tax on top of the deposit at checkout.

Each payment also creates a Stripe invoice/receipt for the client. Test and live mode each need their own key and webhook endpoint.

When a client pays by card, Stripe marks the contract paid automatically, the booking becomes **Confirmed**, the client gets a "You're booked" receipt and you get an alert. Zelle payments (to 240-601-9451, Anthony Salas) show as "pending" when the client taps "I sent the Zelle payment", and you get an alert; check your bank, then press **Mark deposit paid** in the admin (it confirms the booking and emails the receipt).

## 6. Deploy the Edge Functions

In a terminal in this repo:

```sh
npx supabase login
npx supabase functions deploy booking-received --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt
npx supabase functions deploy send-booking-email --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt
npx supabase functions deploy contract-notify --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt
npx supabase functions deploy stripe-checkout --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt
npx supabase functions deploy stripe-webhook --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt
```

`--no-verify-jwt` is intended: each function checks its caller itself (admin sign-in, a contract's secret token, or Stripe's signature).

## How it works day to day

1. A client sends the booking form → it is emailed to you (Web3Forms), saved to the database, and the client gets a branded "we got your request" email.
2. Open https://treasurebooths.com/admin/, sign in with the emailed link, pick the booking.
3. **Accept / Decline / Reschedule / Confirm / Message**: each can add a personal note and emails the client. A red "Same date" tag warns when another accepted or confirmed booking has that date (dates are not blocked automatically).
4. **Contract**: opens a builder pre-filled from the request (package, hours, price, date, time, location, backdrop). Add venue name, guest count, travel fee, discount, deposit (20% by default) and notes; the preview on the right is exactly what the client sees. **Send to client** emails them their private link.
5. The client reviews the agreement, taps the signature box to **type** their name (three script styles) or **draw** it with a finger, pen or mouse, and signs. They get an emailed copy, you get an alert, and they pay the deposit by card (Stripe) or Zelle. After signing, the link becomes their contract and receipt; only someone with the link (them and you) can open it. Signed contracts are locked: to change one, **Void** it and send a new one.
6. When the deposit is in (automatically for card, **Mark deposit paid** for Zelle or cash), the booking is confirmed and the client gets their receipt.

## Before going live, check

- The default contract terms in `src/contract/terms.js` match how you run things (deposit refunds, setup time, space and power needs). Each contract can also be edited before sending.
- Send yourself a test booking from the live site, accept it, send a contract to your own email, sign it on your phone, and try both payment options with a Stripe test key (`sk_test_…`) and card 4242 4242 4242 4242 first.
