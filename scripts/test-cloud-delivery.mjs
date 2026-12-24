import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import { makeHandler } from "../supabase/functions/booth-delivery/handler.mjs";

const sb = "https://test.invalid";
const config = {
  SUPABASE_URL: sb,
  SUPABASE_SERVICE_ROLE_KEY: "fake-service",
  SUPABASE_ANON_KEY: "fake-public",
  BOOTH_CLOUDINARY_CLOUD_NAME: "mock",
  BOOTH_CLOUDINARY_API_KEY: "fake-key",
  BOOTH_CLOUDINARY_API_SECRET: "fake-secret",
  BOOTH_GALLERY_CODE_SECRET: "test-only-alias-secret-not-production",
  BOOTH_DELIVERY_ORIGINS: "http://127.0.0.1",
};
const guest = "a".repeat(48),
  host = "b".repeat(48),
  otherGuest = "c".repeat(48),
  otherHost = "d".repeat(48);
const first = "1".repeat(24),
  second = "2".repeat(24);
const links = new Map(),
  sessions = new Map(),
  rows = new Map(),
  assets = new Map(),
  aliases = new Map();
let time = Date.UTC(2026, 0, 1),
  uploadCount = 0,
  failUpload = false,
  failMark = false;
const jpeg = await readFile(process.argv[2]); // Generated fixture from the local demo.
const note = Buffer.from(
  JSON.stringify({
    name: "Sample guest",
    message: "A private test note",
    ink: [
      [
        [1, 2],
        [3, 4],
      ],
    ],
  }),
);
const ok = (data) => Response.json(data);
function verifySignature(fields, ignored = []) {
  const entries = [...fields.entries()].filter(
    ([key]) => !["api_key", "signature", ...ignored].includes(key),
  );
  entries.sort(([a], [b]) => a.localeCompare(b));
  assert.equal(
    fields.get("signature"),
    createHash("sha256")
      .update(
        entries.map(([k, v]) => k + "=" + v).join("&") +
          config.BOOTH_CLOUDINARY_API_SECRET,
      )
      .digest("hex"),
  );
}
const fetcher = async (target, options) => {
  const url = new URL(target);
  if (url.origin === sb) {
    if (url.pathname.endsWith("/auth/v1/user")) {
      return ["Bearer mock-admin", "Bearer mock-user"].includes(
        options.headers.Authorization,
      )
        ? ok({ id: "synthetic-id" })
        : new Response(null, { status: 401 });
    }
    if (url.pathname.endsWith("/rpc/is_admin"))
      return ok(options.headers.Authorization === "Bearer mock-admin");
    assert.equal(options.headers.Authorization, "Bearer fake-service");
    const q = url.searchParams;
    if (url.pathname.endsWith("/rpc/booth_gallery_alias_exists")) {
      return ok(aliases.has(JSON.parse(options.body).p_slug));
    }
    if (url.pathname.endsWith("/rpc/booth_event_site_set")) {
      const {p_slug,p_host,p_code,p_event} = JSON.parse(options.body);
      if (links.get(p_host)?.scope !== p_event || links.get(p_host)?.role !== "host") return ok(false);
      aliases.set(p_slug, {guest:p_host, hash:p_code});
      return ok(true);
    }
    if (url.pathname.endsWith("/rpc/booth_gallery_alias_set")) {
      const {p_slug, p_session, p_guest, p_code} = JSON.parse(options.body);
      if (sessions.get(p_session)?.guest_hash !== p_guest ||
          aliases.has(p_slug) && aliases.get(p_slug).guest !== p_guest) return ok(false);
      aliases.set(p_slug, { guest: p_guest, hash: p_code });
      return ok(true);
    }
    if (url.pathname.endsWith("/rpc/booth_gallery_alias_check")) {
      const {p_slug, p_code} = JSON.parse(options.body);
      const alias = aliases.get(p_slug);
      return ok(alias?.hash === p_code ? alias.guest : null);
    }
    if (url.pathname.endsWith("/rpc/booth_cloud_reserve")) {
      const {
        p_session: sid,
        p_event: event,
        p_guest: g,
        p_host: h,
        p_name: name,
        p_content: content,
      } = JSON.parse(options.body);
      const usable = (hash, role, scope) =>
        [...links].every(
          ([id, entry]) =>
            (id !== hash || (entry.role === role && entry.scope === scope)) &&
            (entry.role !== role || entry.scope !== scope || id === hash),
        );
      const denied = () => new Response(null, { status: 403 });
      if (g === h || !usable(g, "guest", sid) || !usable(h, "host", event))
        return denied();
      const scope = sessions.get(sid);
      if (
        scope &&
        (scope.guest_hash !== g ||
          scope.host_hash !== h ||
          scope.event !== event ||
          Date.parse(scope.expires_at) <= time)
      )
        return denied();
      const asset = rows.get(sid + "/" + name);
      if (asset && asset.content_hash !== content) return denied();
      links.set(h, { role: "host", scope: event });
      links.set(g, { role: "guest", scope: sid });
      if (!scope)
        sessions.set(sid, {
          guest_hash: g,
          host_hash: h,
          event,
          expires_at: new Date(time + 86400000).toISOString(),
        });
      if (!asset)
        rows.set(sid + "/" + name, {
          session_id: sid,
          filename: name,
          content_hash: content,
          ready: false,
        });
      return ok({ ready: asset?.ready ?? false });
    }
    if (url.pathname.endsWith("/booth_cloud_links")) {
      const link = links.get(q.get("token_hash").slice(3));
      return ok(link ? [link] : []);
    }
    const result = [...rows.values()].filter(
      (row) =>
        (!q.has("session_id") ||
          q.get("session_id") === "eq." + row.session_id) &&
        (!q.get("filename")?.startsWith("eq.") ||
          q.get("filename") === "eq." + row.filename),
    );
    if (options.method === "PATCH" && failMark)
      return new Response(null, { status: 503 });
    if (options.method === "PATCH")
      result.forEach((row) => Object.assign(row, JSON.parse(options.body)));
    // Exercise the handler's second check by deliberately including wrong-role and expired rows.
    return ok(
      result.map((row) => ({ ...row, scope: sessions.get(row.session_id) })),
    );
  }
  assert.equal(url.origin, "https://api.cloudinary.com");
  assert.equal(options.redirect, "error");
  if (url.pathname.endsWith("/upload")) {
    if (failUpload) return new Response(null, { status: 503 });
    uploadCount++;
    const form = options.body;
    assert.equal(options.headers.Authorization, "Basic " + btoa("fake-key:fake-secret"));
    assert.equal(form.get("type"), "authenticated");
    assert.equal(form.get("overwrite"), "false");
    const public_id = form.get("public_id");
    if (!assets.has(public_id))
      assets.set(
        public_id,
        Buffer.from(form.get("file").split(",")[1], "base64"),
      );
    return ok({
      public_id,
      type: "authenticated",
      resource_type: url.pathname.includes("/raw/") ? "raw" : "image",
    });
  }
  assert.ok(url.pathname.endsWith("/download"));
  verifySignature(url.searchParams);
  assert.equal(
    Number(url.searchParams.get("expires_at")) -
      Number(url.searchParams.get("timestamp")),
    90,
  );
  return new Response(assets.get(url.searchParams.get("public_id")));
};
const handler = makeHandler({
  env: (name) => config[name],
  fetcher,
  now: () => time,
});
const call = (action, body, token) =>
  handler(
    new Request(sb + "/functions/v1/booth-delivery/" + action, {
      method: "POST",
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
const upload = (
  session,
  name,
  code,
  owner,
  data,
  token = "mock-admin",
  event = (session === second ? "f" : "9").repeat(64),
) =>
  call(
    "upload",
    {
      session,
      event,
      name,
      guest: code,
      host: owner,
      data: data.toString("base64"),
    },
    token,
  );
assert.equal(
  (await upload(first, "sheet.jpg", guest, host, jpeg, "wrong")).status,
  404,
);
assert.equal(
  (await upload(first, "letter.json", guest, host, Buffer.from("{}"))).status,
  400,
);
failUpload = true;
assert.equal((await upload(first, "sheet.jpg", guest, host, jpeg)).status, 502);
assert.equal(
  (await call("file", { code: guest, session: first, name: "sheet.jpg" }))
    .status,
  404,
);
failUpload = false;
assert.equal((await upload(first, "sheet.jpg", guest, host, jpeg)).status, 200);
assert.equal((await upload(first, "sheet.jpg", guest, host, jpeg)).status, 200);
assert.equal(uploadCount, 1);
assert.equal(
  (await upload(first, "sheet.jpg", otherGuest, otherHost, jpeg)).status,
  404,
);
for (const [id, g, h] of [
  [first, guest, host],
  [second, otherGuest, otherHost],
]) {
  assert.equal((await upload(id, "sheet.jpg", g, h, jpeg)).status, 200);
  assert.equal((await upload(id, "letter.json", g, h, note)).status, 200);
}
for (const [code, session, name] of [
  [guest, first, "letter.json"],
  [guest, second, "sheet.jpg"],
  [host, second, "letter.json"],
  [host, second, "sheet.jpg"],
  [otherGuest, first, "sheet.jpg"],
  ["e".repeat(48), first, "sheet.jpg"],
  ["bad", first, "sheet.jpg"],
])
  assert.equal((await call("file", { code, session, name })).status, 404);
const alias = {slug:"sample-event", code:"ClientCode!25", session:first, guest};
assert.equal((await call("alias-set", alias)).status, 404);
assert.equal((await call("alias-set", {...alias, guest: host}, "mock-admin")).status, 404);
assert.equal((await call("alias-set", alias, "mock-admin")).status, 200);
assert.equal((await call("alias-status", {slug:alias.slug})).status, 200);
assert.equal((await call("alias-status", {slug:"another-event"})).status, 404);
assert.equal((await call("alias-set", {...alias, session:second, guest:otherGuest}, "mock-admin")).status, 404);
assert.equal((await call("list", {...alias,code:"wrong-code!"})).status, 404);
assert.equal((await call("file", {...alias, name:"letter.json"})).status, 404);
assert.equal((await call("file", {...alias, session:second, name:"sheet.jpg"})).status, 404);
const eventSite = {slug:"print-party",code:"PrivateEvent42",event:"9".repeat(64),host};
assert.equal((await call("event-set",eventSite)).status,404);
assert.equal((await call("event-set",eventSite,"mock-admin")).status,200);
const pin = {slug:eventSite.slug,code:eventSite.code};
const prints = (await (await call("list",pin)).json()).files;
assert.deepEqual(prints,[{session:first,name:"sheet.jpg"}]);
assert.equal((await call("file",{...pin,session:second,name:"sheet.jpg"})).status,404);
assert.equal((await call("file",{...pin,session:first,name:"sheet.jpg"})).status,200);
for (const name of ["letter.json","photo0.jpg"])
  assert.equal((await call("file",{...pin,session:first,name})).status,404);
const namedPhoto = await call("file", {...alias, name:"sheet.jpg"});
assert.equal(namedPhoto.status, 200);
assert.deepEqual(Buffer.from(await namedPhoto.arrayBuffer()), jpeg);

const third = "3".repeat(24),
  thirdGuest = "7".repeat(48);
assert.equal(
  (await upload(first, "photo0.jpg", otherGuest, otherHost, jpeg)).status,
  404,
);
assert.equal((await upload(third, "sheet.jpg", guest, host, jpeg)).status, 404);
assert.equal(
  (await upload(third, "sheet.jpg", thirdGuest, guest, jpeg)).status,
  404,
);
assert.equal(
  (
    await upload(
      third,
      "sheet.jpg",
      thirdGuest,
      host,
      jpeg,
      "mock-admin",
      "8".repeat(64),
    )
  ).status,
  404,
);
assert.equal(
  (await upload(third, "sheet.jpg", thirdGuest, host, jpeg, "mock-user"))
    .status,
  404,
);
assert.equal(
  (await upload(third, "sheet.jpg", thirdGuest, host, jpeg)).status,
  200,
);
assert.equal(
  (await call("file", { code: host, session: third, name: "sheet.jpg" }))
    .status,
  200,
);
assert.equal(
  (await call("file", { code: guest, session: third, name: "sheet.jpg" }))
    .status,
  404,
);
assert.equal(
  (
    await upload(
      first,
      "letter.json",
      guest,
      host,
      Buffer.from(
        JSON.stringify({ name: "Someone", message: "Overwrite", ink: [] }),
      ),
    )
  ).status,
  404,
);
assert.equal(
  (
    await call("file", {
      code: host,
      session: first,
      name: "../../sheet.jpg",
      url: "https://untrusted.invalid",
    })
  ).status,
  404,
);
assert.equal(
  (
    await handler(
      new Request(sb + "/functions/v1/booth-delivery/list", { method: "GET" }),
    )
  ).status,
  405,
);
const cors = await handler(
  new Request(sb + "/functions/v1/booth-delivery/list", {
    method: "OPTIONS",
    headers: { Origin: "https://untrusted.invalid" },
  }),
);
assert.equal(cors.status, 403);
assert.equal(cors.headers.has("Access-Control-Allow-Origin"), false);
const uploadedBefore = assets.size;
failMark = true;
assert.equal(
  (await upload(first, "photo0.jpg", guest, host, jpeg)).status,
  502,
);
assert.equal(
  (await call("file", { code: guest, session: first, name: "photo0.jpg" }))
    .status,
  404,
);
failMark = false;
assert.equal(
  (await upload(first, "photo0.jpg", guest, host, jpeg)).status,
  200,
);
assert.equal(assets.size, uploadedBefore + 1);
assert.equal(
  (await call("file", { code: guest, session: first, name: "photo0.jpg" }))
    .status,
  200,
);
const owner = await call("file", {
  code: host,
  session: first,
  name: "letter.json",
});
assert.equal(owner.status, 200);
assert.deepEqual(Buffer.from(await owner.arrayBuffer()), note);
assert.equal(owner.headers.has("Location"), false);
assert.equal(owner.headers.get("Cache-Control"), "private, no-store");
assert.deepEqual((await (await call("list", { code: guest })).json()).files, [
  { session: first, name: "sheet.jpg" },
  { session: first, name: "photo0.jpg" },
]);
assert.deepEqual(
  (await (await call("list", { code: "e".repeat(48) })).json()).files,
  [],
);

const server = createServer(async (req, res) => {
  const path = new URL(req.url, "http://127.0.0.1").pathname;
  if (path === "/treasure-booths-logo.webp") {
    res.setHeader("Content-Type","image/webp");
    res.end(await readFile("public"+path));
    return;
  }
  if (path === "/photos/" || path === "/photos/delivery.js") {
    res.setHeader(
      "Content-Type",
      path.endsWith(".js") ? "text/javascript" : "text/html",
    );
    res.end(
      await readFile(
        "public" + path + (path.endsWith("/") ? "index.html" : ""),
      ),
    );
  } else {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ channel: "msedge" });
  const page = await browser.newPage({ acceptDownloads: true });
  await page.route("**/*", async (route) => {
    const request = route.request(),
      url = new URL(request.url());
    if (url.hostname === "127.0.0.1") return route.continue();
    if (url.pathname.includes("/functions/v1/booth-delivery/")) {
      const response = await call(
        url.pathname.split("/").at(-1),
        request.postDataJSON(),
      );
      return route.fulfill({
        status: response.status,
        headers: Object.fromEntries(response.headers),
        body: Buffer.from(await response.arrayBuffer()),
      });
    }
    if (url.pathname.endsWith("/rpc/booth_download")) {
      return route.fulfill({
        json:
          request.postDataJSON().code === guest
            ? [
                [
                  "/object/sign/booth-private/" +
                    first +
                    "/sheet.jpg?token=fake",
                ],
              ]
            : [],
      });
    }
    if (url.pathname.includes("/object/sign/booth-private/"))
      return route.fulfill({ contentType: "image/jpeg", body: jpeg });
    return route.abort();
  });
  const home = "http://127.0.0.1:" + server.address().port + "/photos/#";
  await page.goto(home.replace("/photos/#", "/photos/?event=Staging+Celebration"));
  await page.getByLabel("Gallery access code").fill("PARTY-" + guest);
  await page.getByRole("button", { name: "Open gallery" }).click();
  await page.waitForURL(url => url.hash === "#" + guest);
  await page.getByRole("heading", { name: "Staging Celebration" }).waitFor();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Save photo" }).click(),
  ]);
  assert.equal(download.suggestedFilename(), "sheet.jpg");
  assert.deepEqual(await readFile(await download.path()), jpeg);
  assert.equal(
    await page.getByRole("button", { name: "Read signed letter" }).count(),
    0,
  );
  await page.getByRole("link", { name: "Save photo strip" }).waitFor();
  const guestSession = page.locator(".gallery-chapter");
  await guestSession.locator("img[alt='Photo strip'][src^='blob:']").waitFor();
  assert.equal(await guestSession.count(), 1);
  await guestSession.getByText("Original photos", { exact: true }).click();
  await guestSession.getByRole("button", { name: "Download original photo 1" }).waitFor();
  if (process.env.TREASURE_GUESTBOOK_SCREENSHOT) {
    await guestSession.locator("img.gallery-original[src^='blob:']").waitFor();
    await page.screenshot({ path: process.env.TREASURE_GUESTBOOK_SCREENSHOT, fullPage: true });
  }
  await page.goto("about:blank");
  await page.goto(home + host);
  await page.locator(".gallery-chapter .gallery-letter").getByRole("button", { name: "Read signed letter" }).click();
  await page.getByText("A private test note").waitFor();
  assert.equal(await page.locator("canvas").count(), 1);
  await page.goto(home.replace("/photos/#", "/photos/?gallery=sample-event"));
  await page.getByLabel("Gallery access code").fill("wrong-code!");
  await page.getByRole("button", { name: "Open gallery" }).click();
  await page.getByText("This gallery could not be opened.", { exact: false }).waitFor();
  await page.getByLabel("Gallery access code").fill(alias.code);
  await page.getByRole("button", { name: "Open gallery" }).click();
  await page.getByRole("button", { name: "Save photo" }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Read signed letter" }).count(), 0);
  assert.equal(new URL(page.url()).hash, "");

  await page.setViewportSize({width:390,height:844});
  await page.goto("about:blank");
  let polls=0;
  await page.route("**/rest/v1/rpc/booth_download", route=>route.fulfill({json:[]}));
  await page.route("**/booth-delivery/list",route=>++polls===1
    ? route.fulfill({json:{files:[],next:null}}) : route.fallback());
  await page.goto(home.replace("/photos/#","/photos/?event=Cloudinary+delivery+verification#")+guest);
  await page.getByText("Developing your photos…").waitFor();
  await page.locator("body[data-tinted] .gallery-preview:not(.gallery-original)").first().waitFor({timeout:10000});
  assert.ok(polls>=2);
  assert.equal(await page.locator("footer a").count(),2);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  assert.doesNotMatch(await page.locator("body").innerText(),/offline|attendant|delivery|cloudinary|verification/i);
  await page.waitForTimeout(1200);
  if(process.env.TREASURE_PHONE_SCREENSHOT) await page.screenshot({path:process.env.TREASURE_PHONE_SCREENSHOT,fullPage:true});
  time += 86400001;
  assert.equal(
    (await call("file", { code: host, session: first, name: "letter.json" }))
      .status,
    404,
  );
  console.log(
    "Mocked uploads, retries, legacy gallery, saved JPEG, custom code, guest denial, host letters, cross-event denial, and expiry passed.",
  );
} finally {
  await browser?.close();
  server.close();
}
