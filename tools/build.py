#!/usr/bin/env python3
"""Genera index.html = HTML original del artefacto + capa de datos (semilla JSON, guardado local)."""
import json, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
orig = (root/'original/Tablero_del_equipo.html').read_text(encoding='utf-8')
data = json.loads((root/'data/tablero_equipo_2026-12-01.json').read_text(encoding='utf-8'))
EXCLUIR = {'mx4wb141pq0fe'}  # nota de prueba creada el 1-dic-2026 (texto sin sentido)
notes = {k:v for k,v in data['notes'].items() if k not in EXCLUIR}
acts = {k:v for k,v in data['acts'].items() if v.get('noteId') not in EXCLUIR}
seed = {'corte': data['corte'], 'config': data['config']['equipo'], 'notes': notes, 'acts': acts}
shim = r"""<script>
/* Capa de datos para la copia publicada: reemplaza claude.use('db') por la semilla JSON
   (corte indicado en "corte") y guarda los cambios solo en este navegador (localStorage). */
(()=>{
const SEED=JSON.parse(document.getElementById('seed').textContent);
const KEY='tbl-datos-v1';
let S;
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s&&s.corte===SEED.corte)S=s}catch(e){}
if(!S)S={corte:SEED.corte,notes:SEED.notes,acts:SEED.acts,config:{equipo:SEED.config}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const subs=[];
const parse=p=>{const[c,...r]=p.split('/');return[c,r.join('/')]};
const colData=c=>c==='config'?null:S[c];
const docData=(c,id)=>c==='config'?(id==='equipo'?S.config.equipo:undefined):(S[c]||{})[id];
const notify=()=>subs.forEach(f=>f());
const mkDoc=(c,id)=>{const d=docData(c,id);return{exists:d!==undefined,id,data:()=>({...d}),metadata:{fromCache:false}}};
const db={
 collection:c=>({onSnapshot:(ok)=>{const f=()=>ok({docs:Object.entries(S[c]||{}).map(([id,d])=>({id,data:()=>({...d})})),metadata:{fromCache:false}});subs.push(f);setTimeout(f,0);return()=>{}}}),
 doc:p=>{const[c,id]=parse(p);return{
  onSnapshot:(ok)=>{const f=()=>ok(mkDoc(c,id));subs.push(f);setTimeout(f,0);return()=>{}},
  set:async d=>{if(c==='config')S.config.equipo=d;else(S[c]=S[c]||{})[id]=d;save();notify()},
  update:async d=>{if(c==='config')S.config.equipo={...S.config.equipo,...d};else{const o=(S[c]||{})[id];if(!o){const e=new Error('not found');e.code='not_found';throw e}S[c][id]={...o,...d}}save();notify()},
  delete:async()=>{if(c!=='config'&&S[c])delete S[c][id];save();notify()}}}
};
window.claude={use:async n=>n==='db'?db:n==='user'?{can:async()=>true}:null};
const a=document.createElement('div');a.className='ro';a.style.display='block';
a.textContent='Copia pública con los datos al corte del '+new Date(SEED.corte).toLocaleDateString('es-PE',{day:'numeric',month:'long',year:'numeric',timeZone:'America/Lima'})+'. Los cambios que hagas se guardan solo en este navegador.';
document.getElementById('ro').after(a);
})();
</script>
"""
seed_tag = '<script type="application/json" id="seed">' + json.dumps(seed, ensure_ascii=False).replace('</','<\\/') + '</script>\n'
marker = '<script>\n{\nconst $=s=>'
assert orig.count(marker)==1, 'marcador no encontrado'
out = orig.replace(marker, seed_tag + shim + marker)
(root/'index.html').write_text(out, encoding='utf-8')
print('notas',len(notes),'actividades',len(acts),'bytes',len(out.encode()))
