import { test, expect } from '@playwright/test';
import { overlap, range, stage } from '../src/lib/booking.js';

const API = 'https://sfiqulwxfkqzzrzpvgfs.supabase.co';
test('only a signed agreement with a verified deposit reserves a date', () => {
  const b = {status:'accepted'};
  const c = {status:'signed', deposit:130, payment_method:'zelle', payment_status:'pending'};
  expect(stage(b,c)).toBe('Verify Zelle');
  expect(stage(b,{...c,payment_status:'paid',paid_amount:100})).toBe('Review payment');
  expect(stage(b,{...c,payment_status:'paid',paid_amount:130})).toBe('Booked');
  expect(stage(b,{...c,status:'sent',payment_status:'paid',paid_amount:130})).toBe('Awaiting signature');
});

test('setup, flexible finish and events crossing midnight', () => {
  const event = {event_date:'2027-06-19',event_time:'3:00 PM',hours:3};
  expect(overlap(event,{...event,event_time:'6:45 PM'})).toBe(true);
  expect(overlap(event,{...event,event_time:'7:00 PM'})).toBe(false);
  expect(overlap({...event,hours:5},{...event,event_time:'11:30 PM'})).toBe(true);
  expect(range({...event,hours:5})).toBe('3:00 PM · 5+ hours');
  expect(overlap({...event,event_time:'10:00 PM'},{...event,event_time:'1:30 AM',event_date:'2027-06-20'})).toBe(true);
});

test('manual custom quote survives changes and uses a safe preview', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('sb-sfiqulwxfkqzzrzpvgfs-auth-token',JSON.stringify({
    access_token:'mock',refresh_token:'mock',expires_at:4000000000,user:{email:'owner@example.com'}
  })));
  const saved=[];
  await page.route(API+'/rest/v1/**',async route=>{
    const resource=new URL(route.request().url()).pathname.split('/').pop();
    if(resource==='save_quote'){
      saved.push(route.request().postDataJSON());
      return route.fulfill({json:{booking_id:'demo',id:'draft'}});
    }
    await route.fulfill({json:resource==='is_admin'?true:[]});
  });
  await page.goto('/admin/');
  await page.getByText('New quote').click();
  await page.getByLabel('Client name').fill('Test Client');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Phone').fill('5555555555');
  await page.getByText('Continue').click();
  await page.getByLabel('Occasion').selectOption('Wedding');
  await page.getByLabel('Event date').fill('2090-06-19');
  await page.getByLabel('Address').fill('1 Main Street, Annapolis, MD');
  await page.getByText('Continue').click();
  await page.getByLabel('Pricing').selectOption('custom');
  await page.getByLabel('Package ($)').fill('810');
  await page.getByLabel('Duration').selectOption('5');
  await page.getByRole('combobox',{name:/Package/}).selectOption('digital');
  await page.getByLabel('Travel ($)').fill('40');
  await page.getByLabel('Discount ($)').fill('25');
  await expect(page.getByLabel('Due now ($)')).toHaveValue('165');
  await page.getByText('Continue').click();
  await page.getByText('Preview client page').click();
  await expect(page.getByText('Total: $825')).toBeVisible();
  await expect(page.getByRole('button',{name:'Sign agreement'})).toHaveCount(0);
  for(const width of [320,390,820,1024,1440]){
    await page.setViewportSize({width,height:820});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  }
  await page.getByText('Back to quote').click();
  await page.getByText('Save draft').click();
  await expect.poll(()=>saved.length).toBe(1);
  expect(saved[0].p_form).toMatchObject({total:825,deposit:165,custom:true,hours:5,package:'digital'});
});

test('agreement terms are optional', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('sb-sfiqulwxfkqzzrzpvgfs-auth-token',JSON.stringify({
    access_token:'mock',refresh_token:'mock',expires_at:4000000000,user:{email:'owner@example.com'}
  })));
  const saved=[];
  await page.route(API+'/rest/v1/**',async route=>{
    const resource=new URL(route.request().url()).pathname.split('/').pop();
    if(resource==='save_quote'){saved.push(route.request().postDataJSON());return route.fulfill({json:{booking_id:'demo',id:'draft'}});}
    await route.fulfill({json:resource==='is_admin'?true:[]});
  });
  await page.goto('/admin/');
  await page.getByText('New quote').click();
  await page.getByLabel('Client name').fill('Test Client');
  await page.getByText('Continue').click();
  await page.getByLabel('Event date').fill('2090-06-19');
  await page.getByText('Continue').click();
  await page.getByLabel(/Agreement terms/).fill('');
  await page.getByText('Continue').click();
  await page.getByText('Save draft').click();
  await expect.poll(()=>saved.length).toBe(1);
  expect(saved[0].p_form.terms).toBe('');
});

test('admin adds a custom clause to the agreement', async ({page}) => {
  await page.addInitScript(()=>localStorage.setItem('sb-sfiqulwxfkqzzrzpvgfs-auth-token',JSON.stringify({
    access_token:'mock',refresh_token:'mock',expires_at:4000000000,user:{email:'owner@example.com'}
  })));
  const saved=[];
  await page.route(API+'/rest/v1/**',async route=>{
    const resource=new URL(route.request().url()).pathname.split('/').pop();
    if(resource==='save_quote'){saved.push(route.request().postDataJSON());return route.fulfill({json:{booking_id:'demo',id:'draft'}});}
    await route.fulfill({json:resource==='is_admin'?true:[]});
  });
  await page.goto('/admin/');
  await page.getByText('New quote').click();
  await page.getByLabel('Client name').fill('Test Client');
  await page.getByText('Continue').click();
  await page.getByLabel('Event date').fill('2090-06-19');
  await page.getByText('Continue').click();
  await page.getByLabel('Heading (optional)').fill('backdrop changes.');
  await page.getByLabel(/^Clause/).fill('you may change your backdrop  just let us know a week or two before\n- white is included\n- other colors are $25');
  await page.getByRole('button',{name:'Add clause'}).click();
  await expect(page.getByLabel(/Agreement terms/)).toHaveValue(/\n\nBackdrop changes\. You may change your backdrop just let us know a week or two before:\n- White is included\n- Other colors are \$25$/);
  await page.getByText('Continue').click();
  await page.getByText('Preview client page').click();
  await page.getByText('Read full agreement').click();
  await expect(page.getByRole('heading',{name:/^\d+\. Backdrop changes$/})).toBeVisible();
  await expect(page.locator('.ct-list li')).toHaveText(['White is included','Other colors are $25']);
  await page.getByText('Back to quote').click();
  await page.getByText('Save draft').click();
  await expect.poll(()=>saved.length).toBe(1);
  expect(saved[0].p_form.terms).toContain('Backdrop changes. You may change your backdrop');
});
