import { test, expect } from "@playwright/test";
test("style, free invitation and upgrade across device sizes", async ({
  page,
}, info) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("tb-xmas-popup-2026", "1"),
  );
  const rows = [];
  await page.route("**/rest/v1/bookings", (r) => {
    rows.push(r.request().postDataJSON());
    return r.fulfill({ status: 201 });
  });
  await page.route("**/functions/v1/**", (r) => r.fulfill({ json: {} }));
  await page.route("https://api.web3forms.com/**", (r) =>
    r.fulfill({ json: { success: true } }),
  );
  await page.goto("/");
  const price = async () =>
    Number(
      (await page.locator(".bk-total strong").innerText()).replace("$", ""),
    );
  const start = await price();
  await expect(page.getByText("Digital invitation", { exact: true })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Digital invitation/ })).toHaveCount(0);
  expect(await price()).toBe(start);
  await page.getByLabel(/Guest letters/).check();
  expect(await price()).toBe(start + 75);
  await page.getByLabel(/Animated welcome/).check();
  expect(await price()).toBe(start + 115);
  for (const width of [320, 375, 390, 560, 600, 820, 1024, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    const opening = page.locator(".booth-opening");
    expect(
      await opening.evaluate((root) =>
        [...root.querySelectorAll(".opening-rates a,.booth-intro h1")].every(
          (item) => {
            const box = item.getBoundingClientRect();
            return (
              box.left >= 0 &&
              box.right <= innerWidth &&
              item.scrollWidth <= item.clientWidth + 1
            );
          },
        ),
      ),
    ).toBeTruthy();
    await page
      .locator("#prints")
      .screenshot({ path: info.outputPath("prints-" + width + ".png") });
    await page
      .locator(".booth-opening")
      .screenshot({ path: info.outputPath("hero-" + width + ".png") });
  }
  const prints = page.locator("#prints");
  await expect(prints.getByRole("heading")).toHaveText("Custom photo prints for all your parties and events!");
  await expect(prints.getByRole("img")).toHaveCount(3);
  await expect(prints.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".opening-book")).toHaveText("BOOK NOW");
  await expect(page.locator(".nav-book svg")).toHaveCount(0);
  await page.getByRole("link", { name: "See Extra Treasures" }).click();
  await expect(page).toHaveURL(/#extra-treasures$/);
  await page.getByLabel("Your name").fill("Sample Guest");
  await page.getByLabel("Email address").fill("test@example.com");
  await page.getByLabel("Phone number").fill("2025550123");
  await page.getByLabel("Event date").fill("2090-12-20");
  await page
    .getByLabel("Event location (address)")
    .fill("Example Hall, 100 Main St, Washington DC 20001");
  await page.locator(".consent input").check();
  await page.getByRole("button", { name: /send form/i }).click();
  await expect(page.locator(".party-summary")).toContainText(
    "Animated welcome",
  );
  expect(rows).toHaveLength(1);
  expect(rows[0].quoted_total).toBe(start + 115);
  expect(rows[0].notes).toContain("Animated welcome (+$40)");
  expect(rows[0].notes).toContain("Guest letters (+$75)");
});
