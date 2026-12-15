import {test,expect} from '@playwright/test';
// The holiday welcome popup is tested on its own below; keep it out of the way elsewhere.
test.beforeEach(async({page})=>{await page.addInitScript(()=>{try{sessionStorage.setItem('tb-xmas-popup-2026','1')}catch{}});});
test('layout, pricing and the booking form on desktop and mobile',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.route('https://api.web3forms.com/submit',async route=>{const body=route.request().postDataJSON();expect(body.access_key).toBe('b0c8a8d8-454a-447a-b8b1-610ebb494a5a');expect(body.package).toContain('Prints + Digital Treasures');expect(body.hours).toBe('5+ hours');expect(body.total).toBe('$575 + travel');expect(body.event_date).toBe('2090-12-20');await route.fulfill({json:{success:true}});});
 const saved=[];await page.route('https://sfiqulwxfkqzzrzpvgfs.supabase.co/rest/v1/bookings',async route=>{expect(route.request().headers().apikey).toBe('test-anon-key');saved.push(route.request().postDataJSON());await route.fulfill({status:201,body:''});});
 const notified=[];await page.route('https://sfiqulwxfkqzzrzpvgfs.supabase.co/functions/v1/booking-received',async route=>{notified.push(route.request().postDataJSON());await route.fulfill({json:{ok:true}});});
 await page.goto('/');await expect(page.getByRole('heading',{level:1})).toContainText('Photo Booth');
 for(const vp of [{width:1440,height:1000},{width:390,height:844}]){await page.setViewportSize(vp);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();}
 await expect(page.locator('#why')).toContainText('Bruce & Elena');
 await expect(page.locator('#packages .price-card').first()).toContainText('$470');await expect(page.locator('#packages .price-card').nth(1)).toContainText('$365');await expect(page.locator('#packages .hours-list')).toHaveCount(0);await page.locator('#packages .hours-toggle').first().click();await expect(page.locator('#packages .hours-list')).toContainText('$420');await page.locator('#packages .hours-list button',{hasText:'4 hours'}).click();await expect(page.locator('#packages .price-card').first()).toContainText('$525');await expect(page.locator('#packages .price-card').nth(1)).toContainText('$420');await expect(page.locator('#packages .price-card').first()).toContainText('Prints + Digital Treasures');
 await expect(page.getByRole('link',{name:/book now/i}).first()).toBeVisible();await expect(page.getByRole('heading',{name:'We keep things simple for you'})).toBeVisible();await expect(page.locator('#faq')).not.toContainText('past bookings');await expect(page.locator('#book')).not.toContainText('SAVE THE DATE');
 const fullBtn=page.getByRole('button',{name:'View full booth'}).first();await fullBtn.evaluate(el=>el.scrollIntoView({block:'center'}));await fullBtn.click();await expect(page.getByRole('dialog')).toBeVisible();await page.keyboard.press('Escape');await expect(page.getByRole('dialog')).toHaveCount(0);
 await expect(page.locator('.calendar')).toHaveCount(0);await expect(page.locator('.event-track .event-card')).toHaveCount(10);await expect(page.locator('.event-track')).toHaveCSS('animation-name','eventLoop');
 await page.locator('#book').scrollIntoViewIfNeeded();
 await page.getByText('Prints',{exact:true}).click();
 await expect(page.locator('.bk-select')).toContainText('4 hours');await page.locator('.bk-select').click();await page.getByText('2 hours',{exact:true}).last().click();await expect(page.locator('.bk-total strong')).toHaveText('$420');await expect(page.locator('.bk-cards.four')).toHaveCount(0);
 await page.locator('.bk-select').click();await page.getByText('5+ hours',{exact:true}).last().click();await expect(page.locator('.bk-total strong')).toHaveText('$575');
 await page.getByText('Custom',{exact:true}).click();await page.getByLabel('Tell us about it').fill('Sage green');
 await page.getByLabel('Your name').fill('Browser Test Guest');await expect(page.locator('.bk-photo .screen-mask')).toContainText('Browser Test Guest');await page.getByLabel('Email address').fill('browser@example.com');await page.getByLabel('Phone number').fill('2025550123');
 await page.getByLabel('Event date').fill('2090-12-20');await page.getByLabel('Event location (address)').fill('Example Hall, 100 Main St, Washington DC 20001');
 await page.locator('.consent input').check();
 await page.getByRole('button',{name:/send form/i}).click();
 await expect(page.getByRole('heading',{name:/Your request is in\./})).toBeVisible();await expect(page.locator('.party-strip')).toContainText('Browser');expect(errors).toEqual([]);
 expect(saved).toHaveLength(1);expect(saved[0]).toMatchObject({name:'Browser Test Guest',email:'browser@example.com',package:'prints',hours:5,quoted_total:575,event_date:'2090-12-20',venue:'Example Hall, 100 Main St, Washington DC 20001'});expect(saved[0].id).toMatch(/^[0-9a-f-]{36}$/);
 await expect.poll(()=>notified.length).toBe(1);expect(notified[0].id).toBe(saved[0].id);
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
  const tysons = await (await request.get('/photo-booth-rental-tysons-va/')).text();
  expect(tysons).toContain('<h1>Photo Booth Rental in Tysons, VA</h1>');
  expect(tysons).toContain('Tysons Corner');
  const va = await (await request.get('/photo-booth-rental-virginia/')).text();
  expect(va).toContain('Northern Virginia (NOVA)');
  const home = await (await request.get('/')).text();
  expect(home).toContain('property="og:image" content="https://treasurebooths.com/og-image.jpg"');
  expect(home).toContain('"@type":"LocalBusiness"');
  const og = await request.get('/og-image.jpg'); expect(og.status()).toBe(200); expect(og.headers()['content-type']).toContain('image/jpeg');
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('https://treasurebooths.com/photo-booth-rental-bethesda-md/');
  expect((sitemap.match(/<loc>/g) || []).length).toBeGreaterThan(30);
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://treasurebooths.com/sitemap.xml');
  const errors = []; page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/photo-booth-rental-bethesda-md/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Photo Booth Rental in Bethesda, MD');
  await expect(page.locator('#book')).toBeVisible();
  await page.getByRole('link', { name: 'Rockville, MD' }).first().click();
  await expect(page).toHaveURL(/photo-booth-rental-rockville-md\/$/);
  await page.goto('/service-areas/');
  expect(await page.locator('.chips a').count()).toBeGreaterThan(19);
  await expect(page.locator('.chips .chip-static', { hasText: 'Fairfax County, VA' })).toBeVisible();
  await expect(page.getByText('and many more!').first()).toBeVisible();
  expect(await page.locator('.chips .chip-static').count()).toBe(10);
  expect(await page.locator('a[href="/photo-booth-rental-bowie-md/"]').count()).toBeGreaterThan(0);
  await page.goto('/');
  expect(await page.locator('#areas .chips a').count()).toBeGreaterThan(19);
  await expect(page.locator('#areas').getByText('and many more!')).toBeVisible();
  expect(errors).toEqual([]);
});

test('christmas sale: banner, welcome popup and crossed-out prices', async ({ browser }) => {
  const page = await browser.newPage();
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('.promo-banner')).toContainText('CHRISTMAS SALE');
  await expect(page.locator('.promo-banner')).toContainText('$125 OFF');
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 5000 });
  await expect(dialog).toContainText('Welcome!');
  await expect(dialog).toContainText('December 31st');
  await expect(dialog.getByRole('button', { name: 'Thank you!' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Thank you!' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(0); // stays at the top of the homepage
  // regular price (+$125) crossed out next to the unchanged price
  const card = page.locator('#packages .price-card').first();
  await expect(card.locator('.starting-price .was')).toContainText('$595');
  await expect(card.locator('.starting-price strong')).toHaveText('$470');
  await expect(card.locator('.sale-tag')).toContainText('Save $125');
  await page.reload();
  await page.waitForTimeout(2000);
  await expect(page.getByRole('dialog')).toHaveCount(0); // only once per visit
  await page.goto('/pricing/');
  await expect(page.locator('.price-table tbody tr').first()).toContainText('$545');
  expect(errors).toEqual([]);
  await page.close();
});
