/* Capa de datos del tablero: reemplaza claude.use('db'|'user'|'assets').
   - Con config/supabase.json completo: Supabase (tiempo real compartido + evidencias en Storage).
   - Sin configuración: modo local (semilla JSON + localStorage del navegador). */
(()=>{
const CFG=JSON.parse(document.getElementById('sbcfg').textContent||'{}');
const SEED=JSON.parse(document.getElementById('seed').textContent);
const T={notes:'tablero_notes',acts:'tablero_acts',config:'tablero_config'};
const BUCKET='tablero-evidencias';
const parse=p=>{const[c,...r]=p.split('/');return[c,r.join('/')]};
const mkSnap=(c,m)=>({docs:[...m].map(([id,d])=>({id,data:()=>({...d})})),metadata:{fromCache:false}});
const mkDoc=(id,d)=>({exists:d!==undefined,id,data:()=>({...d}),metadata:{fromCache:false}});

if(CFG.url&&CFG.anonKey&&window.supabase){
 const sb=window.supabase.createClient(CFG.url,CFG.anonKey,{db:{schema:'public'}});
 const cache={notes:new Map(),acts:new Map(),config:new Map()};
 const subs={notes:[],acts:[],config:[]};
 const emit=c=>subs[c].forEach(f=>f());
 let ready=false,failed=null;const waiters=[];
 const load=async c=>{const{data,error}=await sb.from(T[c]).select('id,data');if(error)throw error;cache[c]=new Map(data.map(r=>[r.id,r.data]))};
 const rows=(c,obj)=>Object.entries(obj).map(([id,data])=>({id,data,updated_at:new Date().toISOString()}));
 const upsertAll=async(c,obj)=>{const r=rows(c,obj);for(let i=0;i<r.length;i+=100){const{error}=await sb.from(T[c]).upsert(r.slice(i,i+100));if(error)throw error}};
 const init=(async()=>{
  try{
   await Promise.all(['notes','acts','config'].map(load));
   if(!cache.config.has('equipo')&&!cache.notes.size&&!cache.acts.size){ /* primera vez: cargar la semilla */
    await upsertAll('notes',SEED.notes);await upsertAll('acts',SEED.acts);await upsertAll('config',{equipo:SEED.config});
    await Promise.all(['notes','acts','config'].map(load));
   }
   const apply=c=>p=>{if(p.eventType==='DELETE')cache[c].delete(p.old.id);else cache[c].set(p.new.id,p.new.data);emit(c)};
   let ch=sb.channel('tablero');
   for(const c of ['notes','acts','config'])ch=ch.on('postgres_changes',{event:'*',schema:'public',table:T[c]},apply(c));
   ch.subscribe(s=>{if(s==='SUBSCRIBED')Promise.all(['notes','acts','config'].map(c=>load(c).then(()=>emit(c)))).catch(()=>{})});
   ready=true;
  }catch(e){failed=e}
  waiters.splice(0).forEach(f=>f());
 })();
 const onReady=(c,ok,err,fire)=>{subs[c].push(fire);init.then(()=>{if(failed){err&&err({code:'unavailable',message:String(failed.message||failed)});return}fire()});return()=>{}};
 const db={
  collection:c=>({onSnapshot:(ok,err)=>onReady(c,ok,err,()=>ok(mkSnap(c,cache[c])))}),
  doc:p=>{const[c,id]=parse(p);return{
   onSnapshot:(ok,err)=>onReady(c,ok,err,()=>ok(mkDoc(id,cache[c].get(id)))),
   set:async d=>{const{error}=await sb.from(T[c]).upsert({id,data:d,updated_at:new Date().toISOString()});if(error)throw error;cache[c].set(id,d)},
   update:async d=>{const cur=cache[c].get(id);if(!cur){const e=new Error('not found');e.code='not_found';throw e}const nv={...cur,...d};const{error}=await sb.from(T[c]).upsert({id,data:nv,updated_at:new Date().toISOString()});if(error)throw error;cache[c].set(id,nv)},
   delete:async()=>{const{error}=await sb.from(T[c]).delete().eq('id',id);if(error)throw error;cache[c].delete(id)}}}
 };
 const assets={upload:async f=>{const safe=f.name.normalize('NFD').replace(/[^\w.\-]+/g,'_');const path=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7)+'-'+safe;
  const{error}=await sb.storage.from(BUCKET).upload(path,f,{contentType:f.type||'application/octet-stream'});if(error)throw error;return{id:path}}};
 window.__blobUrl=id=>sb.storage.from(BUCKET).getPublicUrl(id).data.publicUrl;
 const downloads={save:async({filename,data})=>{const b=new Blob([data]);const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};
window.claude={use:async n=>n==='db'?db:n==='user'?{can:async()=>true}:n==='assets'?assets:n==='downloads'?downloads:null};
}else{
 /* Modo local (sin Supabase configurado) */
 const KEY='tbl-datos-v1';let S;
 try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.corte===SEED.corte)S=s}catch(e){}
 if(!S)S={corte:SEED.corte,notes:SEED.notes,acts:SEED.acts,config:{equipo:SEED.config}};
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
 const subs=[];const notify=()=>subs.forEach(f=>f());
 const docData=(c,id)=>c==='config'?(id==='equipo'?S.config.equipo:undefined):(S[c]||{})[id];
 const db={
  collection:c=>({onSnapshot:ok=>{const f=()=>ok(mkSnap(c,new Map(Object.entries(S[c]||{}))));subs.push(f);setTimeout(f,0);return()=>{}}}),
  doc:p=>{const[c,id]=parse(p);return{
   onSnapshot:ok=>{const f=()=>ok(mkDoc(id,docData(c,id)));subs.push(f);setTimeout(f,0);return()=>{}},
   set:async d=>{if(c==='config')S.config.equipo=d;else(S[c]=S[c]||{})[id]=d;save();notify()},
   update:async d=>{if(c==='config')S.config.equipo={...S.config.equipo,...d};else{const o=(S[c]||{})[id];if(!o){const e=new Error('not found');e.code='not_found';throw e}S[c][id]={...o,...d}}save();notify()},
   delete:async()=>{if(c!=='config'&&S[c])delete S[c][id];save();notify()}}}
 };
 const downloads={save:async({filename,data})=>{const b=new Blob([data]);const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};
window.claude={use:async n=>n==='db'?db:n==='user'?{can:async()=>true}:n==='downloads'?downloads:null};
}
})();
