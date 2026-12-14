// Square webhook: marks a contract's deposit as paid when Square reports a completed payment.
// Subscribe to "payment.created" and "payment.updated" in the Square Developer dashboard.
//
// Secrets: SQUARE_WEBHOOK_SIGNATURE_KEY (from the webhook subscription) and SQUARE_WEBHOOK_URL
// (the exact notification URL you entered in Square, used to verify the signature).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { money } from '../_shared/email.ts';
import { emailAdmin, emailDepositReceipt, confirmBookingOnPayment } from '../_shared/notify.ts';

async function validSignature(body: string, signature: string) {
  const key = Deno.env.get('SQUARE_WEBHOOK_SIGNATURE_KEY');
  const url = Deno.env.get('SQUARE_WEBHOOK_URL');
  if (!key || !url || !signature) return false;
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(url + body)));
  const expected = btoa(String.fromCharCode(...mac));
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const raw = await req.text();
  if (!(await validSignature(raw, req.headers.get('x-square-hmacsha256-signature') || ''))) return new Response('Invalid signature', { status: 401 });

  const event = JSON.parse(raw || '{}');
  const payment = event?.data?.object?.payment;
  if (!payment || payment.status !== 'COMPLETED' || !payment.order_id) return new Response('ignored');

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: c, error: lookupError } = await db.from('contracts').select('*').eq('square_order_id', payment.order_id).maybeSingle();
  if (lookupError) return new Response('retry',{status:503});
  if (!c || c.payment_status === 'paid') return new Response('ok');
  const amount = Math.round(Number(payment.amount_money?.amount || 0) / 100);
  if (c.status !== 'signed' || !c.deposit || payment.amount_money?.currency !== 'USD' || payment.amount_money?.amount !== c.deposit*100) {
    await emailAdmin('Review Square payment', 'Payment needs review', ['Verify the agreement and payment amount in Square.'], c);
    return new Response('review');
  }
  const { data: paid, error: paymentError } = await db.from('contracts')
    .update({ payment_status: 'paid', payment_method: 'square', paid_amount: amount, paid_at: new Date().toISOString(), receipt_email_sent_at: null })
    .eq('id', c.id).eq('status','signed').neq('payment_status', 'paid').select('*').maybeSingle();
  if (paymentError) {
    if (paymentError.code !== 'P0001') return new Response('retry',{status:503});
    const {error} = await db.from('booking_events').insert({booking_id:c.booking_id,kind:'payment_review',detail:{message:paymentError.message,square_payment_id:payment.id}});
    if(error) return new Response('retry',{status:503});
    await emailAdmin('Square payment needs review','Payment received, reservation on hold',[paymentError.message],c);
    return new Response('review');
  }
  if (!paid) return new Response('ok'); // another delivery of this event got here first
  await confirmBookingOnPayment(db, c.booking_id);
  const [receipt] = await Promise.all([
    emailDepositReceipt(paid),
    emailAdmin(`💳 Deposit paid: ${money(amount)} from ${paid.client_name}`, 'Card deposit received', [`${paid.client_name} paid ${money(amount)} by card through Square. The booking is now confirmed.`], paid),
  ]);
  if(receipt.ok) await db.from('contracts').update({receipt_email_sent_at:new Date().toISOString()}).eq('id',c.id);
  await db.from('booking_events').insert({ booking_id: c.booking_id, kind: 'deposit_paid', detail: { method: 'square', amount, square_payment_id: payment.id, emailed: receipt.ok, email_error: receipt.error || null } });
  return new Response('ok');
});
