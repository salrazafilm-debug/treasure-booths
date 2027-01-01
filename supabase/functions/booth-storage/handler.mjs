const prefix = "treasure-booths/events/";
const origins = ["https://treasurebooths.com","https://www.treasurebooths.com"];
const hash = async value => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",
  new TextEncoder().encode(JSON.stringify(value)))), n=>n.toString(16).padStart(2,"0")).join("");
const pathFor = (id,name) => prefix + id + "/" + name.replace(/\.jpg$/, "");

async function scan(cloud, type) {
  const files = [];
  let cursor;
  do {
    const q = new URLSearchParams({prefix, max_results:"500"});
    if (cursor) q.set("next_cursor",cursor);
    const page = await cloud("resources/"+type+"/authenticated?"+q);
    for(const f of page.resources) {
      if(f.type !== "authenticated" || f.resource_type !== type || !f.public_id.startsWith(prefix)) continue;
      files.push({key:f.public_id, bytes:f.bytes, created:f.created_at, type});
    }
    cursor = page.next_cursor;
  } while(cursor);
  return files;
}

async function accountBreakdown(cloud,files,events) {
  const known=new Set(files.map(f=>f.type+"/"+f.key));
  const matched=new Set(events.flatMap(e=>e.files.map(f=>f.key)));
  const other=new Map();
  let cursor,bytes=0,assets=0;
  do {
    const page=await cloud("resources/search",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({max_results:500,next_cursor:cursor})});
    for(const f of page.resources){
      assets++;bytes+=f.bytes;
      if(f.type==="authenticated" && known.has(f.resource_type+"/"+f.public_id))continue;
      const folder=(f.asset_folder||f.folder||f.public_id.split("/").slice(0,-1).join("/")||"Root").split("/").slice(0,2).join("/");
      const key=[folder,f.resource_type,f.type].join(" · ");
      const g=other.get(key)||{name:key,count:0,bytes:0};
      g.count++;g.bytes+=f.bytes;other.set(key,g);
    }
    cursor=page.next_cursor;
  }while(cursor);
  const unlinked=files.filter(f=>!matched.has(f.key)).map(f=>({sid:f.key.split("/")[2].slice(0,8),kind:f.key.split("/").at(-1),created:f.created,bytes:f.bytes}));
  return {assets,bytes,other:[...other.values()].sort((a,b)=>b.bytes-a.bytes),unlinked};
}

export async function summarize(rows,files) {
  const catalog = new Map(files.map(f=>[f.key,f]));
  const groups = new Map();
  for(const s of rows) {
    if(!groups.has(s.event)) groups.set(s.event,[]);
    groups.get(s.event).push(s);
  }
  const events = [];
  for(const [scope,sessions] of groups) {
    const e = {scope, name:sessions[0].label || sessions[0].alias || "Event "+scope.slice(0,8),
      test:Boolean(sessions[0].test), alias:sessions[0].alias, sessions:0, sheets:0, originals:0, letters:0, pending:0, missing:0,
      bytes:0, latest:0, expires:0, active:0, expired:0, files:[]};
    for(const s of sessions) {
      const expiry = Date.parse(s.expires);
      if(!s.retired) {
        e.sessions++;
        e.expires=Math.max(e.expires,expiry);
        if(expiry>Date.now()) e.active++; else e.expired++;
      }
      for(const [name,ready] of Object.entries(s.assets||{})) {
        if(!/^(sheet\.jpg|photo[012]\.jpg|letter\.json)$/.test(name)) continue;
        const key = pathFor(s.id,name), f = catalog.get(key);
        if(!s.retired && !ready) e.pending++;
        if(!f) { if(ready && !s.retired) e.missing++; continue; }
        catalog.delete(key);
        e.files.push(f);
        e.bytes+=f.bytes;
        e.latest=Math.max(e.latest, Date.parse(f.created));
        if(name==="letter.json") e.letters++;
        else if(name==="sheet.jpg") e.sheets++;
        else e.originals++;
      }
    }
    if(!e.sessions && !e.files.length) continue;
    e.revision=await hash([sessions,e.files.map(f=>f.key).sort()]);
    events.push(e);
  }
  return {events,unmatched:catalog.size};
}

export async function removeFiles(files,cloud) {
  for(const type of ["image","raw"]) {
    const ids=files.filter(f=>f.type===type).map(f=>f.key);
    for(let i=0;i<ids.length;i+=50) {
      const part=ids.slice(i,i+50);
      const body=new URLSearchParams({invalidate:"true"});
      for(const id of part) body.append("public_ids[]",id);
      const result=await cloud("resources/"+type+"/authenticated",{method:"DELETE",body});
      if(part.some(id=>!["deleted","not_found"].includes(result.deleted?.[id]))) throw Error("partial");
    }
  }
}

export function handler(env, send=fetch) {
 return async req=>{
  const origin=req.headers.get("Origin");
  const headers={"Cache-Control":"no-store","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info",
    "Access-Control-Allow-Methods":"POST,OPTIONS","Vary":"Origin"};
  const reply=(data,status=200)=>Response.json(data,{status,headers});
  if(origin && !origins.includes(origin)) return reply({error:"Origin denied"},403);
  if(origin) headers["Access-Control-Allow-Origin"]=origin;
  if(req.method==="OPTIONS") return new Response(null,{headers});
  const token=req.headers.get("authorization");
  if(req.method!=="POST" || !/^Bearer [^\s]+$/i.test(token||"")) return reply({error:"Sign in as an administrator."},401);
  let stage="authorization";
  try {
    const base=env("SUPABASE_URL"), anon=env("BOOTH_SUPABASE_PUBLISHABLE_KEY")||env("SUPABASE_ANON_KEY");
    const auth={apikey:anon,Authorization:token,"Content-Type":"application/json"};
    const user=await send(base+"/auth/v1/user",{headers:auth});
    if(!user.ok || !(await user.json()).id) return reply({error:"Sign in again."},401);
    const admin=await send(base+"/rest/v1/rpc/is_admin",{method:"POST",headers:auth,body:"{}"});
    if(!admin.ok || await admin.json()!==true) return reply({error:"Administrator access required."},403);
    const input=await req.json();
    const remove=input.action==="delete";
    if(!["list","delete","refresh","test-label"].includes(input.action)) return reply({error:"Invalid action"},400);
    const service=env("SUPABASE_SERVICE_ROLE_KEY");
    async function db(path,data,method) {
      stage="storage index";
      const res=await send(base+"/rest/v1/"+path,{method:method||(data?"POST":"GET"),
        headers:{apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
        body:data?JSON.stringify(data):undefined});
      if(!res.ok) throw Error(String(res.status));
      const text=await res.text();
      return text?JSON.parse(text):null;
    }
    const secret=k=>env("BOOTH_CLOUDINARY_"+k);
    async function cloud(path,options={}) {
      stage="Cloudinary "+path.split("?")[0];
      const r=await send("https://api.cloudinary.com/v1_1/"+secret("CLOUD_NAME")+"/"+path,{
        ...options,headers:{...options.headers,Authorization:"Basic "+btoa(secret("API_KEY")+":"+secret("API_SECRET"))}});
      if(!r.ok) throw Error(String(r.status));
      return r.json();
    }
    const inventory=await db("rpc/booth_storage_inventory",{});
    const duplicates=inventory.filter(s=>s.archivedDuplicate && !Object.values(s.assets||{}).some(Boolean));
    const rows=inventory.filter(s=>!duplicates.includes(s));
    if(input.action==="test-label"){
      if(!rows.some(s=>s.event===input.scope && !s.retired) || typeof input.test!=="boolean")
        return reply({error:"Unknown event"},400);
      if(input.test) await db("booth_storage_tests?on_conflict=scope",{scope:input.scope});
      else await db("booth_storage_tests?scope=eq."+input.scope,null,"DELETE");
      return reply({saved:true});
    }
    if(input.action==="list" && Array.isArray(input.names)) {
      const labels=new Map(rows.map(r=>[r.event,r.label]));
      const changes=input.names.filter(n=>labels.has(n.scope) && n.label!==labels.get(n.scope)
        && typeof n.label==="string" && n.label.trim() && n.label.length<=120).map(({scope,label})=>({scope,label}));
      if(changes.length) {
        await db("booth_storage_names?on_conflict=scope",changes);
        for(const n of changes) for(const s of rows) if(s.event===n.scope) s.label=n.label;
      }
    }
    const fingerprint=await hash([2,inventory]);
    if(input.action==="list") {
      const [cache]=await db("booth_storage_cache?id=eq.1&fingerprint=eq."+fingerprint);
      if(cache && Date.now()-Date.parse(cache.sampled)<300000 &&
        (!cache.report.nextExpiry || cache.report.nextExpiry>Date.now())) return reply(cache.report);
    }
    const [images,raw]=await Promise.all([scan(cloud,"image"),scan(cloud,"raw")]);
    const {events,unmatched}=await summarize(rows,images.concat(raw));
    if(remove) {
      const e=events.find(e=>e.scope===input.scope);
      if(!e || input.revision!==e.revision || input.confirm!=="DELETE "+e.scope.slice(0,8))
        return reply({error:"Gallery changed. Refresh and confirm again."},409);
      if(e.latest>Date.now()-300000) return reply({error:"Wait five minutes after the last upload."},409);
      const ids=inventory.filter(r=>r.event===e.scope).map(r=>r.id).sort();
      if(await db("rpc/booth_storage_retire",{p_event:e.scope,p_ids:ids})!==true)
        return reply({error:"Session list changed. Refresh first."},409);
      try { await removeFiles(e.files,cloud); }
      catch {return reply({error:"Links expired. Some files may remain. Refresh and retry cleanup."},502);}
      if(e.test) await db("booth_storage_tests?scope=eq."+e.scope,null,"DELETE");
      return reply({removed:e.files.length});
    }
    const breakdown=await accountBreakdown(cloud,images.concat(raw),events).catch(()=>null);
    const u=await cloud("usage").catch(()=>null);
    const usage=u?{plan:u.plan,storage:u.storage?.usage,bandwidth:u.bandwidth?.usage,
      transformations:u.transformations?.usage,credits:u.credits?.usage,limit:u.credits?.limit,
      resources:u.resources,last:u.last_updated}:null;
    const nextExpiry=rows.reduce((v,r)=>{const t=Date.parse(r.expires);return t>Date.now()&&(!v||t<v)?t:v},0);
    const report={archivedDuplicates:duplicates.length,breakdown,events:events.map(({files,...rest})=>rest),usage,unmatched,nextExpiry,sampled:new Date().toISOString()};
    await db("booth_storage_cache?on_conflict=id",{id:1,sampled:report.sampled,fingerprint,report});
    return reply(report);
  } catch(e) {
    console.warn("booth-storage",stage,/^\d{3}$/.test(e.message)?e.message:"failed");
    return reply({error:"Could not read "+stage+". Refresh and try again."},502);
  }
 };
}
