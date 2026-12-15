(function (root, build) {
  'use strict';
  const api = build();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SchoolCloud = api.create(root);
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // v1 contains no identity, free text, credentials, or score transaction.
  // The authenticated session supplies identity and the separate award ledger
  // supplies the points. Keep these keys compatible with adventure-save.js.
  const pacKey = 'insurgentes-pacman-record-v1', theaterKey = 'insurgentes-theater-record-v1';
  const intervals = {position:90000, records:30000, progress:4000, retry:12000};
  const cap = (value,max=100000000) => Number.isFinite(value) ? Math.min(max, Math.max(0, Math.floor(value))) : 0;
  function parse(value) { try { return JSON.parse(value) || {}; } catch { return {}; } }
  function pack(p, records) {
    const a = parse(records[pacKey]), b = parse(records[theaterKey]);
    const q = p.quiz;
    const challenges = {};
    for (const key of Object.keys(p.challenges).sort()) {
      const item = p.challenges[key];
      challenges[key] = [!!item.won,cap(item.best,10000),cap(item.wins,1000000)];
    }
    return {v:1,scene:p.scene,x:Math.round(p.position.x),y:Math.round(p.position.y),facing:p.position.facing,
      started:!!p.started,completed:{fountain:!!p.completed.fountain,classroom:!!p.completed.classroom,field:!!p.completed.field},
      won:!!p.won,goals:cap(p.goals),day:p.day,cleanup:!!p.unlocks.cleanup,
      quiz:q?{station:q.station,index:q.index,correct:!!q.correct,awarded:!!q.awarded}:null,challenges,
      pac:[cap(a.highScore),a.maxAddend===49?49:9],
      theater:[cap(b.easy),cap(b.hard),b.mode==='hard'?'hard':'easy',Math.max(-250,Math.min(250,Math.round(Number(b.offsetMs)||0)))]};
  }

  function unpack(data,points){
    const challenges={};
    for(const [k,[won,best,wins]] of Object.entries(data.challenges))challenges[k]={won,best,wins};
    return {progress:{format:'los-insurgentes-aventura',version:1,playerId:'room-student',
      position:{x:data.x,y:data.y,facing:data.facing},scene:data.scene,started:data.started,
      completed:{...data.completed},won:data.won,goals:data.goals,points:cap(points),day:data.day,
      unlocks:{cleanup:data.cleanup},quiz:data.quiz?{...data.quiz}:null,challenges},
      records:{[pacKey]:JSON.stringify({highScore:data.pac[0],maxAddend:data.pac[1]}),
        [theaterKey]:JSON.stringify({easy:data.theater[0],hard:data.theater[1],mode:data.theater[2],offsetMs:data.theater[3]})}};
  }

  // A first migration or two independently played copies may have different
  // achievements. Keep the newer place and question. Never add wins together.
  function merge(remote,local){
    const d=JSON.parse(JSON.stringify(remote));
    for(const k of ['started','won','cleanup'])d[k] ||= local[k];
    for(const k of Object.keys(d.completed))d.completed[k] ||= local.completed[k];
    for(const [key,[won,best,wins]] of Object.entries(local.challenges)){
      const old=d.challenges[key]||[false,0,0];
      d.challenges[key]=[old[0]||won,Math.max(old[1],best),Math.max(old[2],wins)];
    }
    d.goals=Math.max(d.goals,local.goals);
    d.pac[0]=Math.max(d.pac[0],local.pac[0]);
    for(const i of [0,1])d.theater[i]=Math.max(d.theater[i],local.theater[i]);
    return d;
  }

  function create(root, now=()=>Date.now()){
    let active=null;
    const el=id=>root.document?.getElementById(id);
    function status(text,state) {
      const label=el('cloud-status'), button=el('cloud-save-now');
      if(label && (label.textContent!==text || label.dataset.state!==state)){
        label.textContent=text; label.dataset.state=state;
      }
      if(button)button.disabled=!active || state==='busy' || state==='ok' || state==='locked';
    }
    function meta(s,dirty){
      if(!s.metaKey)return; // Shared teacher turn, no local copy to track.
      const value=JSON.stringify({rev:s.rev,dirty});
      if(value===s.lastMeta)return;
      try {root.localStorage.setItem(s.metaKey,value);s.lastMeta=value;}catch{/* Private browsing. */}
    }
    function begin(key,cloud,points,temporary=false){
      active=null;
      if(!cloud || !Number.isSafeInteger(cloud.rev) || !Number.isSafeInteger(cloud.seq) ||
          cloud.rev<0 || cloud.seq<0 || (cloud.data && cloud.data.v!==1)){
        status('Nube no disponible. Conserva una copia de tu partida.','locked');return;
      }
      const metaKey=temporary?null:'insurgentes-profile:'+key+':cloud-v1';
      let previous={};
      if(metaKey)try {previous=parse(root.localStorage.getItem(metaKey));}catch{/* Optional. */}
      active={key,metaKey,previous,rev:cloud.rev,seq:cloud.seq,remote:cloud.data,points,
        current:null,records:{},confirmed:'',latest:'',packet:null,ackSeq:cloud.seq,
        due:Infinity,retryAt:0,blocked:false};
      status('Preparando tu partida…','busy');
    }
    function owner(key){return active && active.key===key && !active.blocked ? active : null;}
    function hydrate(key,local,records,validate){
      const s=owner(key);
      if(!s)return null;
      try {
        const localData=local && pack(local,records);
        let chosen=localData;
        if(s.remote){
          const cloud=unpack(s.remote,s.points);
          const remoteData=pack(validate(cloud.progress),cloud.records);
          s.confirmed=JSON.stringify(remoteData);
          chosen=remoteData;
          if(localData && s.previous.dirty && s.previous.rev===s.rev)chosen=localData;
          else if(localData && (s.previous.dirty || s.previous.rev===undefined))chosen=merge(remoteData,localData);
        }
        if(!chosen){
          s.records={...records};
          status('Tu primera partida se guardará al empezar.','ok');return null;
        }
        // Preserve locally completed boards when a previous room version returns an older save.
        if(localData && chosen!==localData){
          for (const id of ['memoangel','memoemilio']) {
            const m=localData.challenges[id];
            if(!m)continue;
            const old=chosen.challenges[id]||[false,0,0];
            chosen.challenges[id]=[old[0]||m[0],Math.max(old[1],m[1]),Math.max(old[2],m[2])];
          }
        }
        const result=unpack(chosen,s.points);
        result.progress=validate(result.progress);
        if(local && chosen===localData)result.progress=local;
        s.records=result.records;
        stage(key,result.progress);
        return result;
      } catch {
        s.blocked=true;
        status('No se pudo leer la copia en la nube. Se conserva sin cambios.','locked');
        return null;
      }
    }

    function stage(key,progress,kind){
      const s=owner(key);
      if(!s)return;
      s.progress=progress;
      if(!progress.started && !s.confirmed)return;
      const data=pack(progress,s.records);
      if(root.SchoolSala && !root.SchoolSala.league?.()){
        delete data.challenges.memoangel;
        delete data.challenges.memoemilio;
      }
      const fingerprint=JSON.stringify(data);
      if(fingerprint===s.latest)return;
      const prev=s.current;
      s.current=data;s.latest=fingerprint;
      const urgent=!prev || prev.scene!==data.scene || prev.day!==data.day || prev.won!==data.won ||
        prev.cleanup!==data.cleanup || prev.goals!==data.goals || prev.started!==data.started ||
        JSON.stringify(prev.completed)!==JSON.stringify(data.completed) ||
        JSON.stringify(prev.challenges)!==JSON.stringify(data.challenges) ||
        JSON.stringify(prev.quiz)!==JSON.stringify(data.quiz);
      if(fingerprint===s.confirmed && !s.packet){
        s.due=Infinity;meta(s,false);status('Partida guardada en la nube.','ok');return;
      }
      meta(s,true);
      const delay=urgent?intervals.progress:kind==='record'?intervals.records:intervals.position;
      // Deadline is measured from the first change, never pushed back by walking.
      s.due=Math.min(s.due, now()+delay);
      status('Hay cambios por guardar en la nube.','pending');
    }
    function record(key,name,value){
      const s=owner(key);
      if(!s || (name!==pacKey && name!==theaterKey) || s.records[name]===value)return;
      s.records[name]=value;
      if(s.progress)stage(key,s.progress,'record');
    }
    function packet(force=false,position=null){
      const s=active;
      if(!s || s.blocked || !s.current)return null;
      if(position && s.progress && position.room===s.progress.scene && Number.isFinite(position.x) && Number.isFinite(position.y)){
        stage(s.key,{...s.progress,position:{x:position.x,y:position.y,facing:position.dir}});
      }
      if(!s.packet && s.confirmed===s.latest)return null;
      if(!force && (now()<s.retryAt || now()<s.due))return null;
      if(s.packet?.data!==s.current){
        s.packet={seq:++s.seq,data:s.current};
      }
      s.retryAt=now()+intervals.retry;
      s.due=Infinity;
      status('Guardando en la nube…','busy');
      return s.packet;
    }
    function acknowledge(sent,reply){
      const s=active;
      if(!s || !sent || s.packet!==sent || sent.seq<=s.ackSeq)return;
      if(reply?.error==='stale' && Number.isSafeInteger(reply.seq)){
        s.seq=Math.max(s.seq,reply.seq);s.packet=null;s.retryAt=0;s.due=now();
        status('Actualizando la copia de tu partida…','pending');return;
      }
      if(reply?.error==='invalid'){
        s.blocked=true;status('Esta partida no es compatible con la nube. Guarda una copia.','locked');return;
      }
      if(reply?.seq!==sent.seq || !Number.isSafeInteger(reply.rev) || reply.rev<s.rev){
        s.due=now();s.retryAt=now()+intervals.retry;
        status('Sin confirmar. Volveremos a intentarlo al recuperar la conexión.','pending');return;
      }
      s.ackSeq=sent.seq;s.rev=reply.rev;s.confirmed=JSON.stringify(sent.data);
      s.packet=null;s.retryAt=0;
      const dirty=s.latest!==s.confirmed;
      meta(s,dirty);
      if(dirty){
        s.due=Math.min(s.due,now()+intervals.position);
        status('Hay cambios por guardar en la nube.','pending');
      }else{
        s.due=Infinity;status('Partida guardada en la nube.','ok');
      }
    }
    function end(){active=null;status('Entra con tu ID para recuperar tu partida.','locked');}
    return {begin,hydrate,stage,record,packet,acknowledge,end};
  }
  return {create,pack,unpack,merge,intervals};
});
