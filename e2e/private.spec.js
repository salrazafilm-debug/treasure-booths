import { test, expect } from '@playwright/test';

const API = 'https://sfiqulwxfkqzzrzpvgfs.supabase.co';
const TOKEN = 'a'.repeat(64);
const CONTRACT = {
  status: 'sent', client_name: 'Roman Garcia', client_email: 'roman@example.com', client_phone: '2025550100',
  event_type: 'Wedding', event_date: '2090-01-02', event_time: '6:00 PM', venue_name: 'The Grand Hall', venue_address: '1 Main St, Wilmington, DE',
  guest_count: 200, package: 'prints', package_name: 'Forever Treasures', hours: 4, package_price: 525, travel_fee: 125, discount: 0,
  total: 650, deposit: 130, backdrop: 'White (included)', notes: 'Gold strip design', terms: 'Reservation. Your date is reserved once signed.\n\nCancellation. Tell us in writing.',
  sent_at: '2089-12-01T15:00:00Z', signed_at: null, signer_name: null, signature_data: null, payment_status: 'unpaid', payment_method: null, paid_amount: null, paid_at: null,
};
test.beforeEach(async ({ page }) => { await page.addInitScript(() => { try { sessionStorage.setItem('tb-xmas-popup-2026', '1'); sessionStorage.setItem('tb-reveal','1'); } catch {} }); });

test('public pages do not load the admin or contract code', async ({ page }) => {
  const urls = [];
  page.on('request', (r) => urls.push(r.url()));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(urls.filter((u) => /AdminApp|ContractApp|supabase/i.test(u))).toEqual([]);
});

test('admin page is private and signs in with only a password', async ({ page, request }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  await expect(page.getByRole('heading', { name: 'Bookings admin' })).toBeVisible();
  // password only: no email field, the admin address comes from the build
  await expect(page.getByLabel('Admin email')).toHaveCount(0);
  let login = null;
  await page.route(API + '/auth/v1/token*', async (route) => { login = route.request().postDataJSON(); await route.fulfill({ status: 400, json: { error: 'invalid_grant', error_description: 'Invalid login credentials' } }); });
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText('That password did not match.')).toBeVisible();
  expect(login.email).toBe('owner@example.com');
  expect(login.password).toBe('wrong-password');
  // the email link is still available as a fallback
  let otp = null;
  await page.route(API + '/auth/v1/otp*', async (route) => { otp = route.request().postDataJSON(); await route.fulfill({ json: {} }); });
  await page.getByRole('button', { name: /sign-in link instead/i }).click();
  await page.getByLabel('Admin email').fill('owner@example.com');
  await page.getByRole('button', { name: 'Email me a sign-in link', exact: true }).click();
  await expect(page.getByText(/sign-in link is on its way/)).toBeVisible();
  expect(otp.email).toBe('owner@example.com');
  expect(otp.create_user).toBe(false);
  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).not.toContain('/admin/');
  expect(sitemap).not.toContain('/contract/');
  expect(errors).toEqual([]);
});

test('client contract: review, draw-sign, then pay the deposit by Zelle', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  let contract = { ...CONTRACT };
  let signedWith = null;
  await page.route(API + '/rest/v1/rpc/get_contract', async (route) => { expect(route.request().postDataJSON().p_token).toBe(TOKEN); await route.fulfill({ json: contract }); });
  await page.route(API + '/rest/v1/rpc/sign_contract', async (route) => {
    signedWith = route.request().postDataJSON();
    contract = { ...contract, status: 'signed', signed_at: '2089-12-02T15:00:00Z', signer_name: signedWith.p_name, signature_data: signedWith.p_signature };
    await route.fulfill({ json: contract });
  });
  const notes = [];
  await page.route(API + '/functions/v1/contract-notify', async (route) => { notes.push(route.request().postDataJSON()); await route.fulfill({ json: { ok: true } }); });
  await page.route(API + '/rest/v1/rpc/choose_zelle', async (route) => { contract = { ...contract, payment_status: 'pending', payment_method: 'zelle' }; await route.fulfill({ json: contract }); });

  await page.goto('/contract/#' + TOKEN);
  await page.getByRole('button',{name:'English',exact:true}).click();
  await expect(page.locator('.language-card')).toHaveCount(0);
  await expect(page.locator('[aria-current="step"]')).toHaveText('1Details');
  if(page.viewportSize().width<=820){
    await expect(page.locator('.cp-panel')).toBeHidden();
    await page.getByRole('button',{name:'Continue',exact:true}).click();
    await expect(page.locator('.cp-summary')).toBeHidden();
  }
  await page.getByRole('button',{name:/^Continue$/}).click();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex,nofollow');
  await expect(page.getByRole('heading', { name: 'Rental Agreement', level: 1 })).toBeVisible();
  const summary = page.locator('.cp-summary');
  await expect(summary).toContainText('Total: $650');
  await expect(summary).toContainText('Deposit due $130');
  await expect(summary).toContainText('~200 Guests');
  await expect(page.locator('.ct-doc')).toContainText('The Grand Hall');
  await expect(page.locator('.ct-doc')).toContainText('Reservation');

  const cta = page.getByRole('button', { name: /sign agreement/i });
  await cta.click();
  await expect(page.getByRole('alert')).toContainText('tick the box');
  await page.getByLabel(/I have read and agree/).check();
  await cta.click();
  await expect(page.getByRole('alert')).toContainText('add your signature');

  // Typed signature: tap the box, the name is pre-filled, pick a style and adopt it.
  await page.getByRole('button', { name: 'Add your signature' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add your signature' });
  await expect(dialog.getByLabel('Your name')).toHaveValue('Roman Garcia');
  await dialog.getByText('Elegant').click();
  await dialog.getByRole('button', { name: 'Adopt and sign' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('img', { name: 'Your signature: Roman Garcia' })).toBeVisible();
  await expect(page.getByLabel(/Full Name/)).toHaveValue('Roman Garcia');

  // Switch to a drawn signature instead (works with mouse, pen or touch).
  await page.getByRole('button', { name: 'Change your signature' }).click();
  await dialog.getByRole('tab', { name: 'Draw' }).click();
  await dialog.getByRole('button', { name: 'Adopt and sign' }).click();
  await expect(dialog.getByRole('alert')).toContainText('Draw your signature');
  const box = await dialog.locator('canvas').boundingBox();
  await page.mouse.move(box.x + 40, box.y + 120); await page.mouse.down();
  await page.mouse.move(box.x + 140, box.y + 60, { steps: 6 }); await page.mouse.move(box.x + 260, box.y + 130, { steps: 6 }); await page.mouse.up();
  await dialog.getByRole('button', { name: 'Adopt and sign' }).click();
  await expect(page.getByRole('img', { name: 'Your signature' })).toBeVisible();
  await cta.click();

  await expect(page.getByText(/This page is your copy/)).toBeVisible();
  expect(signedWith.p_name).toBe('Roman Garcia');
  expect(signedWith.p_signature).toMatch(/^data:image\/png;base64,/);
  await page.getByText('Signed agreement',{exact:true}).click();
  await expect(page.locator('.ct-sig-img')).toBeVisible();

  await page.getByRole('button', { name: /Zelle/ }).click();
  await expect(page.locator('.cp-zelle')).toContainText('240-601-9451');
  await expect(page.locator('.cp-zelle')).toContainText('Anthony Salas');
  await page.getByRole('button', { name: 'I sent the Zelle payment' }).click();
  await expect(page.getByText(/We'll confirm here/)).toBeVisible();
  await expect(summary).toContainText('Zelle deposit pending');
  await expect.poll(() => notes.map((n) => n.event)).toEqual(['signed', 'zelle']);
  expect(notes.every((n) => n.token === TOKEN)).toBe(true);
  expect(errors).toEqual([]);
});

test('client adds the details the admin left blank before signing', async ({ page }) => {
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  let contract = { ...CONTRACT, client_email: '', client_phone: null, venue_address: null, event_type: null };
  let signedWith = null;
  await page.route(API + '/rest/v1/rpc/get_contract', (route) => route.fulfill({ json: contract }));
  await page.route(API + '/rest/v1/rpc/sign_contract', async (route) => {
    signedWith = route.request().postDataJSON();
    contract = { ...contract, ...signedWith.p_details, status: 'signed', signed_at: '2089-12-02T15:00:00Z', signer_name: signedWith.p_name, signature_data: signedWith.p_signature };
    await route.fulfill({ json: contract });
  });
  await page.route(API + '/functions/v1/contract-notify', (route) => route.fulfill({ json: { ok: true } }));

  await page.goto('/contract/#' + TOKEN);
  await page.getByRole('button',{name:'English',exact:true}).click();
  if(page.viewportSize().width<=820) await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:/^Continue$/}).click();

  const ask = page.locator('.cp-missing');
  await expect(ask).toBeVisible();
  await expect(ask.getByLabel(/Your email/)).toBeVisible();
  await expect(ask.getByLabel(/Your phone/)).toBeVisible();
  await expect(ask.getByLabel(/Event address/)).toBeVisible();
  await expect(ask.getByLabel(/Occasion/)).toBeVisible();

  const cta = page.getByRole('button', { name: /sign agreement/i });
  await cta.click();
  await expect(page.getByRole('alert')).toContainText('your email');
  await ask.getByLabel(/Your email/).fill('not-an-email');
  await ask.getByLabel(/Your phone/).fill('2025550199');
  await ask.getByLabel(/Event address/).fill('9 Harbor Rd, Annapolis, MD');
  await cta.click();
  await expect(page.getByRole('alert')).toContainText('check your email');
  await ask.getByLabel(/Your email/).fill('roman@example.com');

  await page.getByLabel(/I have read and agree/).check();
  await page.getByRole('button', { name: 'Add your signature' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add your signature' });
  await dialog.getByRole('button', { name: 'Adopt and sign' }).click();
  await cta.click();

  await expect(page.getByText(/This page is your copy/)).toBeVisible();
  expect(signedWith.p_details).toEqual({ client_email: 'roman@example.com', client_phone: '2025550199', venue_address: '9 Harbor Rd, Annapolis, MD' });
  expect(errors).toEqual([]);
});

test('a complete agreement does not ask for extra details', async ({ page }) => {
  let signedWith = null;
  await page.route(API + '/rest/v1/rpc/get_contract', (route) => route.fulfill({ json: CONTRACT }));
  await page.route(API + '/rest/v1/rpc/sign_contract', async (route) => { signedWith = route.request().postDataJSON(); await route.fulfill({ json: { ...CONTRACT, status: 'signed', signed_at: '2089-12-02T15:00:00Z', signer_name: 'Roman Garcia' } }); });
  await page.route(API + '/functions/v1/contract-notify', (route) => route.fulfill({ json: { ok: true } }));
  await page.goto('/contract/#' + TOKEN);
  await page.getByRole('button',{name:'English',exact:true}).click();
  if(page.viewportSize().width<=820) await page.getByRole('button',{name:'Continue',exact:true}).click();
  await page.getByRole('button',{name:/^Continue$/}).click();
  await expect(page.getByRole('button', { name: /sign agreement/i })).toBeVisible();
  await expect(page.locator('.cp-missing')).toHaveCount(0);
  await page.getByLabel(/I have read and agree/).check();
  await page.getByRole('button', { name: 'Add your signature' }).click();
  await page.getByRole('dialog', { name: 'Add your signature' }).getByRole('button', { name: 'Adopt and sign' }).click();
  await page.getByRole('button', { name: /sign agreement/i }).click();
  await expect(page.getByText(/This page is your copy/)).toBeVisible();
  expect(signedWith).not.toHaveProperty('p_details');
});

test('contract link without a valid token shows a friendly message', async ({ page }) => {
  await page.goto('/contract/');
  await expect(page.getByRole('heading', { name: 'Contract not found' })).toBeVisible();
});

test('signature dialog fits a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route(API + '/rest/v1/rpc/get_contract', (route) => route.fulfill({ json: CONTRACT }));
  await page.goto('/contract/#' + TOKEN);
  await page.getByRole('button',{name:'English',exact:true}).click();
  await expect(page.locator('.language-card')).toHaveCount(0);
  await expect(page.locator('[aria-current="step"]')).toHaveText('1Details');
  if(page.viewportSize().width<=820){
    await expect(page.locator('.cp-panel')).toBeHidden();
    await page.getByRole('button',{name:'Continue',exact:true}).click();
    await expect(page.locator('.cp-summary')).toBeHidden();
  }
  await page.getByRole('button',{name:/^Continue$/}).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.getByRole('button', { name: 'Add your signature' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add your signature' });
  const b = await dialog.boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(390.5); expect(b.y + b.height).toBeLessThanOrEqual(844.5);
  await dialog.getByRole('tab', { name: 'Draw' }).click();
  const c = await dialog.locator('canvas').boundingBox();
  expect(c.width).toBeGreaterThan(300);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('Spanish agreement allows a return to details',async({page})=>{
  await page.route(API+'/rest/v1/rpc/get_contract',route=>route.fulfill({json:{
    status:'sent',client_name:'Ejemplo',event_type:'Wedding',event_date:'2030-01-01',
    event_time:'6:00 PM',hours:3,total:400,deposit:80,package:'prints',payment_status:'unpaid'
  }}));
  await page.goto('/contract/#'+TOKEN);
  await page.getByRole('dialog').getByText('Español',{exact:true}).click();
  await expect(page.locator('.language-card')).toHaveCount(0);
  const next=page.getByRole('button',{name:'Continuar',exact:true});
  if(page.viewportSize().width<=820)await next.click();
  await next.click();
  await page.getByText('Leer el contrato completo').click();
  await expect(page.locator('.ct-doc')).toContainText('Boda');
  await page.getByText(/Volver a los detalles/).click();
  await expect(next).toBeVisible();
});
