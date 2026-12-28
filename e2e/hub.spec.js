import { test, expect } from '@playwright/test';
import { PRICING, money } from '../src/data/site.js';

test('card hub stays unlisted and carries a package into booking', async ({page, request}) => {
  await page.setViewportSize({width: 375, height: 812});
  await page.goto('/hub/');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^noindex/);
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/hub/');
  await page.getByRole('link', {name: 'Book now'}).click();
  for (const kind of ['digital', 'prints']) {
    const card = page.locator('.price-card').filter({hasText: PRICING[kind].name});
    await expect(card.locator('.starting-price')).toBeVisible();
    await card.locator('.hours-toggle').click();
    await card.getByRole('radio', {name: /4 hours/}).click();
    await card.locator('.card-book').click();
    await expect(page.locator('.bk-total')).toContainText(PRICING[kind].name + ' · 4 hours');
    await expect(page.locator('.bk-total .price-pop')).toHaveText(money(PRICING[kind].tiers[2]));
  }
});

test('package duration stays the same size through the foil reveal', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/hub/');
  await page.getByRole('button', {name:'Skip intro'}).click();
  const card = page.locator('.price-dark').first();
  const duration = card.locator('.package-duration');
  await duration.scrollIntoViewIfNeeded();
  await expect(card.locator('.price-foil')).toBeAttached();
  const size = await duration.evaluate(el => getComputedStyle(el).fontSize);
  await expect(card.locator('.price-foil')).toHaveCount(0, {timeout:9000});
  await expect(duration).toHaveCSS('font-size',size);
  await expect(duration).toHaveText('/ 3 hours');
});
