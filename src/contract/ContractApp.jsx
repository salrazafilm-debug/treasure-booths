import {useCopy, LanguageGate, localLabel} from './Language.jsx';
import './contract.css';
import './studio.css';
import './velvet.css';
import React, { useEffect, useRef, useState } from 'react';
import { PenLine, Check, FileText, CreditCard, Smartphone, Download } from 'lucide-react';
import { ContractDocument, BookingSummary, stamp, shortDate, depositOf, balanceOf } from './ContractDocument.jsx';
import { reserved } from '../lib/booking.js';
import { SignatureField } from './SignatureField.jsx';
import { backendReady, rpc, callFunction } from '../lib/backend.js';
import { SITE, PAYMENTS, money } from '../data/site.js';

// The client's private contract page: /contract/#<token>. The token stays in the URL fragment,
// so it is not sent to the web server or in a Referer header. Anyone without the link sees nothing.
const readToken = () => {
  if (typeof window === 'undefined') return '';
  const fromHash = window.location.hash.slice(1).trim();
  return fromHash || new URLSearchParams(window.location.search).get('t') || '';
};
const todayLabel = (locale) => new Date().toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });

export default function ContractApp() {
  const [intro,showIntro]=useState(()=>{
    try{return !sessionStorage.getItem('tb-reveal')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!location.search.includes('paid=1')}
    catch{return false}
  });
  // The curtain plays on every visit and refresh. (Tests set 'tb-reveal' to skip it.)
  function dismiss(){ showIntro(false); }
  const [delayed,setDelayed] = useState(false);
  const [token, setToken] = useState(readToken);
  const [state, setState] = useState({ loading: true, contract: null, error: '' });
  const returnedFromCard = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('paid') === '1';

  useEffect(() => {
    const onHash = () => setToken(readToken());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    setDelayed(false);
    let live = true; let tries = 0; let timer;
    setState({ loading:true, contract:null, error:'' });
    if (!/^[a-f0-9]{64}$/.test(token)) { setState({ loading: false, contract: null, error: 'missing' }); return; }
    if (!backendReady()) { setState({ loading: false, contract: null, error: 'offline' }); return; }
    const load = () => rpc('get_contract', { p_token: token })
      .then((c) => {
        if (!live) return;
        setState({ loading: false, contract: c, error: c ? '' : 'missing' });
        // Back from card checkout: Stripe tells us about the payment a moment later, so check again briefly.
        if (returnedFromCard && c && c.payment_status !== 'paid' && tries++ < 8) timer = setTimeout(load, 3000);
        else if(returnedFromCard && c?.payment_status!=='paid') setDelayed(true);
      })
      .catch(() => live && setState({ loading: false, contract: null, error: 'offline' }));
    load();
    return () => { live = false; clearTimeout(timer); };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const { loading, contract: c, error } = state;
  useEffect(()=>{
    if(c?.payment_status!=='pending'||c.payment_method!=='zelle')return;
    let active=true;
    const timer=setInterval(async()=>{
      try {
        const latest=await rpc('get_contract',{p_token:token});
        if(active&&latest?.payment_status==='paid')setState({loading:false,contract:latest,error:''});
      }catch { /* keep the pending receipt visible during an interruption */ }
    },15000);
    return ()=>{active=false;clearInterval(timer)};
  },[token,c?.payment_status,c?.payment_method]);
  useEffect(()=>{
    if(!intro||loading)return;
    const timer=setTimeout(dismiss,2900);
    return ()=>clearTimeout(timer);
  },[loading,intro]);
  const curtain=intro&&<div className={'reveal-tb'+(loading?'':' enter')}><i/><i/>
    <div><img src="/treasure-booths-logo.webp" alt="Treasure Booths"/><p role="status">{loading?'Preparing your agreement…':'Welcome'}</p></div>
    <button onClick={dismiss}>Skip intro</button></div>;
  if (loading) return curtain || <div className="reveal-tb"><i/><i/><div><img src="/treasure-booths-logo.webp" alt="Treasure Booths"/><p role="status">Preparing your agreement…</p></div></div>;
  if (error || !c) {
    return (
      <main className="cp cp-stage">
        <div className="cp-msg">
          <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="220" />
          <h1>{error === 'offline' ? 'We could not load your contract' : 'Contract not found'}</h1>
          <p>{error === 'offline' ? 'Please refresh in a moment.' : 'This link is not valid, or the contract was replaced. Please use the newest link we sent you.'}</p>
          <p>Questions? Call or text <a href={'tel:' + SITE.phoneTel}>{SITE.phone}</a>.</p>
        </div>
      </main>
    );
  }
  return <>{curtain}<LanguageGate key={token} intro={intro}><ContractView key={token} delayed={delayed} c={c} token={token} onUpdate={(next) => setState({ loading: false, contract: next, error: '' })} returnedFromCard={returnedFromCard} /></LanguageGate></>;
}


export function ContractView({ c, token, onUpdate, returnedFromCard, delayed, practice = false, preview = false }) {
  const tr=useCopy();
  const [opened,setOpened]=useState(false);
  const [confirmed,confirmDetails]=useState(false);
  const panel=useRef(null);
  function move(next){
    reviewDetails(!next);
    setOpened(true);
    confirmDetails(next);
    requestAnimationFrame(()=>{panel.current?.focus({preventScroll:true});window.scrollTo(0,0)});
  }
  const paper = useRef(null);
  useEffect(()=>{
    let prior;
    const show=()=>{ if(!paper.current)return;prior=paper.current.open; paper.current.open=true; };
    const reset=()=>{if(paper.current)paper.current.open=prior;};
    window.addEventListener('beforeprint',show);
    window.addEventListener('afterprint',reset);
    return ()=>{ window.removeEventListener('beforeprint',show);window.removeEventListener('afterprint',reset); };
  },[]);
  const signed = c.status === 'signed';
  const deposit = depositOf(c);
  const paid = reserved(c);
  const pending = c.payment_status === 'pending' && c.payment_method === 'zelle';
  const review = signed && (!deposit || (!paid && c.payment_status==='paid'));
  const heading = paid ? tr("Date reserved","Fecha reservada") : review ? tr("Payment review","Revisión del pago") : pending ? tr("Verifying your deposit","Verificando tu depósito") : signed ? tr("Pay your deposit","Paga tu depósito") : tr("Rental Agreement","Contrato de alquiler");
  const [reviewing,reviewDetails]=useState(false);
  const step = reviewing ? 0 : paid ? 3 : signed ? 2 : confirmed || preview ? 1 : 0;
  return <div className="cp cp-stage">
    <header className="cp-hero">
      <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
      <ol aria-label="Booking progress">{[tr("Details","Detalles"),tr("Agreement","Contrato"),tr("Deposit","Depósito"),tr("Confirmed","Confirmado")].map((label,i)=>
        <li key={label} aria-current={step===i?'step':undefined} className={step>i?'done':''}>
          <span>{step>i?<Check size={14}/>:i+1}</span>{label}</li>)}</ol>
    </header>
    <div className={'cp-grid '+(step===0&&!opened?'summary-first':step===0?'event-open':'later-step')}>
      
      <BookingSummary c={c}>
        {step===0&&!opened&&<button className="mobile-next" onClick={()=>{setOpened(true);window.scrollTo(0,0);requestAnimationFrame(()=>panel.current?.focus({preventScroll:true}))}}>{tr("Continue","Continuar")}</button>}
      </BookingSummary>
      <section key={step} className="cp-panel" tabIndex={-1} ref={panel}>
        {step===0?<div className="welcome-tb">
          <button className="mobile-prev" onClick={()=>{setOpened(false);window.scrollTo(0,0)}}>← {tr("Booking summary","Resumen de la reserva")}</button>
          <div className="tb-kicker">{tr("Your event details","Detalles del evento")}</div>
          <h1>{tr("Welcome,","Te damos la bienvenida,")} <em>{c.client_name}</em></h1>
          {!signed&&<p>{tr("Take a moment to check your booking before you sign.","Revisa los detalles de tu reserva antes de firmar.")}</p>}
          <dl>{[[tr("Event","Evento"),localLabel(c.event_type,tr)],[tr("Venue","Lugar"),c.venue_name],[tr("Address","Dirección"),c.venue_address],[tr("Backdrop","Fondo"),localLabel(c.backdrop,tr)],[tr("Contact","Contacto"),c.client_email],[tr("Notes","Notas"),c.notes]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <button className="cp-cta" onClick={()=>move(true)}>{signed?tr("Return to booking","Volver a la reserva"):tr("Continue","Continuar")}</button>
          {!practice&&<a className="edit-tb" href={'sms:'+SITE.phoneTel}>{tr("Request changes by text","Solicitar cambios por mensaje")}</a>}
        </div>:<>
        {!preview&&<button className="return-details" onClick={()=>move(false)}>← {tr("Back to details","Volver a los detalles")}</button>}
        {paid&&<div className="souvenir"><span>♥</span>{c.client_name} · {shortDate(c.event_date,tr('en-US','es-US'))}</div>}
        <div className="tb-kicker">{paid?tr("Booking confirmed","Reserva confirmada"):signed?tr("Agreement signed","Contrato firmado"):tr("Prepared for ","Preparado para ")+c.client_name}</div>
        <h1>{heading}</h1>
        {!signed && <p>{tr("Review the details and sign below. Your signature and","Revisa los detalles y firma abajo. Tu firma y el depósito de")} {money(deposit)} {tr("deposit reserve your date.","reservan la fecha.")}</p>}
        {review && <p>{tr("Please contact Treasure Booths to verify the deposit before your date is reserved.","Contacta a Treasure Booths para verificar el depósito antes de reservar tu fecha.")}</p>}
        {paid && <div className="cp-paid"><Check/><div><strong>{tr("Deposit received","Depósito recibido")} · {money(c.paid_amount)}</strong><p>{stamp(c.paid_at,tr('en-US','es-US'))} · {['stripe','square'].includes(c.payment_method)?tr("Card","Tarjeta"):c.payment_method}</p><p>{money(balanceOf(c))} {tr("remaining, due by the event.","pendientes, a pagar a más tardar el día del evento.")}</p></div></div>}
        {signed && !paid && !review && !preview && !practice && <PaySection c={c} token={token} deposit={deposit} onUpdate={onUpdate} checking={returnedFromCard} delayed={delayed}/>}
        {practice && signed && !paid && <button className="cp-cta" onClick={()=>onUpdate({...c,payment_status:'paid',paid_amount:deposit,paid_at:new Date().toISOString(),payment_method:'Test'})}>{tr("Simulate deposit","Simular depósito")}</button>}
        <details ref={paper} className="tb-paper" key={String(signed)}>
          <summary><FileText size={20}/>{signed?tr("Signed agreement","Contrato firmado"):tr("Read full agreement","Leer el contrato completo")}</summary>
          <ContractDocument c={c}/>
        </details>
        <button type="button" className="tb-print" onClick={()=>window.print()}><Download size={16}/> {tr("Print or save PDF","Imprimir o guardar PDF")}</button>
        {signed ? <p className="cp-receipt">{tr("Signed by","Firmado por")} {c.signer_name} · {stamp(c.signed_at,tr('en-US','es-US'))}. {tr("This page is your copy. Keep the link private.","Esta página es tu copia. Mantén el enlace en privado.")}</p> :
          preview ? <div className="tb-preview-sign">Client signature · Preview only</div> :
          <SignForm practice={practice} c={c} token={token} deposit={deposit} onSigned={next=>{onUpdate(next);window.scrollTo(0,0)}}/>}
        </>}
      </section>
    </div>
    {!practice&&<footer className="cp-foot">{tr("Need a change?","¿Necesitas un cambio?")} <a href={'tel:'+SITE.phoneTel}>{tr("Call or text","Llama o escribe al")} {SITE.phone}</a></footer>}
  </div>;
}

function SignForm({ practice, c, token, deposit, onSigned, innerRef }) {
  const tr=useCopy();
  const [name, setName] = useState(c.client_name || '');
  const [agree, setAgree] = useState(false);
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const adopt = (v) => { setSignature(v); if (v.text) setName(v.text); };
  // Details Treasure Booths left blank: the client adds them here before signing.
  const blank = (v) => !String(v ?? '').trim();
  const asks = [
    blank(c.client_email) && { k: 'client_email', label: tr("Your email","Tu correo electrónico"), type: 'email', auto: 'email', max: 200, need: true },
    blank(c.client_phone) && { k: 'client_phone', label: tr("Your phone","Tu teléfono"), type: 'tel', auto: 'tel', max: 30, need: true },
    blank(c.venue_address) && { k: 'venue_address', label: tr("Event address","Dirección del evento"), type: 'text', auto: 'street-address', max: 300, need: true },
    blank(c.event_type) && { k: 'event_type', label: tr("Occasion (optional)","Ocasión (opcional)"), type: 'text', auto: 'off', max: 60, need: false },
  ].filter(Boolean);
  const [details, setDetails] = useState({});
  const detail = (k) => (details[k] || '').trim();
  async function sign(e) {
    e.preventDefault(); setError(''); setTried(true);
    for (const a of asks) {
      if (a.need && !detail(a.k)) { setError(tr("Please fill in: ","Completa: ") + a.label.toLowerCase() + '.'); return; }
    }
    if (asks.some((a) => a.k === 'client_email') && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(detail('client_email'))) { setError(tr("Please check your email address.","Revisa tu correo electrónico.")); return; }
    if (!agree) { setError(tr("Please tick the box to agree to the rental agreement.","Marca la casilla para aceptar el contrato.")); return; }
    if (!signature) { setError(tr("Please add your signature: tap the signature box to type or draw it.","Toca el recuadro para escribir o dibujar tu firma.")); return; }
    if (name.trim().length < 2) { setError(tr("Please type your full name.","Escribe tu nombre completo.")); return; }
    setBusy(true);
    try {
      const filled = Object.fromEntries(asks.map((a) => [a.k, detail(a.k)]).filter(([, v]) => v));
      if(practice){
        onSigned({...c,...filled,status:'signed',signer_name:name.trim(),signed_at:new Date().toISOString(),signature_data:signature.png});
        return;
      }
      const next = await rpc('sign_contract', { p_token: token, p_name: name.trim(), p_user_agent: navigator.userAgent.slice(0, 300), p_signature: signature.png, ...(asks.length ? { p_details: filled } : {}) });
      // Emails the client their signed copy and lets Treasure Booths know (best effort).
      callFunction('contract-notify', { token, event: 'signed' }).catch(() => {});
      onSigned(next);
    } catch (err) { setError(err.message || 'We could not record your signature. Please try again.'); }
    finally { setBusy(false); }
  }
  return (
    <form className="cp-sign" onSubmit={sign} ref={innerRef} noValidate>
      {asks.length > 0 && <fieldset className="cp-missing">
        <legend>{tr("A few details we still need","Algunos datos que aún necesitamos")}</legend>
        <p className="cp-fine">{tr("These are added to your agreement when you sign.","Se agregan a tu contrato al firmar.")}</p>
        {asks.map((a) => <label key={a.k} className="cp-field"><span>{a.label}{a.need && <i> *</i>}</span>
          <input type={a.type} autoComplete={a.auto} maxLength={a.max} value={details[a.k] || ''} onChange={(e) => setDetails((d) => ({ ...d, [a.k]: e.target.value }))} aria-invalid={tried && a.need && !detail(a.k)} /></label>)}
      </fieldset>}
      <label className="cp-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>{tr("I have read and agree to the terms of this Rental Agreement.","He leído y acepto las condiciones de este contrato de alquiler.")}</span></label>
      <div className="cp-sign-row">
        <div className="cp-field sig"><span id="sig-label">{tr("Your Signature","Tu firma")} <i>*</i></span><SignatureField value={signature} onChange={adopt} name={name || c.client_name} invalid={tried && !signature} /></div>
        <label className="cp-field"><span>{tr("Full Name","Nombre completo")} <i>*</i></span><input type="text" autoComplete="name" maxLength={100} value={name} onChange={(e) => {setName(e.target.value);if(signature?.text)setSignature(null);}} placeholder={c.client_name || tr("Your full name","Tu nombre completo")} aria-invalid={tried && name.trim().length < 2} /></label>
        <label className="cp-field date"><span>{tr("Date","Fecha")} <i>*</i></span><input type="text" readOnly value={todayLabel(tr('en-US','es-US'))} /></label>
      </div>
      {error && <p className="cp-alert" role="alert">{error}</p>}
      <button type="submit" className="cp-cta" disabled={busy}><PenLine size={22} aria-hidden="true" /> {busy ? tr("Signing…","Firmando…") : tr("Sign agreement","Firmar contrato")}</button>
      <p className="cp-fine">{tr("Next, choose card or Zelle. Signing alone does not charge you.","Después, elige tarjeta o Zelle. Firmar no genera ningún cargo.")}</p>
    </form>
  );
}

function PaySection({ c, token, deposit, onUpdate, checking, delayed }) {
  const tr=useCopy();
  const [method, setMethod] = useState(c.payment_method === 'zelle' ? 'zelle' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const zellePending = c.payment_method === 'zelle' && c.payment_status === 'pending';

  async function card() {
    setError(''); setBusy(true);
    try { const { url } = await callFunction('stripe-checkout', { token }); window.location.href = url; }
    catch (err) { setError(err.message); setBusy(false); }
  }
  async function zelleSent() {
    setError(''); setBusy(true);
    try { onUpdate(await rpc('choose_zelle', { p_token: token })); callFunction('contract-notify', { token, event: 'zelle' }).catch(() => {}); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <div className="cp-pay">
      {!zellePending&&<h3>{tr("Deposit","Depósito")} · {money(deposit)}</h3>}
      {checking && !zellePending && <p className="cp-fine">{delayed?tr("Still waiting for Stripe. Refresh or contact us before paying again.","Esperando a Stripe. Actualiza la página o contáctanos antes de volver a pagar."):tr("Checking your payment…","Verificando tu pago…")}</p>}
      <div className="cp-pay-opts" hidden={zellePending || checking}>
        <button type="button" className={'cp-opt' + (method === 'card' ? ' on' : '')} onClick={() => { setMethod('card'); card(); }} disabled={busy}><CreditCard size={24} aria-hidden="true" /><strong>{tr("Card","Tarjeta")}</strong><small>{tr("Card, Apple Pay or Google Pay","Tarjeta, Apple Pay o Google Pay")}</small></button>
        <button type="button" className={'cp-opt' + (method === 'zelle' ? ' on' : '')} onClick={() => setMethod('zelle')} disabled={busy||['stripe','square'].includes(c.payment_method)&&c.payment_status==='pending'}><Smartphone size={24} aria-hidden="true" /><strong>Zelle</strong><small>{tr("From your banking app","Desde la aplicación de tu banco")}</small></button>
      </div>
      {zellePending && <p className="cp-ok"><Check size={18}/>{tr("Thanks! We'll confirm here as soon as it arrives. Please don’t pay again.","¡Gracias! Confirmaremos aquí cuando llegue el pago. No vuelvas a pagar.")}</p>}
      {method === 'zelle' && !zellePending && (
        <div className="cp-zelle">
          <p>{tr("Send","Envía")} <b>{money(deposit)}</b> {tr("with Zelle to:","por Zelle a:")}</p>
          <dl><div><dt>{tr("Phone","Teléfono")}</dt><dd>{PAYMENTS.zelle.phone}</dd></div><div><dt>{tr("Name","Nombre")}</dt><dd>{PAYMENTS.zelle.name}</dd></div><div><dt>{tr("Memo","Concepto")}</dt><dd>{c.client_name} · {shortDate(c.event_date,tr('en-US','es-US'))}</dd></div></dl>
          <button type="button" className="cp-btn" onClick={zelleSent} disabled={busy}>{busy ? tr("Saving…","Guardando…") : tr("I sent the Zelle payment","Ya envié el pago por Zelle")}</button>
        </div>
      )}
      {method === 'card' && busy && <p className="cp-fine">{tr("Opening secure checkout…","Abriendo el pago seguro…")}</p>}
      {error && <p className="cp-alert" role="alert">{error}</p>}
    </div>
  );
}
