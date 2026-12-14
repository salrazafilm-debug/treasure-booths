import React from 'react';
import { CalendarDays, Clock3, MapPin, Users } from 'lucide-react';
import { SITE, money, hourLabel } from '../data/site.js';
import { PACKAGE_FEATURES } from './terms.js';
import './contract.css';

export const prettyDate = (v) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—');
export const shortDate = (v) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
export const stamp = (v) => (v ? new Date(v).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '');
const n = (v) => Number(v) || 0;
export const depositOf = (c) => n(c.deposit);
export const balanceOf = (c) => Math.max(0, n(c.total) - n(c.deposit));

// "Reservation. Your date is…" becomes a numbered heading "Reservation" with its text.
export function splitTerms(terms) {
  return String(terms || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => {
    const m = p.match(/^([A-Z][^.]{1,60})\.\s+([\s\S]+)$/);
    return m ? { title: m[1], text: m[2] } : { title: '', text: p };
  });
}

function Facts({ rows }) {
  return <dl className="ct-facts">{rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

// The rental agreement itself. Shown inside the admin builder (live preview) and on the client's page,
// and printed or saved as a PDF from either.
export function ContractDocument({ c }) {
  const features = PACKAGE_FEATURES[c.package] || [];
  const terms = splitTerms(c.terms);
  let num = 0;
  const H = ({ children }) => <h3><span>{++num}.</span> {children}</h3>;
  const signed = c.status === 'signed';
  return (
    <article className={'ct-doc ct-' + (c.status || 'draft')}>
      <header className="ct-doc-head">
        <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
        <div>
          <strong>Photo Booth Rental Agreement</strong>
          <small>{c.status === 'void' ? 'VOID' : signed ? 'Signed' : c.status === 'draft' ? 'Draft' : 'Awaiting signature'}</small>
        </div>
      </header>

      <section>
        <H>Parties</H>
        <p>This agreement is between <b>Treasure Booths</b> (call or text {SITE.phone}, @{SITE.instagram}) and <b>{c.client_name || 'the client'}</b>{c.client_email ? ` (${c.client_email}${c.client_phone ? ', ' + c.client_phone : ''})` : ''}.</p>
      </section>

      <section>
        <H>Event details</H>
        <Facts rows={[
          ['Occasion', c.event_type], ['Date', prettyDate(c.event_date)], ['Start time', c.event_time],
          ['Booth time', c.hours ? hourLabel(n(c.hours)) + (n(c.hours) === 5 ? ' (we stay as long as the party goes)' : '') : null],
          ['Venue', c.venue_name], ['Address', c.venue_address], ['Guests', c.guest_count ? '~' + c.guest_count : null], ['Backdrop', c.backdrop],
        ]} />
      </section>

      <section>
        <H>Services included</H>
        <p className="ct-pkg">{c.package_name} · {hourLabel(n(c.hours) || 2)}</p>
        <ul className="ct-ticks">{features.map((f) => <li key={f}>{f}</li>)}<li>Setup and breakdown</li></ul>
      </section>

      <section>
        <H>Payment & deposit</H>
        <table className="ct-money">
          <tbody>
            <tr><th>{c.package_name} · {hourLabel(n(c.hours) || 2)}</th><td>{money(n(c.package_price))}</td></tr>
            <tr><th>Travel</th><td>{money(n(c.travel_fee))}</td></tr>
            {n(c.discount) > 0 && <tr><th>Discount</th><td>−{money(n(c.discount))}</td></tr>}
            <tr className="ct-total"><th>Total</th><td>{money(n(c.total))}</td></tr>
            {depositOf(c) > 0 && <tr><th>Deposit to reserve the date</th><td>{money(depositOf(c))}</td></tr>}
            {depositOf(c) > 0 && <tr><th>Balance due on or before the event</th><td>{money(balanceOf(c))}</td></tr>}
          </tbody>
        </table>
        <p className="ct-small">Deposits can be paid by card (Square) or by Zelle to {SITE.phone}.</p>
      </section>

      {c.notes && <section><H>Notes</H><p className="ct-pre">{c.notes}</p></section>}

      {terms.map((t, i) => <section key={i}>{t.title ? <H>{t.title}</H> : null}<p>{t.text}</p></section>)}

      <section className="ct-signs">
        <div>
          {c.signature_data ? <img className="ct-sig-img" src={c.signature_data} alt={'Signature of ' + (c.signer_name || 'client')} /> : <span className="ct-sig">{c.signer_name || ''}</span>}
          <p><b>{c.signer_name || 'Client'}</b>{c.signed_at ? <> · signed electronically {stamp(c.signed_at)}</> : ' · client signature'}</p>
        </div>
        <div>
          <span className="ct-sig">Bruce & Elena</span>
          <p><b>Treasure Booths</b>{c.sent_at ? <> · issued {stamp(c.sent_at)}</> : ''}</p>
        </div>
      </section>
    </article>
  );
}

// The maroon "Your Booking" summary card from the client page, reused in the admin preview.
export function BookingSummary({ c, children }) {
  const features = (PACKAGE_FEATURES[c.package] || []).slice(0, 4);
  return (
    <aside className="cp-summary">
      <h2>Your Booking</h2>
      <ul className="cp-facts">
        <li><CalendarDays size={20} aria-hidden="true" />{shortDate(c.event_date)}{c.event_time ? ' · ' + c.event_time : ''}</li>
        <li><Clock3 size={20} aria-hidden="true" />{hourLabel(n(c.hours) || 2)}</li>
        <li><MapPin size={20} aria-hidden="true" />{c.venue_name || c.venue_address || 'Location to confirm'}</li>
        {c.guest_count ? <li><Users size={20} aria-hidden="true" />~{c.guest_count} Guests</li> : null}
      </ul>
      <p className="cp-total">Total: <b>{money(n(c.total))}</b></p>
      {depositOf(c) > 0 && <p className="cp-deposit">Deposit{n(c.total) ? ` (${Math.round((depositOf(c) / n(c.total)) * 100)}%)` : ''}: {money(depositOf(c))}</p>}
      <ul className="cp-ticks">{features.map((f) => <li key={f}>{f}</li>)}<li>Setup &amp; breakdown</li></ul>
      {children}
    </aside>
  );
}
