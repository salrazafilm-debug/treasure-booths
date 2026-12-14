// Admin-only: turns a rough note into an agreement clause in the same style as the standard terms.
// POST { draft, title? } -> { title, text }
// Needs the ANTHROPIC_API_KEY secret (set it yourself: npx supabase secrets set ANTHROPIC_API_KEY=...).
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const SYSTEM = `You write clauses for Treasure Booths, a photo booth rental business in the Maryland/DC area, for its client rental agreement.
The admin gives you a rough note (sometimes unfinished). Rewrite or finish it as ONE clear, friendly, professional clause.
Match the house style of these existing clauses:
"Reservation. Your date is reserved once this agreement is signed and the deposit shown above is received. Until then the date stays open to other clients."
"Changes and rescheduling. Ask us as early as possible. We will move your booking to a new date if we are available, and any deposit carries over to the new date."
Rules: plain English, speak to the client as "you" and the business as "we"/"us"; 1 to 3 short sentences; keep every fact, number and time frame from the note and do not invent prices, dates, fees or legal promises the note did not give; no legalese, no markdown, no quotes.
Title: 1 to 4 words, sentence case, no ending period (for example "Backdrop changes").
Reply with only JSON: {"title":"...","text":"..."}`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  const { data: userData, error: userError } = await db.auth.getUser(jwt);
  const email = userData?.user?.email?.toLowerCase();
  if (userError || !email) return json({ error: 'Please sign in again.' }, 401);
  const { data: adminRow } = await db.from('admin_users').select('email').eq('email', email).maybeSingle();
  if (!adminRow) return json({ error: 'This account is not allowed to do that.' }, 403);

  const body = await req.json().catch(() => ({}));
  const draft = String(body?.draft || '').trim().slice(0, 1500);
  const title = String(body?.title || '').trim().slice(0, 80);
  if (draft.length < 3) return json({ error: 'Write a few words first.' }, 400);

  const key = Deno.env.get('ANTHROPIC_API_KEY');
  if (!key) return json({ error: 'The writing helper is not set up yet (ANTHROPIC_API_KEY is missing).' }, 503);

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: 'claude-haiku-5-5',
      max_tokens: 400,
      system: SYSTEM,
      messages: [{ role: 'user', content: (title ? `Title idea: ${title}\n` : '') + `Note: ${draft}` }],
    }),
  });
  if (!res.ok) {
    console.error('anthropic', res.status, (await res.text()).slice(0, 300));
    return json({ error: 'The writing helper is unavailable right now. Please try again.' }, 502);
  }
  const out = await res.json();
  const raw = String(out?.content?.find((b: { type: string }) => b.type === 'text')?.text || '');
  let parsed: { title?: string; text?: string } = {};
  try { parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)); } catch { /* handled below */ }
  const t = String(parsed.title || title || '').replace(/[.\s]+$/, '').slice(0, 60);
  const x = String(parsed.text || '').replace(/\s*\n+\s*/g, ' ').trim().slice(0, 1200);
  if (!x) return json({ error: 'The writing helper gave an empty answer. Please try again.' }, 502);
  return json({ title: t, text: x });
});
