/* Misión Navideña · Los Insurgentes. Sin dependencias de red de la sala. */
(function(root, build) {
  'use strict';
  const api=build();
  if(typeof module==='object'&&module.exports){module.exports=api;return;}
  root.SchoolNavidad=api.create();
})(globalThis, function(){
  'use strict';
  const ALL=4095, suffix=':navidad-2026', season=[20261215,20270110];
  const count=mask=>{let n=0;for(let i=0;i<12;i++)n+=(mask>>i)&1;return n;};
  function inSeason(now=new Date()){
    const zone='America/Matamoros';
    let stamp;
    try{
      const p={};
      for(const part of new Intl.DateTimeFormat('en',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric'}).formatToParts(now))p[part.type]=+part.value;
      stamp=p.year*10000+p.month*100+p.day;
    }catch{stamp=now.getFullYear()*10000+100*(now.getMonth()+1)+now.getDate();}
    return stamp>=season[0]&&stamp<=season[1];
  }
  function normalize(v={}){
    v=v||{};
    const stars=Number.isInteger(v.stars)&&v.stars>=0&&v.stars<=ALL?v.stars:0;
    return {stars,offered:v.offered===true,watched:v.watched===true,
      filmStarted:v.filmStarted===true||v.watched===true,
      gold:stars===ALL&&v.gold===true,cc:v.cc!==false,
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
      const old=read(),next=normalize({...(ok?old:data),...patch});
      next.stars|=old.stars|data.stars;
      if(next.stars===ALL&&data.stars!==ALL&&old.stars!==ALL)next.gold=true;
      for(const k of ['offered','filmStarted','watched'])next[k]=!!(next[k]||old[k]||data[k]);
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
  function arrival(profile,record,restored=false,now=new Date()){
    if(!['3A','6B'].includes(profile?.group)||!record||!inSeason(now))return '';
    if(profile.role && !['student','teacher'].includes(profile.role))return '';
    // A technical session restore is not another sign-in.
    if(restored&&record.filmStarted)return '';
    // Temporary teacher previews don't write a permanent record on the cabinet.
    return record.filmStarted||profile.temporary?'menu':'movie';
  }
  function create(){
    let hooks,record,grade=3,preview=false,eligible=false,pending=false,isCabinet=false;
    let dialog,button,page='',body,player,actions,token=0;
    let goldCanvas,goldCtx,canWear=false;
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
    function init(opts){
      hooks=opts;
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
          record.data.stars|=other.stars;record.data.gold=other.gold&&record.data.stars===ALL;
          for(const k of ['watched','filmStarted','offered'])record.data[k]||=other[k];
          sync();
          if(page==='map')map();
        }catch{}
      });
      document.addEventListener('visibilitychange',()=>{if(document.hidden)player?.pause();});
    }
    function join(profileKey,profile,storage,restored=false){
      leave();
      preview=profile?.role==='teacher';
      eligible=['3A','6B'].includes(profile?.group)&&(!profile.role||profile.role==='student'||preview);
      if(!eligible)return;
      grade=profile.group==='6B'?6:3;
      record=openRecord(storage,profileKey);
      if(!record){eligible=false;return;}
      pending=arrival(profile,record.data,restored);
      sync();
    }
    function sync(){
      button.hidden=!eligible;
      canWear=!!(eligible&&!preview&&record?.data.gold&&record.data.stars===ALL);
      if(eligible)button.textContent='★ Misión navideña · '+count(record.data.stars)+'/12';
    }
    function set(patch){
      if(!record)return;
      record.set(patch);sync();
    }
    function leave(){
      pending=false;eligible=false;
      if(dialog?.open)close(false);
      record=null;canWear=false;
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
        if(a==='play')watch();
        else if(a==='skip'&&!player)map(true);
        else if(a==='free'||a==='exit')close();
        else if(a==='map')map();
        else if(a==='home')intro();
        else if(a==='back')back();

        else if(a==='outfit'){set({gold:!record.data.gold});map(true);}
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
      ++token;player?.destroy();player=null;actions?.destroy?.();actions=null;
      dialog.classList.remove('nv-flash');body.replaceChildren();
    }
    function panel(name,html,focus){
      clear();page=name;dialog.dataset.page=name;body.innerHTML=html;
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
      pending=false;
      ensure();
      if(!dialog.open)dialog.showModal();
      hooks.changed();
      if(automatic&&record.claimPremiere())watch(true);
      else{
        intro();
        if(!record.data.offered)set({offered:true});
      }
    }
    function intro(){
      if(!eligible)return;
      const n=count(record.data.stars);
      const state=n?'CONTINUAR AVENTURA':'COMENZAR AVENTURA';
      const seen=record.data.watched;
      const heading=preview?'Vista docente · '+(grade===6?'6.º B':'3.º A'):n?'¡QUÉ BUENO QUE VOLVISTE!':'¡UNA NUEVA AVENTURA HA LLEGADO!';
      panel('intro',`
        <section class="nv-intro">
          <div class="nv-art">
            <img src="${asset('presentacion.webp')}" alt="Los Insurgentes. Misión navideña. El misterio de las 12 estrellas.">
            <canvas width="960" height="540" class="nv-hero" aria-hidden="true"></canvas>
            <span class="nv-tag">★ ${n} / 12</span>
          </div>
          <div class="nv-choices">
            <p class="nv-label">🎄 ${heading}</p>
            <h2><span>⭐ MISIÓN NAVIDEÑA ⭐</span> EL MISTERIO DE LAS 12 ESTRELLAS</h2>
            <p class="nv-hint">Tú decides si quieres jugar. Puedes volver desde <b>Mapa</b> cuando quieras.</p>
            <div class="nv-menu">
              <button data-nv="play" class="nv-primary">▶ ${seen?'VOLVER A VER':'VER HISTORIA'} <small>1:30</small></button>
              <button data-nv="map" class="nv-mint">⭐ ${state}</button>
              <button data-nv="free" class="nv-plain">🎮 SEGUIR JUGANDO LIBREMENTE</button>
            </div>
          </div>
        </section>`,record.data.filmStarted?'[data-nv="map"]':'[data-nv="play"]');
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
      return `<header class="nv-head"><button class="nv-subtle" data-nv="${home}">‹ ${label}</button><h2>${title}</h2><button class="nv-subtle" data-nv="exit" aria-label="Cerrar el evento y volver al juego">Salir ×</button></header>`;
    }
    function badge(i){
      return '<i class="nv-icon" aria-hidden="true" style="background-position:'+(i*100/11)+'% 50%"></i>';
    }
    function map(flash=false){
      if(!eligible||!record)return;
      if(!record.data.offered)set({offered:true});
      if(!window.RetosNavidad){wait([script('navidad-retos.js','RetosNavidad')],()=>map(flash));return;}
      const {places,track}=window.RetosNavidad;
      const mask=record.data.stars,n=count(mask),done=n===12;
      const line=(x,y,xx,yy)=>'<line x1="'+x+'" y1="'+y+'" x2="'+xx+'" y2="'+yy+'"/>';
      const lines=places.map(([,x,y,u,v])=>line(x*1000/1214,y*1000/1295,u,v)).join('');
      const trail=track.concat(track[0]).map(i=>places[i].slice(3,5).join(',')).join(' ');
      const opt=(i)=>'data-nv="task" data-i="'+i+'" class="'+((mask>>i)&1?'nv-won':'')+'"';
      const pins=places.map(([place,,,u,v],i)=>`<button ${opt(i)} style="left:${u/10}%;top:${v/10}%" aria-label="${i+1}. ${place}${mask&(1<<i)?', completado':''}" title="${place}"><span>${i+1}</span></button>`).join('');
      const list=places.map(([place,,,,,title],i)=>`<button ${opt(i)}>${badge(i)}<span><b>${i+1}. ${title}</b><small>${place}</small></span><em>${mask&(1<<i)?'★':'☆'}</em></button>`).join('');
      const prize=done?'<button class="nv-primary" data-nv="prize">★ Ver mi recompensa</button>':'';
      const pin=places.findIndex((_,i)=>!(mask&(1<<i)));
      panel('map',header('Las 12 estrellas')+`
        <div class="nv-atlas"><div class="nv-plane">
          <div class="nv-map"><img src="${asset('plano.webp')}" alt="Plano de la escuela Los Insurgentes">
           <svg viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true"><polyline points="${trail}"/>${lines}</svg>${pins}
          </div>
        </div>
        <div class="nv-list">
          <div class="nv-score"><strong>${grade===6?'6.º B':'3.º A'}</strong><span class="nv-leds">${Array.from({length:12},(_,i)=>'<i class="'+(mask&(1<<i)?'lit':'')+'">★</i>').join('')}</span><b>${n} / 12</b></div>
          <p>${done?'¡Lo lograste! La escuela vuelve a brillar.':'Elige cualquier estrella. Juega a tu ritmo.'}</p>
          <div class="nv-options">${list}</div>
          <div class="nv-group">${prize}<button data-nv="play">▶ ${record.data.watched?'Volver a ver':'Ver historia'}</button><button data-nv="free">Juego libre</button></div>
          <small class="nv-local">${record.persistent()?'Tu avance navideño se guarda en este navegador.':'El navegador solo permite guardar el avance durante esta sesión.'}</small>
        </div></div>`,pin<0?'[data-nv="prize"]':'.nv-options [data-i="'+pin+'"]');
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
      actions=window.RetosNavidad.mount(task,body,{asset,tone:hooks.tone,win:()=>{if(ref===token)won(id);}});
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
        <button class="nv-primary" data-nv="map">Ver mapa</button><button data-nv="free">Seguir jugando libremente</button></section>`);
    }
    function prize(){
      if(!record||record.data.stars!==ALL)return;
      if(!window.EstrellaActor){wait([script('navidad-actor.js','EstrellaActor')],prize);return;}
      panel('prize',`<section class="nv-notice"><div class="nv-kicker">★ 12 DE 12 ★</div>
        <canvas width="360" height="315" aria-label="Tu personaje de oro"></canvas>
        <h2>¡Tu personaje de oro!</h2><p>Tu curiosidad le devolvió la luz a Los Insurgentes.</p>
        <button class="nv-primary" data-nv="outfit">${record.data.gold?'Usar mi uniforme normal':'Usar mi traje de oro'}</button>
        <button data-nv="map">Volver al mapa</button><button data-nv="free">Seguir jugando</button></section>`,'[data-nv="free"]');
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
      if(page==='movie'){if(player?.exit())return;intro();}
      else if(page==='task'||page==='won'||page==='prize')map();
      else if(page==='map'||page==='loading'||page==='error')intro();
      else close();
    }
    function key(e){
      if(!isOpen())return false;
      if(e.key==='Escape'){back();return true;}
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
    function drawGold(c,x,y,height,paint){
      if(!canWear)return false;
      if(!goldCanvas){
        goldCanvas=document.createElement('canvas');goldCanvas.width=104;goldCanvas.height=120;
        goldCtx=goldCanvas.getContext('2d',{willReadFrequently:true});
      }
      const k=goldCtx;
      k.setTransform(1,0,0,1,0,0);k.clearRect(0,0,104,120);
      k.setTransform(2,0,0,2,52-2*x,108-2*y);
      paint(k);k.setTransform(1,0,0,1,0,0);
      // Preserve the original silhouette, hairstyle, facial features and shading.
      const im=k.getImageData(0,0,104,120),data=im.data;
      for(let j=0;j<data.length;j+=4){
        if(data[j+3]===0)continue;
        const lum=(data[j]*3+data[j+1]*6+data[j+2])/10;
        data[j]=Math.min(255,lum*1.54+15);data[j+1]=Math.max(6,lum*1.16-8);data[j+2]=Math.max(8,(lum-133)*1.28);
      }
      k.putImageData(im,0,0);
      c.save();c.imageSmoothingEnabled=false;c.drawImage(goldCanvas,x-26,y-54,52,60);
      c.fillStyle='#ffdf57';
      for(let j=-1;j<=1;j++){
        const cx=x+j*8,cy=y-height-4+2*Math.abs(j);
        c.fillRect(cx-2,cy,4,1);c.fillRect(cx-.5,cy-1.5,1,4);
      }
      c.restore();return true;
    }
    return {init,join,leave,isOpen,key,pad,close,drawGold,
      wantsIntro:()=>!!pending,offer:()=>{if(pending)open(pending==='movie');},wearing:()=>canWear};
  }
  return {create,normalize,openRecord,inSeason,arrival,count};
});
