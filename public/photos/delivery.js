// Sample the paper border only. No photos or palette data leave the page.
function tintFromPrint(image) {
  if (document.body.dataset.tinted || !image.naturalWidth) return;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 32;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(image, 0, 0, 32, 32);
  const pixels = ctx.getImageData(0, 0, 32, 32).data;
  const shades = [];
  for (let i = 0; i < 1024; i++) {
    if (i%32 > 1 && i%32 < 30 && i >= 64 && i < 960) continue;
    const rgb = [...pixels.slice(i*4, i*4+3)];
    shades.push({rgb, chroma:Math.max(...rgb)-Math.min(...rgb)});
  }
  shades.sort((a,b)=>b.chroma-a.chroma);
  const colour = start => [0,1,2].map(c=>Math.round(
    shades.slice(start,start+45).reduce((sum,p)=>sum+p.rgb[c],0)/45
  )).join(" ");
  document.body.style.setProperty("--dye", colour(4));
  document.body.style.setProperty("--wash", colour(105));
  document.body.dataset.tinted = "yes";
}
const photos = new Map([
  ["sheet.jpg", "Photo strip"],
  ["photo0.jpg", "Original photo 1"],
  ["photo1.jpg", "Original photo 2"],
  ["photo2.jpg", "Original photo 3"],
]);
const append = (parent, tag, text) => {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  parent.append(element);
  return element;
};

export async function openDelivery({ originURL, apiKey, code, slug }) {
  const sessions = new Map();
  const seen = new Set();
  let lastLoadedOffset = 0;
  let refreshing = false;
  const active = () => slug ? new URLSearchParams(location.search).get("gallery") === slug : location.hash.slice(1) === code;

  function getSession(id) {
    if (sessions.has(id)) return sessions.get(id);
    const chapter = append(document.querySelector("main"), "section");
    chapter.className = "gallery-chapter";
    append(chapter, "h2", "Photo session " + (sessions.size + 1));
    const files = append(chapter, "div");
    files.className = "gallery-files";
    const originals = append(files, "details");
    originals.hidden = true;
    append(originals, "summary", "Original photos");
    const result = { files, originals, chapter };
    sessions.set(id, result);
    return result;
  }


  async function call(action, params = {}) {
    const response = await fetch(
      originURL + "/functions/v1/booth-delivery/" + action,
      {
        method: "POST",
        cache: "no-store",
        signal: AbortSignal.timeout(action === "list" ? 9000 : 35000),
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ code, ...(slug ? {slug} : {}), ...params }),
      },
    );
    if (!response.ok || !active())
      throw new Error("Unavailable");
    return response;
  }
  const previewFiles = new WeakMap();
  const loaded = new WeakMap();
  async function showPhoto(image) {
    try {
      const file = await call("file", previewFiles.get(image));
      const blob = await file.blob();
      if (!image.isConnected || !active()) return;
      const source = URL.createObjectURL(blob);
      const info = previewFiles.get(image);
      if (info.name === "sheet.jpg") {
        image.onload = () => tintFromPrint(image);
        if (!slug && sessions.size === 1) loaded.set(image, blob);
      }
      const release = () => URL.revokeObjectURL(source);
      image.addEventListener("load", release, { once: true });
      image.addEventListener("error", release, { once: true });
      image.src = source;
    } catch {
      image.hidden = true;
    }
  }

  const previewObserver = "IntersectionObserver" in window
    ? new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          previewObserver.unobserve(entry.target);
          void showPhoto(entry.target);
        }
      }, { rootMargin: "100px" })
    : null;
  addEventListener("pagehide", () => previewObserver?.disconnect(), { once: true });

  function showLetter(card, record) {
    append(card, "p", record.message).style.whiteSpace = "pre-wrap";
    if (record.ink.length) {
      const canvas = append(card, "canvas");
      canvas.width = 1000;
      canvas.height = 240;
      canvas.style.maxWidth = "100%";
      canvas.setAttribute("aria-label", "Handwritten signature");
      const drawing = canvas.getContext("2d");
      drawing.strokeStyle = "#651327";
      drawing.lineWidth = 5;
      for (const line of record.ink) {
        drawing.beginPath();
        for (const [x, y] of line) drawing.lineTo(x, y * 0.24);
        drawing.stroke();
      }
    }
    append(card, "strong", record.name);
  }

  async function page(offset, refresh = false) {
    const { files, next } = await (await call("list", { offset })).json();
    const sorted = [...files].sort(
      (a, b) =>
        a.session.localeCompare(b.session) ||
        [...photos.keys(), "letter.json"].indexOf(a.name) -
          [...photos.keys(), "letter.json"].indexOf(b.name),
    );
    for (const item of sorted) {
      const isLetter = item.name === "letter.json";
      if (!isLetter && !photos.has(item.name)) continue;
      const itemKey = item.session + "/" + item.name;
      if (seen.has(itemKey)) continue;
      seen.add(itemKey);
      const { files, originals, chapter } = getSession(item.session);
      const isOriginal = !isLetter && item.name !== "sheet.jpg";
      if (isOriginal) originals.hidden = false;
      const container = isLetter ? chapter : isOriginal ? originals : files;
      const card = append(container, isLetter ? "article" : "div");
      card.className = isLetter ? "gallery-letter" : "gallery-download";
      let image;
      if (isLetter) {
        append(card, "h3", "A letter to keep");
      } else {
        image = append(card, "img");
        image.className = isOriginal ? "gallery-preview gallery-original" : "gallery-preview";
        image.alt = photos.get(item.name);
        image.decoding = "async";
        previewFiles.set(image, { session: item.session, name: item.name });
        if (previewObserver) previewObserver.observe(image);
        else void showPhoto(image);
      }
      const action = isLetter
        ? "Read signed letter"
        : isOriginal ? "Download " + photos.get(item.name).toLowerCase() : "Save photo";
      const button = append(card, "button", action);
      button.type = "button";
      const status = append(card, "p");
      status.setAttribute("role", "status");
      button.onclick = async () => {
        button.disabled = true;
        status.textContent = "";
        try {
          const cached = loaded.get(image);
          if (cached && navigator.share && navigator.canShare && /iPhone|iPad|Android/.test(navigator.userAgent)) {
            const files = [new File([cached], item.name, {type:"image/jpeg"})];
            if (navigator.canShare({files})) {
              try { await navigator.share({files}); return; }
              catch (err) { if (err.name === "AbortError") return; }
            }
          }
          const file = cached ? new Response(cached) : await call("file", {
            session: item.session,
            name: item.name,
          });
          if (isLetter) {
            showLetter(card, await file.json());
            button.hidden = true;
          } else {
            const object = URL.createObjectURL(await file.blob());
            const link = append(card, "a");
            link.href = object;
            link.download = item.name;
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(object), 60000);
            status.textContent = "Download started";
          }
        } catch {
          status.textContent = "This file is currently unavailable.";
        } finally {
          button.disabled = false;
        }
      };
    }
    if (refresh && offset !== lastLoadedOffset) return next;
    if (!refresh) lastLoadedOffset = Math.max(lastLoadedOffset, offset);
    const more = document.getElementById("more-photos");
    more.hidden = next === null;
    more.onclick = async () => {
      more.disabled = true;
      try {
        await page(next);
      } catch {
        document.getElementById("status").textContent =
          "Couldn’t load more files. Try again.";
      } finally {
        more.disabled = false;
      }
    };
    return next;
  }
  await page(0);
  if (seen.size || slug) {
    const timer = setInterval(async () => {
      if (refreshing || document.hidden || !active()) return;
      refreshing = true;
      try {
        let offset = 0;
        do {
          const next = await page(offset, true);
          if (seen.size) document.getElementById("status").textContent = "";
          if (!Number.isSafeInteger(next) || next <= offset || next > lastLoadedOffset) break;
          offset = next;
        } while (offset <= lastLoadedOffset);
      } catch {
        // Keep the current gallery visible during a temporary interruption.
      } finally {
        refreshing = false;
      }
    }, slug ? 12000 : 30000);
    addEventListener("pagehide", () => clearInterval(timer), { once: true });
  }
}
