// Admin-only: changes a booking's status (or sends its contract) and emails the client.
// The caller must be signed in, and their email must be listed in public.admin_users.
//
// POST { booking_id, action, message?, notify?, new_date?, new_time?, contract_id? }
//   action: accepted | declined | rescheduled | confirmed | contract | message | paid
//   paid: records the live signed contract's deposit (method: zelle | cash | stripe | square | other) and emails a receipt.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, sendEmail, bookingRows, firstName, prettyDate, money, hourLabel, SITE_URL, type EmailParts } from '../_shared/email.ts';
import { emailDepositReceipt, confirmBookingOnPayment } from '../_shared/notify.ts';

const ACTIONS = ['accepted', 'declined', 'rescheduled', 'confirmed', 'contract', 'message', 'paid'] as const;
type Action = typeof ACTIONS[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

  // 1. Who is calling? Verify the signed-in user's token, then check the admin list.
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await db.auth.getUser(jwt);
  const email = userData?.user?.email?.toLowerCase();
  if (userError || !email) return json({ error: 'Please sign in again.' }, 401);
  const { data: adminRow } = await db.from('admin_users').select('email').eq('email', email).maybeSingle();
  if (!adminRow) return json({ error: 'This account is not allowed to do that.' }, 403);

  // 2. Validate the request.
  const body = await req.json().catch(() => ({}));
  const action = String(body?.action || '') as Action;
  const bookingId = String(body?.booking_id || '');
  const message = String(body?.message || '').trim().slice(0, 3000);
  const notify = body?.notify !== false;
  if (!ACTIONS.includes(action) || !UUID.test(bookingId)) return json({ error: 'Bad request' }, 400);
  if (action === 'message' && !message) return json({ error: 'Write a message to send.' }, 400);

  const { data: booking } = await db.from('bookings').select('*').eq('id', bookingId).maybeSingle();
  if (!booking) return json({ error: 'Booking not found.' }, 404);

  // 3. Apply the change.
  let b = booking;
  // deno-lint-ignore no-explicit-any
  let contract: any = null;
  // deno-lint-ignore no-explicit-any
  const detail: Record<string, any> = { by: email, message: message || null };
  const statusFor: Partial<Record<Action, string>> = { accepted: 'accepted', declined: 'declined', rescheduled: 'rescheduled', confirmed: 'confirmed' };

  if (action === 'confirmed') return json({ error: 'Confirm receipt of a signed agreement’s deposit instead.' }, 409);
  if (statusFor[action]) {
    const { data: existing, error } = await db.from('contracts').select('id').eq('booking_id', bookingId).neq('status','void').maybeSingle();
    if (error || existing) return json({ error: 'Revise the agreement before changing this event.' }, 409);
  }
  if (action === 'rescheduled') {
    const newDate = String(body?.new_date || '');
    const newTime = String(body?.new_time || '').slice(0, 20);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(newDate)) return json({ error: 'Choose the new date.' }, 400);
    detail.from = { date: booking.event_date, time: booking.event_time };
    detail.to = { date: newDate, time: newTime || booking.event_time };
    const { data, error } = await db.from('bookings').update({ status: 'rescheduled', event_date: newDate, event_time: newTime || booking.event_time }).eq('id', bookingId).select('*').single();
    if (error) return json({ error: error.message }, 400);
    b = data;
  } else if (statusFor[action]) {
    const { data, error } = await db.from('bookings').update({ status: statusFor[action] }).eq('id', bookingId).select('*').single();
    if (error) return json({ error: error.message }, 400);
    b = data;
  } else if (action === 'contract') {
    const contractId = String(body?.contract_id || '');
    if (!UUID.test(contractId)) return json({ error: 'Save the contract first.' }, 400);
    const { data, error } = await db.from('contracts')
      .update({ status: 'sent', sent_at: new Date().toISOString() })
      .eq('id', contractId).eq('booking_id', bookingId).in('status', ['draft', 'sent'])
      .select('*').maybeSingle();
    if (error) return json({ error: error.message }, 400);
    if (!data) return json({ error: 'That contract can no longer be sent (it may be signed or void).' }, 409);
    contract = data;
    detail.contract_id = contract.id;
  }

  if (action === 'paid') {
    const method = ['zelle', 'cash', 'stripe', 'square', 'other'].includes(String(body?.method)) ? String(body.method) : 'other';
    const { data: live } = await db.from('contracts').select('*').eq('booking_id', bookingId).eq('status', 'signed').neq('payment_status', 'paid').maybeSingle();
    if (!live) return json({ error: 'There is no signed, unpaid contract for this booking.' }, 409);
    const amount = Number(live.deposit);
    if (!(amount > 0 && amount <= live.total) || (body.contract_id && body.contract_id !== live.id))
      return json({error:'Review the current deposit first.'},409);
    const { data: paidRow, error } = await db.from('contracts').update({ payment_status: 'paid', payment_method: method, paid_amount: amount, paid_at: new Date().toISOString(), receipt_email_sent_at: null }).eq('id', live.id).eq('status','signed').neq('payment_status','paid').select('*').single();
    if (error) return json({ error: error.message }, 400);
    await confirmBookingOnPayment(db, bookingId);
    const { data: fresh } = await db.from('bookings').select('*').eq('id', bookingId).single();
    const r = notify ? await emailDepositReceipt(paidRow) : { ok: false, error: undefined as string | undefined };
    if (r.ok) await db.from('contracts').update({receipt_email_sent_at:new Date().toISOString()}).eq('id',live.id);
    await db.from('booking_events').insert({ booking_id: bookingId, kind: 'deposit_paid', detail: { by: email, method, amount, emailed: r.ok, email_error: notify ? r.error || null : 'not requested' } });
    return json({ ok: true, booking: fresh, contract: paidRow, emailed: r.ok, email_error: notify ? r.error || null : null });
  }

  // 4. Email the client.
  const name = firstName(contract?.client_name || b.name);
  const link = contract ? `${SITE_URL}/contract/#${contract.token}` : '';
  const emails: Record<Exclude<Action, 'paid'>, [string, EmailParts]> = {
    accepted: [`Your date is available, ${name}!`, {
      preheader: `Good news about ${prettyDate(b.event_date)}.`,
      heading: `Great news, ${name}: we can be there!`,
      paragraphs: [`We would love to bring the booth to your ${(b.event_type || 'event').toLowerCase()} on ${prettyDate(b.event_date)}.`, 'Next, we will send your contract with the final details. Your signature and verified deposit reserve the date.'],
      message, details: bookingRows(b),
    }],
    declined: ['About your photo booth request', {
      preheader: `An update on your request for ${prettyDate(b.event_date)}.`,
      heading: `Thank you for thinking of us, ${name}`,
      paragraphs: [`We are so sorry, but we are not able to take your booking for ${prettyDate(b.event_date)}.`, 'If your plans change or you have another date in mind, we would love to hear from you.'],
      message, details: bookingRows(b),
    }],
    rescheduled: ['Your booking has a new date', {
      preheader: `Your booth is now set for ${prettyDate(b.event_date)}.`,
      heading: `Your new date is set, ${name}`,
      paragraphs: [`Your photo booth booking is now for ${prettyDate(b.event_date)}${b.event_time ? ' at ' + b.event_time : ''}. Everything else stays the same.`],
      message, details: bookingRows(b),
    }],
    confirmed: [`You're booked, ${name}!`, {
      preheader: `Your photo booth is confirmed for ${prettyDate(b.event_date)}.`,
      heading: `You're booked! 🎉`,
      paragraphs: [`Your Treasure Booths photo booth is confirmed for ${prettyDate(b.event_date)}. We can't wait to celebrate with you.`, 'We will reach out before the event to go over setup and your print design.'],
      message, details: bookingRows(b),
    }],
    contract: ['Your Treasure Booths contract is ready', {
      preheader: 'Review and sign your photo booth contract.',
      heading: `Your contract is ready, ${name}`,
      paragraphs: ['Please review the details of your booking and sign online. It only takes a minute, and you can print or save a PDF copy.'],
      message,
      details: contract ? [['Date', prettyDate(contract.event_date)], ['Package', `${contract.package_name}, ${hourLabel(contract.hours)}`], ['Total', money(contract.total)], ...(contract.deposit ? [['Deposit', money(contract.deposit)]] as [string, string][] : [])] : [],
      button: { label: 'Review and sign', url: link },
    }],
    message: ['A message from Treasure Booths', {
      preheader: message.slice(0, 90), heading: `Hi ${name},`, paragraphs: [], message, details: bookingRows(b),
    }],
  };

  let sent: { ok: boolean; id?: string; error?: string } = { ok: false };
  if (notify) {
    const [subject, parts] = emails[action as Exclude<Action, 'paid'>];
    sent = await sendEmail(contract?.client_email || b.email, subject, parts);
  }
  await db.from('booking_events').insert({ booking_id: b.id, kind: action, detail: { ...detail, emailed: sent.ok, email_error: notify ? sent.error || null : 'not requested', resend_id: sent.id || null } });

  return json({ ok: true, booking: b, contract, link: link || null, emailed: sent.ok, email_error: notify ? sent.error || null : null });
});
