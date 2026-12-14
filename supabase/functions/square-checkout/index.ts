// Public, token-gated: makes (or reuses) a Square payment link for a signed contract's deposit
// and returns its URL. The amount always comes from the database, never from the browser.
//
// Secrets: SQUARE_ACCESS_TOKEN, SQUARE_LOCATION_ID, SQUARE_ENVIRONMENT ("production" or "sandbox").
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, prettyDate, SITE_URL } from '../_shared/email.ts';

const SQUARE_VERSION = '2025-01-23';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const body = await req.json().catch(() => ({}));
  const token = String(body?.token || '');
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: 'Bad request' }, 400);

  const accessToken = Deno.env.get('SQUARE_ACCESS_TOKEN');
  const locationId = Deno.env.get('SQUARE_LOCATION_ID');
  if (!accessToken || !locationId) return json({ error: 'Card payments are not set up yet. Please use Zelle or contact us.' }, 503);
  const api = Deno.env.get('SQUARE_ENVIRONMENT') === 'sandbox' ? 'https://connect.squareupsandbox.com' : 'https://connect.squareup.com';

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: c } = await db.from('contracts').select('*').eq('token', token).eq('status', 'signed').maybeSingle();
  if (!c) return json({ error: 'Please sign the contract first.' }, 409);
  if (c.payment_status === 'paid') return json({ error: 'Your deposit is already paid. Thank you!' }, 409);
  if (c.payment_method === 'zelle' && c.payment_status === 'pending') return json({error:'Your Zelle payment is being verified.'},409);
  const amount = Number(c.deposit);
  if (!(amount > 0 && amount <= c.total)) return json({ error: 'There is no deposit due on this contract.' }, 409);
  if (c.square_payment_url && c.payment_method === 'square') return json({ url: c.square_payment_url });

  const res = await fetch(`${api}/v2/online-checkout/payment-links`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Square-Version': SQUARE_VERSION, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      idempotency_key: `${c.id}-deposit-${amount}`,
      quick_pay: {
        name: `Treasure Booths deposit · ${prettyDate(c.event_date)}`,
        price_money: { amount: Math.round(amount * 100), currency: 'USD' },
        location_id: locationId,
      },
      checkout_options: { redirect_url: `${SITE_URL}/contract/?paid=1#${token}`, ask_for_shipping_address: false },
      pre_populated_data: { buyer_email: c.client_email },
      payment_note: `Photo booth deposit for ${c.client_name}, ${c.event_date}`,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.payment_link?.url) {
    console.error('Square error', res.status, JSON.stringify(data?.errors || data));
    return json({ error: 'Card checkout is unavailable right now. Please use Zelle or try again later.' }, 502);
  }
  const link = data.payment_link;
  const {error: saveError} = await db.from('contracts').update({
    payment_method: 'square', payment_status: 'pending',
    square_payment_link_id: link.id, square_order_id: link.order_id, square_payment_url: link.url,
  }).eq('id', c.id).eq('status','signed').eq('payment_status','unpaid').select('id').single();
  if(saveError) return json({error:'Refresh to check your deposit status.'},409);
  return json({ url: link.url });
});
