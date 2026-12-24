import React, {useEffect,useState} from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { supabase, callAdminFunction } from './client.js';
import { PRICING, money, hourLabel } from '../data/site.js';
import { ContractView } from '../contract/ContractApp.jsx';
import { DEFAULT_TERMS } from '../contract/terms.js';
import { occasions,times,range,clock,standard,price,priceError,minutes,today,depositFor } from '../lib/booking.js';

function initial(b,c) {
  const base={package:b?.package||'prints',hours:b?.hours||3};
  const amount=b?.quoted_total??standard(base);
  const f={...base,client_name:b?.name||'',client_phone:b?.phone||'',client_email:b?.email||'',
    event_type:b?.event_type||'',event_date:b?.event_date||'',event_time:b?b.event_time||'':'6:00 PM',
    guest_count:'',venue_name:'',venue_address:b?.venue||'',backdrop:b?.backdrop||'White (included)',
    notes:(b?.notes||'').split('\n').filter(line=>/^(Extra Treasures|Inspiration|Theme) — /.test(line)).join('\n').slice(0,2000),terms:DEFAULT_TERMS,package_price:amount,travel_fee:0,discount:0};
  if(c) for(const key of Object.keys(f)) f[key]=c[key]??'';
  if(minutes(f.event_time)!=null)f.event_time=clock(minutes(f.event_time));
  return price({...f,deposit:c?.deposit,custom:c?.custom_price??(f.package_price!==standard(f)),
    autoDeposit:c?.auto_deposit??(!c||c.deposit===depositFor(c.total))});
}
// Tidies a clause so it matches the standard terms: a capitalized heading ("Additional terms" if none),
// sentences that start with a capital and end with a period, and "- item" lines kept as a bullet list.
const sentence=s=>{
  s=s.replace(/\s+/g,' ').trim().replace(/\bi\b/g,'I');
  if(!s)return '';
  s=s.replace(/(^|[.!?]\s+)([a-z])/g,(m,a,b)=>a+b.toUpperCase());
  return /[.!?:]$/.test(s)?s:s+'.';
};
export function formatClause(title,text){
  const lines=String(text||'').split(/\n+/).map(l=>l.trim()).filter(Boolean);
  if(!lines.length)return '';
  const bullet=/^([-*•–]|\d+[.)])\s*/;
  const intro=[],items=[];
  for(const l of lines) bullet.test(l)?items.push(l.replace(bullet,'')):(items.length?items.push(l):intro.push(l));
  let body=sentence(intro.join(' '));
  if(items.length){
    if(body)body=body.replace(/\.$/,':');
    const list=items.map(i=>'- '+sentence(i).replace(/\.$/,'')).join('\n');
    body=body?body+'\n'+list:list;
  }
  let t=String(title||'').replace(/\s+/g,' ').trim().replace(/[.:]+$/,'')||'Additional terms';
  t=t[0].toUpperCase()+t.slice(1);
  return `${t}. ${body}`;
}
// Write a clause in your own words and add it to the agreement.
// Clauses use the agreement's format, "Title. Text.", so they show up with a heading like the standard terms.
export function ClauseHelper({onAdd}){
  const [title,setTitle]=useState('');
  const [text,setText]=useState('');
  const [note,setNote]=useState('');
  function add(){
    const clause=formatClause(title,text);
    if(!clause)return setNote('Write the clause first.');
    onAdd(clause);
    setTitle('');setText('');setNote('Added to the agreement below.');
  }
  return <div className="clause-helper">
    <strong>Add to the agreement</strong>
    <label>Heading (optional)<input value={title} maxLength={60} onChange={e=>setTitle(e.target.value)} placeholder="Backdrop changes"/></label>
    <label>Clause (start lines with "-" for a list)<textarea rows={4} maxLength={1500} value={text} onChange={e=>setText(e.target.value)} placeholder="e.g. we allow backdrop changes just let us know at least a week or two before the date"/></label>
    <div className="clause-actions">
      <button type="button" className="adm-btn primary" onClick={add}>Add clause</button>
    </div>
    {note&&<p className="clause-note" role="status">{note}</p>}
  </div>;
}
const steps=['Client','Event','Quote','Review'];
export function ContractBuilder({booking:b,conflicts,onSaved,onCancel}){
  const [current,setCurrent]=useState(b?undefined:null);
  const [form,setForm]=useState(()=>initial(b));
  const [step,go]=useState(0);
  const [error,report]=useState('');
  const [busy,setBusy]=useState(false);
  const [dirty,change]=useState(false);
  const [preview,show]=useState(false);
  const [other,setOther]=useState(false);
  useEffect(()=>{
    if(!b)return;
    let active=true;
    supabase.from('contracts').select('*').eq('booking_id',b.id).neq('status','void').maybeSingle().then(({data,error})=>{
      if(!active)return;
      if(error||data?.status==='signed'){report(error?.message||'Signed agreements are locked.');return}
      setForm(initial(b,data));setCurrent(data);
    });
    return ()=>{active=false};
  },[b?.id]);
  useEffect(()=>{
    if(!dirty)return;
    const warn=e=>{e.preventDefault();e.returnValue=''};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[dirty]);
  function set(k,v){
    change(true);report('');
    setForm(old=>{
      const next={...old,[k]:v};
      if(!next.custom && ['package','hours','custom'].includes(k))next.package_price=standard(next);
      return price(next);
    });
  }
  function field(k,label,type='text',options={}){
    return <label>{label}<input type={type} value={form[k]} maxLength={100} required onChange={e=>set(k,e.target.value)} {...options}/></label>
  }
  function select(k,label,choices){
    return <label>{label}<select required value={form[k]} onChange={e=>set(k,e.target.value)}>
      <option value="">Choose…</option>{choices.map(x=><option key={x}>{x}</option>)}
    </select></label>
  }
  const customType=other||!!form.event_type&&!occasions.includes(form.event_type);
  const collisions=conflicts(form);
  const draft={...form,package_name:PRICING[form.package].name,status:'draft',guest_count:form.guest_count||null};
  function jump(i){go(i);report('');window.scrollTo(0,0)}
  async function submit(e){
    e.preventDefault();
    if(step===0&&!form.client_name.trim())return report('Enter the client’s name. Everything else can be left for the client to fill in.');
    if(step===0&&form.client_email.trim()&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.client_email.trim()))return report('Check the email address, or leave it blank.');
    if(step===1){
      if(!form.backdrop.trim())return report('Enter the backdrop or choose White.');
      if(minutes(form.event_time)==null)return report('Choose a start time.');
    }
    if(step>=2){
      if(priceError(form))return report(priceError(form));
      if(collisions.length)return report('Choose another time. Setup or service overlaps a reserved booking.');
    }
    if(step<3)return jump(step+1);
    if(!e.nativeEvent.submitter)return;
    const send=e.nativeEvent.submitter?.value==='send';
    if(current?.status==='sent'&&!send)return;
    const noEmail=!form.client_email.trim();
    if(send&&!confirm(noEmail
      ?(current?.status==='sent'?'Replace the previous link? ':'')+'There is no email, so nothing is emailed. Create the client link for '+money(form.total)+' so you can copy and text it?'
      :(current?.status==='sent'?'Replace the previous link and send the revised agreement to ':'Send the agreement to ')+form.client_email+' for '+money(form.total)+'?'))return;
    setBusy(true);report('');
    try{
      let {data,error}=await supabase.rpc('save_quote',{p_booking:b?.id||null,p_contract:current?.id||null,p_revision:current?.revision??null,p_form:draft});
      if(error?.code==='PGRST202') {
        ({data,error}=await saveExistingSchema(b,current,draft));
      }
      if(error)throw error;
      change(false);
      let note='Draft saved.';
      if(send){
        try{
          const r=await callAdminFunction({booking_id:data.booking_id,contract_id:data.id,action:'contract',revision:data.revision});
          note=noEmail?'Client link ready. Use Copy link and text it to the client; they add their missing details when they sign.'
            :r.emailed?'Agreement emailed to '+form.client_email:'Email failed. Use Resend or copy the link.';
        }catch(err){note='Saved. Could not send — '+err.message}
      }
      await onSaved(data.booking_id,note);
    } catch(err){report(err.message)}
    finally{setBusy(false)}
  }
  if(preview)return <><button className="adm-btn" onClick={()=>show(false)}>Back to quote</button><ContractView preview c={draft}/></>;
  return <>
    <button className="adm-btn ghost" disabled={busy} onClick={()=>{if(!dirty||confirm('Discard this unsaved quote?'))onCancel()}}><ArrowLeft size={16}/>Back</button>
    <div className="adm-heading"><h1>{b?'Edit quote':'New quote'}</h1></div>
    <nav className="adm-steps">{steps.map((x,i)=><button key={x} disabled={busy||i>=step} aria-current={step===i?'step':undefined} onClick={()=>jump(i)}>{i+1}. {x}</button>)}</nav>
    {current===undefined?<p>{error||'Opening quote…'}</p>:
    <form className="adm-card adm-editor" onSubmit={submit}>
      {step===0&&<>
        {field('client_name','Client name')}
        <div className="adm-pair">{field('client_email','Email (optional)','email',{maxLength:200,required:false})}{field('client_phone','Phone (optional)','tel',{maxLength:30,required:false})}</div>
        <p className="adm-muted">Leave anything you don’t have blank. The client adds their email, phone and event address on their agreement before signing.</p>
      </>}
      {step===1&&<>
        <div className="adm-pair"><label>Occasion (optional)<select value={customType?'other':form.event_type} onChange={e=>{setOther(e.target.value==='other');set('event_type',e.target.value==='other'?'':e.target.value)}}>
          <option value="">Choose…</option>{occasions.map(x=><option key={x}>{x}</option>)}<option value="other">Other…</option>
        </select></label>{field('guest_count','Guests (optional)','number',{min:0,max:100000,required:false})}</div>
        {customType&&field('event_type','Custom occasion','text',{maxLength:60,required:false})}
        <div className="adm-pair">{field('event_date','Event date','date',{min:today()})}
          {select('event_time','Start time (ET)',form.event_time&&!times.includes(form.event_time)&&minutes(form.event_time)!=null?[form.event_time,...times]:times)}</div>
        {field('venue_name','Venue name (optional)','text',{maxLength:200,required:false})}
        {field('venue_address','Address (optional)','text',{maxLength:300,required:false})}
        {field('backdrop','Backdrop','text',{maxLength:250,list:'backdrops'})}
        <datalist id="backdrops"><option>White (included)</option><option>Client provided</option><option>Custom</option></datalist>
      </>}
      {step===2&&<>
        <div className="adm-pair">
          <label>Package<select value={form.package} onChange={e=>set('package',e.target.value)}><option value="prints">Forever · Prints + digital</option><option value="digital">Digital only</option></select></label>
          <label>Duration<select value={form.hours} onChange={e=>set('hours',+e.target.value)}>{[2,3,4,5].map(h=><option key={h} value={h}>{hourLabel(h)}</option>)}</select></label>
        </div>
        <p>{range(form)} ET {form.hours===5&&'· We set the wrap-up time after five hours.'}</p>
        {b?.promo&&<p>Original offer · {b.promo}</p>}
        <div className="adm-pair">
          <label>Pricing<select value={form.custom?'custom':'standard'} onChange={e=>set('custom',e.target.value==='custom')}><option value="standard">Standard · {money(standard(form))}</option><option value="custom">Custom quote</option></select></label>
          {field('package_price','Package ($)','number',{readOnly:!form.custom,min:0})}
          {field('travel_fee','Travel ($)','number',{min:0})}{field('discount','Discount ($)','number',{min:0})}
          <label>Deposit<select value={form.autoDeposit?'auto':'fixed'} onChange={e=>set('autoDeposit',e.target.value==='auto')}><option value="auto">20% of total</option><option value="fixed">Fixed amount</option></select></label>
          {field('deposit','Due now ($)','number',{readOnly:form.autoDeposit,min:1})}
        </div>
        <details open><summary>Agreement terms &amp; notes</summary>
          <ClauseHelper onAdd={clause=>set('terms',form.terms.trim()+'\n\n'+clause)}/>
          <label>Agreement terms, optional (edit any clause; leave a blank line between clauses)<textarea rows={12} maxLength={20000} value={form.terms} onChange={e=>set('terms',e.target.value)}/></label>
          <label>Event notes, visible to client<textarea maxLength={4000} value={form.notes} onChange={e=>set('notes',e.target.value)}/></label>
        </details>
      </>}
      {step===3&&<>
        <h2>{form.client_name}</h2><p>{[form.client_email,form.client_phone].filter(x=>x.trim()).join(' · ')||'No contact details yet'}</p>
        <p>{[form.event_type,form.event_date,range(form)+' ET'].filter(Boolean).join(' · ')}<br/>{[form.venue_name,form.venue_address].filter(x=>x?.trim()).join(' ')||'No address yet'}</p>
        {(()=>{const missing=[!form.client_email.trim()&&'email',!form.client_phone.trim()&&'phone',!form.venue_address.trim()&&'event address'].filter(Boolean);
          return missing.length?<p className="adm-warn">The client will be asked for their {missing.join(', ')} before signing.{!form.client_email.trim()&&' No email will be sent: copy the link and text it.'}</p>:null})()}
        <p>{draft.package_name} · {hourLabel(form.hours)} · {form.backdrop}</p>
        <button className="adm-btn" type="button" onClick={()=>show(true)}>Preview client page</button>
        {current?.status==='sent'&&<p>Sending this revision will deactivate the previous link.</p>}
      </>}
      {step>=2&&<div className="adm-bill"><span>{money(form.total)}<small>Total</small></span><span>{money(form.deposit)}<small>Deposit</small></span><span>{money(form.total-form.deposit)}<small>Remaining</small></span></div>}
      {step>0&&!!collisions.length&&<p className="adm-warn">Overlaps {collisions[0].name} including an hour for setup. Check travel time too.</p>}
      {error&&<p role="alert" className="adm-alert">{error}</p>}
      <div className="adm-row-btns">
        {step>0&&<button type="button" className="adm-btn" disabled={busy} onClick={()=>jump(step-1)}>Previous</button>}
        {step===3&&current?.status!=='sent'&&<button className="adm-btn" value="draft" disabled={busy}>Save draft</button>}
        <button key={step} className="adm-btn primary" disabled={busy} value={step===3?'send':'next'}>{busy?'Saving…':step===3?(form.client_email.trim()?'Send agreement':'Create client link'):'Continue'}<ArrowRight size={16}/></button>
      </div>
    </form>}
  </>;
}


// Only use the original table API when PostgREST explicitly reports the RPC missing.
// Never retry an uncertain write. Rotate shared links on revisions.
async function saveExistingSchema(booking, current, draft) {
  const {custom,autoDeposit,...fields}=draft;
  const row={
    name:fields.client_name.trim(),email:fields.client_email.trim()||null,phone:fields.client_phone.trim()||null,
    event_type:fields.event_type||null,event_date:fields.event_date,event_time:fields.event_time,
    venue:fields.venue_address.trim()||null,package:fields.package,hours:fields.hours,
    quoted_total:fields.package_price,backdrop:fields.backdrop,
  };
  let id=booking?.id;
  if(!id){
    const inserted=await supabase.from('bookings').insert(row).select('id').single();
    if(inserted.error)return inserted;
    id=inserted.data.id;
  }
  const updated=await supabase.from('bookings').update(booking?row:{source:'admin',status:'accepted'})
    .eq('id',id).in('status',['new','accepted','rescheduled']).select('id').single();
  if(updated.error) {
    if(!booking && updated.status>=400 && updated.status<500)await supabase.from('bookings').delete().eq('id',id).eq('status','new');
    return updated;
  }
  const table=supabase.from('contracts');
  if(current?.status==='sent'){
    fields.token=(crypto.randomUUID()+crypto.randomUUID()).replaceAll('-','');
    fields.sent_at=null;
  }
  const result=await (current?table.update(fields).eq('id',current.id).eq('updated_at',current.updated_at)
    .in('status',['draft','sent']):table.insert({...fields,booking_id:id})).select('id,booking_id').single();
  if(result.error && result.status>=400 && result.status<500){
    if(!booking)await supabase.from('bookings').delete().eq('id',id).eq('source','admin');
    else await supabase.from('bookings').update(Object.fromEntries(Object.keys(row).map(k=>[k,booking[k]]))).eq('id',id);
  }
  return result;
}
