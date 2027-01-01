const esc = value => String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const num = n => Number.isFinite(n) ? n.toLocaleString(undefined,{maximumFractionDigits:2}) : "—";
const size = n => {
  if(!Number.isFinite(n)) return "—";
  const p = Math.min(4, Math.floor(Math.log(Math.max(1,n))/Math.log(1000)));
  return num(n/1000**p)+" "+["B","KB","MB","GB","TB"][p];
};
const date = n => n ? new Date(n).toLocaleDateString(undefined,{month:"short",day:"numeric",year:"numeric"}) : "—";
const count = e => e.originals + e.sheets + e.letters;
const metric = (name,value) => `<div><dt>${esc(name)}</dt><dd>${esc(value)}</dd></div>`;

export function mountStorage(root,call,manage=false) {
  root.classList.add("tb-storage");
  root.innerHTML=`<div class="ts-head"><div><small>TREASURE BOOTHS &nbsp; / &nbsp; CLOUDINARY</small><h2>Cloud storage</h2></div>
    <button type="button" class="ts-refresh">Refresh now</button></div>
    <p role="status">Connecting to your galleries…</p><div class="ts-summary"></div>
    <div class="ts-tools" hidden><input type="search" aria-label="Search events" placeholder="Search events or IDs">
    <select aria-label="Filter galleries"><option value="all">All events</option><option value="active">Active links</option><option value="expired">Expired galleries</option><option value="issues">Needs attention</option></select>
    <select aria-label="Sort galleries"><option value="bytes">Largest first</option><option value="latest">Latest upload</option><option value="expires">Expiring first</option><option value="name">Event name</option></select></div>
    <div class="ts-list"></div><p class="ts-foot"></p><dialog aria-labelledby="ts-title"></dialog>`;
  const $=q=>root.querySelector(q);
  const status=$('[role=status]'), refresh=$('.ts-refresh'), dialog=$('dialog');
  let busy=false,ended=false,data;
  function render(){
    const all=data.events, u=data.usage;
    const sum=k=>all.reduce((v,e)=>v+e[k],0);
    const used=sum('bytes'), expired=all.filter(e=>!e.active);
    const pct=u?.limit>0 && Number.isFinite(u.credits) ? 100*u.credits/u.limit : null;
    $('.ts-summary').innerHTML=`<div class="ts-banner"><div><small>BOOTH FILES</small><strong>${size(used)}</strong>
      <span>${num(all.length)} events · ${num(sum('sessions'))} sessions · ${num(all.reduce((v,e)=>v+count(e),0))} files</span></div>
      <div><small>${esc(u?.plan||'Cloudinary')} · SHARED CREDITS</small>
      <b>${num(u?.credits)} / ${num(u?.limit)} ${pct===null?'':' · '+num(pct)+'%'}</b>
      ${pct===null?'':`<progress max="100" value="${Math.min(pct,100)}"></progress><span>${num(Math.max(0,u.limit-u.credits))} credits left · shared across storage, delivery and processing</span>`}</div></div>
      ${pct>=80?'<p class="ts-alert">At least 80% of the shared credit allowance is in use.</p>':''}
      <dl>${metric('Photo prints',num(sum('sheets')))}${metric('Originals',num(sum('originals')))}${metric('Guest letters',num(sum('letters')))}${metric('Expired events',expired.length+' · '+size(expired.reduce((v,e)=>v+e.bytes,0)))}</dl>
      <details open><summary>Cloudinary account · all folders</summary>
      ${u?`<dl>${metric('Stored',size(u.storage))}${metric('Bandwidth',size(u.bandwidth))}${metric('Transformations',num(u.transformations))}${metric('Assets',num(u.resources))}</dl>`:'<p>Account usage unavailable.</p>'}
      <p>Account figures update periodically and may include backups and derived images. Event totals count original Cloudinary files only. Expired links still occupy storage until files are deleted.</p></details>
      ${sum('pending')+sum('missing')+data.unmatched?`<p class="ts-alert">${sum('pending')} incomplete uploads · ${sum('missing')} missing files · ${data.unmatched} unmatched files excluded from event totals</p>`:''}`;
    $('.ts-tools').hidden=false;
    $('.ts-foot').textContent=manage?'Deleting a cloud gallery leaves local booth files and SD cards untouched.':'Manage gallery deletion on treasurebooths.com under Admin → Cloud storage.';
    list();
  }
  function list(){
    if(!data) return;
    const search=$('input').value.trim().toLowerCase(), filter=$('select').value, sort=$('.ts-tools select:last-child').value;
    const rows=data.events.filter(e=>(e.name+" "+(e.alias||"")+" "+e.scope.slice(0,8)).toLowerCase().includes(search)
      && (filter==='all'||(filter==='active'?e.active:filter==='expired'?!e.active:e.pending+e.missing)))
      .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):sort==='expires'?a.expires-b.expires:b[sort]-a[sort]);
    const total=data.events.reduce((n,e)=>n+e.bytes,0);
    $('.ts-list').innerHTML=`<h3>Event galleries <span>${rows.length}</span></h3>`+(rows.length?rows.map(e=>`
      <article><div><strong>${esc(e.name)}</strong><small>#${e.scope.slice(0,8)} · ${e.sessions} sessions${e.alias&&e.alias!==e.name?' · '+esc(e.alias):''}</small>
      <small>${e.sheets} prints · ${e.originals} originals · ${e.letters} letters</small>
      ${e.pending+e.missing?`<small class="ts-warning">${e.pending} incomplete · ${e.missing} missing</small>`:''}</div>
      <div><b>${size(e.bytes)}</b><progress value="${e.bytes}" max="${total||1}"></progress><small>${count(e)} files</small></div>
      <div><b>${e.active?e.active+' active · '+e.expired+' expired':'Expired'}</b><small>Last upload ${date(e.latest)}</small><small>Last expiry ${date(e.expires)}</small></div>
      ${manage?`<button type="button" data-event="${e.scope}" class="ts-delete">Delete…</button>`:''}</article>`).join(''):'<p>No galleries match this view.</p>');
  }
  async function load(force=false){
    if(busy||ended||dialog.open) return;
    busy=true;refresh.disabled=true;
    try{
      const next=await call({action:force?'refresh':'list'});
      if(ended||dialog.open)return;
      data=next;
      const expanded=$('details')?.open??true;
      render();$('details').open=expanded;
      status.textContent='Checked '+new Date().toLocaleTimeString()+' · checks every 30 seconds · file scan '+new Date(data.sampled).toLocaleTimeString();
    }catch(e){status.textContent=(data?'Showing previous totals. ':'')+e.message;}
    finally{busy=false;refresh.disabled=false;}
  }
  function confirmDelete(e){
    const text="DELETE "+e.scope.slice(0,8);
    dialog.innerHTML=`<h3 id="ts-title">Delete ${esc(e.name)}?</h3>
      <p>Expire links for ${e.sessions} sessions and permanently remove ${e.sheets} prints, ${e.originals} originals and ${e.letters} private letters (${size(e.bytes)}) from Cloudinary. This cannot be undone here.</p>
      <p>${e.active} sessions still have active links. Local photos stay on the booth.</p>
      <form><label>Type <b>${text}</b> to confirm<input autocomplete="off" required></label>
      <p role="alert"></p><button type="button">Cancel</button> <button class="ts-danger" disabled>Delete gallery</button></form>`;
    const input=dialog.querySelector('input'),remove=dialog.querySelector('.ts-danger'),cancel=dialog.querySelector('button');
    cancel.onclick=()=>dialog.close();
    input.oninput=()=>remove.disabled=input.value!==text;
    dialog.oncancel=ev=>{if(input.disabled)ev.preventDefault()};
    dialog.querySelector('form').onsubmit=async ev=>{
      ev.preventDefault();
      if(input.disabled||input.value!==text)return;
      input.disabled=remove.disabled=cancel.disabled=true;
      remove.textContent="Deleting…";
      try{
        await call({action:'delete',scope:e.scope,revision:e.revision,confirm:text});
        dialog.close();data=null;$('.ts-summary').innerHTML=$('.ts-list').innerHTML='';
        status.textContent="Gallery removed. Updating totals…";await load(true);
      }catch(err){dialog.querySelector('[role=alert]').textContent=err.message;cancel.disabled=false;cancel.textContent="Close and refresh";cancel.onclick=()=>{dialog.close();load(true)};}
    };
    dialog.showModal();input.focus();
  }
  $('.ts-list').onclick=ev=>{
    const scope=ev.target.closest('[data-event]')?.dataset.event;
    if(manage&&scope&&!busy)confirmDelete(data.events.find(e=>e.scope===scope));
  };
  $('.ts-tools').oninput=list;refresh.onclick=()=>load(true);
  load();
  const timer=setInterval(()=>{if(!document.hidden&&root.isConnected)load()},30000);
  return ()=>{ended=true;clearInterval(timer);dialog.close()};
}
