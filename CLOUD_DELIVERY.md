# Cloudinary delivery

GitHub Pages serves the static gallery. A Supabase Edge Function hosts the upload and read endpoints. Supabase stores role-separated token hashes, immutable event/session bindings, and file readiness. Session expiry starts at the first reservation. The booth uses its existing administrator sign-in and queue. Old jobs and links keep the original Supabase path.

## Configuration

- Set BOOTH_CLOUDINARY_CLOUD_NAME, BOOTH_CLOUDINARY_API_KEY and BOOTH_CLOUDINARY_API_SECRET in Supabase Edge Function secrets.
- The runtime uses SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY. BOOTH_SUPABASE_PUBLISHABLE_KEY can override the anon key used for the admin check.
- BOOTH_CLOUDINARY_FOLDER_MODE defaults to dynamic mode and places assets in treasure-booths/events. Explicitly set fixed only for a verified fixed-folder product environment.
- BOOTH_DELIVERY_ORIGINS defaults to https://treasurebooths.com and https://www.treasurebooths.com. Set comma-separated exact origins for an approved preview or domain change.
- Set TREASURE_BOOTHS_CLOUDINARY_DELIVERY=1 in the process launching the booth. The provider is set when a guest approves a new delivery. Existing jobs retain their provider.

## Deployment order

1. In the existing Supabase project, verify the original admin and booth migrations are present. Apply only supabase/migrations/20261224000100_cloudinary_delivery.sql through the usual migration process or SQL editor.
2. Configure the secrets in that project. From the website repository deploy with supabase functions deploy booth-delivery --project-ref sfiqulwxfkqzzrzpvgfs --no-verify-jwt. The function authorizes public gallery codes and verifies that upload callers are administrators. The JWT gateway is disabled to allow gallery bearer codes and the public Supabase key.
3. Release the website through the existing main-branch Pages workflow. Verify /photos/ serves delivery.js before enabling Cloudinary jobs.
4. Build and update the booth using its existing packaging instructions. Set $env:TREASURE_BOOTHS_CLOUDINARY_DELIVERY = "1" in PowerShell and launch the booth from that shell. Connect the existing website admin under Events and enable Guest QR delivery for the designated test event. Demo and rehearsal mode stay local. Use approved synthetic media in a delivery-enabled test session. Confirm guest and host links in separate browser sessions, open an actual saved JPEG, then verify that a late letter appears only on the host link.
5. To roll back new jobs, unset the booth flag and restart the updated booth. Leave the Edge Function, tables and dual-provider gallery live for links already issued through Cloudinary. Do not reinstall a build whose positional delivery inserts predate the added SQLite columns. Keep a copy of the booth data before rollout. Existing Cloudinary retries remain pinned to Cloudinary.

Each new gallery session expires after 30 days. The server checks authorization, readiness and expiry per request, then proxies data without forwarding the origin URL. Cloudinary signatures last 90 seconds. Host links confer access on the holder. There is no historical letter backfill or automatic deletion from Cloudinary. Photo files are limited to 6 MiB each and letters to 60,000 bytes. Unsuccessful work retries after one minute while the booth is connected. Supabase SQL and the real provider connection require a separately authorized staging check before live use.

Run the isolated mock check from the website folder with node scripts/test-cloud-delivery.mjs "<booth checkout>/build/sample-event/sheet.jpg". Use a synthetic fixture produced by check_keepsake.py. The check intercepts all browser requests outside loopback, simulates Cloudinary and Supabase, and compares the downloaded file bytes with the fixture.

## Access model and release isolation

Anyone holding the guest link can see that session’s JPEGs. Anyone holding the host link can see the event’s photos and letters. The host link does not verify a person’s identity. Website administrators are trusted booth operators authorized across events. Their JWTs must identify a Supabase user and pass the existing is_admin check. They cannot write the new tables directly through the authenticated role. The reservation function runs as the server service role and atomically fixes each token’s role and scope, each session’s event and tokens, and each file’s canonical base64 fingerprint.

The delivery key needs signed uploads of authenticated image and raw assets and authenticated download access in the dedicated product environment and folder. The application does not call Cloudinary’s Admin, Provisioning or Permissions APIs or delete assets. Cloudinary documents Media Library User with a folder Contributor role as an all-plan candidate for adding and downloading assets. Verify that this role can perform both API operations in the target plan before rollout. Enterprise custom roles can restrict API methods. Keep account management credentials out of deployment.

Base the release on the then-current main after a separately authorized fetch. Start a dedicated release worktree there and copy only public/photos/index.html, public/photos/delivery.js, supabase/functions/booth-delivery/, the Cloudinary migration, scripts/test-cloud-delivery.mjs, and this guide. Append only the booth-delivery function stanza to the target branch’s supabase/config.toml. Review the resulting diff against main and rerun the isolated download test there. The production gallery has no pilot dependency. The eight historical website commits, original pilot SDK dependency, and unrelated hero, gallery and booking changes are optional for this release. The booth side is based on upgrade/guest-experience and needs its local SQLite delivery changes and existing letter workflow.

The handler disables caching and referrers and does not log secrets or signed URLs. Link codes travel in the fragment and request body, not API query strings. Production proxy and vendor log retention settings were not inspected. Scope enforcement was tested locally with mocks. Deno bundling, database grants and transaction behavior, Cloudinary duplicate-upload responses, folder-role permissions, and the real provider’s download path still require staging validation.

## Custom guest gallery addresses

Apply 20261224000200_booth_gallery_aliases.sql in staging first. Set a dedicated
BOOTH_GALLERY_CODE_SECRET of at least 32 characters from a secure random source
in Edge Function Secrets. Keep this value stable for already-issued custom codes.
Deploy the booth-delivery function from the same working tree, then publish the
gallery page and GitHub Pages 404 route together. The updated booth can set an
address once a Cloudinary guest session is ready and the booth admin is signed in.

Test an unused hyphenated address with a 10–72 character custom code. Confirm the
short address opens the code-entry page, incorrect codes are denied, the correct
code saves the original guest JPEG, and neither a letter nor a different session
can be read. Check the wrong-code cooldown in Postgres, then regression-test
existing guest and host links. A newly generated address exposes no bearer token.
Custom addresses resolve to one guest session. Host codes are unchanged. On
GitHub Pages, the entered short URL redirects to the gallery unlock page.
