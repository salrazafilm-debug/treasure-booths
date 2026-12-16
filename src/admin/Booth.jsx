import React,{useState,useEffect} from 'react'
import {supabase} from './client.js'
import './booth.css'

export default function Booth({back}){
 const [row,setRow]=useState(null)
 const [message,setMessage]=useState('')
 const [loading,setLoading]=useState(true)
 const [sending,setSending]=useState(false)
 useEffect(()=>{
  let active=true,timer
  async function read(){
   const {data,error}=await supabase.from('booth_monitor').select('station,snapshot,seen,requested').order('seen',{ascending:false}).limit(1).maybeSingle()
   if(!active)return
   setRow(error?null:data)
   setLoading(false)
   if(error)setMessage('Connection interrupted. Retrying…')
   timer=setTimeout(read,4000)
  }
  read()
  return ()=>{active=false;clearTimeout(timer)}
 },[])
 const s=row?.snapshot
 const online=row&&Date.now()-Date.parse(row.seen)<15000
 async function control(operation,photo=''){
  if(operation==='reprint'&&!confirm(s.physical?'Send one sheet to the event printer?':'Simulate one reprint?'))return
  setSending(true)
  const {data,error}=await supabase.rpc('booth_control',{device:row.station,event_id:s.event,operation,photo})
  setSending(false)
  setMessage(!error&&data?'Requested · check the laptop response below.':'Booth busy or disconnected. Check status before retrying.')
 }
 return <main className="adm"><section className="mobileBooth">
 <header><img src="/treasure-booths-logo.webp" alt="Treasure Booths"/><button onClick={back}>Bookings</button></header>
 <div className="boothLine"><h1>Live booth</h1><strong>{loading?'Checking…':online?'Connected':'Offline'}</strong></div>
 {message&&<p role="status">{message}</p>}
 {!loading&&!online&&<p>Open Treasure Booths on the laptop and sign in under Events → Connect website. This view updates automatically.</p>}
 {s&&<>
 <article><h2>{s.name}</h2><p>{s.paused?'Paused':s.busy?'Session in progress':'Idle'} · Updated {new Date(row.seen).toLocaleTimeString()}</p>
 <div className="totals">{[[s.sessions,'Sessions'],[s.sessions*3,'Photos'],[s.sent,'Sheets sent'],[s.waiting,'In queue']].map(([n,label])=><div key={label}><b>{n}</b>{label}</div>)}</div>
 <dl>{[['Camera',s.camera],['Printer',s.physical?'Enabled':'Test mode'],['iPad',s.ipad?'Connected':'Offline'],['Delivery',s.delivery],['Print issues',s.issues]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
 <button disabled={!online||sending||!!row.requested} onClick={()=>control(s.paused?'resume':'pause')}>{s.paused?'Resume booth':'Pause new sessions'}</button>
 <p aria-live="polite">{row.requested?'Waiting for laptop…':s.result}</p></article>
 <h2>Recent sessions</h2>
 {!s.photos.length&&<p>Finished strips will appear here.</p>}
 {s.photos.map(p=><article className="stripRow" key={p.id}>
 {p.thumb&&<img alt="Finished photo sheet" src={'data:image/jpeg;base64,'+p.thumb}/>}
 <div><b>{new Date(p.created).toLocaleTimeString()}</b><p>{p.print}</p>
 <button disabled={!online||sending||!!row.requested||['unknown','queued','sending'].includes(p.print)} onClick={()=>control('reprint',p.id)}>{s.physical?'Reprint one sheet':'Test reprint'}</button></div></article>)}
 </>}
 </section></main>
}
