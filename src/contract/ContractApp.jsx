import React, { useEffect, useRef, useState } from 'react';
import { Printer, PenLine, Check, FileText, CreditCard, Smartphone, ArrowRight, Download } from 'lucide-react';
import { ContractDocument, BookingSummary, stamp, shortDate, depositOf, balanceOf } from './ContractDocument.jsx';
import { SignatureField } from './SignatureField.jsx';
import { backendReady, rpc, callFunction } from '../lib/backend.js';
import { SITE, PAYMENTS, money } from '../data/site.js';

// The client's private contract page: /contract/#<token>. The token stays in the URL fragment,
// so it is not sent to the web server or in a Referer header. Anyone without the link sees nothing.
const readToken = () => {
  if (typeof window === 'undefined') return '';
  const fromHash = decodeURIComponent(window.location.hash.replace(/^#/, '')).trim();
  return fromHash || new URLSearchParams(window.location.search).get('t') || '';
};
const todayLabel = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

export default function ContractApp() {
  const [token, setToken] = useState(readToken);
  const [state, setState] = useState({ loading: true, contract: null, error: '' });
  const returnedFromCard = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('paid') === '1';

  useEffect(() => {
    const onHash = () => setToken(readToken());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    let live = true; let tries = 0; let timer;
    if (!/^[a-f0-9]{64}$/.test(token)) { setState({ loading: false, contract: null, error: 'missing' }); return; }
    if (!backendReady()) { setState({ loading: false, contract: null, error: 'offline' }); return; }
    const load = () => rpc('get_contract', { p_token: token })
      .then((c) => {
        if (!live) return;
        setState({ loading: false, contract: c, error: c ? '' : 'missing' });
        // Back from card checkout: Stripe tells us about the payment a moment later, so check again briefly.
        if (returnedFromCard && c && c.payment_status !== 'paid' && tries++ < 8) timer = setTimeout(load, 3000);
      })
      .catch(() => live && setState({ loading: false, contract: null, error: 'offline' }));
    load();
    return () => { live = false; clearTimeout(timer); };
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const { loading, contract: c, error } = state;
  if (loading) return <div className="pv-shell" role="status">Loading your contract…</div>;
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
  return <ContractView c={c} token={token} onUpdate={(next) => setState({ loading: false, contract: next, error: '' })} returnedFromCard={returnedFromCard} />;
}

function ContractView({ c, token, onUpdate, returnedFromCard }) {
  const signed = c.status === 'signed';
  const deposit = depositOf(c);
  const paid = c.payment_status === 'paid';
  const step = !signed ? 2 : paid || !deposit ? 4 : 3;
  const payRef = useRef(null);
  const signRef = useRef(null);

  return (
    <main className="cp cp-stage">
      <header className="cp-hero">
        <a href="/" className="cp-logo"><img src="/treasure-booths-logo.webp" alt="Treasure Booths" width="639" height="216" /></a>
        <p className="cp-eyebrow">Booking &amp; Contract</p>
        <h1>Rental Agreement</h1>
        <p className="cp-sub">{signed ? 'Your signed agreement and receipt.' : 'Review, sign, and reserve online.'}</p>
        <ol className="cp-steps" aria-label="Progress">
          {[['Details', FileText], ['Review Contract', FileText], ['Sign & Reserve', PenLine]].map(([label, Icon], i) => (
            <li key={label} className={(step > i + 1 ? 'done' : '') + (step === i + 1 || (i === 2 && step >= 3) ? ' now' : '')}>
              <span>{step > i + 1 ? <Check size={22} aria-hidden="true" /> : <Icon size={22} aria-hidden="true" />}</span>{i + 1}. {label}
            </li>
          ))}
        </ol>
      </header>

      <div className="cp-grid">
        <div className="cp-booth" aria-hidden="true"><img src="/booth-full.webp" alt="" loading="lazy" /></div>
        <BookingSummary c={c}>
          {signed && <p className={'cp-paystate' + (paid ? ' ok' : '')}>{paid ? <><Check size={16} aria-hidden="true" /> Deposit paid{c.paid_amount ? ' · ' + money(c.paid_amount) : ''}</> : c.payment_status === 'pending' && c.payment_method === 'zelle' ? 'Zelle deposit pending' : deposit ? 'Deposit due' : 'Signed'}</p>}
        </BookingSummary>

        <section className="cp-panel">
          <div className="cp-panel-head">
            <FileText size={26} aria-hidden="true" />
            <div><h2>Rental Agreement</h2><p>{signed ? `Signed by ${c.signer_name} on ${stamp(c.signed_at)}.` : 'Please review the contract and sign below to confirm your booking.'}</p></div>
          </div>
          <div className={'cp-docbox' + (signed ? ' open' : '')}>
            <button type="button" className="cp-dl" onClick={() => window.print()} title="Print or save as PDF" aria-label="Print or save as PDF"><Download size={18} aria-hidden="true" /></button>
            <ContractDocument c={c} />
          </div>

          {!signed && <SignForm c={c} token={token} deposit={deposit} innerRef={signRef} onSigned={(next) => { onUpdate(next); setTimeout(() => payRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }} />}

          {signed && (
            <div className="cp-receipt">
              <p className="cp-ok"><Check size={18} aria-hidden="true" /> Signed {stamp(c.signed_at)}. This page is your copy; only you and Treasure Booths can open it.</p>
              <button type="button" className="cp-btn ghost" onClick={() => window.print()}><Printer size={18} aria-hidden="true" /> Print or save as PDF</button>
            </div>
          )}

          {signed && deposit > 0 && (
            <div ref={payRef}>
              {paid
                ? <div className="cp-paid"><Check size={22} aria-hidden="true" /><div><strong>Deposit received · {money(c.paid_amount || deposit)}</strong><p>Paid {c.payment_method === 'zelle' ? 'by Zelle' : ['stripe', 'square'].includes(c.payment_method) ? 'by card' : ''}{c.paid_at ? ' on ' + stamp(c.paid_at) : ''}. Your date is reserved! Balance due on or before the event: {money(balanceOf(c))}.</p></div></div>
                : <PaySection c={c} token={token} deposit={deposit} onUpdate={onUpdate} checking={returnedFromCard} />}
            </div>
          )}
        </section>
      </div>
      <footer className="cp-foot">Questions? Call or text <a href={'tel:' + SITE.phoneTel}>{SITE.phone}</a> · <a href={SITE.instagramUrl} target="_blank" rel="noopener noreferrer">@{SITE.instagram}</a></footer>
    </main>
  );
}

function SignForm({ c, token, deposit, onSigned, innerRef }) {
  const [name, setName] = useState('');
  const [agree, setAgree] = useState(false);
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const adopt = (v) => { setSignature(v); if (!name.trim() && v.text) setName(v.text); };
  async function sign(e) {
    e.preventDefault(); setError(''); setTried(true);
    if (!agree) { setError('Please tick the box to agree to the rental agreement.'); return; }
    if (!signature) { setError('Please add your signature: tap the signature box to type or draw it.'); return; }
    if (name.trim().length < 2) { setError('Please type your full name.'); return; }
    setBusy(true);
    try {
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
        <label className="cp-field"><span>Full Name <i>*</i></span><input type="text" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder={c.client_name || 'Your full name'} aria-invalid={tried && name.trim().length < 2} /></label>
        <label className="cp-field date"><span>Date <i>*</i></span><input type="text" readOnly value={todayLabel()} /></label>
      </div>
      {error && <p className="cp-alert" role="alert">{error}</p>}
      <button type="submit" className="cp-cta" disabled={busy}><PenLine size={22} aria-hidden="true" /> {busy ? 'Signing…' : deposit > 0 ? `Sign & pay deposit — ${money(deposit)}` : 'Sign agreement'} <ArrowRight size={22} aria-hidden="true" /></button>
      <p className="cp-fine">Your electronic signature is as valid as a handwritten one. We record your name, signature, and the date and time you sign, and email you a copy.</p>
    </form>
  );
}

function PaySection({ c, token, deposit, onUpdate, checking }) {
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
      <h3>Pay your deposit · {money(deposit)}</h3>
      {checking && !zellePending && <p className="cp-fine">Checking for your card payment… this page updates on its own.</p>}
      <div className="cp-pay-opts">
        <button type="button" className={'cp-opt' + (method === 'card' ? ' on' : '')} onClick={() => { setMethod('card'); card(); }} disabled={busy}><CreditCard size={24} aria-hidden="true" /><strong>Card</strong><small>Card, Apple Pay or Google Pay</small></button>
        <button type="button" className={'cp-opt' + (method === 'zelle' ? ' on' : '')} onClick={() => setMethod('zelle')} disabled={busy}><Smartphone size={24} aria-hidden="true" /><strong>Zelle</strong><small>From your banking app</small></button>
      </div>
      {method === 'zelle' && (
        <div className="cp-zelle">
          <p>Send <b>{money(deposit)}</b> with Zelle to:</p>
          <dl><div><dt>Phone</dt><dd>{PAYMENTS.zelle.phone}</dd></div><div><dt>Name</dt><dd>{PAYMENTS.zelle.name}</dd></div><div><dt>Memo</dt><dd>{c.client_name} · {shortDate(c.event_date)}</dd></div></dl>
          {zellePending
            ? <p className="cp-ok"><Check size={18} aria-hidden="true" /> Thanks! We'll confirm here as soon as it arrives.</p>
            : <button type="button" className="cp-btn" onClick={zelleSent} disabled={busy}>{busy ? 'Saving…' : 'I sent the Zelle payment'}</button>}
        </div>
      )}
      {method === 'card' && busy && <p className="cp-fine">Opening secure checkout…</p>}
      {error && <p className="cp-alert" role="alert">{error}</p>}
    </div>
  );
}
