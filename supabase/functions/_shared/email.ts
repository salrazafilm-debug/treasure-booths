// Branded HTML emails for Treasure Booths, sent through Resend.
//
// Secrets (Supabase dashboard > Edge Functions > Secrets, or `supabase secrets set`):
//   RESEND_API_KEY  required. A sending-only key for the verified domain.
//   EMAIL_FROM      optional. Defaults to "Treasure Booths <bookings@mail.treasurebooths.com>".
//   EMAIL_REPLY_TO  optional. Where client replies go (your inbox).
//   SITE_URL        optional. Defaults to https://treasurebooths.com

export const SITE_URL = (Deno.env.get('SITE_URL') || 'https://treasurebooths.com').replace(/\/+$/, '');
const FROM = Deno.env.get('EMAIL_FROM') || 'Treasure Booths <bookings@mail.treasurebooths.com>';
const REPLY_TO = Deno.env.get('EMAIL_REPLY_TO') || '';
const PHONE = '240-601-9451';

export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
export const money = (n: unknown) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Number(n) || 0);
export const prettyDate = (v: unknown) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }) : '');
export const hourLabel = (h: unknown) => (Number(h) === 5 ? '5+ hours' : `${Number(h) || 2} hours`);
export const packageName = (p: unknown) => (p === 'prints' ? 'Forever Treasures (prints + digital)' : 'Digital Treasures (digital only)');
export const firstName = (name: unknown) => String(name || '').trim().split(/\s+/)[0] || 'there';

export type EmailParts = {
  preheader: string;
  heading: string;
  paragraphs: string[];          // plain text; escaped here
  message?: string;              // optional personal note from Bruce & Elena
  details?: [string, string][];  // label / value rows
  button?: { label: string; url: string };
};

export function renderEmail(p: EmailParts) {
  const para = (t: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#3d352b">${esc(t)}</p>`;
  const rows = (p.details || []).filter(([, v]) => v).map(([k, v]) =>
    `<tr><td style="padding:8px 0;border-bottom:1px solid #eadfca;color:#6b6052;font-size:14px;width:38%">${esc(k)}</td><td style="padding:8px 0;border-bottom:1px solid #eadfca;color:#211c16;font-size:14px;font-weight:600">${esc(v)}</td></tr>`).join('');
  const note = p.message ? `<div style="margin:4px 0 18px;padding:14px 16px;background:#faf4e7;border-left:3px solid #b8892f;border-radius:8px;font-size:15px;line-height:1.6;color:#211c16;white-space:pre-wrap">${esc(p.message)}</div>` : '';
  const button = p.button ? `<p style="margin:22px 0"><a href="${esc(p.button.url)}" style="display:inline-block;background:#211c16;color:#ffffff;text-decoration:none;font-weight:700;font-size:16px;padding:14px 26px;border-radius:999px">${esc(p.button.label)}</a></p>` : '';
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(p.heading)}</title></head>
<body style="margin:0;padding:0;background:#f6f0e4">
<span style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(p.preheader)}</span>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6f0e4;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#fffdf7;border:1px solid #eadfca;border-radius:18px;font-family:Helvetica,Arial,sans-serif">
<tr><td style="padding:28px 32px 8px;text-align:center;border-bottom:2px solid #b8892f">
<img src="${SITE_URL}/logo-512.png" width="56" height="56" alt="" style="display:inline-block;border:0">
<div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;letter-spacing:.04em;color:#b8892f;margin:6px 0 16px">Treasure Booths</div>
</td></tr>
<tr><td style="padding:28px 32px 8px">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;color:#211c16">${esc(p.heading)}</h1>
${p.paragraphs.map(para).join('')}
${note}
${rows ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:6px 0 8px">${rows}</table>` : ''}
${button}
</td></tr>
<tr><td style="padding:18px 32px 28px;font-size:13px;line-height:1.6;color:#6b6052">
With love,<br><strong style="color:#211c16">Bruce &amp; Elena</strong><br>Treasure Booths · Photos to treasure, forever.<br>
Call or text <a href="tel:+12406019451" style="color:#b8892f">${PHONE}</a> · <a href="https://instagram.com/treasurebooths" style="color:#b8892f">@treasurebooths</a>
</td></tr></table>
</td></tr></table></body></html>`;
  const text = [
    p.heading, '',
    ...p.paragraphs.flatMap((t) => [t, '']),
    ...(p.message ? [p.message, ''] : []),
    ...(p.details || []).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...(p.button ? ['', `${p.button.label}: ${p.button.url}`] : []),
    '', 'Bruce & Elena, Treasure Booths', `Call or text ${PHONE} · @treasurebooths`,
  ].join('\n');
  return { html, text };
}

export async function sendEmail(to: string, subject: string, parts: EmailParts): Promise<{ ok: boolean; id?: string; error?: string }> {
  const key = Deno.env.get('RESEND_API_KEY');
  if (!key) return { ok: false, error: 'RESEND_API_KEY is not set in Supabase secrets.' };
  const { html, text } = renderEmail(parts);
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: FROM, to: [to], subject, html, text, ...(REPLY_TO ? { reply_to: REPLY_TO } : {}) }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) return { ok: false, error: data?.message || `Resend error ${res.status}` };
  return { ok: true, id: data?.id };
}

// Event summary rows used in most emails.
// deno-lint-ignore no-explicit-any
export function bookingRows(b: any): [string, string][] {
  return [
    ['Occasion', b.event_type || ''],
    ['Date', prettyDate(b.event_date)],
    ['Start time', b.event_time || ''],
    ['Location', b.venue || ''],
    ['Package', packageName(b.package)],
    ['Booth time', hourLabel(b.hours)],
  ];
}
