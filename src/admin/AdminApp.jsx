import Storage from './Storage.jsx';
import Booth from './Booth.jsx';
import {LanguageGate} from '../contract/Language.jsx';
import Invitation from './Invitation.jsx'
import React, { useCallback, useEffect, useState } from 'react';
import { LogOut, RefreshCw, Search, ArrowLeft, FilePlus2 } from 'lucide-react';
import { supabase, callAdminFunction } from './client.js';
import { PRICING, money, hourLabel } from '../data/site.js';
import { prettyDate, stamp } from '../contract/ContractDocument.jsx';
import { ContractBuilder } from './ContractBuilder.jsx';
import './admin.css';
import { DEFAULT_TERMS } from '../contract/terms.js';


export const STATUS = {
  new: { label: 'New', tone: 'gold' },
  accepted: { label: 'Accepted', tone: 'blue' },
  rescheduled: { label: 'Rescheduled', tone: 'purple' },
  confirmed: { label: 'Confirmed', tone: 'green' },
  declined: { label: 'Declined', tone: 'red' },
  completed: { label: 'Completed', tone: 'grey' },
  cancelled: { label: 'Cancelled', tone: 'grey' },
};
import { stage, range, overlap, reserved, times, today } from '../lib/booking.js';
import { contractLink } from './client.js';
import { ContractView } from '../contract/ContractApp.jsx';

export default function AdminApp() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(null);

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc('is_admin').then(({ data, error }) => setIsAdmin(!error && data === true));
  }, [session]);

  if (!supabase) return <Center><h1>Admin is not set up yet</h1><p>Add the Supabase anon key as the <code>SUPABASE_ANON_KEY</code> GitHub Actions variable, then redeploy. See <code>ADMIN_SETUP.md</code>.</p></Center>;
  if (!ready) return <Center><p>Loading…</p></Center>;
  if (!session) return <SignIn />;
  if (isAdmin === null) return <Center><p>Checking access…</p></Center>;
  if (!isAdmin) return <Center><h1>Not allowed</h1><p>{session.user.email} is not an admin for Treasure Booths.</p><button className="adm-btn" onClick={() => supabase.auth.signOut()}>Sign out</button></Center>;
  return <Dashboard session={session} />;
}

function Center({ children }) {
  return <main className="adm adm-center"><div className="adm-panel"><img src="/hub-logo.png" alt="Treasure Booths" width="190" />{children}</div></main>;
}

// Password-only sign-in. Supabase needs an email behind every account, so the admin address comes from the
// build (VITE_ADMIN_EMAIL). It is not secret on its own: access is still decided by the password and by the
// database (admin_users). Without it, or via "email link", the email field is shown.
const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || '').trim();

function SignIn() {
  const [useLink, setUseLink] = useState(false);
  const showEmail = !ADMIN_EMAIL || useLink;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [state, setState] = useState('idle');
  const [error, setError] = useState('');
  async function send(e) {
    e.preventDefault(); setError(''); setState('sending');
    const address = (showEmail ? email : ADMIN_EMAIL).trim();
    if (!useLink) {
      const { error: err } = await supabase.auth.signInWithPassword({ email: address, password });
      if (err) { setError(showEmail ? 'That email and password did not match.' : 'That password did not match.'); setState('idle'); }
      return;
    }
    const { error: err } = await supabase.auth.signInWithOtp({ email: address, options: { emailRedirectTo: window.location.origin + '/admin/', shouldCreateUser: false } });
    // The same answer whether or not the address is an admin, so the page reveals nothing.
    if (err && !/signup|not allowed|not found/i.test(err.message)) { setError(err.message); setState('idle'); return; }
    setState('sent');
  }
  return (
    <Center>
      <h1>Bookings admin</h1>
      {state === 'sent'
        ? <p className="adm-ok">If {email} is an admin address, a sign-in link is on its way. Open it on this device.</p>
        : <form onSubmit={send} className="adm-form">
            {showEmail && <label>Admin email<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></label>}
            {!useLink && <label>Password<input type="password" required autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>}
            {error && <p className="adm-alert" role="alert">{error}</p>}
            <button className="adm-btn primary" disabled={state === 'sending'}>{state === 'sending' ? (useLink ? 'Sending…' : 'Signing in…') : (useLink ? 'Email me a sign-in link' : 'Sign in')}</button>
            <button type="button" className="adm-btn ghost" onClick={() => { setUseLink(!useLink); setError(''); }}>{useLink ? 'Use my password instead' : 'Email me a sign-in link instead'}</button>
          </form>}
    </Center>
  );
}

function Dashboard({ session }) {
  const [bookings, setBookings] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab,setTab]=useState('Active');
  const [q,setQ]=useState('');
  const [id,select]=useState(()=>new URLSearchParams(location.search).get('id'));
  const [editing,edit]=useState(false);
  function open(next,editor=false) {
    const url=new URL(location.href);
    if(next) url.searchParams.set('id',next); else url.searchParams.delete('id');
    history.replaceState(null,'',url);
    notify(''); select(next); edit(editor); window.scrollTo(0,0);
  }
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    const [b,c]=await Promise.all([
      supabase.from('bookings').select('*').order('event_date'),
      supabase.from('contracts').select('id, booking_id, status, payment_status, payment_method, deposit, paid_amount, total, event_date, event_time, hours').neq('status','void')
    ]);
    if(b.error||c.error) setError((b.error||c.error).message);
    else {setBookings(b.data);setContracts(c.data)}
    setLoading(false);
  },[]);
  useEffect(()=>{load()},[load]);
  const byId=new Map(contracts.map(c=>[c.booking_id,c]));
  const selected=bookings.find(b=>b.id===id);
  const active=b=>!['declined','cancelled','completed'].includes(b.status);
  const conflicts=f=>bookings.filter(b=>b.id!==id && active(b) && reserved(byId.get(b.id)) && overlap(f,byId.get(b.id)));
  const filters=['Active','New','Waiting','Booked','All'];
  const rows=bookings.filter(b=>{
    const c=byId.get(b.id);
    if(tab!=='All' && (!active(b)||b.event_date<today()))return false;
    if(tab==='New' && stage(b,c)!=='New inquiry')return false;
    if(tab==='Waiting' && !['sent','signed'].includes(c?.status))return false;
    if(tab==='Waiting' && reserved(c))return false;
    if(tab==='Booked' && !reserved(c))return false;
    return [b.name,b.email,b.phone,b.venue,b.event_type,b.notes].join(' ').toLowerCase().includes(q.trim().toLowerCase());
  });
  const [sample,setSample]=useState(null);
  const [notice,notify]=useState('');
  const onSaved=async (next,message='')=>{await load();open(next);notify(message)};
  const [booth,setBooth]=useState(location.hash==='#booth');
  const [storage,setStorage]=useState(location.hash==='#storage');
  if(storage)return <Storage back={()=>{history.replaceState(null,'',location.pathname);setStorage(false)}}/>;
  if(booth)return <Booth back={()=>{history.replaceState(null,'',location.pathname);setBooth(false)}}/>;
  if(sample)return <>
    <div style={{position:'sticky',top:0,zIndex:10,background:'#fff7ec',padding:10,textAlign:'center',color:'#520f23'}}>
      <strong>Test contract · No emails or charges </strong>
      <button className="adm-btn" onClick={()=>setSample(null)}>Exit test</button>
    </div>
    <div style={{position:"relative"}}><LanguageGate><ContractView c={sample} practice onUpdate={setSample}/></LanguageGate></div>
  </>;
  return <main className="adm">
    <header className="adm-top"><img width="126" src="/hub-logo.png" alt="Treasure Booths"/>
      <span>Studio</span>
      {!editing&&<><button className="adm-btn ghost" onClick={load} aria-label="Refresh"><RefreshCw size={17}/></button>
        <button className="adm-btn ghost" onClick={()=>supabase.auth.signOut()} title={session.user.email} aria-label="Sign out"><LogOut size={17}/></button></>}
    </header>
    <div className={'adm-wrap'+(selected||editing?' focused':'')}>
      {error&&<p className="adm-alert" role="alert">{error}</p>}
      {notice&&<p className="adm-flash" role="status">{notice}</p>}
      {editing?<ContractBuilder key={id||'new'} booking={selected} conflicts={conflicts} onCancel={()=>open(id)} onSaved={onSaved}/>:
        selected?<Detail key={id} b={selected} conflicts={conflicts} onBack={()=>open(null)} edit={()=>open(id,true)} onRefresh={load} onDeleted={()=>onSaved(null)} />:
        <>
          <div className="adm-heading" style={{flexWrap:'wrap'}}><h1>Bookings</h1><button className="adm-btn" onClick={()=>{history.replaceState(null,'','#booth');setBooth(true)}}>Live booth</button>
            <button className="adm-btn" onClick={()=>{history.replaceState(null,'','#storage');setStorage(true)}}>Cloud storage</button>
          <div className="adm-row-btns"><button className="adm-btn" onClick={()=>setSample({
            client_name:'Isabella & Mateo',client_email:'test@example.com',event_date:new Date(Date.now()+90*86400000).toISOString().slice(0,10),
            event_time:'6:00 PM',event_type:'Wedding',venue_name:'The Grand Hall',venue_address:'Annapolis, MD',guest_count:160,
            package:'prints',package_name:PRICING.prints.name,hours:4,package_price:525,travel_fee:125,discount:0,total:650,deposit:130,
            status:'sent',payment_status:'unpaid',terms:DEFAULT_TERMS
          })}>Create test contract</button><button className="adm-btn primary" onClick={()=>open(null,true)}><FilePlus2 size={18}/>New quote</button></div></div>
          <div className="adm-tools">
            <nav>{filters.map(x=><button key={x} aria-pressed={x===tab} onClick={()=>setTab(x)}>{x}</button>)}</nav>
            <label><Search size={18}/><input type="search" aria-label="Search bookings" value={q} onChange={e=>setQ(e.target.value)} placeholder="Search bookings"/></label>
          </div>
          <section className="adm-inbox" aria-label="Bookings">
            {loading?<p>Loading bookings…</p>:!rows.length?<p>{q?'No matches. Try another name or venue.':'No bookings in this view.'}</p>:
             rows.map(b=>{
              const c=byId.get(b.id),status=stage(b,c);
              return <button className="adm-row" key={b.id} onClick={()=>open(b.id)}>
                <span className="adm-date">{new Date(b.event_date+'T12:00').toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}<small>{range(b)}</small></span>
                <span><strong>{b.name}</strong><small>{b.event_type||'Event'} · {PRICING[b.package]?.name}</small></span>
                <span>{money(c?.total??b.quoted_total)}<small>{c?'Total':'Before travel'}</small></span>
                <span className="adm-stage" data-state={status}>{status}</span>
              </button>
             })}
          </section>
        </>}
    </div>
  </main>;
}

const ACTIONS={
  accepted:{label:'Accept inquiry',help:'Let the client know their date is available. This does not reserve it.'},
  declined:{label:'Decline',help:'Close this inquiry.'},
  rescheduled:{label:'Reschedule',help:'Update the date and start time.'},
  message:{label:'Message',help:'Send a personal email.'}
};
function Detail({b,conflicts,onBack,edit,onRefresh,onDeleted}){
  const [action,setAction]=useState('');
  const [events,setEvents]=useState([]);
  const [notes,setNotes]=useState(b.admin_notes||'');
  const [flash,setFlash]=useState('');
  const [c,setContract]=useState();
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(false);
  const [method,setMethod]=useState('zelle');
  const [receipt,setReceipt]=useState(true);
  const load=useCallback(async()=>{
    const [ct,log]=await Promise.all([
      supabase.from('contracts').select('*').eq('booking_id',b.id).neq('status','void').maybeSingle(),
      supabase.from('booking_events').select('*').eq('booking_id',b.id).order('created_at',{ascending:false})
    ]);
    if(ct.error||log.error){setFlash((ct.error||log.error).message);return}
    setEvents(log.data); setContract(ct.data); setMethod(ct.data?.payment_method||'zelle');
  },[b]);
  useEffect(()=>{load()},[load]);
  async function run(task){
    setBusy(true);setFlash('');
    try{
      const message=await task();
      setFlash(message);setAction('');await onRefresh();await load();
    }catch(err){setFlash(err.message)}
    finally{setBusy(false)}
  }
  function send(kind,extra={}){
    const recipient=kind==='contract'?c.client_email:b.email;
    const question=kind==='paid'?'Confirm you received '+money(c.deposit)+' by '+method+(receipt?' and email a receipt?':'?'):'Send to '+recipient+'?';
    if(!window.confirm(question))return;
    run(async()=>{
      const r=await callAdminFunction({booking_id:b.id,action:kind,contract_id:c?.id,...extra});
      return r.email_error?'Saved. Email failed — '+r.email_error:r.emailed?'Email sent.':'Saved.';
    });
  }
  useEffect(()=>{
    if(notes===(b.admin_notes||''))return;
    const warn=e=>{e.preventDefault();e.returnValue=''};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[notes,b.admin_notes]);
  const close=()=>{if(notes===(b.admin_notes||'')||confirm('Discard unsaved notes?'))onBack()};
  if(c===undefined)return <><button className="adm-btn" onClick={onBack}>Bookings</button><p>{flash||'Loading details…'}</p></>;
  if(preview)return <><button className="adm-btn" onClick={()=>setPreview(false)}>Back to booking</button><ContractView c={c} preview/></>;
  const status=stage(b,c);
  const signed=c?.status==='signed',sent=c?.status==='sent';
  const closed=['cancelled','declined','completed'].includes(b.status);
  const mismatch=c&&(c.event_date!==b.event_date || c.event_time!==b.event_time || c.hours!==b.hours || (c.client_email||'')!==(b.email||''));
  const missing=[!b.email&&'email',!b.phone&&'phone',!b.venue&&'event address'].filter(Boolean);
  const collisions=conflicts(c||b);
  return <>
    <button className="adm-btn ghost" onClick={close}><ArrowLeft size={16}/>Bookings</button>
    <div className="adm-heading"><h1>{b.name}</h1><span className="adm-stage" data-state={status}>{status}</span></div>
    {flash&&<p className="adm-flash" role="status">{flash}</p>}
    {events.some(e=>e.kind==='payment_review')&& !reserved(c)&&<p className="adm-warn">Check the card payment in Activity before taking another deposit.</p>}
    {mismatch&&<p role="alert" className="adm-warn">The agreement differs from the inquiry. Check contact and schedule before proceeding.</p>}
    {!!collisions.length&&<p role="alert" className="adm-warn">Overlaps {collisions[0].name}, including setup.</p>}
    <section className="adm-card">
      <h2>{b.event_type||'Event'} · {prettyDate(b.event_date)}</h2>
      <p>{range(b)} ET{b.venue?' · '+b.venue:''}</p>
      {(b.email||b.phone)&&<p>{b.email&&<a href={'mailto:'+b.email}>{b.email}</a>}{b.email&&b.phone&&' · '}{b.phone&&<a href={'tel:'+b.phone}>{b.phone}</a>}</p>}
      {missing.length>0&&<p className="adm-muted">Waiting for the client to add their {missing.join(', ')} when they sign.</p>}
      {b.notes&&<p className="adm-pre">{b.notes}</p>}
      {b.notes?.includes("Digital invitation (free)")&&<Invitation booking={b}/>}
      <div className="adm-bill"><span>{PRICING[b.package]?.name} · {hourLabel(b.hours)}<small>{b.backdrop}</small></span>
      <span>{money(c?.total??b.quoted_total)}<small>{c?money(c.deposit)+(reserved(c)?' paid':' deposit'):'Before travel'}</small></span></div>
      {b.promo&&<p>{b.promo}</p>}
      <div className="adm-row-btns">
        {!signed&&!closed&&<button className="adm-btn primary" onClick={()=>{if(notes===(b.admin_notes||'')||confirm('Discard unsaved notes?'))edit()}}>{sent?'Revise agreement':c?'Finish draft':'Prepare quote'}</button>}
        {c&&<button className="adm-btn" onClick={()=>setPreview(true)}>Preview</button>}
        {(sent||signed)&&<button className="adm-btn" onClick={()=>navigator.clipboard.writeText(contractLink(c.token)).then(()=>setFlash('Client link copied.')).catch(()=>prompt('Copy link',contractLink(c.token)))}>Copy link</button>}
        {sent&&!closed&&c.client_email&&<button disabled={busy} className="adm-btn" onClick={()=>send('contract')}>Resend</button>}
        {b.email&&<button className="adm-btn" onClick={()=>setAction('message')}>Message</button>}
      </div>
      {signed&&!reserved(c)&&!closed&&c.deposit>0&&c.payment_status!=='paid'&&<div className="adm-record">
        {['stripe','square'].includes(c.payment_method)&&c.payment_status==='pending'?<p>Waiting for the card payment to finish.</p>:<>
          <label>Payment received by<select value={method} onChange={e=>setMethod(e.target.value)}>{['zelle','cash','stripe','other'].map(x=><option key={x} value={x}>{x.toUpperCase()}</option>)}</select></label>
          <label className="adm-check"><input type="checkbox" checked={receipt} onChange={e=>setReceipt(e.target.checked)}/>Email receipt</label>
          <button className="adm-btn primary" disabled={busy||!!collisions.length} onClick={()=>send('paid',{method,notify:receipt})}>Verify {money(c.deposit)} received</button>
        </>}
      </div>}
      {action&&<ActionPanel key={action} kind={action} b={b} conflicts={conflicts} onCancel={()=>setAction('')} onDone={r=>run(async()=>r.email_error?'Email failed — '+r.email_error:r.emailed?'Email sent.':'Saved.')}/>}
    </section>
    <details className="adm-card"><summary>Private notes</summary>
      <textarea value={notes} maxLength={5000} rows={4} onChange={e=>setNotes(e.target.value)}/>
      <button className="adm-btn" disabled={busy||notes===(b.admin_notes||'')} onClick={()=>run(async()=>{const {error}=await supabase.from('bookings').update({admin_notes:notes||null}).eq('id',b.id);if(error)throw error;return 'Notes saved.'})}>Save notes</button>
    </details>
    <details className="adm-card"><summary>Activity · {events.length}</summary>
      {events.map(e=><p key={e.id}>{eventLabel(e)} · {stamp(e.created_at)} {e.detail?.message}
        {(e.detail?.email_error&&e.detail.email_error!=='not requested'||e.detail?.error)&&<strong> · Email failed</strong>}</p>)}
    </details>
    <details className="adm-card"><summary>More actions</summary><div className="adm-row-btns">
      {!c&&!closed&&['accepted','rescheduled','declined'].map(k=><button key={k} className="adm-btn" onClick={()=>{setAction(k);setTimeout(()=>document.querySelector('.adm-sub')?.scrollIntoView({block:'center'}),0)}}>{ACTIONS[k].label}</button>)}
      {(sent||signed)&&<a className="adm-btn" target="_blank" rel="noreferrer" href={contractLink(c.token)}>Open client page</a>}
      {c&&!reserved(c)&&c.payment_status==='unpaid'&&<button className="adm-btn danger" disabled={busy} onClick={()=>confirm('Void this agreement and deactivate its link?')&&run(async()=>{const {error}=await supabase.from('contracts').update({status:'void'}).eq('id',c.id).eq('payment_status','unpaid').select('id').single();if(error)throw error;return 'Agreement voided. You can issue a replacement.'})}>Void agreement</button>}
      {c&&['draft','sent'].includes(c.status)&&c.payment_status==='unpaid'&&!c.paid_amount&&<button className="adm-btn danger" disabled={busy} onClick={()=>{
        if(!confirm('Permanently delete the agreement for '+b.name+'? Its link will stop working. The inquiry stays.'))return;
        run(async()=>{
          const {error}=await supabase.from('contracts').delete().eq('id',c.id).eq('booking_id',b.id).eq('status',c.status).eq('payment_status','unpaid').select('id').single();
          if(error)throw error;
          return 'Agreement deleted. The inquiry was kept.';
        });
      }}>Delete agreement</button>}
      {!c&&<button className="adm-btn danger" onClick={()=>confirm('Delete this inquiry permanently?')&&run(async()=>{const {error}=await supabase.from('bookings').delete().eq('id',b.id);if(error)throw error;await onDeleted();return ''})}>Delete inquiry</button>}
      {signed&&<p>For a date change, agree in writing and retain the original signed copy.</p>}
    </div></details>
  </>;
}

function eventLabel(e) {
  const d = e.detail || {};
  const mailed = d.emailed ? ' · emailed' : '';
  switch (e.kind) {
    case 'quote_saved': return 'Quote saved · revision '+d.revision;
    case 'payment_review': return 'Review card payment';
    case 'email_received': return 'Client got the “request received” email' + (d.emailed ? '' : ' (failed)');
    case 'accepted': return 'Accepted' + mailed;
    case 'declined': return 'Declined' + mailed;
    case 'rescheduled': return `Rescheduled${d.from ? ' from ' + prettyDate(d.from.date) : ''}${d.to ? ' to ' + prettyDate(d.to.date) : ''}` + mailed;
    case 'confirmed': return 'Confirmed' + mailed;
    case 'contract': return 'Contract sent' + mailed;
    case 'contract_signed': return `Contract signed by ${d.signer_name || 'client'}`;
    case 'message': return 'Message sent' + mailed;
    case 'zelle_chosen': return `Client says they sent the ${d.amount ? money(d.amount) + ' ' : ''}deposit by Zelle (check and mark paid)`;
    case 'signed_emails': return 'Signed copy emailed to the client' + (d.client_emailed ? '' : ' (failed)');
    case 'deposit_paid': return `Deposit paid${d.amount ? ' · ' + money(d.amount) : ''}${d.method ? ' by ' + d.method : ''}`;
    default: return e.kind;
  }
}



function ActionPanel({ kind, b, conflicts, onDone, onCancel }) {
  const a = ACTIONS[kind];
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const [newDate, setNewDate] = useState(b.event_date);
  const [newTime, setNewTime] = useState(b.event_time || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function go(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      if(kind==='rescheduled' && conflicts({event_date:newDate,event_time:newTime,hours:b.hours}).length) throw new Error('Conflicts with a reserved event.');
      if((notify||kind==='message')&&!confirm(a.label+' and email '+b.email+'?'))return;
      onDone(await callAdminFunction({ booking_id: b.id, action: kind, message, notify: kind === 'message' ? true : notify, new_date: newDate, new_time: newTime }));
    } catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return (
    <form className="adm-sub adm-action" onSubmit={go}>
      <h2>{a.label}</h2>
      <p className="adm-muted">{a.help}</p>
      {kind === 'rescheduled' && <div className="adm-pair"><label>New date<input type="date" required min={today()} value={newDate} onChange={(e) => setNewDate(e.target.value)} /></label><label>Start time<select required value={newTime} onChange={e=>setNewTime(e.target.value)}><option value="">Choose time</option>{times.map(t=><option key={t}>{t}</option>)}</select></label></div>}
      <label>{kind === 'message' ? 'Message' : 'Personal note (optional)'}<textarea rows="3" required={kind === 'message'} maxLength={3000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={kind === 'declined' ? 'We already have an event that night, but…' : 'Added to the email in a highlighted box.'} /></label>
      {kind !== 'message' && <label className="adm-check"><input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} /> Email the client</label>}
      {error && <p className="adm-alert" role="alert">{error}</p>}
      <div className="adm-row-btns"><button className="adm-btn primary" disabled={busy}>{busy ? 'Working…' : kind === 'message' ? 'Send message' : a.label + (notify ? ' and email' : '')}</button><button type="button" className="adm-btn ghost" onClick={onCancel}>Cancel</button></div>
    </form>
  );
}

