import {handler, summarize, removeFiles} from "../supabase/functions/booth-storage/handler.mjs";
import assert from "node:assert/strict";
const scope="a".repeat(64),id="1".repeat(24);
const rows=[{id,event:scope,expires:"2025-07-01",assets:{"sheet.jpg":true,"letter.json":true}},
 {id:"2".repeat(24),event:"b".repeat(64),expires:"2030-07-01",assets:{"sheet.jpg":true}}];
const files=rows.flatMap(r=>Object.keys(r.assets).map(name=>({key:"treasure-booths/events/"+r.id+"/"+name.replace(".jpg",""),created:"2025-06-01",bytes:200,type:name.endsWith("json")?"raw":"image"})));
const result=await summarize(rows,files);
const e=result.events[0];
assert.equal(e.bytes,400);assert.equal(e.expired,1);assert.equal(e.letters,1);
let retired=false,deleted=[],admin=true;
const fn=handler(k=>k==="SUPABASE_URL"?"https://db.local":"test",async(url,options)=>{
 const ok=Response.json.bind(Response);
 if(url.endsWith("/auth/v1/user"))return ok({id:"admin"});
 if(url.endsWith("is_admin"))return ok(admin);
 if(url.endsWith("inventory"))return ok(rows);
 if(url.endsWith("retire")){
  assert.deepEqual(JSON.parse(options.body),{p_event:scope,p_ids:[id]});
  retired=true;return ok(true);
 }
 if(options.method==="DELETE"){
   assert.ok(retired);
   const part=options.body.getAll("public_ids[]");
   deleted.push(...part);return ok({deleted:Object.fromEntries(part.map(k=>[k,"deleted"]))});
 }
 if(url.includes("/resources/"))return ok({resources:files.filter(f=>url.includes("/"+f.type+"/")).map(f=>({resource_type:f.type,type:"authenticated",public_id:f.key,bytes:f.bytes,created_at:f.created}))});
 throw Error("Unexpected request");
});
const invoke=(input,auth=true)=>fn(new Request("https://example.invalid",{method:"POST",headers:auth?{authorization:"Bearer demo"}:{},body:JSON.stringify(input)}));
const body={action:"delete",scope,revision:e.revision,confirm:"DELETE aaaaaaaa"};
assert.equal((await invoke(body,false)).status,401);
admin=false;assert.equal((await invoke(body)).status,403);admin=true;
assert.equal((await invoke({...body,confirm:""})).status,409);
assert.equal((await invoke({...body,revision:"old"})).status,409);
assert.equal(retired,false);
assert.equal((await invoke(body)).status,200);
assert.deepEqual(deleted.sort(),files.slice(0,2).map(f=>f.key).sort());
await assert.rejects(()=>removeFiles(files,async()=>({deleted:{}})));
console.log("PASS authorization, gallery totals, stale confirmation, exact image + letter deletion and partial failure");
