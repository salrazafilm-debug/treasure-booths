import {useCopy, localLabel, translatedTerms} from './Language.jsx';
import React from 'react';
import { MapPin, Users, Camera } from 'lucide-react';
import { SITE, money, hourLabel } from '../data/site.js';
import { PACKAGE_FEATURES } from './terms.js';
import './contract.css';
import { range, reserved } from '../lib/booking.js';

export const prettyDate = (v,locale='en-US') => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString(locale, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : '—');
export const shortDate = (v,locale='en-US') => (v ? new Date(String(v).slice(0, 10) + 'T12:00:00').toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' }) : '—');
export const stamp = (v,locale='en-US') => (v ? new Date(v).toLocaleString(locale, { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }) : '');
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

// A clause's text: plain sentences, with any "- item" lines shown as a bulleted list.
function ClauseText({ text }) {
  const lines = String(text).split('\n');
  const blocks = [];
  for (const line of lines) {
    const item = line.match(/^\s*[-*•]\s+(.+)/);
    if (item) {
      const last = blocks[blocks.length - 1];
      if (Array.isArray(last)) last.push(item[1]); else blocks.push([item[1]]);
    } else if (line.trim()) blocks.push(line.trim());
  }
  return blocks.map((b, i) => Array.isArray(b)
    ? <ul key={i} className="ct-list">{b.map((x, j) => <li key={j}>{x}</li>)}</ul>
    : <p key={i}>{b}</p>);
}

function Facts({ rows }) {
  return <dl className="ct-facts">{rows.filter(([, v]) => v !== null && v !== undefined && v !== '').map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}

// The rental agreement itself. Shown inside the admin builder (live preview) and on the client's page,
// and printed or saved as a PDF from either.
export function ContractDocument({ c }) {
  const tr=useCopy();
  const features = (PACKAGE_FEATURES[c.package] || []).filter(x=>!x.startsWith('White') || !c.backdrop || c.backdrop.startsWith('White'));
  const localized=tr(c.terms,translatedTerms(c.terms));
  const terms = splitTerms(localized);
  let num = 0;
  const H = ({ children }) => <h3><span>{++num}.</span> {children}</h3>;
  const signed = c.status === 'signed';
  return (
    <article className={'ct-doc ct-' + (c.status || 'draft')}>
      <header className="ct-doc-head">
        <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
        <div>
          <strong>{tr("Photo Booth Rental Agreement","Contrato de alquiler de cabina fotográfica")}</strong>
          <small>{c.status === 'void' ? 'VOID' : signed ? tr("Signed","Firmado") : c.status === 'draft' ? 'Draft' : tr("Awaiting signature","Pendiente de firma")}</small>
        </div>
      </header>

      <section>
        <H>{tr("Parties","Partes")}</H>
        <p>{tr("This agreement is between","Este contrato se celebra entre")} <b>Treasure Booths</b> {tr("(call or text","(llamadas o mensajes al")} {SITE.phone}, @{SITE.instagram}{tr(") and",") y")} <b>{c.client_name || tr("the client","el cliente")}</b>{c.client_email ? ` (${c.client_email}${c.client_phone ? ', ' + c.client_phone : ''})` : ''}.</p>
      </section>

      <section>
        <H>{tr("Event details","Detalles del evento")}</H>
        <Facts rows={[
          [tr("Occasion","Ocasión"), localLabel(c.event_type,tr)], [tr("Date","Fecha"), prettyDate(c.event_date,tr('en-US','es-US'))], [tr("Service","Servicio"), +c.hours===5 ? c.event_time : range(c)],
          [tr("Booth time","Duración"), c.hours ? duration(n(c.hours),tr) + (n(c.hours) === 5 ? tr(" (Treasure Booths decides when service ends after the first five hours)"," (Treasure Booths decide cuándo termina el servicio después de las primeras cinco horas)") : '') : null],
          [tr("Venue","Lugar"), c.venue_name], [tr("Address","Dirección"), c.venue_address], [tr("Guests","Invitados"), c.guest_count ? '~' + c.guest_count : null], [tr("Backdrop","Fondo"), localLabel(c.backdrop,tr)],
        ]} />
      </section>

      <section>
        <H>{tr("Services included","Servicios incluidos")}</H>
        <p className="ct-pkg">{c.package_name} · {duration(n(c.hours) || 2,tr)}</p>
        <ul className="ct-ticks">{features.map((f) => <li key={f}>{tr(f,featuresEs[f]||f)}</li>)}<li>{tr("Setup and breakdown","Montaje y desmontaje")}</li></ul>
      </section>

      <section>
        <H>{tr("Payment & deposit","Pago y depósito")}</H>
        <table className="ct-money">
          <tbody>
            <tr><th>{c.package_name} · {duration(n(c.hours) || 2,tr)}</th><td>{money(n(c.package_price))}</td></tr>
            <tr><th>{tr("Travel","Traslado")}</th><td>{money(n(c.travel_fee))}</td></tr>
            {n(c.discount) > 0 && <tr><th>{tr("Discount","Descuento")}</th><td>−{money(n(c.discount))}</td></tr>}
            <tr className="ct-total"><th>Total</th><td>{money(n(c.total))}</td></tr>
            {depositOf(c) > 0 && <tr><th>{tr("Deposit to reserve the date","Depósito para reservar la fecha")}</th><td>{money(depositOf(c))}</td></tr>}
            {depositOf(c) > 0 && <tr><th>{tr("Balance due on or before the event","Saldo a pagar a más tardar el día del evento")}</th><td>{money(balanceOf(c))}</td></tr>}
          </tbody>
        </table>
        <p className="ct-small">{tr("Deposits can be paid by card or by Zelle to","Puedes pagar el depósito con tarjeta o por Zelle al")} {SITE.phone}.</p>
      </section>

      {c.notes && <section><H>{tr("Notes","Notas")}</H><p className="ct-pre">{c.notes}</p></section>}

      {tr(null,String(c.terms||"").split(/\n\s*\n/).some(p=>p.trim()&&translatedTerms(p.trim())===p.trim())&&<p>Las cláusulas personalizadas se muestran en su idioma original.</p>)}
      {terms.map((t, i) => <section key={i}>{t.title ? <H>{t.title}</H> : null}<ClauseText text={t.text}/></section>)}

      <section className="ct-signs">
        <div>
          {c.signature_data ? <img className="ct-sig-img" src={c.signature_data} alt={'Signature of ' + (c.signer_name || 'client')} /> : <span className="ct-sig">{c.signer_name || ''}</span>}
          <p><b>{c.signer_name || tr("Client","Cliente")}</b>{c.signed_at ? <> · {tr("signed electronically","firma electrónica del")} {stamp(c.signed_at,tr('en-US','es-US'))}</> : tr(" · client signature"," · firma del cliente")}</p>
        </div>
        <div>
          <span className="ct-sig">Bruce & Elena</span>
          <p><b>Treasure Booths</b>{c.sent_at ? <> · {tr("issued","emitido el")} {stamp(c.sent_at,tr('en-US','es-US'))}</> : ''}</p>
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
    <rect x="435" y="560" width="130" height="176" fill="#190e0b"/>
    <image href="/treasure-booths-logo.webp" x="439" y="621" width="122" height="48"/>
  </svg>;
}

export function BookingSummary({ c, children }) {
  const tr=useCopy();
  const paid = reserved(c);
  return <aside className="cp-summary">
    <div className="tb-scene"><div className="booth-stage"><Booth/></div>
      <div><small>{localLabel(c.event_type,tr) || tr("Your event","Tu evento")}</small>
      <h2>{shortDate(c.event_date,tr('en-US','es-US'))}</h2>
      <span>{range(c)}</span></div>
    </div>
    <div className="tb-ticket">
      <ul className="cp-facts">
        <li><MapPin/>{[c.venue_name,c.venue_address].filter(Boolean).join(' · ') || tr("Location to confirm","Lugar por confirmar")}</li>
        <li><Camera/>{c.package_name} · {duration(+c.hours,tr)}</li>
        {c.guest_count>0 && <li><Users/>~{c.guest_count} {tr("Guests","Invitados")}</li>}
      </ul>
      <details className="tb-price"><summary>Total: {money(n(c.total))}</summary>
        <p>{tr("Package","Paquete")} <b>{money(+c.package_price)}</b></p><p>{tr("Travel","Traslado")} <b>{money(+c.travel_fee)}</b></p>
        {+c.discount>0 && <p>{tr("Discount","Descuento")} <b>−{money(+c.discount)}</b></p>}
      </details>
      <p className="tb-amount">{paid?tr("Deposit paid","Pagado"):c.payment_status==='pending'?(c.payment_method==='zelle'?tr("Zelle deposit pending","Zelle pendiente"):tr("Card pending","Tarjeta pendiente")):tr("Deposit due","Depósito")} <b>{money(depositOf(c))}</b></p>
      <p>{paid?tr("Remaining balance","Saldo"):tr("After deposit","Saldo")} <b>{money(balanceOf(c))}</b></p>
      {children}
    </div>
  </aside>;
}

function duration(h,tr){return tr(hourLabel(h),(h===5?"5+":h)+" horas")}

const featuresEs={"Unlimited 2×6 photo strip prints": "Impresiones ilimitadas de tiras de 2 × 6 pulgadas", "Digital copies of every photo": "Copias digitales de todas las fotos", "Unlimited photo sessions": "Sesiones de fotos ilimitadas", "Personalized strip design": "Diseño personalizado de las tiras", "White backdrop included": "Fondo blanco incluido", "On-site attendant": "Asistente en el evento", "Digital downloads of every photo": "Descargas digitales de todas las fotos", "Instant photo sharing": "Envío instantáneo de fotos"};
