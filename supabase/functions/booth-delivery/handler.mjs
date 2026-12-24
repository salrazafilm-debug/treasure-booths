const names = new Set([
  "sheet.jpg",
  "photo0.jpg",
  "photo1.jpg",
  "photo2.jpg",
  "letter.json",
]);
const letter = "letter.json";
const codePattern = /^[a-f0-9]{48}$/;
const scopePattern = /^[0-9a-f]{64}$/;
const sidPattern = /^[a-f0-9]{24}$/;
const maxImage = 6 * 1024 * 1024;
const encode = new TextEncoder();

async function digest(text, algorithm = "SHA-256") {
  const bytes = new Uint8Array(
    await crypto.subtle.digest(algorithm, encode.encode(text)),
  );
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

async function signed(fields, secret) {
  // Match the installed Cloudinary SDK's canonical signature; API key is added afterwards.
  const canonical = Object.keys(fields)
    .sort()
    .map((key) => key + "=" + fields[key])
    .join("&");
  return { ...fields, signature: await digest(canonical + secret) };
}

async function boundedText(request, limit) {
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let body = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return body + decoder.decode();
      size += value.byteLength;
      if (size > limit) throw new Error("Body too large");
      body += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function validAsset(name, base64) {
  if (typeof base64 !== "string" || base64.length > Math.ceil(maxImage / 3) * 4)
    return false;
  const bytes = atob(base64);
  if (name !== letter)
    return (
      bytes.length <= maxImage &&
      bytes.startsWith("\xff\xd8\xff") &&
      bytes.endsWith("\xff\xd9")
    );
  if (bytes.length > 60000) return false;
  const value = JSON.parse(
    new TextDecoder("utf-8", { fatal: true }).decode(
      Uint8Array.from(bytes, (c) => c.charCodeAt(0)),
    ),
  );
  return (
    value &&
    typeof value.message === "string" &&
    value.message.length > 0 &&
    value.message.length <= 1000 &&
    typeof value.name === "string" &&
    value.name.length <= 120 &&
    Array.isArray(value.ink) &&
    (value.name || value.ink.length) &&
    value.ink.length <= 128 &&
    value.ink.reduce(
      (sum, line) => sum + (Array.isArray(line) ? line.length : 3001),
      0,
    ) <= 3000 &&
    value.ink.every(
      (line) =>
        line.length &&
        line.every(
          (point) =>
            Array.isArray(point) &&
            point.length === 2 &&
            point.every((n) => Number.isInteger(n) && n >= 0 && n <= 1000),
        ),
    )
  );
}

export function makeHandler({ env, fetcher = fetch, now = Date.now }) {
  return async (request) => {
    const origin = request.headers.get("Origin");
    const allowed = (
      env("BOOTH_DELIVERY_ORIGINS") ||
      "https://treasurebooths.com,https://www.treasurebooths.com"
    ).split(",");
    const headers = {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      Vary: "Origin",
    };
    const json = (status, data) => Response.json(data, { status, headers });
    if (origin) {
      if (!allowed.includes(origin)) return json(403, { error: "Unavailable" });
      headers["Access-Control-Allow-Origin"] = origin;
      headers["Access-Control-Allow-Headers"] =
        "content-type, apikey, authorization";
      headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    }
    if (request.method === "OPTIONS")
      return new Response(null, { status: 204, headers });
    if (request.method !== "POST") return json(405, { error: "Unavailable" });

    const url = new URL(request.url);
    if (
      url.search ||
      !/^application\/json(?:\s*;|$)/i.test(
        request.headers.get("Content-Type") || "",
      )
    ) {
      return json(400, { error: "Invalid request" });
    }
    const action = url.pathname.split("/").at(-1);
    const upstream = (url, options = {}) =>
      fetcher(url, {
        ...options,
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(25000),
      });
    const sb = env("SUPABASE_URL");
    const service = env("SUPABASE_SERVICE_ROLE_KEY");
    const anon =
      env("BOOTH_SUPABASE_PUBLISHABLE_KEY") || env("SUPABASE_ANON_KEY");
    const cloud = env("BOOTH_CLOUDINARY_CLOUD_NAME");
    const key = env("BOOTH_CLOUDINARY_API_KEY");
    const secret = env("BOOTH_CLOUDINARY_API_SECRET");
    const unavailable = () => json(404, { error: "Unavailable" });
    const database = (path, options = {}) =>
      upstream(sb + "/rest/v1/" + path, {
        ...options,
        headers: {
          apikey: service,
          Authorization: "Bearer " + service,
          ...options.headers,
        },
      });
    async function checked(response) {
      if (!response.ok) throw new Error("Upstream failure");
      return response;
    }
    try {
      if (
        !sb ||
        !service ||
        !anon ||
        !cloud ||
        !/^[a-z0-9-]+$/.test(cloud) ||
        !key ||
        !secret
      )
        return json(503, { error: "Delivery unavailable" });
      if (action === "upload") {
        const auth = request.headers.get("Authorization") || "";
        if (!/^Bearer [^\s]+$/.test(auth)) return unavailable();
        // Validate an actual user session independently of the public gateway.
        const identity = await upstream(sb + "/auth/v1/user", {
          headers: { apikey: anon, Authorization: auth },
        });
        if (!identity.ok || typeof (await identity.json())?.id !== "string")
          return unavailable();
        const administrator = await upstream(sb + "/rest/v1/rpc/is_admin", {
          method: "POST",
          headers: {
            apikey: anon,
            Authorization: auth,
            "Content-Type": "application/json",
          },
          body: "{}",
        });
        if (!administrator.ok || (await administrator.json()) !== true)
          return unavailable();
      } else if (!["list", "file"].includes(action)) return unavailable();
      let input;
      try {
        input = JSON.parse(
          await boundedText(
            request,
            action === "upload" ? Math.ceil(maxImage / 3) * 4 + 2048 : 2048,
          ),
        );
      } catch {
        return json(400, { error: "Invalid request" });
      }
      if (!input || typeof input !== "object")
        return json(400, { error: "Invalid request" });
      const { session = "", name = "" } = input;
      if (typeof session !== "string" || typeof name !== "string")
        return unavailable();
      const timestamp = Math.floor(now() / 1000);
      const cloudId =
        "treasure-booths/events/" +
        session +
        "/" +
        (name === letter ? name : name?.slice(0, -4));
      const resource = name === letter ? "raw" : "image";
      const endpoint =
        "https://api.cloudinary.com/v1_1/" + cloud + "/" + resource;
      const assetQuery = new URLSearchParams({
        session_id: "eq." + session,
        filename: "eq." + name,
      });

      if (action === "upload") {
        const { guest, host, event, data } = input;
        if (
          !sidPattern.test(session) ||
          typeof event !== "string" ||
          !scopePattern.test(event) ||
          !names.has(name) ||
          !codePattern.test(guest) ||
          !codePattern.test(host) ||
          typeof guest !== "string" ||
          typeof host !== "string" ||
          guest === host
        )
          return json(400, { error: "Invalid asset" });
        try {
          if (!validAsset(name, data))
            return json(400, { error: "Invalid asset" });
        } catch {
          return json(400, { error: "Invalid asset" });
        }
        const [guest_hash, host_hash] = await Promise.all([
          digest(guest),
          digest(host),
        ]);
        const reserved = await database("rpc/booth_cloud_reserve", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            p_session: session,
            p_event: event,
            p_guest: guest_hash,
            p_host: host_hash,
            p_name: name,
            p_content: await digest(data),
          }),
        });
        if (reserved.status === 401 || reserved.status === 403)
          return unavailable();
        const reservation = await (await checked(reserved)).json();
        if (reservation?.ready === true) return json(200, { saved: true });
        if (reservation?.ready !== false)
          throw new Error("Invalid reservation");
        const fields = await signed(
          {
            ...(env("BOOTH_CLOUDINARY_FOLDER_MODE") === "fixed"
              ? {}
              : {
                  asset_folder: "treasure-booths/events",
                  use_asset_folder_as_public_id_prefix: "false",
                }),
            overwrite: "false",
            public_id: cloudId,
            timestamp,
            type: "authenticated",
          },
          secret,
        );
        const form = new FormData();
        for (const [k, v] of Object.entries({ ...fields, api_key: key }))
          form.set(k, String(v));
        form.set(
          "file",
          "data:" +
            (name === letter ? "application/json" : "image/jpeg") +
            ";base64," +
            data,
        );
        const result = await (
          await checked(
            await upstream(endpoint + "/upload", {
              method: "POST",
              body: form,
            }),
          )
        ).json();
        if (
          result.public_id !== cloudId ||
          result.type !== "authenticated" ||
          result.resource_type !== resource
        )
          throw new Error("Unexpected upload response");
        const marked = await (
          await checked(
            await database("booth_cloud_assets?" + assetQuery, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
                Prefer: "return=representation",
              },
              body: '{"ready":true}',
            }),
          )
        ).json();
        if (marked.length !== 1 || marked[0].ready !== true)
          throw new Error("Asset not recorded");
        return json(200, { saved: true });
      }

      const { code } = input;
      if (typeof code !== "string" || !codePattern.test(code))
        return unavailable();
      if (action === "file" && (!sidPattern.test(session) || !names.has(name)))
        return unavailable();
      const hash = await digest(code);
      const linkQuery = new URLSearchParams({
        token_hash: "eq." + hash,
        select: "role,scope",
      });
      const [link] = await (
        await checked(await database("booth_cloud_links?" + linkQuery))
      ).json();
      if (!link)
        return action === "list"
          ? json(200, { files: [], next: null })
          : unavailable();
      if (link.role !== "guest" && link.role !== "host") return unavailable();
      if (
        link.role === "guest" &&
        action === "file" &&
        (link.scope !== session || name === letter)
      )
        return unavailable();
      const query =
        action === "file"
          ? assetQuery
          : new URLSearchParams({ order: "session_id,filename", limit: "100" });
      if (action === "list") {
        const offset = input.offset ?? 0;
        if (!Number.isSafeInteger(offset) || offset < 0) return unavailable();
        query.set("offset", String(offset));
      }
      if (link.role === "guest") {
        query.set("session_id", "eq." + link.scope);
        if (action === "list") query.set("filename", "neq." + letter);
      }
      query.set("ready", "eq.true");
      query.set(
        "select",
        "session_id,filename,ready,scope:booth_cloud_sessions!inner(guest_hash,host_hash,expires_at)",
      );
      query.set("scope.expires_at", "gt." + new Date(now()).toISOString());
      query.set("scope." + link.role + "_hash", "eq." + hash);
      const rows = await (
        await checked(await database("booth_cloud_assets?" + query))
      ).json();
      const permitted = rows.filter(
        (row) =>
          row.ready &&
          names.has(row.filename) &&
          sidPattern.test(row.session_id) &&
          Date.parse(row.scope?.expires_at) > now() &&
          (link.role === "host"
            ? row.scope.host_hash === hash
            : row.scope.guest_hash === hash &&
              row.session_id === link.scope &&
              row.filename !== letter),
      );
      if (action === "list")
        return json(200, {
          files: permitted.map((row) => ({
            session: row.session_id,
            name: row.filename,
          })),
          next: rows.length === 100 ? (input.offset ?? 0) + 100 : null,
        });
      if (
        !permitted.some(
          (row) => row.session_id === session && row.filename === name,
        )
      )
        return unavailable();
      const fields = {
        public_id: cloudId,
        timestamp,
        expires_at: timestamp + 90,
        type: "authenticated",
      };
      if (resource === "image") fields.format = "jpg";
      const params = new URLSearchParams({
        ...(await signed(fields, secret)),
        api_key: key,
      });
      const file = await checked(
        await upstream(endpoint + "/download?" + params),
      );
      headers["Content-Type"] =
        name === letter ? "application/json" : "image/jpeg";
      headers["Content-Disposition"] = 'attachment; filename="' + name + '"';
      return new Response(file.body, { headers });
    } catch {
      return json(502, { error: "Delivery temporarily unavailable" });
    }
  };
}
