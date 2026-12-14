// Public, token-gated: makes (or reuses) a Stripe Checkout Session for a signed contract's deposit
// and returns its URL. The amount always comes from the database, never from the browser.
//
// Secrets: STRIPE_SECRET_KEY. Optional: STRIPE_AUTOMATIC_TAX = "true" to have Stripe Tax add sales tax
// (needs your origin address and tax registrations set in the Stripe Dashboard).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, prettyDate, SITE_URL } from '../_shared/email.ts';

async function stripe(path: string, key: string, params?: Record<string, string>) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: params ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded', ...(params?.__idem ? { 'Idempotency-Key': params.__idem } : {}) },
    body: params ? new URLSearchParams(Object.entries(params).filter(([k]) => k !== '__idem')) : undefined,
  });
  return { ok: res.ok, status: res.status, data: await res.json().catch(() => ({})) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const body = await req.json().catch(() => ({}));
  const token = String(body?.token || '');
  if (!/^[a-f0-9]{64}$/.test(token)) return json({ error: 'Bad request' }, 400);

  const key = Deno.env.get('STRIPE_SECRET_KEY');
  if (!key) return json({ error: 'Card payments are not set up yet. Please use Zelle or contact us.' }, 503);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: c } = await db.from('contracts').select('*').eq('token', token).eq('status', 'signed').maybeSingle();
  if (!c) return json({ error: 'Please sign the contract first.' }, 409);
  if (c.payment_status === 'paid') return json({ error: 'Your deposit is already paid. Thank you!' }, 409);
  if (c.payment_method === 'zelle' && c.payment_status === 'pending') return json({ error: 'Your Zelle payment is being verified.' }, 409);
  const amount = Number(c.deposit);
  if (!(amount > 0 && amount <= Number(c.total))) return json({ error: 'There is no deposit due on this contract.' }, 409);

  // Reuse an open session for the same contract instead of making a new one on every click.
  if (c.stripe_session_id && c.payment_method === 'stripe') {
    const old = await stripe(`checkout/sessions/${c.stripe_session_id}`, key);
    if (old.ok && old.data.status === 'open' && old.data.amount_subtotal === Math.round(amount * 100) && old.data.url) return json({ url: old.data.url });
  }

  const tax = Deno.env.get('STRIPE_AUTOMATIC_TAX') === 'true';
  const params: Record<string, string> = {
    mode: 'payment',
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'usd',
    'line_items[0][price_data][unit_amount]': String(Math.round(amount * 100)),
    'line_items[0][price_data][product_data][name]': `Treasure Booths deposit · ${prettyDate(c.event_date)}`,
    'line_items[0][price_data][product_data][description]': `Photo booth rental deposit for ${c.client_name}`,
    customer_email: c.client_email,
    customer_creation: 'always',
    client_reference_id: c.id,
    'metadata[contract_id]': c.id,
    'metadata[booking_id]': c.booking_id,
    'payment_intent_data[metadata][contract_id]': c.id,
    'payment_intent_data[description]': `Photo booth deposit for ${c.client_name}, ${c.event_date}`,
    'invoice_creation[enabled]': 'true',
    'invoice_creation[invoice_data][description]': `Deposit to reserve ${prettyDate(c.event_date)}`,
    'invoice_creation[invoice_data][metadata][contract_id]': c.id,
    success_url: `${SITE_URL}/contract/?paid=1#${token}`,
    cancel_url: `${SITE_URL}/contract/#${token}`,
    expires_at: String(Math.floor(Date.now() / 1000) + 23 * 3600),
    __idem: `${c.id}-deposit-${amount}-${Math.floor(Date.now() / 3_600_000)}`,
  };
  if (tax) {
    params['automatic_tax[enabled]'] = 'true';
    params['line_items[0][price_data][tax_behavior]'] = 'exclusive';
    params['billing_address_collection'] = 'required';
  }
  const s = await stripe('checkout/sessions', key, params);
  if (!s.ok || !s.data?.url) {
    console.error('Stripe error', s.status, JSON.stringify(s.data?.error || s.data));
    return json({ error: 'Card checkout is unavailable right now. Please use Zelle or try again later.' }, 502);
  }
  const { error: saveError } = await db.from('contracts').update({
    payment_method: 'stripe', payment_status: 'pending', stripe_session_id: s.data.id, stripe_payment_url: s.data.url,
  }).eq('id', c.id).eq('status', 'signed').neq('payment_status', 'paid').select('id').single();
  if (saveError) return json({ error: 'Refresh to check your deposit status.' }, 409);
  return json({ url: s.data.url });
});
