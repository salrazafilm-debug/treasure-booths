import React from 'react';
import { MapPin, Users, Camera } from 'lucide-react';
import { SITE, money, hourLabel } from '../data/site.js';
import { PACKAGE_FEATURES } from './terms.js';
import './contract.css';
import { range, reserved } from '../lib/booking.js';

export const prettyDate = (v) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—');
export const shortDate = (v) => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
export const stamp = (v) => (v ? new Date(v).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '');
const n = (v) => Number(v) || 0;
export const depositOf = (c) => n(c.deposit);
export const balanceOf = (c) => Math.max(0, n(c.total) - n(reserved(c)?c.paid_amount:c.deposit));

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
  const features = (PACKAGE_FEATURES[c.package] || []).filter(x=>!x.startsWith('White') || !c.backdrop || c.backdrop.startsWith('White'));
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
          ['Occasion', c.event_type], ['Date', prettyDate(c.event_date)], ['Service', +c.hours===5 ? c.event_time : range(c)],
          ['Booth time', c.hours ? hourLabel(n(c.hours)) + (n(c.hours) === 5 ? ' (Treasure Booths decides when service ends after the first five hours)' : '') : null],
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


function Booth() {
  const id = React.useId();
  return <svg className="tb-booth" preserveAspectRatio="xMidYMax meet" viewBox="327 24 346 1436" aria-hidden="true">
    <defs><clipPath id={id}>
      <path clipRule="evenodd" d="M500 37a162 161 0 1 1 0 322a162 161 0 1 1 0 -322 M500 90a115 110 0 1 0 0 220a115 110 0 1 0 0 -220"/>
      <path d="M457 353h86v7l-26 15v21h24v25h-22v9h-39v-9h-22v-25h25v-21l-26-15Z"/>
      <rect x="375" y="429" width="250" height="375" rx="68"/>
      <rect x="455" y="802" width="91" height="536"/>
      <path d="M455 1276h90q70 0 77 36l9 56q0 52-63 52H432q-66 0-67-51l12-61q7-32 78-32"/>
      <rect x="381" y="1400" width="52" height="48" rx="18"/><rect x="566" y="1400" width="52" height="48" rx="18"/>
    </clipPath></defs>
    <image href="/booth-full.webp" width="1000" height="1527" clipPath={'url(#'+id+')'}/>
    <rect x="435" y="560" width="130" height="176" fill="#faedda"/>
    <image href="/treasure-booths-logo.webp" x="439" y="621" width="122" height="48"/>
  </svg>;
}

export function BookingSummary({ c, children }) {
  const paid = reserved(c);
  return <aside className="cp-summary">
    <div className="tb-scene"><div className="booth-stage"><Booth/></div>
      <div><small>{c.event_type || 'Your event'}</small>
      <h2>{shortDate(c.event_date)}</h2>
      <span>{range(c)}</span></div>
    </div>
    <div className="tb-ticket">
      <ul className="cp-facts">
        <li><MapPin/>{[c.venue_name,c.venue_address].filter(Boolean).join(' · ') || 'Location to confirm'}</li>
        <li><Camera/>{c.package_name} · {hourLabel(+c.hours)}</li>
        {c.guest_count>0 && <li><Users/>~{c.guest_count} Guests</li>}
      </ul>
      <details className="tb-price"><summary>Total: {money(n(c.total))}</summary>
        <p>Package <b>{money(+c.package_price)}</b></p><p>Travel <b>{money(+c.travel_fee)}</b></p>
        {+c.discount>0 && <p>Discount <b>−{money(+c.discount)}</b></p>}
      </details>
      <p className="tb-amount">{paid?'Deposit paid':c.payment_status==='pending'?(c.payment_method==='zelle'?'Zelle deposit pending':'Card pending'):'Deposit due'} <b>{money(depositOf(c))}</b></p>
      <p>{paid?'Remaining balance':'After deposit'} <b>{money(balanceOf(c))}</b></p>
      {children}
    </div>
  </aside>;
}
