// Stripe webhook: marks a contract's deposit as paid when Checkout completes.
// In the Stripe Dashboard add an endpoint for this function's URL with the events
// "checkout.session.completed" and "checkout.session.async_payment_succeeded".
//
// Secret: STRIPE_WEBHOOK_SECRET (the endpoint's "whsec_..." signing secret).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { money } from '../_shared/email.ts';
import { emailAdmin, emailDepositReceipt, confirmBookingOnPayment } from '../_shared/notify.ts';

const TOLERANCE_SECONDS = 300;

async function validSignature(body: string, header: string) {
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  if (!secret || !header) return false;
  const parts = header.split(',').map((p) => p.split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_SECONDS) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(`${t}.${body}`)));
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  return sigs.some((sig) => {
    if (sig.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
    return diff === 0;
  });
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('stripe-signature') || ''))) return new Response('Invalid signature', { status: 401 });

  const event = JSON.parse(raw || '{}');
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event?.type)) return new Response('ignored');
  const session = event.data?.object;
  if (!session || session.payment_status !== 'paid') return new Response('ignored'); // e.g. bank debit still processing
  const contractId = session.metadata?.contract_id || session.client_reference_id;
  if (!contractId) return new Response('ignored');

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: c } = await db.from('contracts').select('id, booking_id, payment_status').eq('id', contractId).maybeSingle();
  if (!c || c.payment_status === 'paid') return new Response('ok');
  // Deposit amounts are whole dollars; amount_subtotal excludes any sales tax Stripe added.
  const amount = Math.round(Number(session.amount_subtotal ?? session.amount_total ?? 0) / 100);
  const taxCents = Number(session.total_details?.amount_tax || 0);
  const { data: paid } = await db.from('contracts')
    .update({ payment_status: 'paid', payment_method: 'stripe', paid_amount: amount, paid_at: new Date().toISOString(), receipt_email_sent_at: new Date().toISOString(), stripe_session_id: session.id, stripe_payment_intent: session.payment_intent || null })
    .eq('id', c.id).neq('payment_status', 'paid').select('*').maybeSingle();
  if (!paid) return new Response('ok'); // another delivery of this event got here first
  await confirmBookingOnPayment(db, c.booking_id);
  const [receipt] = await Promise.all([
    emailDepositReceipt(paid),
    emailAdmin(`💳 Deposit paid: ${money(amount)} from ${paid.client_name}`, 'Card deposit received', [`${paid.client_name} paid ${money(amount)}${taxCents ? ` plus $${(taxCents / 100).toFixed(2)} sales tax` : ''} by card through Stripe. The booking is now confirmed.`], paid),
  ]);
  await db.from('booking_events').insert({ booking_id: c.booking_id, kind: 'deposit_paid', detail: { method: 'stripe', amount, tax_cents: taxCents, stripe_session_id: session.id, emailed: receipt.ok, email_error: receipt.error || null } });
  return new Response('ok');
});
