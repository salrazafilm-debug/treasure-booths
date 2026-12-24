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

export async function openDelivery({ originURL, apiKey, code }) {
  async function call(action, params = {}) {
    const response = await fetch(
      originURL + "/functions/v1/booth-delivery/" + action,
      {
        method: "POST",
        cache: "no-store",
        headers: { apikey: apiKey, "Content-Type": "application/json" },
        body: JSON.stringify({ code, ...params }),
      },
    );
    if (!response.ok || location.hash.slice(1) !== code)
      throw new Error("Unavailable");
    return response;
  }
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

  async function page(offset) {
    const { files, next } = await (await call("list", { offset })).json();
    const main = document.querySelector("main");
    const sorted = files.toSorted(
      (a, b) =>
        a.session.localeCompare(b.session) ||
        [...photos.keys(), "letter.json"].indexOf(a.name) -
          [...photos.keys(), "letter.json"].indexOf(b.name),
    );
    for (const item of sorted) {
      const isLetter = item.name === "letter.json";
      if (!isLetter && !photos.has(item.name)) continue;
      const card = append(main, isLetter ? "article" : "section");
      const action = isLetter
        ? "Read signed letter"
        : "Download " + photos.get(item.name).toLowerCase();
      const button = append(card, "button", action);
      button.type = "button";
      const status = append(card, "p");
      status.setAttribute("role", "status");
      button.onclick = async () => {
        button.disabled = true;
        status.textContent = "";
        try {
          const file = await call("file", {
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
  }
  await page(0);
}
