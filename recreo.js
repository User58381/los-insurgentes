// Recreo de Los Insurgentes. Nunca se envían texto libre, grabaciones ni identificadores de la escuela.
(()=>{
  'use strict';
  const S=window.SchoolSala,A=window.RecreoArte,T=window.RecreoRetos;
  const $=id=>document.getElementById(id);
  const titles={hub:'Recreo',chat:'Chat de frases',pino:'Mi pino del teatro',court:'Pino de la cancha',emilio:'Maestro Emilio',basket:'Básquet',tabla:'Puntajes',
    diez:'Insurgentes · ¡Me queda una!',ajedrez:'Ajedrez',tomatodo:'Tomatodo'};
  const phrases={
  "hola": "¡Hola!",
  "como": "¿Cómo estás?",
  "bien": "¡Muy bien, gracias!",
  "jugar": "¿Jugamos?",
  "cancha": "¡Vamos a la cancha!",
  "pino": "¡Vamos al pino!",
  "salon": "¿Vamos al salón?",
  "vamos": "¡Sí, vamos!",
  "luego": "Mejor al ratito.",
  "bravo": "¡Bien jugado!",
  "gracias": "¡Gracias!",
  "adios": "¡Nos vemos!"
};
  const cues={"girl":{"hola":[0.065,0.8529],"como":[1.0829,1.1836],"bien":[2.4315,2.1889],"jugar":[4.7854,1.0422],"cancha":[5.9926,1.69],"pino":[7.8476,1.4665],"salon":[9.4791,1.308],"vamos":[10.9521,1.718],"luego":[12.8351,1.5065],"bravo":[14.5066,1.5407],"gracias":[16.2123,1.2585],"adios":[17.6358,1.2409]},"boy":{"hola":[0.065,0.8056],"como":[1.0356,1.0966],"bien":[2.2972,1.9412],"jugar":[4.4034,0.9795],"cancha":[5.5479,1.4976],"pino":[7.2105,1.3854],"salon":[8.7609,1.3417],"vamos":[10.2676,1.5557],"luego":[11.9883,1.4139],"bravo":[13.5672,1.5747],"gracias":[15.3068,1.1846],"adios":[16.6565,1.1533]}};
  const phrase=code=>typeof code==='string'&&Object.hasOwn(phrases,code)?phrases[code]:'';
  const activeTable=()=>screen==='diez'||screen==='ajedrez';
  const available=()=>!!profile&&S.authenticated();
  const canRank=()=>available()&&S.recess()&&['3A','6B'].includes(profile.group)&&!['guest','staff'].includes(profile.role);
  const cloudPine=()=>canRank()&&(!profile.role||profile.role==='student');
  const isOpen=()=>!!dialog?.open;
  let hooks,dialog,body,screen='',profile=null,tables,task,own=null,ticker=0,rankRequest=0,padRepeat=0;
  let pine='',pineKey='',pineVersion=0,fetchingPine=null;
  const seen=new Map(),sounds=new Map(),queue=[];
  let voice,media,epoch=0;
  const voiceUrl=kind=>{
    const path='assets/recreo/'+kind+'.mp3';
    return window.SchoolAssets?.url(path)||path;
  };
  const muted=()=>document.hidden||!hooks.sound()||!profile;
  function stopVoice(){
    epoch++;queue.length=0;
    if(voice?.source){
      voice.source.onended=null;
      try{voice.source.stop();voice.source.disconnect();}catch{}
    }
    if(voice?.media)media?.stop();
    if(voice?.source||voice?.media)hooks.duck(false);
    voice=null;
  }
  function buffer(kind,context){
    if(!sounds.has(kind)){
      sounds.set(kind,fetch(voiceUrl(kind)).then(r=>{
        if(!r.ok)throw Error('Audio no disponible');
        return r.arrayBuffer();
      }).then(bytes=>context.decodeAudioData(bytes)).catch(()=>{sounds.delete(kind);return null;}));
    }
    return sounds.get(kind);
  }
  async function playNext(){
    if(voice||!queue.length||muted())return;
    const item=queue.shift(),ctx=hooks.context(),token=epoch;
    if(item.room!==hooks.scene()||item.until<Date.now()){void playNext();return;}
    voice=item;
    const done=()=>{
      if(voice!==item||epoch!==token)return;
      if(voice.source||voice.media)hooks.duck(false);
      voice.source?.disconnect();
      voice=null;void playNext();
    };
    try{
      if(ctx?.state==='suspended')await ctx.resume().catch(()=>{});
      const sound=ctx?.state==='running'?await buffer(item.kind,ctx):null;
      if(item!==voice||epoch!==token)return;
      if(muted()||item.until<Date.now()||item.room!==hooks.scene())return done();
      const [start,len]=cues[item.kind][item.code];
      if(!sound||ctx?.state!=='running'){
        // Alternativa nativa para navegadores que reproducen MP3 sin Web Audio.
        media??=window.VozNavidad.createMedia();item.media=true;
        const ok=await media.slice(voiceUrl(item.kind),start,start+len,()=>{if(voice===item)hooks.duck(true);});
        if(!ok&&item===voice&&item.local&&!muted())hooks.notify('Pulsa Sonido para escuchar las frases.');
        return done();
      }
      const gain=ctx.createGain();
      const source=ctx.createBufferSource();source.buffer=sound;source.connect(gain);gain.gain.value=.88;gain.connect(ctx.destination);
      item.source=source;source.onended=done;hooks.duck(true);source.start(0,start,len);
    }catch{done();}
  }
  function speak(code,avatar,room,local){
    if(muted()||!phrase(code)||(!local&&screen!=='chat'&&document.querySelector('dialog[open]')))return;
    const item={code,local,kind:avatar==='girl'?'girl':'boy',room,until:Date.now()+3450};
    if(local){stopVoice();queue.push(item);}
    else if(queue.length<2)queue.push(item);
    void playNext();
  }
  function talk(self,peer,scene,now){
    if(self)return own?.room===scene&&own.until>now?phrase(own.code):'';
    if(!peer.greeting||!phrase(peer.phrase))return '';
    let prev=seen.get(peer.playerId);
    // El servidor retira la frase pasados 4.5 s. Los relojes de los teléfonos pueden diferir.
    if(prev?.stamp!==peer.greeting){
      if(seen.size>200)for(const [id,record] of seen)if(record.until+15000<now)seen.delete(id);
      prev={stamp:peer.greeting,until:now+3800};seen.set(peer.playerId,prev);
      speak(peer.phrase,peer.avatar,scene,false);
    }
    return prev.until>now?phrase(peer.phrase):'';
  }
  function sendPhrase(code){
    if(!phrase(code))return;
    if(!S.greet(code)){
      $('rec-chat-msg').textContent='Espera a que se conecte la sala.';return;
    }
    const room=hooks.scene();close();own={room,code,until:Date.now()+3800};speak(code,profile.avatar,room,true);
  }
  function chat(){
    body.innerHTML='<div class="rec-chatbar"><p id="rec-chat-msg" role="status"></p>'+
      '<button data-act="sound" aria-label="Sonido del juego" type="button"></button></div><div class="rec-chat">'+
      Object.entries(phrases).map(([code,text])=>'<button data-act="say" data-id="'+code+'">'+text+'</button>').join('')+'</div>'+
      '<p class="rec-foot">Solo las frases de aquí. Las escuchan quienes están en el mismo lugar con sonido.</p>';
    let last='';
    function refresh(){
      const wait=Math.ceil(S.readyToSpeak()/1000),connected=S.recess(),sound=hooks.sound(),signature=[wait,connected,sound].join('-');
      if(last===signature)return;
      last=signature;
      const toggle=body.querySelector('[data-act=sound]');
      toggle.setAttribute('aria-pressed',String(sound));toggle.textContent=sound?'♫ Sonido':'Activar sonido';
      $('rec-chat-msg').textContent=wait?'Otra frase en '+wait+' s':connected?'¿Qué quieres decir?':'Conectando a la sala…';
      body.querySelectorAll('[data-act=say]').forEach(b=>{b.disabled=!!wait||!connected&&b.dataset.id!=='hola';});
    }
    refresh();ticker=setInterval(refresh,250);focus();
    const context=hooks.context();
    if(context&&hooks.sound())void buffer(profile.avatar==='girl'?'girl':'boy',context);
  }
  // Solo se conserva el diseño del propietario. Evitar que una lectura tardía reemplace un diseño nuevo.
  function remember(code){
    pine=code;
    if(pineKey)try{localStorage.setItem(pineKey,code);return true;}catch{}
    return false;
  }
  async function readPine(){
    if(!cloudPine())return;
    const ticket=pineVersion;
    try{
      const r=await S.recessData('pine');
      if(ticket===pineVersion&&T.valid(r.design))remember(r.design);
    }catch{} // Si no hay conexión, conservar la última copia del dispositivo.
  }
  async function savePine(code){
    const ticket=++pineVersion,stored=remember(code);
    const local=stored?'Guardado en este dispositivo.':'Se verá durante esta partida.';
    if(!cloudPine())return local;
    try{
      const r=await S.recessData('pine',code);
      if(ticket===pineVersion&&r.design===code)return '¡Guardado con tu ID! Búscalo en la explanada.';
    }catch{}
    return local+' Vuelve a guardar para subirlo a la nube.';
  }
  function join(key,user){
    reset();profile=user;
    if(cloudPine()&&key&&window.frameElement?.dataset?.maquinita!=='escolar'){
      pineKey='insurgentes-recreo-pino-1-'+key;
      try{const cached=localStorage.getItem(pineKey);if(T.valid(cached))pine=cached;}catch{}
    }
    fetchingPine=readPine();
    $('rec-links').hidden=false;$('map-ranking').hidden=!canRank();
    if($('map-court-tree'))$('map-court-tree').hidden=false;
  }
  function reset(){
    window.PinoCancha?.reset();
    if(isOpen())close();
    tables?.reset();stopVoice();media?.destroy();media=null;seen.clear();own=profile=fetchingPine=null;
    pineKey=pine='';pineVersion++;
    if($('map-court-tree'))$('map-court-tree').hidden=true;
    $('rec-links').hidden=true;$('chat-quick').hidden=true;
    $('map-recreo').textContent='Recreo · Juegos y retos';
  }
  function hud(enabled){
    const visible=enabled&&available(),quick=$('chat-quick');
    if(quick.hidden===visible)quick.hidden=!visible;
    if(voice&&voice.room!==hooks.scene())stopVoice();
  }
  const rankGroups=[['6B','6.º B','Emilio'],['3A','3.º A','Ángel']];
  function showMyPlace(){
    const area=$('rec-board-scroll'),row=area?.querySelector('.rec-me');
    if(!row)return;
    const head=area.querySelector('thead').offsetHeight;
    const top=row.getBoundingClientRect().top-area.getBoundingClientRect().top;
    area.scrollTop+=top-head-Math.max(0,(area.clientHeight-head-row.offsetHeight)/2);
  }
  function drawRanks(boards){
    const pts=n=>n.toLocaleString('es-MX')+' pts';
    const area=$('rec-board-scroll'),jump=$('rec-me-jump'),msg=$('rec-rank-msg');
    const table=document.createElement('table');
    table.className='rec-ranks';table.setAttribute('aria-label','Puntos del juego por grupo');
    const header=table.createTHead().insertRow(),list=table.createTBody();
    const places=[0,0];
    let mine='',ownLabel='';
    // Las cabeceras usan las etiquetas del juego. Los nombres solo se insertan como texto.
    for(const [id,label,teacher] of rankGroups){
      const group=boards?.[id];
      if(!Array.isArray(group?.rows)||!Number.isSafeInteger(group.total)||group.total<0)throw Error('Sin lista');
      const th=document.createElement('th');
      th.scope='col';th.dataset.group=id;
      th.innerHTML='<div><span>'+label+' <small>· '+teacher+'</small></span><strong>'+pts(group.total)+'</strong></div>';
      header.append(th);
    }
    const count=Math.max(1,...rankGroups.map(([id])=>boards[id].rows.length));
    for(let i=0;i<count;i++){
      const tr=list.insertRow();
      rankGroups.forEach(([id,label],col)=>{
        const td=tr.insertCell(),rows=boards[id].rows,row=rows[i];
        if(!row){
          if(!i){td.className='rec-no-points';td.textContent='Aún sin puntos';}
          return;
        }
        if(!Number.isSafeInteger(row.points)||row.points<0||typeof row.name!=='string')throw Error('Fila inválida');
        if(!i||row.points!==rows[i-1].points)places[col]=i+1;
        const rank=places[col];
        const cell=document.createElement('div'),badge=document.createElement('b'),
          name=document.createElement('span'),value=document.createElement('strong');
        cell.className='rec-rank-row';
        if(row.points&&rank<=3)cell.dataset.top=String(rank);
        badge.textContent=row.points?String(rank):'–';
        name.textContent=row.name;value.textContent=pts(row.points);
        if(row.me&&id===profile.group){
          td.className='rec-me';td.setAttribute('aria-current','true');
          const you=document.createElement('em');you.textContent='Tú';name.append(' ',you);
          mine=row.points?'Mi lugar · '+rank+'.º':'Mis puntos';ownLabel=label;
        }
        cell.append(badge,name,value);td.append(cell);
      });
    }
    const top=area.scrollTop;
    area.replaceChildren(table);area.hidden=false;area.scrollTop=top;
    jump.hidden=!mine;
    jump.textContent=mine;
    jump.setAttribute('aria-label','Ver mi lugar en '+ownLabel);
    msg.hidden=!!mine;msg.textContent=mine?'':'Puntos del juego';
  }
  async function ranking(){
    const ticket=++rankRequest;
    if(!$('rec-board-scroll')){
      body.innerHTML='<div class="rec-rank-tools"><button data-act="mine" id="rec-me-jump" hidden></button>'+
        '<p role="status" id="rec-rank-msg"></p><button data-act="refresh">Actualizar</button></div>'+
        '<div id="rec-board-scroll" tabindex="0" data-keyboard-scroll role="region" aria-label="Listas de puntajes" hidden></div>'+
        '<p class="rec-foot">Los empates comparten lugar. El total de cada grupo incluye los puntos de invitados.</p>';
    }
    const refresh=body.querySelector('[data-act=refresh]'),msg=$('rec-rank-msg'),area=$('rec-board-scroll');
    refresh.disabled=true;
    area.setAttribute('aria-busy','true');
    $('rec-me-jump').hidden=true;msg.hidden=false;msg.textContent='Consultando puntos…';
    try{
      const data=await S.recessData('classBoard');
      if(ticket!==rankRequest)return;
      if(!canRank()||data.group!==profile.group)throw Error('Sin acceso');
      drawRanks(data.boards);
    }catch(e){
      if(ticket!==rankRequest)return;
      if(!canRank()||e.code==='expired'||e.code==='forbidden'){
        area.replaceChildren();area.hidden=true;msg.textContent='Entra con tu cuenta escolar.';
      }else msg.textContent=area.hidden?'No se pudo cargar. Intenta de nuevo.':'Sin conexión. Se muestra la última consulta.';
    }
    if(ticket===rankRequest){
      area.setAttribute('aria-busy','false');
      refresh.disabled=false;focus(refresh);
    }
  }
  const drawings={
    chat:'<path fill="#dfeeda" d="M3 5h34v24H19l-9 7v-7H3Z"/><path d="M10 17h1m8 0h1m8 0h1" stroke-width="4"/>',
    basket:'<circle cx="20" cy="20" r="17" fill="#ff9147"/><path fill="none" d="M20 3v34M3 20h34M10 6q13 13 0 28M30 6Q17 19 30 34"/>',
    court:'<path fill="#ffbb51" d="M15 33h10v5H15z"/><path fill="#159768" d="m20 4-11 14h4L6 26h5l-8 8h34l-8-8h5l-7-8h4Z"/><path fill="#ffe47a" d="m20 0 2 5 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z"/><path d="m12 23q9 3 15-2" fill="none" stroke="#ffe596"/><circle cx="13" cy="27" r="3.3" fill="#ff5e66"/><circle cx="25" cy="19" r="3.1" fill="#ffed76"/><circle cx="27" cy="30" r="3.5" fill="#92e0ff"/>',
    pino:'<path d="M17 34h6v4h-6z" fill="#c98556"/><path fill="#50c08e" d="M20 3 9 17h4L6 26h5l-8 9h34l-8-9h5l-7-9h4Z"/><path fill="#ffd65b" d="m20 1 2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z"/><path d="M12 26q7 4 16-4" fill="none" stroke="#ffee93"/>',
    tabla:'<path fill="#ffc247" d="M13 5H4q0 13 12 13m11-13h9q0 13-12 13"/><path fill="#ffdb76" d="M10 3h20q0 17-8 20v6l7 5v2H11v-2l7-5v-6Q10 20 10 3Z"/><path d="m17 12 4-3v8m-3 0h5" fill="none"/>',
    diez:'<path fill="#64caba" d="M2 9 21 3l8 26-19 6Z"/><path fill="#ef766d" d="m17 4 20 4-5 28-20-4Z"/><path d="m21 12 10 2-9 13" fill="none" stroke="#fff6c2" stroke-width="3.5"/>',
    ajedrez:'<path fill="#fff4bb" d="M7 36v-5h3c3-9 12-9 10-15l-7 5-6-3L18 6V2q16 5 14 28l2 2v4Z"/><path d="M10 30h21M18 11h1"/>',
    tomatodo:'<path fill="#ffbe47" d="m17 3 6 0v7l11 5v11L20 38 6 26V15l11-5Z"/><path d="m6 15 14 5 14-5M20 20v18M6 26l14 4 14-4" fill="none"/>'
  };
  const icon=id=>'<svg viewBox="0 0 40 40" class="rec-icon" aria-hidden="true" stroke="#153d40" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.2">'+drawings[id]+'</svg>';
  function hub(){
    const hints={chat:'12 frases con voz',basket:'Cinco tiros',court:'Cancha · Compartido',pino:pine?'Personal · Encendido':'Personal · Teatro',tabla:'6.º B y 3.º A',
      diez:'Insurgentes · Cartas',ajedrez:'Mesa · 1 o 2',tomatodo:'Gira la pirinola'};
    body.innerHTML='<div class="rec-grid">'+['basket','diez','ajedrez','tomatodo','court','chat','pino','tabla']
      .filter(id=>id!=='tabla'||canRank()).map(id=>'<button data-act="go" data-id="'+id+'">'+icon(id)+
        '<span>'+(id==='diez'?'¡Me queda una!':id==='court'?'Pino de todos':id==='pino'?'Mi pino':titles[id])+'<small>'+hints[id]+'</small></span></button>').join('')+'</div>'+
      '<p class="rec-foot">'+(tables.count()?'Hay mesas abiertas. Entra a jugar con tus compañeros.':'Para jugar de dos, abran el mismo juego en ambos dispositivos.')+'</p>';
    focus();
  }
  function focus(el){
    const first=el||body.querySelector('button:enabled')||$('rec-back');
    if(first?.isConnected&&!first.disabled)first.focus({preventScroll:true});
  }
  function stop(){
    if(activeTable()||screen==='basket')window.MusicaMesas?.hide();
    if(activeTable())tables.stop();
    if(task?.stop)task.stop();
    rankRequest++;task=null;clearInterval(ticker);ticker=0;
  }
  function close(){
    if(!isOpen())return;
    stop();screen='';body.replaceChildren();dialog.close();
    hooks.changed();$('world')?.focus({preventScroll:true});
  }
  function back(){
    if(activeTable()&&tables.back())return;
    if(screen==='hub')close();else go('hub');
  }
  function style(name,phase){
    dialog.dataset.rec=name;
    if(activeTable())window.MusicaMesas?.play(phase==='play');
  }
  function go(kind){
    if(kind==='tomatodo'){close();window.MesasAula.open('tomatodo');return;}
    if(!Object.hasOwn(titles,kind)||kind==='tabla'&&!canRank())return;
    stop();screen=kind;style(kind);
    dialog.dataset.activity=kind;
    $('rec-heading').textContent=titles[screen];$('rec-back').hidden=kind==='hub';
    body.replaceChildren();body.scrollTop=dialog.scrollTop=0;
    if(kind==='hub')hub();
    if(kind==='chat')chat();
    if(kind==='tabla')void ranking();
    if(activeTable()||kind==='basket')window.MusicaMesas?.show(kind,dialog.querySelector('[data-act=close]'));
    if(kind==='basket'){task=T.basketball(body,hooks,tables.effects);focus();}
    if(kind==='court'){
      task=window.PinoCancha.open(body,hooks);
      S.wake();
      focus(body.querySelector('[data-act=piece][aria-pressed=true]'));
    }
    if(kind==='emilio'){
      body.innerHTML='<div class="rec-emilio"><canvas width="96" height="128" aria-hidden="true"></canvas>'+
        '<div><strong>¿Qué jugamos?</strong><p>Practica dos sumas o encuentra las parejas en el memorama.</p></div></div>'+
        '<button class="rec-main rec-lesson" data-act="sums"><b>+</b> Sumas con Emilio</button>'+
        '<button class="rec-lesson" data-act="memo">Jugar memorama</button>';
      hooks.emilioPortrait(body.querySelector('canvas'));focus();
    }
    if(kind==='pino'){
      const owner=profile;
      const paint=()=>{
        if(screen!=='pino'||owner!==profile||task)return;
        task=T.decorate(body,pine,savePine,hooks);focus();
      };
      if(!fetchingPine||pine)paint();
      else{
        body.textContent='Buscando tus adornos…';
        void Promise.race([fetchingPine,new Promise(done=>setTimeout(done,1300))]).then(paint);
      }
    }
    if(activeTable())tables.start(kind);
  }
  function open(kind='hub'){
    if(!available()||(kind==='tabla'&&!canRank())||window.SchoolPartidas?.isOpen()||window.SchoolPartidas?.inTeam())return false;
    if(!isOpen()){
      S.closePanel();hooks.closeMap();viewport();dialog.showModal();hooks.changed();
    }
    go(kind);return true;
  }
  function click(e){
    const b=e.target.closest('button[data-act]');
    if(!b||b.disabled||!isOpen())return;
    const {act,id,n}=b.dataset;
    if(act==='close')return close();
    if(act==='back')return back();
    if(act==='go')return go(id);
    if(act==='sound')return hooks.enable(!hooks.sound());
    if(act==='say')return sendPhrase(id);
    if(act==='refresh')return void ranking();
    if(act==='mine')return showMyPlace();
    if(act==='shoot')return task?.shoot();
    if(screen==='court'||screen==='pino')return task?.act(act,+n);
    if(screen==='emilio'&&(act==='sums'||act==='memo')){
      close();return act==='sums'?hooks.lesson():hooks.emilioMemory();
    }
    if(activeTable())tables.act(act,+n,id);
  }
  const arrows={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
  function key(e){
    if(e.key==='Escape'||e.key.toLowerCase()==='e'){if(!e.repeat)back();return true;}
    if(e.key===' '){
      if(!e.repeat){
        const el=document.activeElement;
        if(dialog.contains(el)&&el.tagName==='BUTTON')el.click();else back();
      }
      return true;
    }
    if(screen==='tabla'&&(e.key==='ArrowUp'||e.key==='ArrowDown')){
      $('rec-board-scroll').scrollTop+=e.key==='ArrowDown'?65:-65;return true;
    }
    if(activeTable()&&Object.hasOwn(arrows,e.key)&&tables.arrow(...arrows[e.key]))return true;
    return window.SchoolKeyboard.key(e,dialog,{defaultTarget:body.querySelector('button:enabled')});
  }
  function pad(x,y,confirm,cancel,time,menu){
    if(cancel)return back();
    if(screen==='tabla'&&!confirm&&Math.abs(y)>.45){$('rec-board-scroll').scrollTop+=y*9;return;}
    if(activeTable()&&!confirm&&Math.max(Math.abs(x),Math.abs(y))>.4&&document.activeElement?.dataset?.act==='square'){
      if(time<padRepeat)return;
      padRepeat=time+170;
      if(Math.abs(x)>Math.abs(y)?tables.arrow(Math.sign(x),0):tables.arrow(0,Math.sign(y)))return;
    }else padRepeat=0;
    menu?.(dialog,x,y,confirm,time,body.querySelector('button:enabled'));
  }
  function viewport(){
    const h=Math.min($('game-shell').clientHeight||innerHeight,window.visualViewport?.height||innerHeight);
    dialog.style.setProperty('--rec-height',h+'px');
  }
  function init(config){
    hooks=config;dialog=document.createElement('dialog');
    dialog.id='rec-dialog';dialog.setAttribute('aria-labelledby','rec-heading');dialog.setAttribute('data-juego','');
    dialog.innerHTML='<header><button data-act="back" id="rec-back" aria-label="Volver al recreo">‹</button>'+
      '<h2 id="rec-heading"></h2><button data-act="close" aria-label="Cerrar y volver a la escuela">×</button></header><div id="rec-body"></div>';
    $('game-shell').append(dialog);body=$('rec-body');
    viewport();
    if(window.ResizeObserver)new ResizeObserver(viewport).observe($('game-shell'));
    window.visualViewport?.addEventListener('resize',viewport);
    tables=window.RecreoMesas.create({body,hooks,style,focus,close,icon});
    dialog.addEventListener('click',click);
    dialog.addEventListener('cancel',event=>{event.preventDefault();back();});
    $('chat-quick').addEventListener('click',()=>open('chat'));
    $('map-recreo').addEventListener('click',()=>open());
    $('map-court-tree')?.addEventListener('click',()=>open('court'));
    $('map-ranking').addEventListener('click',()=>open('tabla'));
    document.addEventListener('visibilitychange',()=>{if(document.hidden){stopVoice();tables.silence();}});
    window.addEventListener('blur',()=>tables.focusAudio(false));
    window.addEventListener('focus',()=>tables.focusAudio(true));
    window.addEventListener('pagehide',()=>tables.silence());
    const sheet=new Image(),path='assets/ajedrez.webp';
    sheet.onload=()=>{
      dialog.style.setProperty('--rec-sheet','url("'+sheet.src+'")');
      dialog.classList.add('rec-pieces');
    };
    sheet.src=window.SchoolAssets?.url(path)||path;
  }
  window.SchoolRecreo={init,join,reset,hud,open,isOpen,close,available,canRank,phrase,talk,key,pad,
    request:()=>tables?.request(),atTable:()=>!!tables?.atTable(),
    receive(data,sent){
      tables?.receive(data,sent);
      if(profile&&$('map-ranking').hidden===canRank())$('map-ranking').hidden=!canRank();
    },
    nearby(state){const spot=A.nearby(state);return spot?.id==='scoreboard'&&!canRank()?null:spot;},
    onSound(enabled){if(!enabled){stopVoice();tables?.silence();}},
    round(quiz){
      if(quiz.round)return;
      const tasks=T.additions(profile?.group==='6B');
      // La nube guarda el acierto, sin el enunciado. Al reanudar, mostrar el logro
      // sin marcar como resuelta otra suma que el alumno aún no ha visto.
      if(quiz.correct)tasks[quiz.index]={text:'Ya resolviste esta suma. ¡Sigue adelante!',options:[],answer:-1,hint:''};
      Object.defineProperty(quiz,'round',{value:tasks});
    },
    drawPine(c,a){A.pine(c,a,pine);}
  };
})();
