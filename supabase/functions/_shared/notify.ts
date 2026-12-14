// Emails about contracts and deposits, shared by several functions.
// Optional secret ADMIN_NOTIFY_EMAIL: where "contract signed" / "Zelle reported" / "deposit paid"
// alerts go. Falls back to EMAIL_REPLY_TO.
import { sendEmail, prettyDate, money, hourLabel, firstName, SITE_URL } from './email.ts';

const ADMIN_TO = () => Deno.env.get('ADMIN_NOTIFY_EMAIL') || Deno.env.get('EMAIL_REPLY_TO') || '';
export const contractUrl = (token: string) => `${SITE_URL}/contract/#${token}`;
export const adminUrl = (bookingId: string) => `${SITE_URL}/admin/?id=${bookingId}`;

// deno-lint-ignore no-explicit-any
type Contract = any;

const contractRows = (c: Contract): [string, string][] => [
  ['Date', prettyDate(c.event_date)],
  ['Start time', c.event_time || ''],
  ['Venue', [c.venue_name, c.venue_address].filter(Boolean).join(', ')],
  ['Package', `${c.package_name}, ${hourLabel(c.hours)}`],
  ['Total', money(c.total)],
  ...(Number(c.deposit) > 0 ? [['Deposit', money(c.deposit)] as [string, string], ['Balance due by the event', money(Math.max(0, c.total - c.deposit))] as [string, string]] : []),
];

export async function emailAdmin(subject: string, heading: string, lines: string[], c: Contract) {
  const to = ADMIN_TO();
  if (!to) return { ok: false, error: 'ADMIN_NOTIFY_EMAIL is not set' };
  return sendEmail(to, subject, { preheader: lines[0] || heading, heading, paragraphs: lines, details: contractRows(c), button: { label: 'Open in admin', url: adminUrl(c.booking_id) } });
}

export function emailSignedCopy(c: Contract) {
  return sendEmail(c.client_email, 'Your signed Treasure Booths contract', {
    preheader: `Signed ${prettyDate(c.event_date)}. Here is your copy.`,
    heading: `Thank you for signing, ${firstName(c.client_name)}!`,
    paragraphs: [
      'Your signed rental agreement is saved. Use the button below any time to view it, print it or save it as a PDF. Only you and Treasure Booths can open this link.',
      ...(Number(c.deposit) > 0 && c.payment_status !== 'paid' ? [`Your date is reserved once your ${money(c.deposit)} deposit is received. You can pay by card or Zelle from the same page.`] : []),
    ],
    details: contractRows(c),
    button: { label: 'View your contract', url: contractUrl(c.token) },
  });
}

export function emailDepositReceipt(c: Contract) {
  const amount = Number(c.paid_amount) || Number(c.deposit) || 0;
  const how = ['stripe', 'square'].includes(c.payment_method) ? 'card' : c.payment_method === 'zelle' ? 'Zelle' : c.payment_method || '';
  return sendEmail(c.client_email, `Deposit received: you're booked, ${firstName(c.client_name)}!`, {
    preheader: `We received your ${money(amount)} deposit. Your date is reserved.`,
    heading: "You're booked! 🎉",
    paragraphs: [
      `We received your ${money(amount)} deposit${how ? ' by ' + how : ''}. Your photo booth is reserved for ${prettyDate(c.event_date)}.`,
      `The remaining balance of ${money(Math.max(0, Number(c.total) - amount))} is due on or before the event. We'll reach out before the big day about setup and your print design.`,
    ],
    details: contractRows(c),
    button: { label: 'View your contract & receipt', url: contractUrl(c.token) },
  });
}

// When a deposit is paid, the booking counts as confirmed (unless it was declined or cancelled).
// deno-lint-ignore no-explicit-any
export async function confirmBookingOnPayment(db: any, bookingId: string) {
  await db.from('bookings').update({ status: 'confirmed' }).eq('id', bookingId).in('status', ['new', 'accepted', 'rescheduled']);
}
