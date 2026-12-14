// Public, token-gated: called by the client's contract page right after they sign, or after they
// say they sent a Zelle deposit. Each email goes out once and only for something that just happened.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json, money, prettyDate } from '../_shared/email.ts';
import { emailAdmin, emailSignedCopy } from '../_shared/notify.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const body = await req.json().catch(() => ({}));
  const token = String(body?.token || '');
  const event = String(body?.event || '');
  if (!/^[a-f0-9]{64}$/.test(token) || !['signed', 'zelle'].includes(event)) return json({ error: 'Bad request' }, 400);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const now = new Date().toISOString();
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();

  if (event === 'signed') {
    const { data: c } = await db.from('contracts').update({ signed_email_sent_at: now })
      .eq('token', token).eq('status', 'signed').is('signed_email_sent_at', null).gte('signed_at', since)
      .select('*').maybeSingle();
    if (!c) return json({ ok: true, skipped: true });
    const [client, admin] = await Promise.all([
      emailSignedCopy(c),
      emailAdmin(`✍️ ${c.client_name} signed their contract`, `${c.client_name} signed their contract`, [
        `Signed ${new Date(c.signed_at).toLocaleString('en-US', { timeZone: 'America/New_York' })} (Eastern) for ${prettyDate(c.event_date)}.`,
        Number(c.deposit) > 0 ? `Deposit due: ${money(c.deposit)}. You'll get another email when it's paid by card; Zelle payments need a check in your bank.` : 'No deposit is due on this contract.',
      ], c),
    ]);
    await db.from('booking_events').insert({ booking_id: c.booking_id, kind: 'signed_emails', detail: { client_emailed: client.ok, admin_emailed: admin.ok, error: client.error || admin.error || null } });
    return json({ ok: true });
  }

  const { data: c } = await db.from('contracts').update({ zelle_notified_at: now })
    .eq('token', token).eq('status', 'signed').eq('payment_method', 'zelle').eq('payment_status', 'pending').is('zelle_notified_at', null)
    .select('*').maybeSingle();
  if (!c) return json({ ok: true, skipped: true });
  await emailAdmin(`💸 Zelle deposit reported: ${money(c.deposit)} from ${c.client_name}`, 'A client says they sent a Zelle deposit', [
    `${c.client_name} says they sent ${money(c.deposit)} by Zelle for ${prettyDate(c.event_date)}.`,
    'Check your bank app. When it has arrived, open the booking and verify the amount received to send them their receipt.',
  ], c);
  return json({ ok: true });
});
