// One opt-in shortcut per game and server in this browser. Never store a session,
// student name, or plaintext ID. A person with access to the browser can still
// use this shortcut, so it is disabled by default on the sign-in form.
(function (root, build) {
  'use strict';
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SchoolRemember = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const valid = id => typeof id === 'string' && /^(?:ID[0-9A-F]{8}|IX[0-9A-F]{24}|[A-CE-HJ-NP-Z][A-HJ-NP-Z]{4})$/.test(id);
  async function seal(crypto, scope, input) {
    const id = input.trim().toUpperCase();
    if (!valid(id)) throw Error('ID no compatible');
    const key = await crypto.subtle.generateKey({name:'AES-GCM',length:256}, false, ['encrypt','decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({
      name:'AES-GCM',iv,additionalData:new TextEncoder().encode(scope)
    },key,new TextEncoder().encode(id));
    return {key,iv,data};
  }
  async function unseal(crypto, scope, item) {
    if (!item || item.key?.extractable !== false) throw Error('Falta el acceso guardado');
    const data = await crypto.subtle.decrypt({
      name:'AES-GCM',iv:item.iv,additionalData:new TextEncoder().encode(scope)
    },item.key,item.data);
    const id = new TextDecoder().decode(data);
    if (!valid(id)) throw Error('No se pudo leer el acceso');
    return id;
  }
  function database(indexedDB,scope) {
    const name='access';
    return (mode,run)=>new Promise((resolve,reject)=>{
      const request=indexedDB.open('insurgentes-device-v1',1);
      let failed=false;
      const fail=()=>{failed=true;reject(Error('No se puede usar el almacenamiento del dispositivo'));};
      request.onblocked=request.onerror=fail;
      request.onupgradeneeded=()=>request.result.createObjectStore(name);
      request.onsuccess=()=>{
        const db=request.result;
        if(failed){db.close();return;}
        try {
          const tx=db.transaction(name,mode);
          const result=run(tx.objectStore(name),scope);
          tx.oncomplete=()=>resolve(result.result);
          tx.onabort=tx.onerror=fail;
        } catch {fail();}
        finally {db.close();}
      };
    });
  }

  function mount({endpoint,use,change}) {
    const start=document.getElementById('start-button'), options=document.getElementById('saved-id-options');
    const other=document.getElementById('change-id'),forget=document.getElementById('forget-id');
    const choice=document.getElementById('remember-choice'),note=document.getElementById('remember-note');
    const status=document.getElementById('remember-status');
    if(!start||!options||!choice||!endpoint)return null;
    const scope=new URL('.',location.href).pathname+'|'+new URL(endpoint,location.href).href;
    let store, saved=false, busy=false, revision=0;
    const sameLabel='USAR EL MISMO ID';
    function render() {
      options.hidden=!saved;
      other.disabled=forget.disabled=busy;
      if(start.disabled || start.textContent==='Intentar de nuevo')return;
      if(saved && start.textContent!==sameLabel)start.textContent=sameLabel;
      if(!saved && start.textContent===sameLabel)start.textContent='ENTRAR CON MI ID';
    }
    function unavailable() {
      choice.hidden=true;
      note.hidden=false;
      note.textContent='En este navegador tendrás que escribir tu ID cada vez.';
    }
    try {
      if(!window.crypto?.subtle || !window.indexedDB)throw Error();
      store=database(window.indexedDB,scope);
    } catch {unavailable();return null;}
    // The game updates its start label after loading assets and on logout.
    new MutationObserver(render).observe(start,{childList:true,attributes:true,attributeFilter:['disabled']});
    async function refresh() {
      if(busy)return;
      const ticket=++revision;
      try {
        const count=await store('readonly',(s,k)=>s.count(k));
        if(ticket!==revision)return;
        choice.hidden=false;
        note.hidden=true;
        saved=count>0;
        render();
      }catch{
        if(ticket===revision){saved=false;render();unavailable();}
      }
    }
    async function commit(id,remember) {
      ++revision;
      status.textContent='';
      try {
        if(remember) {
          const item=await seal(window.crypto,scope,id);
          await store('readwrite',(s,k)=>s.put(item,k));
        } else {
          await store('readwrite',(s,k)=>s.delete(k));
        }
        saved=remember;
        render();
        return true;
      }catch{
        status.textContent=remember?'No se pudo recordar tu ID en este navegador.':'No se pudo quitar el acceso. Intenta de nuevo.';
        return false;
      }finally{++revision;}
    }
    other.addEventListener('click',()=>{
      if(busy)return;
      status.textContent='';
      change();
    });
    forget.addEventListener('click',async()=>{
      if(busy)return;
      busy=true;render();
      const ok=await commit(null,false);
      busy=false;render();
      if(ok)status.textContent='ID olvidado. Tu partida sigue guardada.';
      start.focus({preventScroll:true});
    });
    start.addEventListener('click',async event=>{
      if(!saved || start.textContent!==sameLabel)return;
      event.stopImmediatePropagation();
      if(busy)return;
      busy=true;render();
      status.textContent='Comprobando tu ID…';
      try {
        const item=await store('readonly',(s,k)=>s.get(k));
        const id=await unseal(window.crypto,scope,item);
        await use(id);
      } catch {
        change('Escribe tu ID para volver a entrar.');
      } finally {
        if(status.textContent==='Comprobando tu ID…')status.textContent='';
        busy=false;render();
        void refresh();
      }
    },true);
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
    window.addEventListener('pageshow',e=>{if(e.persisted)void refresh();});
    void refresh();
    return {
      refresh,
      async accept(id,remember){
        // Only student IDs may replace the saved shortcut on a shared device.
        if(typeof id==='string' && !valid(id.trim().toUpperCase()))return false;
        if(!saved && !remember){status.textContent='';return true;}
        return commit(id,remember);
      }
    };
  }
  return {mount,seal,unseal};
});
