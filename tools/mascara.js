/* Máscara v2: plegar/desplegar "Configurar vista" (recuerda la elección). */
(()=>{const c=document.querySelector('.cfg'),h=c&&c.querySelector('.cfgh');if(!h)return;
 try{const v=localStorage.getItem('tbl-cfg');if(v==='0'||(v===null&&innerWidth<700))c.classList.add('cerrado')}catch(e){}
 h.addEventListener('click',e=>{if(e.target.closest('button'))return;c.classList.toggle('cerrado');try{localStorage.setItem('tbl-cfg',c.classList.contains('cerrado')?'0':'1')}catch(_){}})})();
