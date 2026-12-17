(function(){
  'use strict';
  const $=id=>document.getElementById(id),menu=$('arcade-dialog'),dialog=$('saltos-dialog');
  const keyboard=window.SchoolKeyboard,board=$('sal-board'),canvas=$('saltos-canvas');
  const ctx=canvas.getContext('2d',{alpha:false}),answers=Array.from(dialog.querySelectorAll('[data-saltos-answer]'));
  const buttons=Array.from(dialog.querySelectorAll('[data-sal-key]'));
  const recordKey='insurgentes-mario1-v1',keys=new Set(),pointers=new Map();
  let quickStep=null;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const dependencies=['mundos','engine','art','enemigos','premios','escena','fx','audio'];
  const names={star:'Invencible',wing:'Doble salto',magnet:'Imán',flower:'Flor de fuego',yoshi:'Yoshi',life:'Vida extra',mushroom:'Super Mario'};
  const advice={star:'Atraviesa enemigos',wing:'Vuelve a saltar en el aire',magnet:'Atrae monedas',flower:'Disparo automático',
    yoshi:'Come enemigos y flota al mantener el salto',life:'Ganaste una vida',mushroom:'Rompe ladrillos y resiste un golpe'};
  const stages=Array.from($('sal-stages').children);
  const neutral='Flechas para elegir · Enter o A para jugar';
  const fx={bits:[],lick:0,hit:null,reduced:reduced.matches};
  const sound=()=>window.SaltosAudio;
  let callbacks=null,phase='',s=null,loading=null,launch=0,waiting=false,unlocked=1,best=0;
  let joystick=0,heldA=false,heldDown=false,edge=false,blockedA=false,selection=-1,previousDirection=0;
  let lastQuestion=null,tip='',until=0,beat=-1,previousPowerTick=-1;
  const text=(id,v)=>{const n=$(id),str=String(v);if(n.textContent!==str)n.textContent=str;};
  const isOpen=()=>Boolean(phase);
  function clear(){
    keys.clear();pointers.clear();taps.clear();quickStep=null;joystick=0;heldA=heldDown=edge=false;
    for(const b of buttons)b.classList.remove('pressed');
    selection=-1;previousDirection=0;
  }
  function resetFx(){
    fx.bits.length=0;fx.lick=0;fx.hit=null;lastQuestion=null;tip='';until=0;beat=-1;previousPowerTick=-1;
    $('sal-powers').hidden=true;
  }
  function records(){
    try{
      const data=JSON.parse(callbacks.recordStore?.readRecord(recordKey)||'{}');
      unlocked=Number.isInteger(data.level)&&data.level>=1&&data.level<=4?data.level:1;
      best=Number.isSafeInteger(data.best)&&data.best>0?data.best:0;
    }catch{unlocked=1;best=0;}
  }
  function save(){
    if(!s)return;
    const level=Math.max(unlocked,Math.min(4,s.phase==='clear'?s.level+1:s.level));
    if(s.score<=best&&level===unlocked)return;
    best=Math.max(best,s.score);unlocked=level;
    try{callbacks.recordStore?.writeRecord(recordKey,JSON.stringify({best,level}));}catch{}
  }
  // Request the game only on the first visit to this menu. Script tags are
  // fetched concurrently but evaluated in order, with the current release hashes.
  function load(){
    if(!loading)loading=Promise.all(dependencies.map(name=>window.SchoolAssets.load('saltos-'+name+'.js')))
      .then(()=>{
        for(const key of ['Engine','Mundos','Art','Enemigos','Premios','Escena','FX','Audio'])
          if(!window['Saltos'+key])throw Error(key);
      }).catch(error=>{loading=null;throw error;});
    return loading;
  }
  function mazeCover(){
    const surface=document.createElement('canvas'),target=$('pac-cover');
    surface.width=420;surface.height=460;
    const demo=window.PacmanGame.createState();
    demo.player.x=6;demo.player.y=9;demo.player.dir='right';
    window.PacmanGame.draw(demo,surface.getContext('2d'),{reducedMotion:true});
    const c=target.getContext('2d');c.imageSmoothingEnabled=false;
    c.drawImage(surface,82,119,256,132,0,0,256,132);
  }
  function prepare(play){
    waiting=play;
    const id=++launch;
    if(play)text('arcade-notice','Preparando Mario…');
    load().then(()=>{
      if(id!==launch||phase!=='menu')return;
      window.SaltosEscena.cover($('mario-cover'));
      waiting=false;text('arcade-notice',neutral);
      if(play)startMario();
    }).catch(()=>{
      if(id!==launch||phase!=='menu')return;
      waiting=false;text('arcade-notice','No cargó Mario. Toca su tarjeta para reintentar.');
    });
  }
  let island=null,entering=false;
  const moduleFor=async path=>import(new URL(window.SchoolAssets.url(path),document.baseURI).href);
  const islandOpen=()=>phase==='island';
  function islandReset(){
    if(!island)return;
    if(islandOpen()){island.close();phase='menu';}
    island.dispose();island=null;
  }
  async function enterIsland(){
    if(phase!=='menu'||callbacks.team||entering)return;
    const id=++launch;
    entering=true;waiting=false;
    text('arcade-notice','Preparando la isla…');
    try{
      if(!island){
        const [game,...parts]=await Promise.all(['isla-juego.js','servidor/src/isla-base.mjs','isla-motor.js',
          'isla-arte.js','isla-graficos.js','isla-personas.js','isla-red.js'].map(moduleFor));
        if(id!==launch||phase!=='menu')return;
        island=game.create(...parts);
      }
      if(id!==launch||phase!=='menu')return;
      clear();menu.close();phase='island';
      island.open({...callbacks,exit:back});
    }catch(err){
      if(id!==launch)return;
      islandReset();phase='menu';if(!menu.open)menu.showModal();
      text('arcade-notice',err.message?.includes('WebGL')?err.message:'No cargó la isla. Toca para volver a intentar.');
      console.warn('Isla',err);
    }finally{entering=false;}
  }
  function showMenu(selected){
    $('arcade-isla').disabled=!!callbacks.team;
    if(!callbacks.team)moduleFor('isla-arte.js').then(a=>a.cover($('isla-cover'))).catch(()=>{});
    sound()?.stop();clear();phase='menu';s=null;waiting=false;resetFx();callbacks.music.stopVoices();
    if(dialog.open)dialog.close();
    menu.showModal();keyboard.focus($('arcade-'+selected),false);
    text('arcade-notice',neutral);mazeCover();prepare(false);
  }
  function open(options){
    if(phase)return;
    callbacks=options;unlocked=1;best=0;records();showMenu(options.selected||'mario');
  }
  function close(maze=false){
    if(!phase)return;
    if(islandOpen())island.close();
    sound()?.stop();launch++;save();clear();phase='';s=null;waiting=false;resetFx();
    if(dialog.open)dialog.close();if(menu.open)menu.close();
    window.SaltosEscena?.clear();
    const out=callbacks;callbacks=null;
    if(maze)out.playMaze();else out.onClose();
  }
  function back(){
    if(phase==='menu'){close();return;}
    if(islandOpen()){island.close();showMenu('isla');return;}
    if(!s)return;
    save();showMenu('mario');
  }
  function startMario(){
    if(phase!=='menu')return;
    s=window.SaltosEngine.create({level:unlocked});
    const icons=$('sal-collection').getContext('2d');
    icons.clearRect(0,0,218,32);icons.imageSmoothingEnabled=false;
    ['mushroom','flower','yoshi','star','wing','magnet','life'].forEach((power,i)=>
      window.SaltosPremios.icon(icons,power,16+i*31,16,23));
    menu.close();dialog.showModal();panel('ready');
  }
  function panel(next){
    clear();phase=next;callbacks.music.stopVoices();
    if(next!=='playing')sound().stop(next==='paused');
    if(next==='ready'||next==='playing')sound().warm(callbacks.music,s);
    $('sal-voice').hidden=!['ready','paused'].includes(next)||!window.speechSynthesis;
    syncVoice();
    const playing=phase==='playing',level='1-'+s.level;
    $('sal-panel').hidden=playing;$('sal-pad').hidden=!playing;
    $('saltos-pause').disabled=!playing&&phase!=='paused';
    dialog.dataset.mode=phase;
    text('sal-stage-name',s.name);
    stages.forEach((node,i)=>{
      node.classList.toggle('now',s.level===i+1);
      node.classList.toggle('done',i+1<s.level||i+1===s.level&&['clear','won'].includes(phase));
    });
    $('sal-prizes').hidden=phase!=='ready';
    $('saltos-pause').setAttribute('aria-label',phase==='paused'?'Continuar':'Pausa');
    $('sal-reset').hidden=!['ready','over','paused'].includes(phase)||s.level===1;
    if(!playing){
      const results=s.score.toLocaleString('es-MX')+' puntos · '+s.correct+' '+(s.correct===1?'suma resuelta':'sumas resueltas');
      const copy={
        ready:['Mario 1 · '+s.name,'Mantén una flecha para correr. Mantén el salto para llegar más alto.',
          'Salta bajo la respuesta o toca el número de abajo. ¡Cada acierto te da un poder!',s.level>1?'Seguir en '+level:'Jugar'],
        paused:['Pausa · '+level,results,'Flechas y Enter para saltar. Para elegir una suma, mantén ↓ y usa ← → y Enter.','Continuar'],
        clear:['¡Superaste el '+level+'!',results,'Sigue en '+window.SaltosEngine.names[s.level]+'.','Ir al 1-'+(s.level+1)],
        over:['¡Buen intento!',results,'Vuelve a empezar el nivel con tres vidas.','Reintentar'],
        won:['¡Castillo superado!',results,'Completaste el mundo 1. Récord en este equipo · '+best.toLocaleString('es-MX'),'Jugar de nuevo']
      }[phase];
      text('sal-heading',copy[0]);text('sal-copy',copy[1]);text('sal-extra',copy[2]);text('saltos-start',copy[3]);
      keyboard.focus($('saltos-start'),false);
    }else{
      keyboard.clear();canvas.focus({preventScroll:true});lastQuestion=null;
    }
    resize();
  }
  function confirm(reset=false){
    if(!s||phase==='playing')return;
    if(reset||phase==='won'||phase==='over'){
      save();s=window.SaltosEngine.create({level:reset||phase==='won'?1:s.level});resetFx();
    }else if(phase==='clear'){
      window.SaltosEngine.next(s);resetFx();
    }
    const resuming=phase==='paused'&&!reset;
    if(!resuming)sound().stop();
    panel('playing');sound().sync(callbacks.music,s);
    sound().fx({type:resuming?'resume':'start'});
  }
  function syncVoice(){
    const on=sound().voiceOn();
    $('sal-voice').setAttribute('aria-pressed',String(on));
    text('sal-voice',on?'Voz activada':'Voz apagada');
  }
  $('sal-voice').addEventListener('click',()=>{sound().toggleVoice();syncVoice();});
  function pause(){
    if(phase==='playing'){save();panel('paused');sound().fx({type:'pause'});}
    else if(phase==='paused')confirm();
  }
  function resize(){
    if(!s||!dialog.open)return;
    const w=board.clientWidth,h=board.clientHeight;
    if(!w||!h)return;
    // Internal resolution is constant regardless of device pixel ratio.
    const width=Math.max(274,Math.min(600,Math.round(w*270/h)));
    if(canvas.width!==width)canvas.width=width;
    s.viewWidth=width;
    const z=s.segment;
    s.camX=Math.max(z.left,Math.min(s.camX,z.right-width));
    if(s.player.x<s.camX||s.player.x+24>s.camX+width)
      s.camX=Math.max(z.left,Math.min(s.player.x-width*.36,z.right-width));
    render();
  }
  if(window.ResizeObserver)new ResizeObserver(resize).observe(board);
  window.addEventListener('resize',resize);
  canvas.addEventListener('contextrestored',resize);

  function message(value,seconds=2.8){tip=value;until=s.time+seconds;}
  function burst(e){
    // Keep the prize above the rider, even while a second power is active.
    const x=e.x,y=Math.max(s.camY+25,e.y-(e.type==='correct'?34:6));
    if(e.power)fx.bits.push({icon:e.power,x,y,vx:0,vy:-50,g:33,life:1.15});
    if(reduced.matches)return;
    const n=e.power?13:6;
    for(let i=0;i<n&&fx.bits.length<64;i++){
      const a=i*6.283/n;
      fx.bits.push({x,y,vx:Math.cos(a)*52,vy:Math.sin(a)*66-25,life:.42+i*.012,g:145,
        color:e.type==='break'?'#c2592f':['#ffe152','#ff8666','#56fff6','#fff'][i%4],glow:e.type!=='break'});
    }
  }
  // The room's existing arcade awards represent one correct sum and one
  // pack of 25 collectibles. The score inside Mario is a separate record.
  function award(type){
    if(window.SchoolSala?.repeatScores?.()){
      window.SchoolGamePoints?.record(type==='correct'?'play:pacman-sum':'play:pacman-dots');
    }else if(type==='correct'&&[1,3,5,10].includes(s.correct)){
      window.SchoolGamePoints?.record('pacman:'+s.correct);
    }
  }
  function notes(pitches,spacing=.04,volume=.05){
    const m=callbacks.music;
    if(!m.enabled||!m.ready||m.paused||!m.context||!m.note)return;
    const now=m.context.currentTime;
    pitches.forEach((key,i)=>m.note(key,now+i*spacing,.095,volume,'square'));
  }
  const tunes=[
    [72,0,76,79,81,79,0,76,74,71,0,74,77,0,76,74,72,76,81,0,84,83,81,0,77,74,71,67,72,0,0,0],
    [57,0,69,64,0,60,0,64,59,0,71,65,0,62,0,65,60,0,72,67,0,64,0,67,59,62,65,71,68,0,0,0],
    [79,81,83,0,86,0,83,79,81,0,76,0,79,76,74,0,72,76,79,0,84,83,0,79,81,79,76,74,72,0,0,0],
    [57,64,60,64,57,64,60,64,56,65,62,65,56,65,62,65,53,60,57,60,53,60,57,60,52,59,56,59,64,0,62,0]
  ];
  function song(){
    const n=Math.floor(s.time*6.7);
    if(n===beat)return;
    beat=n;
    const theme=s.segment.theme,melody=tunes[theme-1],note=melody[n%32];
    if(note)notes([note],.03,.018);
    if(n%4===0)notes([(melody[n%32]||72)-24],.04,.026);
  }
  function events(){
    for(const e of s.events){
      if(e.type!=='over'&&e.type!=='clear'&&e.type!=='won')sound().fx(e);
      if(e.type==='correct'||e.type==='wrong'||e.type==='timeout'){
        sound().hush();
        if(e.hitBlock&&lastQuestion){
          const box=e.hitBlock,good=e.type==='correct';
          fx.hit={box,good,value:lastQuestion.answers[e.index],time:.34,max:.34,still:reduced.matches};
          if(!reduced.matches)burst({x:box.x+box.w/2,y:box.y+3,type:good?'coin':'break'});
        }
      }
      if(e.power){
        burst(e);message((e.type==='correct'?e.a+' + '+e.b+' = '+e.answer+'  ·  ':'')+names[e.power]+' · '+advice[e.power],3.2);
      }
      switch(e.type){
        case 'coin':if(e.coins%25===0)award('coin');burst(e);break;
        case 'correct':award('correct');break;
        case 'wrong':case 'timeout':
          message((e.type==='timeout'?'Se acabó el tiempo. ':'Recuerda, ')+e.a+' + '+e.b+' = '+e.answer);break;
        case 'question':sound().hint();break;
        case 'eat':fx.lick=1;break;
        case 'stomp':case 'break':burst(e);break;
        case 'hit':case 'shield':message(e.type==='shield'?'Perdiste el escudo':'¡Inténtalo de nuevo!',1.35);break;
        case 'checkpoint':message('¡Punto de control!');break;
        case 'warp':fx.bits.length=0;fx.hit=null;message('¡Saliste de la tubería!');break;
        case 'clear':case 'won':case 'over':
          save();panel(e.type);
          if(e.type==='over')sound().fx(e);else sound().finish(e.type);
          break;
      }
    }
    s.events.length=0;
  }
  function hud(){
    const p=s.player,q=s.challenge;
    text('sal-sums',s.correct+' '+(s.correct===1?'acierto':'aciertos'));
    text('sal-level','1-'+s.level);text('sal-lives','♥ '+s.lives);
    text('sal-coins','×'+s.coins);text('sal-points',s.score);
    if(s.time*5>=previousPowerTick||s.time*5<previousPowerTick-1.1){
      previousPowerTick=s.time*5+1;
      const active=[];
      for(const key of ['yoshi','flower','star','wing','magnet'])if(p[key]>0)active.push(names[key]+' '+Math.ceil(p[key])+' s');
      $('sal-powers').hidden=!active.length;
      text('sal-powers',active.join('  ·  '));
    }
    if(phase!=='playing')return;
    if(q!==lastQuestion){
      if(!q)sound().hush();
      lastQuestion=q;selection=-1;
      if(q){
        text('sal-math',q.a+' + '+q.b+' = ?');
        answers.forEach((b,i)=>{b.textContent=q.answers[i];b.classList.remove('selected');});
      }
    }
    if($('sal-quiz').hidden===!!q){$('sal-quiz').hidden=!q;$('sal-tip').hidden=!!q;}
    if(q){
      text('sal-prompt',q.blocks.length?'Salta o toca la respuesta para ganar un poder':'Toca la respuesta para ganar un poder');
      text('sal-countdown',Math.ceil(q.time)+' s');
      $('sal-countdown').classList.toggle('urgent',q.time<4);
    }else{
      const help=s.level===2&&p.x<480?'Corre a la derecha para entrar al tubo →':
        s.level===2&&s.segment.left===5160?'Baja por la izquierda y sal por el tubo →':
        s.level===1&&s.segment.left===5040?'Baja por la derecha y entra al tubo →':
        s.level===2&&p.x>4260&&p.x<4660?'Entra por la boca inferior del tubo →':
        s.level===4?'Cruza el puente y toca el interruptor':
        s.level===3?'Usa las plataformas móviles':'Mantén el salto para llegar más alto';
      text('sal-tip',s.time<until?tip:help);
    }
  }
  function render(){fx.reduced=reduced.matches;hud();window.SaltosEscena.paint(ctx,s,fx,selection);}
  function answering(){
    return s?.challenge&&(heldDown||keys.has('arrowdown')||keys.has('s'));
  }
  function choose(step){
    if(!s?.challenge)return;
    selection=((selection<0?1:selection)+step+3)%3;
    sound().fx({type:'pick',index:selection});
    answers.forEach((b,i)=>b.classList.toggle('selected',i===selection));
  }
  function answer(i){
    if(phase!=='playing'||!s.challenge)return;
    window.SaltosEngine.answer(s,i);events();render();
    canvas.focus({preventScroll:true});
  }
  function tick(dt){
    if(islandOpen())return island.tick(dt);
    if(phase!=='playing'){
      if(callbacks&&(!callbacks.music.enabled||callbacks.music.paused))sound()?.mute();
      return;
    }
    const left=keys.has('a')||keys.has('arrowleft')||pressed('left');
    const right=keys.has('d')||keys.has('arrowright')||pressed('right');
    const jump=heldA||pressed('jump')||keys.has('enter')||keys.has(' ')||keys.has('w')||keys.has('arrowup');
    const axis=answering()?0:(left||right?Number(right)-Number(left):joystick);
    window.SaltosEngine.step(s,dt,{axis,jump:jump&&!answering(),jumpPressed:edge,down:!s.challenge&&(keys.has('arrowdown')||heldDown||keys.has('s'))});
    edge=false;fx.lick=Math.max(0,fx.lick-dt*4.5);
    for(let i=fx.bits.length-1;i>=0;i--){
      const b=fx.bits[i];b.life-=dt;
      if(b.life<=0){fx.bits.splice(i,1);continue;}
      b.x+=dt*b.vx;b.y+=dt*b.vy;b.vy+=dt*b.g;
    }
    if(fx.hit&&(fx.hit.time-=dt)<=0)fx.hit=null;
    if(s.phase==='playing'&&!sound().sync(callbacks.music,s))song();
    events();render();
  }

  function key(event){
    if(islandOpen())return island.key(event);
    const k=event.key.toLowerCase();
    if(k==='escape'||phase==='menu'&&k===' '){if(!event.repeat)back();return true;}
    if(phase==='menu'){
      if(k==='arrowleft'||k==='arrowright'){
        const games=['mario','pacman','isla'].map(n=>$('arcade-'+n)).filter(b=>!b.disabled);
        const idx=games.indexOf(document.activeElement);
        keyboard.focus(games[(idx+(k==='arrowright'?1:-1)+games.length)%games.length],false);
        return true;
      }
      return keyboard.key(event,menu,{defaultTarget:$('arcade-mario')});
    }
    if(k==='e'||k==='p'){if(!event.repeat)pause();return true;}
    if(phase!=='playing'){
      if(k===' '){if(!event.repeat)confirm();return true;}
      return keyboard.key(event,dialog,{defaultTarget:$('saltos-start')});
    }
    if(['1','2','3'].includes(k)){if(!event.repeat)answer(+k-1);return true;}
    if(!['arrowleft','arrowright','arrowdown','arrowup','w','a','s','d','enter',' '].includes(k))return false;
    if(event.repeat)return true;
    if(k==='enter'&&document.activeElement?.tagName==='BUTTON'&&dialog.contains(document.activeElement)){
      document.activeElement.click();return true;
    }
    if(answering()){
      if(k==='arrowleft'||k==='a'){choose(-1);return true;}
      if(k==='arrowright'||k==='d'){choose(1);return true;}
      if([' ','enter','arrowup','w'].includes(k)){answer(selection<0?1:selection);return true;}
    }
    keys.add(k);
    if(answering())choose(0);
    if([' ','enter','arrowup','w'].includes(k))edge=true;
    return true;
  }
  function release(k){
    if(islandOpen())return island.release(k);
    keys.delete(k);
    if((k==='arrowdown'||k==='s')&&selection!==-1)selectNone();
  }
  function selectNone(){selection=-1;for(const b of answers)b.classList.remove('selected');}
  function pad({x=0,y=0,confirm:go=false,jump=false,back:leave=false,pause:stop=false}={}){
    if(islandOpen())return island.pad(arguments[0]||{});
    if(leave){back();return;}
    const dx=Math.abs(x)>.4?Math.sign(x):0,dy=Math.abs(y)>.5?Math.sign(y):0;
    if(phase!=='playing'){
      const direction=dx||dy;
      if(direction&&direction!==previousDirection)key({key:direction>0?'ArrowRight':'ArrowLeft'});
      previousDirection=direction;
      if(go){blockedA=true;key({key:'Enter'});}
      else if(stop&&phase!=='menu')pause();
      return;
    }
    if(stop){pause();return;}
    if(!jump)blockedA=false;
    const was=heldDown;heldDown=dy>0;
    if(heldDown&&s.challenge){
      if(!was||selection<0)choose(0);
      if(dx&&dx!==previousDirection)choose(dx);
      if(go){blockedA=true;answer(selection<0?1:selection);}
    }else if(was)selectNone();
    previousDirection=dx;joystick=dx;heldA=jump&&!blockedA;
    if(go&&!blockedA)edge=true;
  }
  function held(action){
    for(const value of pointers.values())if(value.action===action)return true;
    return false;
  }
  function pressed(action){
    return held(action)||(quickStep?.action===action&&s.time<quickStep.end);
  }
  function updateKeys(){
    for(const b of buttons)b.classList.toggle('pressed',held(b.dataset.salKey));
  }
  // Convert client pixels through the same object-fit:contain viewport as
  // the renderer. A press on a black margin or between boxes is never a vote.
  function tileAt(ev){
    const q=s?.challenge;
    if(phase!=='playing'||!q?.blocks.length)return -1;
    const r=canvas.getBoundingClientRect();
    const fit=Math.min(r.width/canvas.width,r.height/canvas.height);
    if(!fit)return -1;
    const x=(ev.clientX-r.left-r.width/2)/fit+canvas.width/2+Math.round(s.camX);
    const y=(ev.clientY-r.top-r.height/2)/fit+canvas.height/2+Math.round(s.camY);
    return q.blocks.findIndex(b=>x>=b.x-2&&x<=b.x+b.w+2&&y>=b.y-2&&y<=b.y+b.h+2);
  }
  const taps=new Map();
  canvas.addEventListener('pointerdown',ev=>{
    if(ev.button!==0)return;
    const index=tileAt(ev);
    if(index<0)return;
    ev.preventDefault();canvas.setPointerCapture(ev.pointerId);
    taps.set(ev.pointerId,{index,q:s.challenge,x:ev.clientX,y:ev.clientY});
  });
  canvas.addEventListener('pointerup',ev=>{
    const t=taps.get(ev.pointerId);taps.delete(ev.pointerId);
    if(t&&t.q===s?.challenge&&Math.hypot(t.x-ev.clientX,t.y-ev.clientY)<=15)answer(t.index);
  });
  for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>taps.delete(e.pointerId));
  const walk=dialog.querySelector('.sal-walk');
  for(const b of buttons){
    b.draggable=false;
    const action=b.dataset.salKey;
    b.addEventListener('pointerdown',ev=>{
      if(phase!=='playing'||ev.button!==0)return;
      ev.preventDefault();b.setPointerCapture(ev.pointerId);
      pointers.set(ev.pointerId,{action,start:s.time});
      if(action==='jump')edge=true;
      else quickStep=null;
      updateKeys();
    });
    b.addEventListener('pointermove',ev=>{
      if(action==='jump'||!pointers.has(ev.pointerId))return;
      const hit=document.elementFromPoint(ev.clientX,ev.clientY);
      if(hit===walk)return; // let the finger cross the gap between arrows
      const other=hit?.closest('[data-sal-key]')?.dataset.salKey;
      const next=other==='left'||other==='right'?other:null;
      if(next!==pointers.get(ev.pointerId).action){
        pointers.set(ev.pointerId,{action:next,start:s.time});quickStep=null;updateKeys();
      }
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(type,ev=>{
      const contact=pointers.get(ev.pointerId);
      if(!contact)return;
      // Even a tap completed between animation frames takes a small step.
      if(type==='pointerup'&&contact.action&&contact.action!=='jump'&&s.time-contact.start<.065){
        quickStep={action:contact.action,end:contact.start+.065};
      }
      pointers.delete(ev.pointerId);updateKeys();
    });

    b.addEventListener('click',ev=>{
      if(ev.detail||phase!=='playing')return;
      if(action==='jump'){edge=true;return;}
      const key=action==='left'?'arrowleft':'arrowright';
      keys.add(key);setTimeout(()=>keys.delete(key),170);
    });
  }
  menu.addEventListener('cancel',e=>{e.preventDefault();back();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();back();});
  $('arcade-mario').addEventListener('click',()=>{if(!waiting)prepare(true);});
  $('arcade-isla').addEventListener('click',enterIsland);
  $('arcade-pacman').addEventListener('click',()=>close(true));
  $('arcade-exit').addEventListener('click',()=>close());
  $('saltos-back').addEventListener('click',back);
  $('saltos-start').addEventListener('click',()=>confirm());
  $('sal-reset').addEventListener('click',()=>confirm(true));
  $('saltos-pause').addEventListener('click',pause);
  answers.forEach((b,i)=>{
    b.addEventListener('click',()=>answer(i));
    b.addEventListener('pointerup',ev=>{
      if(ev.pointerType==='touch'&&!ev.isPrimary&&b.contains(document.elementFromPoint(ev.clientX,ev.clientY)))answer(i);
    });
  });
  function snapshot(){
    if(islandOpen())return island.snapshot();
    if(!s)return phase?{phase}:null;
    const q=s.challenge;
    return {phase,level:s.level,score:s.score,correct:s.correct,lives:s.lives,coins:s.coins,
      x:s.player.x,y:s.player.y,camX:s.camX,camY:s.camY,width:s.viewWidth,
      question:q?{a:q.a,b:q.b,answers:q.answers.slice(),blocks:q.blocks.map(b=>({...b}))}:null};
  }
  window.addEventListener('pagehide',()=>sound()?.stop());
  window.SaltosArcade={open,isOpen,close,key,release,pad,tick,snapshot,
    islandOpen,islandReset,
    islandRequest:()=>islandOpen()?island.request():null,
    islandReceive:(...args)=>{if(islandOpen())island.receive(...args);},
    suspend(){clear();if(islandOpen())island.suspend();if(phase==='playing')pause();}};
})();
