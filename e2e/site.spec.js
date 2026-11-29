import {test,expect} from '@playwright/test';
test('layout, pricing and the booking form on desktop and mobile',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://api.web3forms.com/submit',async route=>{const body=route.request().postDataJSON();expect(body.access_key).toBe('b0c8a8d8-454a-447a-b8b1-610ebb494a5a');expect(body.package).toContain('Forever Treasures');expect(body.hours).toBe('5+ hours');expect(body.total).toBe('$550');expect(body.event_date).toBe('2090-12-20');await route.fulfill({json:{success:true}});});
 await page.goto('/');await expect(page.getByRole('heading',{level:1})).toContainText('Photo Booth');
 for(const vp of [{width:1440,height:1000},{width:390,height:844}]){await page.setViewportSize(vp);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();}
 await expect(page.locator('#why')).toContainText('Bruce & Elena');
 await expect(page.locator('#packages .price-card').first()).toContainText('$395');await expect(page.locator('#packages .price-card').nth(1)).toContainText('$290');await expect(page.locator('#packages .hours-list')).toHaveCount(0);await page.locator('#packages .hours-toggle').first().click();await expect(page.locator('#packages .hours-list')).toContainText('$345');await page.locator('#packages .hours-list button',{hasText:'4 hours'}).click();await expect(page.locator('#packages .price-card').first()).toContainText('$450');await expect(page.locator('#packages .price-card').nth(1)).toContainText('$345');await expect(page.locator('#packages .price-card').first()).toContainText('Forever Treasures');
 await expect(page.getByRole('link',{name:/book now/i}).first()).toBeVisible();await expect(page.getByRole('heading',{name:'We keep things simple for you'})).toBeVisible();await expect(page.locator('#faq')).not.toContainText('past bookings');await expect(page.locator('#book')).not.toContainText('SAVE THE DATE');
 const fullBtn=page.getByRole('button',{name:'View full booth'}).first();await fullBtn.evaluate(el=>el.scrollIntoView({block:'center'}));await fullBtn.click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.locator('.calendar')).toHaveCount(0);await expect(page.locator('.event-track .event-card')).toHaveCount(10);await expect(page.locator('.event-track')).toHaveCSS('animation-name','eventLoop');
 await page.locator('#book').scrollIntoViewIfNeeded();
 await page.getByText('Prints',{exact:true}).click();
 await expect(page.locator('.bk-select')).toContainText('4 hours');await page.locator('.bk-select').click();await page.getByText('2 hours',{exact:true}).last().click();await expect(page.locator('.bk-total strong')).toHaveText('$345');await expect(page.locator('.bk-cards.four')).toHaveCount(0);
 await page.locator('.bk-select').click();await page.getByText('5+ hours',{exact:true}).last().click();await expect(page.locator('.bk-total strong')).toHaveText('$550');
 await page.getByText('Custom',{exact:true}).click();await page.getByLabel('Tell us about it').fill('Sage green');
 await page.getByLabel('Your name').fill('Browser Test Guest');await expect(page.locator('.bk-photo .screen-mask')).toContainText('Browser Test Guest');await page.getByLabel('Email address').fill('browser@example.com');await page.getByLabel('Phone number').fill('2025550123');
 await page.getByLabel('Event date').fill('2090-12-20');await page.getByLabel('Event location (address)').fill('Example Hall, 100 Main St, Washington DC 20001');
 await page.locator('.consent input').check();
 await page.getByRole('button',{name:/send form/i}).click();
 await expect(page.getByRole('heading',{name:'Your request is in.'})).toBeVisible();expect(errors).toEqual([]);
});
test('legal pages and contact details',async({page})=>{
 await page.goto('/privacy/');await expect(page.getByRole('heading',{name:'Privacy notice'})).toBeVisible();
 await page.goto('/terms/');await expect(page.getByRole('heading',{name:'Booking terms'})).toBeVisible();
 await page.goto('/');await expect(page.locator('footer')).toContainText('240-601-9451');await expect(page.locator('footer')).toContainText('@treasurebooths');await expect(page.locator('footer a[href*="admin"]')).toHaveCount(0);
});

test('prerendered pages carry SEO tags, structured data and working internal links', async ({ page, request }) => {
  const res = await request.get('/photo-booth-rental-bethesda-md/');
  const html = await res.text();
  expect(html).toContain('<title>Photo Booth Rental in Bethesda, MD | Treasure Booths</title>');
  expect(html).toContain('rel="canonical" href="https://treasurebooths.com/photo-booth-rental-bethesda-md/"');
  expect(html).toContain('property="og:image" content="https://treasurebooths.com/og-image.jpg"');
  expect(html).toContain('name="twitter:card" content="summary_large_image"');
  expect(html).toContain('"@type":"Service"');
  expect(html).toContain('<h1>Photo Booth Rental in Bethesda, MD</h1>');
  const home = await (await request.get('/')).text();
  expect(home).toContain('property="og:image" content="https://treasurebooths.com/og-image.jpg"');
  expect(home).toContain('"@type":"LocalBusiness"');
  const og = await request.get('/og-image.jpg'); expect(og.status()).toBe(200); expect(og.headers()['content-type']).toContain('image/jpeg');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('https://treasurebooths.com/photo-booth-rental-bethesda-md/');
  expect((sitemap.match(/<loc>/g) || []).length).toBeGreaterThan(90);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://treasurebooths.com/sitemap.xml');
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/photo-booth-rental-bethesda-md/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Photo Booth Rental in Bethesda, MD');
  await expect(page.locator('#book')).toBeVisible();
  await page.getByRole('link', { name: 'Rockville, MD' }).first().click();
  await expect(page).toHaveURL(/photo-booth-rental-rockville-md\/$/);
  await page.goto('/service-areas/');
  expect(await page.locator('.chips a').count()).toBeGreaterThan(80);
  await page.goto('/');
  expect(await page.locator('#areas .chips a').count()).toBeGreaterThan(80);
  expect(errors).toEqual([]);
});
