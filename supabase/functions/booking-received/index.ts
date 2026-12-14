// Public endpoint called by the website right after a booking request is saved.
// Sends the client a "we got your request" email, once per booking and only within 30 minutes
// of the request, so it cannot be used to send repeat or arbitrary mail.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, sendEmail, bookingRows, firstName, money, prettyDate } from '../_shared/email.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const body = await req.json().catch(() => ({}));
  const id = String(body?.id || '');
  if (!UUID.test(id)) return json({ error: 'Bad request' }, 400);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  // Claim the booking atomically so two calls can never both send.
  const { data: b, error } = await db.from('bookings')
    .update({ received_email_sent_at: new Date().toISOString() })
    .eq('id', id).is('received_email_sent_at', null).gte('created_at', since)
    .select('*').maybeSingle();
  if (error) return json({ error: 'Could not load booking' }, 500);
  if (!b) return json({ ok: true, skipped: true });

  const sent = await sendEmail(b.email, 'We got your photo booth request', {
    preheader: `Thanks, ${firstName(b.name)}! Your request for ${prettyDate(b.event_date)} is in.`,
    heading: `Thank you, ${firstName(b.name)}! Your request is in.`,
    paragraphs: [
      `We received your photo booth request for ${prettyDate(b.event_date)}. We will check our calendar and get back to you soon to talk through the details.`,
      'Please note this is a request, not a confirmed reservation yet. No payment is due now.',
    ],
    details: [...bookingRows(b), ['Quoted package total', b.quoted_total ? `${money(b.quoted_total)} + travel` : '']],
  });
  await db.from('booking_events').insert({ booking_id: b.id, kind: 'email_received', detail: { emailed: sent.ok, error: sent.error || null, resend_id: sent.id || null } });
  return json({ ok: true, emailed: sent.ok });
});
