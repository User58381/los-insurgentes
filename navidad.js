/* Misión Navideña · Los Insurgentes. Respaldo local y sincronía por perfil. */
(function(root, build) {
  'use strict';
  const api=build();
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  root.SchoolNavidad=api.create();
})(globalThis, function(){
  'use strict';
  const ALL=4095, suffix=':navidad-2026';
  const count=mask=>{let n=0;for(let i=0;i<12;i++)n+=(mask>>i)&1;return n;};
  // Match the painted pine in patio-detalles.js. Its left side and the
  // pavement at its base are both walkable. The theater stays independent.
  // The first 50 rows in that layer are transparency over the tree's star.
  const tree={x:191,y:875,top:772,width:56};
  function nearTree(p){
    return !!p&&Math.hypot(p.x-tree.x,p.y-Math.max(816,Math.min(tree.y,p.y)))<=61;
  }
  function normalize(v={}){
    v=v||{};
    const stars=Number.isInteger(v.stars)&&v.stars>=0&&v.stars<=ALL?v.stars:0;
    return {stars,offered:v.offered===true,watched:v.watched===true,cupFilmSeen:v.cupFilmSeen===true,
      filmStarted:v.filmStarted===true||v.watched===true,guide:v.guide!==false,
      gold:stars===ALL&&v.gold!==false,cc:v.cc!==false,
      pendingRev:stars===ALL&&Number.isSafeInteger(v.pendingRev)&&v.pendingRev>=0?v.pendingRev:null,
      volume:Number.isFinite(v.volume)?Math.min(1,Math.max(0,v.volume)):1,
      quality:['480','720','1080'].includes(v.quality)?v.quality:'auto'};
  }
  function openRecord(storage,profileKey){
    if(typeof profileKey!=='string'||!/^[a-f0-9]{64}$/i.test(profileKey))return null;
    const key='insurgentes-profile:'+profileKey+suffix;
    let ok=true;
    function read(){
      try{return normalize(JSON.parse(storage.getItem(key)||'{}'));}
      catch{ok=false;return normalize();}
    }
    const data=read();
    function set(patch={}){
      // Never erase a star or viewing history when another tab saved first.
      const old=read(),base=ok?old:data;
      // Merge first. Normalizing a partial patch on its own could switch off
      // a complete outfit when a tab with fewer stars wrote last.
      const stars=old.stars|data.stars|normalize(patch).stars;
      const outfit=old.stars===ALL&&ok?old:data;
      const next=normalize({...base,gold:outfit.gold,pendingRev:outfit.pendingRev,...patch,stars});
      if(stars===ALL&&data.stars!==ALL&&old.stars!==ALL&&typeof patch.gold!=='boolean')next.gold=true;
      for(const k of ['offered','filmStarted','watched','cupFilmSeen'])next[k]=!!(next[k]||old[k]||data[k]);
      Object.assign(data,next);
      try{storage.setItem(key,JSON.stringify(data));ok=true;}catch{ok=false;}
      return ok;
    }
    function claimPremiere(){
      if(data.filmStarted||read().filmStarted)return false;
      // A skip counts as a choice. Only the natural end sets watched.
      set({offered:true,filmStarted:true});
      return true;
    }
    return {key,data,set,claimPremiere,persistent:()=>ok};
  }
  function validCloud(v){
    return !!v&&Number.isInteger(v.stars)&&v.stars>=0&&v.stars<=ALL&&
      typeof v.gold==='boolean'&&(!v.gold||v.stars===ALL)&&
      Number.isSafeInteger(v.rev)&&v.rev>=0&&Number.isSafeInteger(v.seq)&&v.seq>=0&&v.seq<=2147483647;
  }
  // Stars are a grow-only set. The outfit is an independent preference.
  // Replaying a cached partial map must never undo a newer choice on another phone.
  function openCloud(record,remote){
    if(!record||!validCloud(remote))return null;
    const d=record.data;
    let seq=remote.seq;
    const stars=d.stars|remote.stars;
    const retry=d.stars===ALL && d.pendingRev===remote.rev;
    const legacy=d.stars===ALL && !d.gold && d.pendingRev===null && remote.rev===0;
    const savedGold=remote.stars===ALL?remote.gold:stars===ALL;
    const pending=(retry||legacy)&&d.gold!==savedGold;
    if(pending)seq++;
    if(stars)record.set({stars,gold:pending?d.gold:savedGold,pendingRev:pending?remote.rev:null});
    function choose(gold){
      if(d.stars!==ALL||typeof gold!=='boolean')return;
      seq++;
      record.set({gold,pendingRev:remote.rev});
    }
    function packet(){
      if(d.stars===ALL&&seq>remote.seq)return {stars:ALL,gold:d.gold,seq};
      return (d.stars&~remote.stars)?{stars:d.stars}:null;
    }
    function accept(reply,sent){
      if(!validCloud(reply)||(reply.stars&sent.stars)!==sent.stars||
          (reply.stars&remote.stars)!==remote.stars||reply.rev<remote.rev||
          reply.seq<remote.seq||reply.seq<(sent.seq||0))return false;
      remote=reply;
      seq=Math.max(seq,reply.seq);
      // An older receipt can arrive after the twelfth star or a second tap.
      if(reply.stars===ALL){
        const newer=seq>reply.seq;
        record.set({stars:ALL,gold:newer?d.gold:reply.gold,pendingRev:newer?reply.rev:null});
      }else if(reply.stars&~d.stars)record.set({stars:reply.stars});
      return true;
    }
    return {packet,accept,choose};
  }
  function arrival(profile,record,restored=false){
    if(!['3A','6B'].includes(profile?.group)||!record)return '';
    if(profile.role && !['student','teacher'].includes(profile.role))return '';
    // Un corto nuevo por perfil. La película larga sigue disponible desde la invitación.
    if(typeof profile.cupFilmSeen==='boolean'){
      if(restored)return '';
      return record.cupFilmSeen||profile.cupFilmSeen?'menu':'trailer';
    }
    // A technical session restore is not another sign-in.
    if(restored&&record.filmStarted)return '';
    // Temporary teacher previews don't write a permanent record on the cabinet.
    return record.filmStarted||profile.temporary?'menu':'movie';
  }
  function create(){
    let hooks,record,grade=3,preview=false,eligible=false,pending=false,isCabinet=false;
    let dialog,button,pine,page='',body,player,actions,token=0;
    let canWear=false,cloud=null,waiting=false;
    const pendingScripts=new Map();
    const asset=f=>window.SchoolAssets.url('assets/navidad/'+f);
    function script(name,flag){
      if(window[flag])return Promise.resolve();
      if(!pendingScripts.has(name)){
        const p=window.SchoolAssets.load(name).then(()=>{if(!window[flag])throw Error(name);})
          .catch(e=>{pendingScripts.delete(name);throw e;});
        pendingScripts.set(name,p);
      }
      return pendingScripts.get(name);
    }
    let voice=null,override=false,voiceStamp=0,lesson=[],progressRead=false,reading=false;
    function enabled(){return !!(record?.data.guide&&(hooks.sound()||override));}
    function speaker(){
      return `<div class="nv-voice">
        <button data-nv="guide" type="button" title="Activar o silenciar la voz">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h4l5-5v16l-5-5H3ZM16 8q4 4 0 8M19 5q7 7 0 14"/><path class="nv-cancel" d="M2 2l20 20"/></svg>
          <span>Voz</span>
        </button>
        <button data-nv="listen" type="button" title="Escuchar la explicación de nuevo">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11a8 8 0 1 1 2 7M3 4v7h7"/></svg><span>Repetir</span>
        </button>
        <small aria-live="polite"></small>
      </div>`;
    }
    function status(value='off'){
      const talking=value==='playing';
      if(talking!==reading){reading=talking;hooks?.onReading?.(reading);}
      if(!body)return;
      const panel=body.querySelector('.nv-voice');
      if(!panel)return;
      const on=enabled(),guide=panel.querySelector('[data-nv="guide"]');
      guide.setAttribute('aria-pressed',String(on));
      guide.setAttribute('aria-label',on?'Silenciar voz':'Activar voz');
      guide.querySelector('span').textContent=on?'Voz':'Sin voz';
      panel.dataset.state=value;
      const play=panel.querySelector('[data-nv="listen"]');
      const label=value==='blocked'?'Escuchar':'Repetir';
      play.setAttribute('aria-label',label+' la explicación');
      play.querySelector('span').textContent=label;
      panel.querySelector('small').textContent=value==='blocked'?'Toca para reintentar el audio.':'';
    }
    function quiet(){
      voiceStamp++;voice?.stop();status();
    }
    function onSoundChange(on){
      override=false;
      if(!on)quiet();
      else status();
    }
    function readyVoice(){
      return Promise.all([script('navidad-voz.js','VozNavidad'),script('navidad-clips.js','ClipsNavidad')]);
    }
    async function say(keys){
      if(!Array.isArray(keys))keys=[keys];
      const stamp=++voiceStamp;
      voice?.stop();
      if(!keys.length||!eligible||!enabled()||document.hidden)return false;
      try{
        if(!window.VozNavidad||!window.ClipsNavidad){
          status('loading');await readyVoice();
        }
        if(stamp!==voiceStamp||!eligible||!enabled()||document.hidden)return false;
        if(!voice)voice=window.VozNavidad.create({asset,getContext:hooks.voiceContext,notify:status});
        return await voice.play(keys);
      }catch{if(stamp===voiceStamp)status('blocked');return false;}
    }
    function explain(parts,autoplay=true){
      lesson=Array.isArray(parts)?parts:[parts];status();
      if(autoplay)return say(lesson);
      return Promise.resolve(false);
    }
    function toggleVoice(repeat){
      if(enabled()&&!repeat){set({guide:false});override=false;quiet();return;}
      if(!hooks.sound())override=true;
      if(!record.data.guide)set({guide:true});
      status();if(actions?.repeat){actions.repeat();return;}
      void say(lesson);
    }
    function nextIndex(){
      const mask=record?.data.stars||0;
      for(let i=0;i<12;i++)if(!(mask&(1<<i)))return i;
      return -1;
    }
    function progress(){
      const n=count(record.data.stars);
      return n?'s'+n:'pendiente';
    }
    let compass,star,nav,arrow,title,caption,guided=false;
    let lastPoint='',lastAim=0,display='',lastHint='',lastWorld=false;
    function worldInit(){
      compass=document.getElementById('nv-brujula');star=document.getElementById('nv-estrella');
      arrow=compass.querySelector('i');title=compass.querySelector('b');caption=compass.querySelector('small');
      compass.addEventListener('click',visitTree);
      star.addEventListener('click',visitStar);
    }
    function hideWorld(){
      if(compass&&!compass.hidden)compass.hidden=true;
      if(star&&!star.hidden)star.hidden=true;
      if(pine&&!pine.hidden)pine.hidden=true;
    }
    function here(){
      const route=window.RutaNavidad;
      if(!route||!eligible||!record)return null;
      const {actor,game}=hooks.avatar();
      return route.goal(hooks.scene(),actor,nextIndex(),game);
    }
    function guidedIndex(){
      return eligible&&guided&&record?nextIndex():-1;
    }
    function objective(){
      const id=guidedIndex();
      if(id<0)return '';
      const target=here();
      if(!target)return '';
      if(target.kind==='gate')return 'Entra por el portón azul';
      if(target.kind==='exit')return 'Sal al patio para seguir la brújula';
      return '★ '+(id+1)+' de 12 · '+target.title;
    }
    function starTarget(p,regular){
      if(!eligible||!record||!window.RutaNavidad||(regular&&!guided))return null;
      const i=nextIndex();if(i<0)return null;
      const [x,y]=window.RutaNavidad.anchor(i,hooks.avatar().game);
      if(Math.hypot(p.x-x,p.y-y)>40)return null;
      return {id:'estrella',label:'★ '+(i+1)+' · '+window.RutaNavidad.names[i],x,y};
    }
    function visitStar(){
      if(!eligible||!record||!hooks.canVisit()||isOpen())return;
      const current=here(),id=nextIndex();
      if(id<0||current?.kind!=='star')return;
      if(!current.near){follow();return;}
      ensure();dialog.showModal();hooks.changed();hideWorld();
      const begin=()=>challenge(id);
      if(window.RetosNavidad)begin();
      else wait([script('navidad-retos.js','RetosNavidad')],begin);
    }
    function follow(){
      if(!eligible||!record)return;
      const id=nextIndex();
      if(id<0){if(isOpen())prize();else visitTree();return;}
      if(!window.RutaNavidad){
        const ref=token;
        script('navidad-ruta.js','RutaNavidad').then(()=>{if(token===ref&&isOpen())follow();}).catch(()=>{
          if(token===ref&&isOpen()){
            const text=body.querySelector('.nv-list p,.nv-notice p');
            if(text)text.textContent='La brújula no se pudo cargar. Inténtalo de nuevo o toca un reto del mapa.';
          }
        });
        return;
      }
      guided=true;
      if(isOpen())close();
      const current=here();
      lastHint='';
      if(!current)return;
      if(current.kind==='star'&&current.near){visitStar();return;}
      const key=current.kind==='gate'?'entrada':current.kind==='exit'?'salida':'ruta'+(id+1);
      const hint=key==='entrada'?'Entra por el portón azul con A.':key==='salida'?'Sal al patio para seguir la brújula.':
        '★ '+(id+1)+' · '+current.title+' · Sigue la brújula';
      hooks.notify(hint);
      void say(key==='ruta'+(id+1)?[key]:[key,'ruta'+(id+1)]);
    }
    function placeWorld(active,camera,scale,w,h,header,time){
      if(!eligible||!record||!active){
        hideWorld();
        if(lastWorld&&!page)quiet();
        lastWorld=false;return;
      }
      lastWorld=true;
      const scene=hooks.scene();
      placeTree(scene==='outside',camera,scale,w,h,header);
      const route=window.RutaNavidad;
      if(!route||!compass)return;
      const {actor:p,game}=hooks.avatar(),id=nextIndex(),target=route.goal(scene,p,id,game);
      if(!nav)nav=route.create(game,hooks.direction);
      if(compass.hidden)compass.hidden=false;
      const gold=id<0;
      const state=gold?'gold':target.near?'here':'seek';
      const label=gold?'Recompensa':target.near?(target.kind==='gate'?'A · Entrar':target.kind==='exit'?'A · Salir':'★ '+target.title):target.title;
      const key=[id,label,scene,state,record.data.stars].join('|');
      if(key!==display){
        display=key;compass.dataset.state=state;
        title.textContent=label;
        caption.textContent=gold?'12 / 12':target.kind!=='star'?(id+1)+' · '+route.names[id]:
          target.near?(guided?'A · Reto '+(id+1):'Toca la ★'):'★ '+count(record.data.stars)+' / 12';
        compass.setAttribute('aria-label','Abrir mapa de estrellas. '+(gold?'Ver mi recompensa':(id+1)+'. '+route.names[id]+'. '+label));
        star.querySelector('b').textContent=id+1;
        star.setAttribute('aria-label',(target.near?'Abrir reto':'Buscar estrella')+' '+(id+1)+' · '+route.names[id]);
        star.classList.toggle('nv-arrived',target.near);
        if(guided&&target.near&&target.kind==='star'&&lastHint!==id){
          lastHint=id;void say('cerca');
        }
      }
      if(!gold&&!target.near&&time-lastAim>.038){
        lastAim=time;
        const point=Math.round(p.x)+','+Math.round(p.y)+'|'+key;
        if(lastPoint!==point){
          lastPoint=point;
          const d=nav.aim(scene,p,target);
          const deg=Math.round(Math.atan2(d.y-p.y,d.x-p.x)*180/Math.PI)+90;
          arrow.style.transform='rotate('+deg+'deg)';
        }
      }
      const starHere=target.kind==='star';
      // Despeja el rostro del jugador incluso si pisa la estrella.
      let sx=target.x,sy=target.y-(id===0?40:24);
      if(starHere&&Math.abs(sx-p.x)<15+24/scale&&sy>p.y-44-22/scale&&sy<p.y+18/scale){
        sx=p.x+(sx<p.x?-1:1)*(16+24/scale);
      }
      const x=starHere?Math.round(w*.5+(sx-camera.x)*scale):0;
      const y=starHere?Math.round(h*.5+(sy-camera.y)*scale):0;
      const hide=!starHere||x<0||x>w||y<header+8||y>h+10;
      if(star.hidden!==hide)star.hidden=hide;
      if(!hide){
        const stamp=x+'|'+y;
        if(stamp!==star._stamp){star._stamp=stamp;star.style.transform='translate3d('+(x-25)+'px,'+(y-25)+'px,0)';}
        return {x:sx,y:sy,r:25/scale};
      }
    }
    function init(opts){
      hooks=opts;worldInit();
      pine=document.getElementById('nv-pino');
      pine?.addEventListener('click',visitTree);
      button=document.getElementById('map-navidad');
      button.addEventListener('click',()=>{
        if(!eligible)return;
        hooks.closeMap();open();
      });
      isCabinet=new URLSearchParams(location.search).get('maquinita')==='1';
      window.addEventListener('storage',ev=>{
        if(!record||ev.key!==record.key||!ev.newValue)return;
        try{
          const other=normalize(JSON.parse(ev.newValue));
          const wasFull=record.data.stars===ALL;
          record.data.stars|=other.stars;
          if(other.stars===ALL&&!cloud?.packet())record.data.gold=other.gold;
          else if(!wasFull&&record.data.stars===ALL)record.data.gold=true;
          for(const k of ['watched','filmStarted','offered','cupFilmSeen'])record.data[k]||=other[k];
          sync();
          if(page==='map')map();
        }catch{}
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden){player?.pause();quiet();}});
    }
    function join(profileKey,profile,storage,restored=false){
      leave();
      preview=profile?.role==='teacher';
      eligible=['3A','6B'].includes(profile?.group)&&(!profile.role||profile.role==='student'||preview);
      if(!eligible)return;
      grade=profile.group==='6B'?6:3;
      record=openRecord(storage,profileKey);
      if(!record){eligible=false;return;}
      cloud=preview?null:openCloud(record,profile.holiday);
      if(profile.cupFilmSeen===true&&!record.data.cupFilmSeen)record.set({cupFilmSeen:true});
      if(profile.cupFilmSeen===false&&record.data.cupFilmSeen)window.SchoolSala?.markCupFilm?.();
      const legacy=typeof profile.cupFilmSeen!=='boolean'&&cloud&&record.data.stars;
      pending=legacy?(restored?'':'menu'):arrival(profile,record.data,restored);
      script('navidad-ruta.js','RutaNavidad').catch(()=>{});
      if(record.data.guide&&hooks.sound())readyVoice().catch(()=>{});
      sync();
    }
    function sync(){
      button.hidden=!eligible;
      canWear=!!(eligible&&!preview&&record?.data.gold&&record.data.stars===ALL);
      if(cloud)window.SchoolSala?.saveHoliday?.();
      else if(earnedGold())window.SchoolSala?.registerGold?.();
      window.SchoolSala?.refreshOutfit?.();
      cloudNote();
      if(eligible)button.textContent='★ Misión navideña · '+count(record.data.stars)+'/12';
      if(pine&&eligible){
        const n=count(record.data.stars);
        pine.querySelector('b').textContent=n+'/12';
        pine.classList.toggle('nv-complete',n===12);
        pine.setAttribute('aria-label','Abrir misiones navideñas en el pino. '+n+' de 12 estrellas');
      }
    }
    function earnedGold(){
      return !!(eligible&&!preview&&record?.data.stars===ALL);
    }
    // The HUD, menus and prize screen use the same outfit preference.
    function toggleGold(){
      if(!earnedGold())return false;
      if(cloud){cloud.choose(!record.data.gold);sync();}
      else set({gold:!record.data.gold});
      return true;
    }
    function cloudNote(){
      const label=body?.querySelector('[data-nv-status]');
      if(!record||!label)return;
      const dirty=cloud?.packet(),registered=!cloud&&earnedGold()&&window.SchoolSala?.goldRegistered?.();
      label.dataset.state=!cloud?'local':dirty?(waiting?'retry':'saving'):'saved';
      label.textContent=preview?'Vista docente. No se registran premios.':
        registered?(record.persistent()?'Oro registrado con tu ID. Conserva los datos de este navegador.':
          'Oro registrado con tu ID. El traje solo dura esta sesión.'):
        !cloud?(record.persistent()?'Guardado en este navegador.':'El avance solo dura esta sesión.'):
        dirty?(waiting?(record.persistent()?'Sin confirmar. Se guardará al volver internet.':
          'Sin confirmar. No cierres el juego. Se guardará al volver internet.'):'Guardando en la nube…'):
        earnedGold()?'Oro guardado en la nube con tu ID.':
        record.data.stars?'Estrellas guardadas en la nube con tu ID.':'Tus estrellas se guardarán con tu ID.';
      const retry=body.querySelector('[data-nv="retry-save"]');
      if(retry)retry.hidden=!(dirty&&waiting);
    }
    function cloudLine(){
      return '<div class="nv-local"><span data-nv-status role="status"></span> <button type="button" data-nv="retry-save" hidden>Reintentar</button></div>';
    }
    function holidayStatus(retry){waiting=retry;cloudNote();window.SchoolSala?.refreshOutfit?.();}
    function activateHoliday(remote){
      if(!eligible||preview||!record||cloud||!validCloud(remote))return false;
      const {stars,gold}=record.data;
      cloud=openCloud(record,remote);
      waiting=false;
      sync();
      // Update an open menu in place. Never interrupt a challenge or the movie.
      if(dialog?.open&&(stars!==record.data.stars||gold!==record.data.gold)){
        if(page==='intro')intro();
        else if(page==='map')map();
        else if(page==='prize')prize();
      }
      return true;
    }
    function receiveHoliday(reply,sent){
      if(!cloud?.accept(reply,sent))return false;
      waiting=false;sync();return true;
    }
    function treeTarget(player){
      if(!eligible||!record||!nearTree(player))return null;
      return {id:'navidad',label:'Pino · Misiones navideñas',x:tree.x,y:tree.y};
    }
    function visitTree(){
      if(!eligible||!record||!hooks.canVisit()||isOpen())return;
      pending=false;ensure();dialog.showModal();hooks.changed();progressRead=false;
      if(pine)pine.hidden=true;
      map();
    }
    function placeTree(visible,camera,scale,width,height,header){
      if(!pine)return;
      const x=Math.round(width/2+(tree.x-camera.x)*scale);
      const y=Math.round(height/2+(tree.y-camera.y)*scale);
      const top=Math.max(Math.ceil(header)+4,y-Math.round((tree.y-tree.top)*scale)-34);
      const hide=!visible||!eligible||!record||x<5||x>width-5||top>height-38||y-top<40;
      if(pine.hidden!==hide)pine.hidden=hide;
      if(hide)return;
      const w=Math.max(46,Math.round(tree.width*scale));
      const transform='translate3d('+(x-Math.round(w/2))+'px,'+top+'px,0)';
      if(pine._stamp!==transform+'|'+w+'|'+y+'|'+width){
        pine._stamp=transform+'|'+w+'|'+y+'|'+width;
        pine.style.transform=transform;pine.style.width=w+'px';pine.style.height=y-top+'px';
        pine.style.setProperty('--nv-shift',Math.max(74-x,Math.min(width-74-x,0))+'px');
      }
    }
    function set(patch){
      if(!record)return;
      record.set(patch);sync();
    }
    function leave(){
      pending=false;eligible=false;override=false;guided=false;
      display='';lastPoint='';lastHint='';lastWorld=false;progressRead=false;nav=null;
      hideWorld();quiet();voice?.destroy();voice=null;lesson=[];
      if(dialog?.open)close(false);
      record=null;canWear=false;cloud=null;waiting=false;
      if(pine)pine.hidden=true;
      if(button)button.hidden=true;
    }
    function ensure(){
      if(dialog)return;
      dialog=document.createElement('dialog');
      dialog.id='navidad';dialog.lang='es-MX';dialog.setAttribute('aria-label','Misión navideña. El misterio de las 12 estrellas');
      dialog.style.setProperty('--nv-sky','url("'+asset('cielo.webp')+'")');
      dialog.style.setProperty('--nv-icons','url("'+asset('iconos.png')+'")');
      dialog.innerHTML='<div class="nv-body"></div>';
      body=dialog.firstElementChild;document.body.append(dialog);
      dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
      dialog.addEventListener('click',e=>{
        const b=e.target.closest('button[data-nv]');
        if(!b||b.disabled||!body.contains(b))return;
        const a=b.dataset.nv;
        if(a==='guide'||a==='listen')toggleVoice(a==='listen');
        else if(a==='walk')follow();
        else if(a==='decorate'){close();window.SchoolRecreo?.open('pino');}
        else if(a==='trailer'||a==='show-cup')trailer();
        else if(a==='cup'||a==='shop'){
          if(page==='trailer')player?.acknowledge();
          close(false);
          hooks.openCup({gift:a==='shop'});
        }
        else if(a==='play'||a==='show-story')watch();
        else if(a==='skip'&&!player)map(true);
        else if(a==='free'||a==='exit'){if(a==='free')guided=false;close();}
        else if(a==='map')map();
        else if(a==='home')intro();
        else if(a==='back')back();

        else if(a==='retry-save')window.SchoolSala?.saveHoliday?.(true);
        else if(a==='outfit'){
          if(preview){set({gold:!record.data.gold});map(true);}
          else if(toggleGold())map(true);
        }
        else if(a==='prize')prize();
        else if(a==='task')challenge(+b.dataset.i);
        else if(a==='retry')open();
        else if(player)player.click(a,b);
        else actions?.click?.(a,b);
      });
      dialog.addEventListener('close',()=>{if(page&&!dialog.open)close();});
    }
    function isOpen(){return !!dialog?.open;}
    function clear(){
      ++token;quiet();lesson=[];player?.destroy();player=null;actions?.destroy?.();actions=null;
      dialog.classList.remove('nv-flash');body.replaceChildren();
    }
    function panel(name,html,focus){
      clear();hideWorld();page=name;dialog.dataset.page=name;
      dialog.setAttribute('aria-label',name==='trailer'?'Copa Insurgente 3D. El regalo de la maquinita':
        name==='intro'?'Navidad en la escuela':'Misión navideña. El misterio de las 12 estrellas');
      body.innerHTML=html;status();cloudNote();
      body.scrollTop=0;dialog.scrollTop=0;
      const b=body.querySelector(focus||'button');
      if(b) b.focus({preventScroll:true});
    }
    function close(focus=true){
      if(!page&&!dialog?.open)return;
      if(eligible&&page==='intro')set({offered:true});
      clear();page='';
      if(dialog.open)dialog.close();
      hooks.changed();
      if(focus)hooks.focus();
    }
    function open(automatic=false){
      if(!eligible||!record)return;
      pending=false;progressRead=false;
      ensure();
      if(!dialog.open)dialog.showModal();
      hooks.changed();
      if(automatic==='trailer'&&!record.data.cupFilmSeen)trailer(true);
      else if(automatic===true&&record.claimPremiere())watch(true);
      else{
        intro();
        if(!record.data.offered)set({offered:true});
      }
    }
    function intro(afterShort=false){
      if(!eligible)return;
      const n=count(record.data.stars);
      const state=earnedGold()?'MI ORO Y MIS ESTRELLAS':n?'CONTINUAR AVENTURA':'COMENZAR AVENTURA';
      const seen=record.data.watched;
      const heading=preview?'Vista docente · '+(grade===6?'6.º B':'3.º A'):'Los Insurgentes';
      panel('intro',`
        <section class="nv-festival">
          <header class="nv-celebrate"><div><p class="nv-label">${heading}</p>
            <h2>Navidad en la escuela</h2></div>${speaker()}</header>
          <div class="nv-marquee">
            <article class="nv-show">
              <button type="button" class="nv-art" data-nv="show-story" tabindex="-1" aria-label="Ver El misterio de las 12 estrellas">
                <img src="${asset('presentacion.webp')}" alt="El misterio de las 12 estrellas">
                <canvas width="960" height="540" class="nv-hero" aria-hidden="true"></canvas>
                <span class="nv-tag">★ ${n} / 12</span>
              </button>
              <div class="nv-summary">
                <h3>Misión navideña</h3>
                ${earnedGold()?cloudLine():'<p>Encuentra las 12 estrellas y gana tu traje de oro.</p>'}
              </div>
              <div class="nv-plays">
                <button data-nv="play" class="nv-plain">▶ ${seen?'Ver de nuevo':'Ver historia'} <small>1:30</small></button>
                <button data-nv="map" class="nv-primary">${state}</button>
              </div>
            </article>
            <article class="nv-show nv-races">
              <button type="button" class="nv-art" data-nv="show-cup" tabindex="-1" aria-label="Ver el corto de la Copa Insurgente 3D">
                <img src="${asset('copa-navidad.webp')}" alt="Ángel, Emilio y los alumnos en la maquinita de la escuela">
                <span class="nv-tag">NUEVO</span>
              </button>
              <div class="nv-summary">
                <h3>Copa Insurgente 3D</h3>
                <button type="button" data-nv="shop" class="nv-present">Tienda de trajes <b>Nochebuena gratis ›</b></button>
              </div>
              <div class="nv-plays">
                <button data-nv="trailer" class="nv-plain">▶ Ver corto <small>0:19</small></button>
                <button data-nv="cup" class="nv-mint">JUGAR LA COPA</button>
              </div>
            </article>
          </div>
          <footer class="nv-return"><p>Vuelve desde el pino o la brújula.</p>
            <button data-nv="free">Seguir jugando libremente ›</button>
          </footer>
        </section>`,record.data.filmStarted||n?'[data-nv="map"]':'[data-nv="play"]');
      explain(n===12?['lleno']:n?['regreso',progress()]:['menu'],!afterShort);
      // On later visits the invitation needs only artwork and controls.
      const openToken=token;
      script('navidad-actor.js','EstrellaActor').then(()=>{
        if(openToken!==token)return;
        const k=body.querySelector('.nv-hero').getContext('2d');
        playerRig()(k,0,596,510,224,0,{smile:1,glow:.85,day:true});
      }).catch(()=>{
        if(openToken===token)body.querySelector('.nv-art img').src=asset('portada.webp');
      });
      script('navidad-cine.js','CineNavidad').catch(()=>{});
    }
    // Este corto no modifica la historia, el oro, el volumen del patio ni los premios.
    function trailer(automatic=false){
      if(!eligible||!record)return;
      const fromMap=page==='map';
      panel('trailer',`
        <section class="nv-short">
          <header><button class="nv-subtle" data-nv="back">${automatic?'Saltar ›':'‹ Volver'}</button>
            <h2>El regalo de la maquinita</h2>
            <button data-nv="score" aria-pressed="true">♫ Silenciar</button>
          </header>
          <div class="nv-film-box">
            <video playsinline controls preload="none" poster="${asset('copa-navidad.webp')}"
              aria-label="Copa Insurgente 3D. Corto de 19 segundos con música y voz" aria-describedby="nv-story">
              <track kind="captions" srclang="es" label="Español" src="${asset('copa-puntos.vtt')}">
            </video>
            <button class="nv-primary nv-start-sound" data-nv="with-sound" hidden>▶ Ver con sonido</button>
            <p class="nv-film-error" role="status" hidden></p>
          </div>
          <p id="nv-story">Ángel y Emilio abren un regalo, insertan el cartucho y entran a la carrera con el grupo. ¡Todo es gratis! No se utiliza dinero real. Consigue tus trajes con puntos que ganas aprendiendo y jugando. El de Nochebuena es un regalo.</p>
          <footer><button data-nv="shop" class="nv-primary">Probar traje gratis</button>
            <button data-nv="cup" class="nv-mint">Jugar la Copa</button>
          </footer>
        </section>`,'[data-nv="score"]');
      const ref=token,video=body.querySelector('video'),score=body.querySelector('[data-nv="score"]');
      const note=body.querySelector('.nv-film-error'),start=body.querySelector('.nv-start-sound');
      const subtitles=video.textTracks?.[0];
      let assisted=false;
      function acknowledge(){
        if(ref!==token||!record||record.data.cupFilmSeen)return;
        record.set({cupFilmSeen:true,offered:true});
        window.SchoolSala?.markCupFilm?.();
      }
      function exit(){
        if(ref!==token)return;
        acknowledge();
        if(fromMap)map(true);
        else intro(true);
        body.querySelector(automatic?'[data-nv="cup"]':'[data-nv="trailer"]')?.focus({preventScroll:true});
      }
      function syncScore(){
        if(ref!==token||video.error)return;
        const on=!video.muted&&video.volume>0;
        score.setAttribute('aria-pressed',String(on));
        score.setAttribute('aria-label',on?'Silenciar música y voz':'Activar música y voz');
        score.textContent=on?'♫ Silenciar':'♫ Sonido';
        if(!on&&subtitles&&subtitles.mode!=='showing'){subtitles.mode='showing';assisted=true;}
        else if(on&&assisted&&subtitles){subtitles.mode='disabled';assisted=false;}
      }
      function failed(){
        if(ref!==token)return;
        start.hidden=true;
        note.textContent='No cargó el corto. Puedes volver a intentarlo o entrar a la Copa.';
        note.hidden=false;
        score.textContent='Reintentar';
        score.setAttribute('aria-label','Volver a cargar el corto');
      }
      function play(){
        if(video.ended)video.currentTime=0;
        video.play().catch(e=>{
          if(ref!==token||e.name==='AbortError')return;
          if(e.name==='NotAllowedError'){
            // En algunos móviles se requiere un toque directo para oír la narración.
            start.hidden=false;
            start.focus({preventScroll:true});
          }else failed();
        });
      }
      function toggle(){if(video.paused)play();else video.pause();}
      video.muted=false;
      video.addEventListener('volumechange',syncScore);
      video.addEventListener('error',failed);
      video.addEventListener('playing',()=>{
        if(ref!==token)return;
        if(document.hidden){video.pause();return;}
        if(document.activeElement===start)score.focus({preventScroll:true});
        start.hidden=note.hidden=true;
        acknowledge();syncScore();
      });
      if(automatic)video.addEventListener('ended',exit,{once:true});
      player={
        pause:()=>video.pause(),reveal(){},exit,acknowledge,
        click(action){
          if(action==='toggle')toggle();
          if(action==='with-sound'){video.muted=false;play();return;}
          if(action!=='score')return;
          if(video.error){note.hidden=true;video.load();syncScore();play();return;}
          video.muted=!video.muted&&video.volume>0;
          if(!video.muted&&video.volume===0)video.volume=1;
          syncScore();
          if(video.paused&&(!video.muted||!start.hidden))play();
        },
        key(e){
          if(e.key==='k'||e.key==='K'){toggle();return true;}
          return false;
        },
        destroy(){
          video.pause();video.removeAttribute('src');video.load();
        }
      };
      syncScore();
      video.src=asset('copa-navidad.mp4');
      play();
    }
    function playerRig(){
      const s=hooks.avatar();
      const p=preview?{kind:'student',style:grade===6?'girl':'boy',groupCode:grade===6?'6B':'3A'}:s.actor;
      return window.EstrellaActor.fromGame(s.game,s.characters,s.images,p,s.day);
    }
    function watch(automatic=false){
      if(!eligible||!record)return;
      if(!record.data.filmStarted)set({offered:true,filmStarted:true});
      const begin=()=>{
        if(!eligible||!isOpen())return;
        panel('movie','<section class="nv-cinema"></section>');
        const ref=token;
        player=window.CineNavidad.mount(body.firstElementChild,{
          grade,pose:playerRig(),asset,prefs:record.data,save:set,sound:hooks.sound(),cabinet:isCabinet,automatic,
          finish:watched=>{
            if(ref!==token||!eligible)return;
            if(watched)set({watched:true});
            map(true);
          }
        });
      };
      if(window.CineNavidad&&window.EstrellaActor){begin();return;}
      wait([script('navidad-actor.js','EstrellaActor'),script('navidad-cine.js','CineNavidad')],begin,true);
    }
    function wait(promises,done,film=false){
      const first=film?'<button data-nv="skip">Saltar historia ▸▸</button>':'<button data-nv="home">Volver</button>';
      panel('loading','<section class="nv-notice"><h2>Preparando las estrellas…</h2>'+first+'<button data-nv="free">Seguir jugando</button></section>');
      const ref=token;
      Promise.all(promises).then(()=>{if(ref===token)done();}).catch(()=>{
        if(ref!==token)return;
        panel('error','<section class="nv-notice"><h2>No se pudo cargar el evento</h2><p>Tu avance sigue guardado. Revisa tu conexión.</p><button data-nv="retry">Volver a intentar</button>'+(film?first:'')+'<button data-nv="free">Seguir jugando</button></section>');
      });
    }
    function header(title,home='home',label='Menú'){
      return `<header class="nv-head"><button class="nv-subtle" data-nv="${home}">‹ ${label}</button><h2>${title}</h2>${speaker()}<button class="nv-subtle" data-nv="exit" aria-label="Cerrar el evento y volver al juego">Salir ×</button></header>`;
    }
    function badge(i){
      return '<i class="nv-icon" aria-hidden="true" style="background-position:'+(i*100/11)+'% 50%"></i>';
    }
    function map(flash=false){
      if(!eligible||!record)return;
      if(!window.RutaNavidad)script('navidad-ruta.js','RutaNavidad').catch(()=>{});
      if(!record.data.offered)set({offered:true});
      if(!window.RetosNavidad){wait([script('navidad-retos.js','RetosNavidad')],()=>map(flash));return;}
      const {places,track}=window.RetosNavidad;
      const returning=page==='task'||page==='won'||page==='prize'||page==='map';
      const mask=record.data.stars,n=count(mask),done=n===12;
      const line=(x,y,xx,yy)=>'<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'"/>';
      const lines=places.map(([,x,y,u,v])=>line(x*1000/1214,y*1000/1295,u,v)).join('');
      const trail=track.map(i=>places[i].slice(3,5).join(',')).join(' ');
      const pin=nextIndex();
      const opt=(i)=>'data-nv="task" data-i="'+i+'" class="'+((mask>>i)&1?'nv-won':i===pin?'nv-next':'')+'"';
      const pins=places.map(([place,,,u,v],i)=>`<button ${opt(i)} style="left:${u/10}%;top:${v/10}%" aria-label="${i+1}. ${place}${mask&(1<<i)?', completado':''}" title="${place}"><span>${i+1}</span></button>`).join('');
      const list=places.map(([place,,,,,title],i)=>`<button ${opt(i)}>${badge(i)}<span><b>${i+1}. ${title}</b><small>${place}</small></span><em>${mask&(1<<i)?'★':'☆'}</em></button>`).join('');
      const dress=done&&!preview&&!record.data.gold;
      const prize=done?(dress?'<button class="nv-primary" data-nv="outfit">★ Usar mi traje de oro</button><button data-nv="prize">Ver mi recompensa</button>':
        '<button class="nv-primary" data-nv="prize">★ Ver mi recompensa</button>'):'';
      const walk=done?'':`<button data-nv="walk" class="nv-mint nv-walk">➤ Ir a buscarla · ${pin+1}. ${places[pin][0]}</button>`;
      panel('map',header('Las 12 estrellas')+`
        <div class="nv-atlas"><div class="nv-plane">
          <div class="nv-map"><img src="${asset('plano.webp')}" alt="Plano de la escuela Los Insurgentes">
           <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polyline points="${trail}"/>${lines}</svg>${pins}
          </div>
        </div>
        <div class="nv-list">
          <div class="nv-score"><strong>${grade===6?'6.º B':'3.º A'}</strong><span class="nv-leds">${Array.from({length:12},(_,i)=>'<i class="'+(mask&(1<<i)?'lit':'')+'">★</i>').join('')}</span><b>${n} / 12</b></div>
          ${cloudLine()}${prize||walk}<p>${done?'¡Lo lograste! La escuela vuelve a brillar.':'Sigue la brújula para salvar la Navidad y ganar tu personaje de oro. También puedes tocar un reto para jugar aquí.'}</p>
          <div class="nv-group nv-bonus">
            ${window.SchoolRecreo?.available()?'<button data-nv="decorate">✦ Decorar el pino</button>':''}
            <button data-nv="trailer">▶ Copa 3D · Ver corto</button>
          </div>
          <div class="nv-options">${list}</div>
          <div class="nv-group"><button data-nv="play">▶ ${record.data.watched?'Volver a ver':'Ver historia'}</button><button data-nv="free">Juego libre</button></div>
        </div></div>`,dress?'[data-nv="outfit"]':pin<0?'[data-nv="prize"]':'[data-nv="walk"]');
      const steps=done?['lleno']:!n?['salvar','brujula','ruta1']:[progress(),'ruta'+(pin+1),'destino'];
      explain(steps,!returning&&!progressRead);
      if(!returning)progressRead=true;
      if(flash)dialog.classList.add('nv-flash');
      if(!window.CineNavidad)script('navidad-cine.js','CineNavidad').catch(()=>{});
      if(!window.EstrellaActor)script('navidad-actor.js','EstrellaActor').catch(()=>{});
    }
    function challenge(id){
      const task=window.RetosNavidad.questions(grade)[id];
      if(!task)return;
      panel('task',header(task.place,'map','Mapa')+`
        <section class="nv-task"><div class="nv-kicker">${badge(id)} ESTRELLA ${id+1} · ${task.title}</div>
        <h3>${task.prompt}</h3><div class="nv-play"></div><p class="nv-answer" aria-live="polite"></p></section>`,'[data-nv="map"]');
      const ref=token;
      actions=window.RetosNavidad.mount(task,body,{asset,tone:hooks.tone,say,explain,quiet,enabled,grade,win:()=>{if(ref===token)won(id);}});
    }
    function won(id){
      const old=record.data.stars;
      set({stars:old|(1<<id)});
      const mask=record.data.stars,all=mask===ALL;
      hooks.tone(all?'victory':'star');
      if(all&&old!==ALL){prize();return;}
      panel('won',`<section class="nv-notice"><span class="nv-prizestar">★</span>
        <h2>${old===mask?'¡Muy bien!':'¡Una estrella más!'}</h2>
        <p>${window.RetosNavidad.places[id][0]} vuelve a brillar.</p><strong>${count(mask)} de 12 estrellas</strong>
        ${cloudLine()}${speaker()}${all?'<button data-nv="prize" class="nv-primary">Ver mi recompensa</button>':'<button data-nv="walk" class="nv-mint">Buscar la siguiente estrella</button>'}
        <button class="nv-primary" data-nv="map">Ver mapa</button><button data-nv="free">Seguir jugando libremente</button></section>`,all?'[data-nv="prize"]':'[data-nv="walk"]');
      explain(old===mask?['repite',progress()]:[progress(),'ruta'+(nextIndex()+1)]);
    }
    function prize(){
      if(!record||record.data.stars!==ALL)return;
      if(!window.EstrellaActor){wait([script('navidad-actor.js','EstrellaActor')],prize);return;}
      panel('prize',`<section class="nv-notice"><div class="nv-kicker">★ 12 DE 12 ★</div>
        <canvas width="360" height="315" aria-label="Tu personaje de oro"></canvas>
        <h2>¡Tu personaje de oro!</h2>${speaker()}${cloudLine()}
        <button class="${record.data.gold?'':'nv-primary'}" data-nv="outfit">${record.data.gold?'Usar mi uniforme normal':'Usar mi traje de oro'}</button>
        <button data-nv="map">Volver al mapa</button>
        <button class="${record.data.gold?'nv-primary':''}" data-nv="free">${record.data.gold&&!preview?'Seguir jugando con oro':'Seguir jugando'}</button></section>`,'[data-nv="free"]');
      explain(['s12','premio']);
      const c=body.querySelector('canvas').getContext('2d'),pose=playerRig(),fx=window.EstrellaActor;
      let raf,last=-100;
      function paint(t){
        if(page!=='prize')return;
        if(t-last>41){
          last=t;t/=1000;
          c.clearRect(0,0,360,315);
          fx.light(c,180,157,152,'#ff9e38',.48);
          pose(c,t,180,288+4*Math.sin(t*3),207,0,{gold:true,smile:1,prize:true});
          for(let j=-2;j<=2;j++)fx.star(c,180+40*j,39+j*j*7+5*Math.sin(j+t*3),j===0?19:12);
          for(let j=0;j<22;j++)fx.spark(c,180+126*Math.cos(j*3.13+t*.6),300-((t*.25+j*.43)%1)*300,3.4+2*Math.sin(j+t*5));
        }
        raf=requestAnimationFrame(paint);
      }
      raf=requestAnimationFrame(paint);actions={destroy:()=>cancelAnimationFrame(raf)};
    }
    function back(){
      if(page==='trailer'){player?.exit();return;}
      if(page==='movie'){if(player?.exit())return;intro();}
      else if(page==='task'||page==='won'||page==='prize')map();
      else if(page==='map'||page==='loading'||page==='error')intro();
      else close();
    }
    function key(e){
      if(!isOpen())return false;
      if(e.key==='Escape'){back();return true;}
      if(page==='trailer'&&e.target?.matches?.('video'))return false;
      if(player?.key(e))return true;
      if(e.target?.matches?.('input,select'))return false;
      if(e.key===' '&&e.target?.matches?.('button'))return false;
      return window.SchoolKeyboard.key(e,dialog);
    }
    function pad(x,y,a,b,start,t,menu){
      if(!isOpen())return;
      if(b){back();return;}
      if(player){player.reveal();if(start){player.click('toggle');return;}}
      menu(dialog,x,y,a,t);
    }
    return {init,join,leave,isOpen,key,pad,close,treeTarget,visitTree,placeWorld,starTarget,visitStar,onSoundChange,guidedIndex,objective,
      wantsIntro:()=>!!pending,offer:()=>{if(pending&&!document.hidden)open(pending==='trailer'?'trailer':pending==='movie');},wearing:()=>canWear,earnedGold,
      toggleGold,holidayPending:()=>waiting&&!!cloud?.packet(),
      holidayPacket:()=>cloud?.packet()||null,receiveHoliday,holidayStatus,activateHoliday};
  }
  return {create,normalize,openRecord,openCloud,arrival,count,nearTree};
});
