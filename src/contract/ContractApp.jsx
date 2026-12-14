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
const todayLabel = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function ContractApp() {
  const [intro,showIntro]=useState(()=>{
    try{return !sessionStorage.getItem('tb-reveal')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&!location.search.includes('paid=1')}
    catch{return false}
  });
  function dismiss(){
    showIntro(false);
    try{sessionStorage.setItem('tb-reveal','1')}catch{}
  }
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
        // Back from Square: Square tells us about the payment a moment later, so check again briefly.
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
    const timer=setTimeout(dismiss,1900);
    return ()=>clearTimeout(timer);
  },[loading,intro]);
  const curtain=intro&&<div className={'reveal-tb'+(loading?'':' enter')}><i/><i/>
    <div><img src="/treasure-booths-logo.webp" alt="Treasure Booths"/><p role="status">{loading?'Preparing your agreement…':'Welcome'}</p></div>
    <button onClick={dismiss}>Skip intro</button></div>;
  if (loading) return curtain || <div className="pv-shell" role="status">Loading your contract…</div>;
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
  return <>{curtain}<div inert={intro}><ContractView key={token} delayed={delayed} c={c} token={token} onUpdate={(next) => setState({ loading: false, contract: next, error: '' })} returnedFromCard={returnedFromCard} /></div></>;
}


export function ContractView({ c, token, onUpdate, returnedFromCard, delayed, practice = false, preview = false }) {
  const [opened,setOpened]=useState(false);
  const [confirmed,confirmDetails]=useState(false);
  const panel=useRef(null);
  function move(next){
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
  const heading = paid ? 'Date reserved' : review ? 'Payment review' : pending ? 'Verifying your deposit' : signed ? 'Pay your deposit' : 'Rental Agreement';
  const step = paid ? 3 : signed ? 2 : confirmed || preview ? 1 : 0;
  return <div className="cp cp-stage">
    <header className="cp-hero">
      <img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" />
      <ol aria-label="Booking progress">{['Details','Agreement','Deposit','Confirmed'].map((label,i)=>
        <li key={label} aria-current={step===i?'step':undefined} className={step>i?'done':''}>
          <span>{step>i?<Check size={14}/>:i+1}</span>{label}</li>)}</ol>
    </header>
    <div className={'cp-grid '+(step===0&&!opened?'summary-first':step===0?'event-open':'later-step')}>
      
      <BookingSummary c={c}>
        {step===0&&!opened&&<button className="mobile-next" onClick={()=>{setOpened(true);window.scrollTo(0,0);requestAnimationFrame(()=>panel.current?.focus({preventScroll:true}))}}>Continue</button>}
      </BookingSummary>
      <section key={step} className="cp-panel" tabIndex={-1} ref={panel}>
        {step===0?<div className="welcome-tb">
          <button className="mobile-prev" onClick={()=>{setOpened(false);window.scrollTo(0,0)}}>← Booking summary</button>
          <div className="tb-kicker">Your event details</div>
          <h1>Welcome, <em>{c.client_name}</em></h1>
          <p>Take a moment to check your booking before you sign.</p>
          <dl>{[['Event',c.event_type],['Venue',c.venue_name],['Address',c.venue_address],['Backdrop',c.backdrop],['Contact',c.client_email],['Notes',c.notes]].filter(([,v])=>v).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <button className="cp-cta" onClick={()=>move(true)}>Continue</button>
          {!practice&&<a className="edit-tb" href={'sms:'+SITE.phoneTel}>Request changes by text</a>}
        </div>:<>
        {!signed&&!preview&&<button className="tb-print" onClick={()=>move(false)}>← Back to details</button>}
        {paid&&<div className="souvenir"><span>♥</span>{c.client_name} · {shortDate(c.event_date)}</div>}
        <div className="tb-kicker">{paid?'Booking confirmed':signed?'Agreement signed':'Prepared for '+c.client_name}</div>
        <h1>{heading}</h1>
        {!signed && <p>Review the details and sign below. Your signature and {money(deposit)} deposit reserve your date.</p>}
        {review && <p>Please contact Treasure Booths to verify the deposit before your date is reserved.</p>}
        {paid && <div className="cp-paid"><Check/><div><strong>Deposit received · {money(c.paid_amount)}</strong><p>{stamp(c.paid_at)} · {c.payment_method==='square'?'Card':c.payment_method}</p><p>{money(balanceOf(c))} remaining, due by the event.</p></div></div>}
        {signed && !paid && !review && !preview && !practice && <PaySection c={c} token={token} deposit={deposit} onUpdate={onUpdate} checking={returnedFromCard} delayed={delayed}/>}
        {practice && signed && !paid && <button className="cp-cta" onClick={()=>onUpdate({...c,payment_status:'paid',paid_amount:deposit,paid_at:new Date().toISOString(),payment_method:'Test'})}>Simulate deposit</button>}
        <details ref={paper} className="tb-paper" key={String(signed)}>
          <summary><FileText size={20}/>{signed?'Signed agreement':'Read full agreement'}</summary>
          <ContractDocument c={c}/>
        </details>
        <button type="button" className="tb-print" onClick={()=>window.print()}><Download size={16}/> Print or save PDF</button>
        {signed ? <p className="cp-receipt">Signed by {c.signer_name} · {stamp(c.signed_at)}. This page is your copy. Keep the link private.</p> :
          preview ? <div className="tb-preview-sign">Client signature · Preview only</div> :
          <SignForm practice={practice} c={c} token={token} deposit={deposit} onSigned={next=>{onUpdate(next);window.scrollTo(0,0)}}/>}
        </>}
      </section>
    </div>
    {!practice&&<footer className="cp-foot">Need a change? <a href={'tel:'+SITE.phoneTel}>Call or text {SITE.phone}</a></footer>}
  </div>;
}

function SignForm({ practice, c, token, deposit, onSigned, innerRef }) {
  const [name, setName] = useState(c.client_name || '');
  const [agree, setAgree] = useState(false);
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const adopt = (v) => { setSignature(v); if (v.text) setName(v.text); };
  async function sign(e) {
    e.preventDefault(); setError(''); setTried(true);
    if (!agree) { setError('Please tick the box to agree to the rental agreement.'); return; }
    if (!signature) { setError('Please add your signature: tap the signature box to type or draw it.'); return; }
    if (name.trim().length < 2) { setError('Please type your full name.'); return; }
    setBusy(true);
    try {
      if(practice){
        onSigned({...c,status:'signed',signer_name:name.trim(),signed_at:new Date().toISOString(),signature_data:signature.png});
        return;
      }
      const next = await rpc('sign_contract', { p_token: token, p_name: name.trim(), p_user_agent: navigator.userAgent.slice(0, 300), p_signature: signature.png });
      // Emails the client their signed copy and lets Treasure Booths know (best effort).
      callFunction('contract-notify', { token, event: 'signed' }).catch(() => {});
      onSigned(next);
    } catch (err) { setError(err.message || 'We could not record your signature. Please try again.'); }
    finally { setBusy(false); }
  }
  return (
    <form className="cp-sign" onSubmit={sign} ref={innerRef} noValidate>
      <label className="cp-check"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} /><span>I have read and agree to the terms of this Rental Agreement.</span></label>
      <div className="cp-sign-row">
        <div className="cp-field sig"><span id="sig-label">Your Signature <i>*</i></span><SignatureField value={signature} onChange={adopt} name={name || c.client_name} invalid={tried && !signature} /></div>
        <label className="cp-field"><span>Full Name <i>*</i></span><input type="text" autoComplete="name" maxLength={100} value={name} onChange={(e) => {setName(e.target.value);if(signature?.text)setSignature(null);}} placeholder={c.client_name || 'Your full name'} aria-invalid={tried && name.trim().length < 2} /></label>
        <label className="cp-field date"><span>Date <i>*</i></span><input type="text" readOnly value={todayLabel()} /></label>
      </div>
      {error && <p className="cp-alert" role="alert">{error}</p>}
      <button type="submit" className="cp-cta" disabled={busy}><PenLine size={22} aria-hidden="true" /> {busy ? 'Signing…' : 'Sign agreement'}</button>
      <p className="cp-fine">Next, choose card or Zelle. Signing alone does not charge you.</p>
    </form>
  );
}

function PaySection({ c, token, deposit, onUpdate, checking, delayed }) {
  const [method, setMethod] = useState(c.payment_method === 'zelle' ? 'zelle' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const zellePending = c.payment_method === 'zelle' && c.payment_status === 'pending';

  async function card() {
    setError(''); setBusy(true);
    try { const { url } = await callFunction('square-checkout', { token }); window.location.href = url; }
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
      {!zellePending&&<h3>Deposit · {money(deposit)}</h3>}
      {checking && !zellePending && <p className="cp-fine">{delayed?'Still waiting for Square. Refresh or contact us before paying again.':'Checking your payment…'}</p>}
      <div className="cp-pay-opts" hidden={zellePending || checking}>
        <button type="button" className={'cp-opt' + (method === 'card' ? ' on' : '')} onClick={() => { setMethod('card'); card(); }} disabled={busy}><CreditCard size={24} aria-hidden="true" /><strong>Card</strong><small>Secure checkout by Square</small></button>
        <button type="button" className={'cp-opt' + (method === 'zelle' ? ' on' : '')} onClick={() => setMethod('zelle')} disabled={busy||c.payment_method==='square'&&c.payment_status==='pending'}><Smartphone size={24} aria-hidden="true" /><strong>Zelle</strong><small>From your banking app</small></button>
      </div>
      {zellePending && <p className="cp-ok"><Check size={18}/>Thanks! We'll confirm here as soon as it arrives. Please don’t pay again.</p>}
      {method === 'zelle' && !zellePending && (
        <div className="cp-zelle">
          <p>Send <b>{money(deposit)}</b> with Zelle to:</p>
          <dl><div><dt>Phone</dt><dd>{PAYMENTS.zelle.phone}</dd></div><div><dt>Name</dt><dd>{PAYMENTS.zelle.name}</dd></div><div><dt>Memo</dt><dd>{c.client_name} · {shortDate(c.event_date)}</dd></div></dl>
          <button type="button" className="cp-btn" onClick={zelleSent} disabled={busy}>{busy ? 'Saving…' : 'I sent the Zelle payment'}</button>
        </div>
      )}
      {method === 'card' && busy && <p className="cp-fine">Opening secure checkout…</p>}
      {error && <p className="cp-alert" role="alert">{error}</p>}
    </div>
  );
}
