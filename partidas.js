/* Encuentros de la escuela. La sala decide la lista, los equipos, el reloj,
   los saltos y los goles. Ningún resultado local modifica el marcador escolar. */
(function () {
  'use strict';
  const games = {
    rope:'Cuerda de Dalila', football:'Fútbol en la cancha',
    memoangel:'Memorama de Ángel', memoemilio:'Memorama de Emilio',
    ingles:'Inglés', puntualidad:'Puntualidad', uniforme:'Uniformes', dibujo:'Dibujo',
    criss:'Limpieza con Criss', cesia:'Salón de Cesia', diana:'Salón de Diana',
    romina:'Escondidas', theater:'Baile en el teatro', trompo:'Trompo',
    pacman:'Laberinto', saltos:'Aventura de saltos'
  };
  const teams = ['Coral', 'Azul'];
  const colors = ['#ff7555', '#51caff'];
  const sport = game => game==='rope' || game==='football';
  const memory = game => game==='memoangel' || game==='memoemilio';
  const clamp = (x,min,max)=>Math.min(max, Math.max(min, x));
  const clock = ms => {
    const seconds=Math.max(0,Math.ceil(ms/1000));
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  };
  // Identical schedule on every device, independent of screen refresh rate.
  // Only the first 25 turns vary. Later turns cost O(1), even after hours.
  function ropeTurn(elapsed) {
    let turn=1, hit=1700, period=1700;
    if(elapsed>29000+75) {
      turn=25+Math.ceil((elapsed-29000-75)/580);
      period=580; hit=29000+(turn-25)*580;
    } else while(elapsed>hit+75) {
      turn++; period=Math.max(580,1700-(turn-1)*45); hit+=period;
    }
    const windowMs=Math.min(360,Math.floor(period*.46));
    return {turn,hit,period,windowMs,ready:elapsed>=hit-windowMs,progress:clamp(1-(hit-elapsed)/period,0,1)};
  }
  function direction(x,y){
    const length=Math.hypot(x,y);
    if(!Number.isFinite(length)||length<.14)return {dx:0,dy:0};
    // Round towards zero, keeping the length under the server's unit limit.
    return {dx:Math.trunc(x*1000/length)/1000,dy:Math.trunc(y*1000/length)/1000};
  }
  if(typeof module==='object' && module.exports){module.exports={games,clock,ropeTurn,direction};return;}

  const K=window.SchoolKeyboard;
  let hooks, dialog, invite, launch, ui, canvas, ctx, cup=null, skippedCup='';
  const availableCup=()=>!!(cup&&cup.id!==skippedCup&&cup.until>performance.now()&&!match&&!pending&&!round);
  function cupInvite(note){
    cup=note&&Number.isFinite(note.starts)&&Number.isFinite(note.now)
      ?{...note,until:performance.now()+Math.max(0,note.starts-note.now)}:null;
  }
  function goCup(){
    if(pending||round||own())return;
    const entry=availableCup()?{invite:cup}:{friends:true};
    if(cup)skippedCup=cup.id;
    if(isOpen())dismiss();
    if(hooks.menu.open)hooks.menu.close();
    invite.hidden=true;hooks.openCup?.(entry);
  }
  let match=null, myRow=null, pending=null, chosen='', solo=null, bypass=false;
  let screen='', dismissed='', pendingLeave=false, engaged=false, round=null;
  let frame=0, offset=null, lastReceipt=0, pulse=0, result=null, lastHint='', people=new Map(), narration=null;
  let jumpAt=0, sentTurn=0, lastGoal=0, goalTeam=-1, lastShot=0, kick=false;
  let touch=null, stick=[0,0], padAxes=[0,0], prevInput=direction(0,0);
  const keys=new Set();
  const now=()=>performance.now()+(offset||0);
  const ready=()=>Boolean(hooks?.ready());
  const isOpen=()=>Boolean(dialog?.open);
  const isArena=()=>isOpen() && screen==='arena' && match?.phase==='play' && Boolean(myRow);
  const own=()=>Boolean(engaged && myRow && match);
  const label=id=>people.get(id)?.label || hooks.person(id)?.label || 'Compañero';
  function write(node,value){if(node.textContent!==value)node.textContent=value;}
  function hide(node,flag){if(node.hidden!==flag)node.hidden=flag;}
  function focus(node){if(node&&!node.hidden&&!node.disabled)node.focus({preventScroll:true});}
  function help(game) {
    if(memory(game))return 'Sin límite de tiempo. Cada pareja suma puntos a tu equipo. La partida termina cuando todos acaban.';
    if(game==='rope')return 'Salta cuando la cuerda llegue al verde. Cada vuelta va más rápido. Si fallas, sales. ¡Gana quien resista!';
    if(game==='football')return 'Muévete con las flechas o la palanca. Toca A cerca del balón para patear. Sin dirección apuntas a la portería rival. Gana quien meta 5 goles o vaya arriba a los 3 minutos.';
    return 'La sala forma dos equipos. Cada quien juega en su pantalla y aporta al marcador. Gana el equipo con más puntos en 2 minutos.';
  }
  function silence(){
    if(!narration)return;
    narration=null;
    try{window.speechSynthesis.cancel();}catch{}
    write(ui.read,'Escuchar reglas');
  }
  function readRules(){
    if(narration){silence();return;}
    try{
      const voice=new window.SpeechSynthesisUtterance(ui.rules.textContent);
      const synth=window.speechSynthesis,voices=synth.getVoices?.()||[];
      const preferred=voices.find(v=>/^es[-_]mx$/i.test(v.lang))||voices.find(v=>/^es[-_]/i.test(v.lang));
      if(preferred)voice.voice=preferred;
      voice.lang=preferred?.lang||'es-MX';voice.rate=.95;
      voice.onend=voice.onerror=()=>{if(narration===voice){narration=null;write(ui.read,'Escuchar reglas');}};
      narration=voice;write(ui.read,'Detener voz');synth.speak(voice);
    }catch{silence();ui.read.hidden=true;}
  }
  function init(options) {
    hooks=options;
    launch=document.createElement('button'); launch.type='button';
    launch.className='primary-button'; launch.id='partidas-abrir';
    launch.textContent='Invitar a jugar'; launch.hidden=true;
    options.insertBefore.before(launch);
    launch.addEventListener('click',()=>open());
    document.getElementById('game-shell').insertAdjacentHTML('beforeend',`
      <aside id="partidas-aviso" hidden aria-label="Invitación a jugar">
        <span role="status"></span><button type="button">Ver</button><button type="button" aria-label="Ahora no">×</button>
      </aside>
      <dialog id="partidas-dialog" aria-labelledby="partidas-titulo">
        <header><div><small data-p="kicker">RECREO EN LÍNEA</small><h2 id="partidas-titulo" data-p="title">Jugar juntos</h2></div>
          <button type="button" data-p="exit" aria-label="Salir de la partida">×</button>
        </header>
        <main>
          <section data-p="chooser">
            <p>Elige una actividad para invitar a toda la sala.</p>
            <div data-p="list" class="pt-list"></div>
          </section>
          <section data-p="info" hidden>
            <div class="pt-sign" data-p="sign"></div>
            <p data-p="rules"></p>
            <button type="button" data-p="read" hidden>Escuchar reglas</button>
            <div class="pt-roster" data-p="roster" hidden></div>
            <p data-p="note" role="status"></p>
            <div class="pt-buttons">
              <button type="button" data-p="solo">Jugar solo</button>
              <button type="button" data-p="go" class="pt-gold">Invitar a jugar</button>
              <button type="button" data-p="cancel">Ahora no</button>
            </div>
          </section>
          <section data-p="arena" hidden>
            <div class="pt-bar">
              <span data-p="left"></span><strong data-p="time"></strong><span data-p="right"></span>
            </div>
            <div class="pt-view"><canvas width="784" height="484" aria-label="Partida compartida"></canvas>
              <strong data-p="message" hidden></strong>
            </div>
            <div data-p="controls" class="pt-controls">
              <div data-p="stick" class="pt-stick" aria-label="Palanca para caminar" role="group">
                <i>▲</i><i>▶</i><i>▼</i><i>◀</i><b></b>
              </div>
              <div class="pt-help"><b data-p="hint"></b><small data-p="tip"></small></div>
              <button type="button" class="pt-a" data-p="action"><b>A</b><span data-p="actionLabel"></span></button>
            </div>
          </section>
        </main>
      </dialog>`);
    dialog=document.getElementById('partidas-dialog');
    invite=document.getElementById('partidas-aviso');
    canvas=dialog.querySelector('canvas');
    ui=Object.fromEntries([...dialog.querySelectorAll('[data-p]')].map(node=>[node.dataset.p,node]));
    for(const [game,title] of Object.entries(games)){
      const btn=document.createElement('button');
      btn.type='button'; btn.dataset.game=game; btn.textContent=title;
      const small=document.createElement('small');
      small.textContent=game==='rope'?'Último en pie':game==='football'?'Partido en vivo':'Por equipos';
      btn.append(small);btn.addEventListener('click',()=>open(game));ui.list.append(btn);
    }
    const cupButton=document.createElement('button');
    cupButton.type='button';cupButton.dataset.game='copa';
    cupButton.innerHTML='Copa Insurgente 3D<small>Hasta 12 en línea</small>';
    cupButton.addEventListener('click',goCup);ui.list.prepend(cupButton);
    invite.children[1].addEventListener('click',()=>availableCup()?goCup():open());
    invite.children[2].addEventListener('click',()=>{if(availableCup())skippedCup=cup.id;else dismissed=match?.id;invite.hidden=true;});
    ui.go.addEventListener('click',confirm);
    ui.read.addEventListener('click',readRules);
    ui.solo.addEventListener('click',()=>{
      const callback=solo;
      if(!callback)return;
      close();bypass=true;
      try{callback();}finally{bypass=false;}
    });
    ui.cancel.addEventListener('click',()=>{
      if(screen==='preview'&&!solo&&ready()&&!match){open();return;}
      close();
    });
    ui.exit.addEventListener('click',close);
    dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
    ui.action.addEventListener('pointerdown',event=>{event.preventDefault();action();});
    ui.action.addEventListener('click',event=>{if(!event.detail)action();});
    ui.stick.addEventListener('pointerdown',event=>{
      if(touch!==null)return;
      touch=event.pointerId;ui.stick.setPointerCapture(touch);stickMove(event);
    });
    ui.stick.addEventListener('pointermove',stickMove);
    for(const type of ['pointerup','pointercancel','lostpointercapture']){
      ui.stick.addEventListener(type,event=>{
        if(touch===event.pointerId){resetStick();changedDirection();}
      });
    }
    window.addEventListener('keyup',event=>{if(keys.delete(event.key.toLowerCase()))changedDirection();});
    window.addEventListener('blur',clearControls);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)clearControls();});
  }
  function showInvite(show=true){
    if(!invite)return;
    const isCup=availableCup();
    const display=Boolean(show&&(isCup||match?.phase==='lobby'&&!myRow&&match.id!==dismissed&&now()<match.endAt)&&
      !isOpen()&&(isCup||ready())&&hooks.canInvite());
    if(display&&isCup)write(invite.children[0],'Copa Insurgente 3D · '+cup.count+' de '+cup.slots+' · '+Math.ceil((cup.until-performance.now())/1000)+' s');
    hide(invite,!display);
  }
  function syncInvite(){
    const waiting=match?.phase==='lobby';
    hide(launch,!ready()||hooks.online()<2);
    write(launch,waiting?'Ver invitación · '+games[match.game]:match?.phase==='play'?'Ver partida en curso':'Invitar a jugar');
    if(waiting)write(invite.children[0],label(match.host)+' te invita · '+games[match.game]);
    showInvite();
  }
  function view(name,title,kicker='RECREO EN LÍNEA'){
    const change=screen!==name || !isOpen();
    if(change)silence();
    screen=name;dialog.dataset.screen=name;
    write(ui.title,title); write(ui.kicker,kicker);
    hide(ui.chooser,name!=='choose'); hide(ui.arena,name!=='arena');
    hide(ui.info,name==='arena'||name==='choose');
    if(!isOpen()){
      if(hooks.menu.open)hooks.menu.close();
      dialog.showModal(); hooks.onModalChange();invite.hidden=true;
      clearInterval(pulse);pulse=setInterval(tick,125);
    }
    if(change){
      dialog.scrollTop=0;
      if(name==='arena'){ctx??=canvas.getContext('2d',{alpha:false});focus(ui.action);frame=requestAnimationFrame(draw);}
      else{
        cancelAnimationFrame(frame);clearControls();
        focus(name==='choose'?ui.list.firstElementChild:solo?ui.solo:ui.go.hidden||name==='result'?ui.cancel:ui.go);
      }
    }
  }
  function info(name,game,sign,note,go,cancel,kicker){
    const actionTitle=go||'';
    write(ui.sign,sign);write(ui.rules,help(game));write(ui.note,note);
    const instructions=!['count','result','finish','busy'].includes(name);
    hide(ui.rules,!instructions);
    hide(ui.read,!(instructions&&window.SpeechSynthesisUtterance&&window.speechSynthesis));
    hide(ui.go,!actionTitle);write(ui.go,actionTitle);
    ui.go.disabled=Boolean(pending && ['create','join','start'].includes(pending.cmd));
    hide(ui.solo,!solo);
    hide(ui.cancel,!cancel); write(ui.cancel,cancel||'');
    const list=(name==='lobby'||name==='invite')&&match?.roster;
    hide(ui.roster,!list);
    if(list)write(ui.roster,list.map(([id])=>id===hooks.self()?'Tú':label(id)).join(' · '));
    else write(ui.roster,'');
    view(name,games[game],kicker);
  }
  function open(game='',callback=null){
    if(!ready()||round||pending)return false;
    if(game&&!Object.hasOwn(games,game))return false;
    chosen=game;solo=callback;result=null;
    if(match?.phase==='lobby'||match?.phase==='play'){
      if(myRow)engaged=true;
      update();
    }else if(game) preview();
    else view('choose','Jugar juntos');
    return true;
  }
  function preview(){
    info('preview',chosen,hooks.online()+' en línea',
      'Se invitará a toda la escuela. Solo jugarán quienes acepten.',
      'Invitar a jugar',solo?'':'Elegir otro juego');
  }
  function offer(game,callback){
    if(!ready()||bypass||own()||isOpen()||hooks.online()<2||pending||round||
       match&&(match.phase!=='lobby'||match.game!==game))return false;
    return open(game,callback);
  }
  function command(cmd,options={}){
    pending={v:1,cmd,...(cmd!=='create'&&match?{id:match.id}:{}),...options};
    hooks.wake();
  }
  function confirm(){
    if(!ready()){write(ui.note,'Reconectando con la sala…');return;}
    if(ui.go.disabled||pending)return;
    if(screen==='preview'||screen==='result'){
      if(match?.phase==='lobby'&&!myRow){result=null;update();return;}
      if(match){write(ui.note,'Espera a que termine la partida actual.');return;}
      command('create',{game:chosen});
    }else if(screen==='invite'&&match?.phase==='lobby'){
      command('join');
    }else if(screen==='lobby'&&match?.host===hooks.self()&&match.roster.length>1){
      command('start');
    }else return;
    ui.go.disabled=true;write(ui.note,'Conectando con la sala…');
  }
  function dismiss(){
    clearInterval(pulse);cancelAnimationFrame(frame);clearControls();silence();
    screen='';
    if(ctx){ctx.clearRect(0,0,canvas.width,canvas.height);background=null;}
    if(isOpen()){dialog.close();hooks.onModalChange();}
  }
  // A native dialog occupies the browser's top layer. Keep its compact
  // score inside that layer; the badge never intercepts touches or keys.
  function teamClock(){
    if(!round?.open||!myRow||!document.querySelector)return;
    const host=document.querySelector('dialog[open]')||document.getElementById('game-shell');
    if(!host)return;
    if(!round.badge){
      round.badge=document.createElement('span');
      round.badge.className='pt-live-score';
    }
    if(round.badge.parentElement!==host)host.append(round.badge);
    const [coral,blue]=match.score;
    const time=memory(round.game)?'Sin límite':clock(match.endAt-now());
    write(round.badge,(myRow[1]===0?'★ ':'')+'Coral '+coral+'  ·  '+time+'  ·  '+blue+' Azul'+(myRow[1]===1?' ★':''));
  }
  function finishRound(){
    const old=round;
    round=null;
    old?.badge?.remove();
    if(old?.open)hooks.endGame?.(old.game);
  }
  function close(){
    if(!hooks)return;
    finishRound();
    if(own()&&match.phase!=='end')command('leave');
    else if(pending?.cmd==='create'||pending?.cmd==='join'){pendingLeave=true;}
    if(match)dismissed=match.id;
    engaged=false;solo=null;result=null;chosen='';
    dismiss();
    ui.roster.textContent='';ui.note.textContent='';
  }
  function reset(){
    if(!hooks)return;
    finishRound();dismiss();
    pending=match=myRow=solo=result=offset=null;people.clear();
    chosen=dismissed='';pendingLeave=engaged=false;
    lastReceipt=jumpAt=sentTurn=lastGoal=lastShot=0;
    cup=null;skippedCup='';launch.hidden=invite.hidden=true;
    invite.children[0].textContent=ui.roster.textContent=ui.sign.textContent=ui.note.textContent='';
  }

  function period(){
    if(!own())return 0;
    if(match.phase==='lobby')return 600;
    if(match.phase!=='play')return 1000;
    return match.game==='football'?205:match.game==='rope'&&myRow[2]?245:700;
  }
  function move(){
    let [x,y]=touch!==null?stick:padAxes;
    if(keys.size){
      x=Number(keys.has('arrowright'))-Number(keys.has('arrowleft'));
      y=Number(keys.has('arrowdown'))-Number(keys.has('arrowup'));
    }
    return direction(x,y);
  }
  function request(){
    if(pending)return pending;
    if(isArena()&&match.game==='football'&&now()>=match.startAt){
      const cmd={v:1,id:match.id,cmd:'move',...move(),kick};kick=false;
      return cmd;
    }
    return {v:1};
  }
  function receive(next,sent,request){
    const received=performance.now(),previous=match;
    if(pending===request)pending=null;
    lastReceipt=received;
    match=next&&Object.hasOwn(games,next.game)&&Array.isArray(next.roster)?next:null;
    myRow=match?.roster.find(row=>row[0]===hooks.self())||null;
    const changed=match?.id!==previous?.id;
    if(match){
      const sample=match.now+clamp((received-sent)/2,0,400)-received;
      offset=offset===null||changed||Math.abs(offset-sample)>800?sample:offset+.18*(sample-offset);
      people=new Map(match.roster.map(row=>[row[0],hooks.person(row[0])]));
      if(changed){
        sentTurn=jumpAt=lastGoal=0;goalTeam=-1;lastHint='';
      }else if(match.game==='football'&&match.phase==='play'){
        const team=match.score.findIndex((value,i)=>value>previous.score[i]);
        if(team>=0){goalTeam=team;lastGoal=received;if(own())hooks.sound?.('goal');}
      }
    }else people.clear();
    if(request?.cmd==='create'||request?.cmd==='join'){
      if(pendingLeave){
        pendingLeave=false;if(myRow)command('leave');
      }else if(myRow&&isOpen()){
        engaged=true;chosen=match.game;solo=null;
      }else if(isOpen()&&!pending){
        if(!match){write(ui.note,'La sala aún no está lista. Vuelve a intentar en unos segundos.');ui.go.disabled=false;}
        else if(!myRow)update();
      }
    }
    if(engaged&&(!myRow||changed&&previous)){
      finishRound();engaged=false;
      if(result){
        if(isOpen())showResult();
      }else{
        dismiss();
        hooks.notify?.(previous?.phase==='lobby'?'Se cerró la invitación. Puedes volver a intentarlo.':'La partida terminó.');
      }
    }
    if(myRow&&engaged){
      if(match.phase==='end'){
        finishRound();result=match;
        showResult();
      }else update();
    }else if(isOpen()&&!pending&&!result&&match?.phase==='lobby'&&screen!=='preview')update();
    else if(isOpen()&&!pending&&!result&&screen==='invite'&&match?.phase!=='lobby'){
      if(match)update(); else {dismiss();hooks.notify?.('La invitación ya terminó.');}
    }else if(isOpen()&&screen==='busy'&&!match){dismiss();hooks.notify?.('Ya puedes crear otra partida.');}
    syncInvite();
  }
  function update(){
    if(!match)return;
    const {game,phase,host,roster,endAt,score:total}=match;
    if(phase==='lobby'){
      const creating=host===hooks.self(), count=roster.length;
      if(!myRow)info('invite',game,label(host)+' te invita','Elige si quieres entrar a esta partida.','Sí, jugar','Ahora no','INVITACIÓN');
      else info('lobby',game,count+' de 60 jugadores','Esperando a la sala…',creating&&count>1?'Comenzar ahora':'','Salir','INVITACIÓN ENVIADA');
      tick();return;
    }
    if(!myRow){
      info('busy',game,'Partida en curso','Espera a la siguiente ronda para unirte.','','Volver');return;
    }
    if(phase!=='play')return;
    if(sport(game)){
      if(screen!=='arena'){
        const rope=game==='rope';
        hide(ui.stick,rope);dialog.dataset.mode=game;
        write(ui.actionLabel,rope?'Saltar':'Patear');
        write(ui.tip,rope?'A o Enter para saltar':'Flechas para moverte · A o Enter para patear');
        ui.action.disabled=false;
        view('arena',games[game],rope?'ELIMINACIÓN':'EQUIPO '+teams[myRow[1]].toUpperCase());
      }
      return;
    }
    if(round){
      teamClock();
      if(round.done&&!round.open){
        const wait=memory(game)?'Esperando al resto del grupo.':'Quedan '+clock(endAt-now())+'.';
        info('finish',game,'Coral '+total[0]+'  ·  Azul '+total[1],
          'Aportaste '+round.points+' puntos. '+wait,'','Salir de la partida','EQUIPO '+teams[myRow[1]].toUpperCase());
      }
      return;
    }
    info('count',game,'Equipo '+teams[myRow[1]],'Prepárate…','','Salir','EQUIPOS LISTOS');
    tick();
  }
  function showResult(){
    const {game,winner,score,roster}=result;
    const ownRow=roster.find(row=>row[0]===hooks.self());
    const won=winner!==-1&&(game==='rope'?winner===hooks.self():winner===ownRow?.[1]);
    const title=winner===-1?'¡Empate!':won?'¡Ganaste!':game==='rope'?'Ganó '+label(winner):'Ganó el equipo '+teams[winner];
    if(screen!=='result'){
      hooks.sound?.(won?'victory':'star');
      chosen=game;solo=null;
      info('result',game,title,game==='rope'?'Saltos conseguidos: '+(ownRow?.[3]||0):'Coral '+score[0]+'   ·   Azul '+score[1],
        'Revancha','Volver al patio','FIN DE LA PARTIDA');
    }
    tick();
  }
  function tick(){
    if(!isOpen())return;
    if(screen==='result'){
      const seconds=Math.max(0,Math.ceil((result.endAt-now())/1000));
      const waiting=match?.phase==='end';
      ui.go.disabled=Boolean(waiting||pending||!ready()||match?.phase==='play');
      write(ui.go,waiting?'Revancha · '+seconds:match?.phase==='lobby'?'Ver invitación':match?.phase==='play'?'Sala ocupada':'Revancha');
      return;
    }
    if(!match||pending)return;
    if(!ready()||performance.now()-lastReceipt>5000){
      if(screen!=='arena')write(ui.note,'Reconectando con la sala…');
      return;
    }
    if(screen==='lobby'||screen==='invite'){
      const remaining=clock(match.endAt-now());
      write(ui.note,match.roster.length>=2?'Inicio automático en '+remaining:'Esperando a más jugadores · '+remaining);
    }
    if(screen==='count'&&!round){
      const remaining=Math.ceil((match.startAt-now())/1000);
      if(remaining>0){write(ui.note,'Empezamos en '+remaining+'…');return;}
      round={game:match.game,points:0,done:false,open:true};
      dismiss();
      if(hooks.startGame?.(match.game)===false){
        close();hooks.notify?.('No se pudo abrir la actividad.');
      }else teamClock();
    }
  }
  function score(points,done=false){
    if(!round?.open||!own()||match.phase!=='play')return;
    // La última pareja ya se envió. El cierre solo cambia la pantalla.
    if(round.done){
      if(done&&!window.SchoolMemory?.isOpen()){
        round.open=false;
        round.badge?.remove();
        update();
      }
      return;
    }
    const value=Number.isFinite(points)?clamp(Math.round(points),round.points,100):round.points;
    const changed=value!==round.points||done;
    round.points=value;
    if(done){
      round.done=true;
      // La ventana de espera se abre al cerrar la victoria individual.
      round.open=Boolean(memory(round.game)&&window.SchoolMemory?.isOpen());
      if(!round.open)round.badge?.remove();
    }
    if(changed)command('score',{points:value,done:round.done});
    if(done)update();
  }

  function resetStick(){
    touch=null;stick=[0,0];ui.stick.lastElementChild.style.transform='';
  }
  function clearControls(){
    keys.clear();padAxes=[0,0];resetStick();kick=false;prevInput=direction(0,0);
  }
  function stickMove(event){
    if(event.pointerId!==touch)return;
    const r=ui.stick.getBoundingClientRect();
    const x=event.clientX-r.left-r.width/2,y=event.clientY-r.top-r.height/2;
    const limit=r.width*.29,scale=Math.max(Math.hypot(x,y),limit);
    stick=[x/scale,y/scale];
    ui.stick.lastElementChild.style.transform='translate('+stick[0]*limit+'px,'+stick[1]*limit+'px)';
    changedDirection();
  }
  function changedDirection(){
    if(!isArena()||match.game!=='football')return;
    const {dx,dy}=move();
    if(Math.hypot(dx-prevInput.dx,dy-prevInput.dy)<.32)return;
    prevInput={dx,dy};hooks.wake();
  }
  function action(){
    const at=Math.round(now());
    if(!isArena()||!ready()||at<match.startAt||!myRow[2])return;
    if(match.game==='football'){
      if(at-lastShot<200)return;
      kick=true;lastShot=at;hooks.wake();hooks.sound?.('kick');return;
    }
    const {turn}=ropeTurn(at-match.startAt);
    if(turn<=sentTurn||pending)return;
    sentTurn=turn;jumpAt=at;hooks.sound?.('pac-dot');
    command('jump',{turn,at});
  }
  function key(event){
    const key=event.key.toLowerCase();
    if(key==='escape'){if(!event.repeat)close();return true;}
    if(isArena()){
      if(['arrowup','arrowdown','arrowleft','arrowright'].includes(key)){
        keys.add(key);changedDirection();return true;
      }
      if(key==='enter'||key==='a'||key===' '){
        if(!event.repeat){
          if(document.activeElement===ui.exit&&key!=='a')close();else action();
        }
        return true;
      }
      return false;
    }
    if(key===' '&&document.activeElement===dialog){close();return true;}
    return K.key(event,dialog,{defaultTarget:ui.go.hidden?ui.cancel:ui.go});
  }
  function pad(x,y,confirm,back,timestamp,menu){
    if(!isOpen())return;
    if(back){close();return;}
    if(isArena()){
      padAxes=[x,y];changedDirection();if(confirm)action();
    }else menu?.(dialog,x,y,confirm,timestamp,ui.go.hidden?ui.cancel:ui.go);
  }

  // The field and courtyard are static tiles. Cache them once at the
  // logical pixel size and animate only the characters, rope and ball.
  let background;
  function circle(c,x,y,r,fill,line='',width=2){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);
    if(fill){c.fillStyle=fill;c.fill();}
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke();}
  }
  function path(c,coords,color,width){
    c.beginPath();c.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function court(c){
    const white='#ebfff0';
    c.fillStyle='#144d47';c.fillRect(0,0,784,484);
    c.translate(32,32);
    for(let i=0;i<12;i++){c.fillStyle=i%2?'#338c59':'#3a9964';c.fillRect(i*60,0,60,420);}
    c.strokeStyle=white;c.lineWidth=3.5;c.strokeRect(0,0,720,420);
    path(c,[360,0,360,420],white,3.5);
    circle(c,360,210,65,'',white,3.5);circle(c,360,210,5,white);
    for(let i=0;i<2;i++){
      c.save();
      if(i){c.translate(720,0);c.scale(-1,1);}
      c.strokeStyle=white;c.lineWidth=3.5;
      c.strokeRect(0,77,117,266);c.strokeRect(0,139,46,142);
      circle(c,83,210,4,white);
      for(let j=0;j<5;j++)path(c,[-6*j,145,-6*j,275],'#d4efe0a1',2);
      for(let j=0;j<14;j++)path(c,[-25,145+j*10,0,145+j*10],'#d4efe0a1',2);
      path(c,[0,145,-25,145,-25,275,0,275],colors[i],6);
      circle(c,0,145,5,white);circle(c,0,275,5,white);
      c.restore();
    }
  }
  function courtyard(c){
    c.fillStyle='#a6ddd6';c.fillRect(0,0,784,484);
    c.fillStyle='#ef9551';c.fillRect(0,22,784,98);
    c.fillStyle='#b65d37';c.fillRect(0,17,784,9);
    c.fillStyle='#1a5159';c.fillRect(0,100,784,25);
    for(let x=14;x<740;x+=96){
      c.fillStyle='#fff1c3';c.fillRect(x,33,83,60);
      c.fillStyle='#195462';c.fillRect(x+4,37,75,52);
      for(let j=1;j<=4;j++)path(c,[x+16*j,38,x+16*j,90],'#94bac0',4);
      path(c,[x+3,56,x+80,56],'#94bac0',4);
      c.fillStyle='#d07548';c.fillRect(x,93,83,4);
    }
    for(let x=0;x<784;x+=27)circle(c,x,123,20+x%9,x%2?'#287054':'#3c8852');
    c.fillStyle='#efba82';c.fillRect(0,141,784,343);
    for(let i=0;i<=5;i++)path(c,[0,141+66*i,784,141+66*i],'#d59768',2);
    for(let i=-5;i<=5;i++)path(c,[392+78*i,141,392+106*i,484],'#d59768',2);
    path(c,[45,174,739,174,777,443,7,443,45,174],'#fff0c4',5);
    for(let i=0;i<16;i++){
      const x=14+i*50,y=5+12*Math.sin(i/15*Math.PI);
      c.beginPath();c.moveTo(x,y);c.lineTo(x+29,y);c.lineTo(x+14,y+25);c.closePath();
      c.fillStyle=['#ffd760','#ed6461','#49baae','#ffdf87'][i%4];c.fill();
    }
  }
  function backgroundLayer(game){
    if(background?.game!==game){
      const layer=document.createElement('canvas');
      layer.width=784;layer.height=484;
      (game==='rope'?courtyard:court)(layer.getContext('2d'));
      background={game,layer};
    }
    ctx.drawImage(background.layer,0,0);
    ctx.imageSmoothingEnabled=false;
  }
  function actor(row,x,y,height,walking,facing,at,skipLabel=false){
    const [id,team]=row, self=id===hooks.self(), p=people.get(id);
    const color=match.game==='rope'?'#23595a':colors[team];
    if(hooks.sprite&&p?.kind){
      hooks.sprite(ctx,{...p,x,y,facing,time:at/1000,walking},height);
    }else{
      circle(ctx,x,y-height*.38,height*.38,color,'#193a3f',2);
      circle(ctx,x,y-height*.75,height*.24,'#f7cf89','#193a3f',2);
    }
    if(self){
      const xx=clamp(x,28,756), yy=y-height-10;
      ctx.fillStyle='#ffe775';ctx.strokeStyle='#203f40';ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(xx-12,yy-13);ctx.lineTo(xx+12,yy-13);ctx.lineTo(xx,yy);ctx.closePath();
      ctx.fill();ctx.stroke();
      if(yy<23)return;
      ctx.fillStyle='#16393c';ctx.beginPath();ctx.roundRect(xx-23,yy-39,46,26,7);ctx.fill();
      ctx.fillStyle='#ffdf76';ctx.font='bold 20px Trebuchet MS,sans-serif';ctx.textAlign='center';ctx.fillText('Tú',xx,yy-19);
    }else if(!skipLabel&&match.roster.length<=6&&y-height>32){
      const title=label(id);
      ctx.textAlign='center';ctx.font='bold 17px Trebuchet MS,sans-serif';
      const w=Math.min(110,ctx.measureText(title).width+16),xx=clamp(x,w/2,784-w/2);
      ctx.fillStyle='#123b40ef';ctx.beginPath();ctx.roundRect(xx-w/2,y-height-30,w,23,5);ctx.fill();
      ctx.fillStyle='#fff9de';ctx.fillText(title,xx,y-height-13,w-12);
    }
  }
  function football(at){
    const dt=clamp((at-match.now)/1000,0,.33), [bx,by,vx,vy]=match.ball;
    const travel=-Math.expm1(-dt*1.05)/1.05;
    const ballX=32+clamp(bx+travel*vx,0,720),ballY=32+clamp(by+travel*vy,0,420);
    const height=match.roster.length<=8?55:match.roster.length<=20?44:34;
    const roster=match.roster.map(row=>{
      const dx=(row[7]||0)/100,dy=(row[8]||0)/100;
      const x=32+clamp(row[4]+dt*dx*156,12,708),y=32+clamp(row[5]+dt*dy*156,12,408);
      const facing=Math.abs(dy)>Math.abs(dx)?dy>0?'down':'up':dx>0?'right':dx<0?'left':'down';
      return {row,x,y,facing,moving:!!(dx||dy),self:row===myRow};
    }).sort((a,b)=>Number(a.self)-Number(b.self)||a.y-b.y);
    let near=false;
    for(const {row,x,y,facing,moving,self} of roster){
      if(self)near=Math.hypot(x-ballX,y-ballY)<=48;
      ctx.beginPath();ctx.ellipse(x,y,height*.48,height*.23,0,0,Math.PI*2);
      ctx.fillStyle=colors[row[1]];ctx.fill();ctx.lineWidth=self?5:3;ctx.strokeStyle=self?'#ffe75d':'#173b40';ctx.stroke();
      actor(row,x,Math.max(height+3,y),height,moving,facing,at);
    }
    ctx.fillStyle='#173b4044';ctx.beginPath();ctx.ellipse(ballX,ballY+6,17,9,0,0,Math.PI*2);ctx.fill();
    if(near)circle(ctx,ballX,ballY,20,'','#ffea6a',4);
    circle(ctx,ballX,ballY,14,'white','#172f37',3);
    circle(ctx,ballX,ballY,5,'#172f37');
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*.4+ballX*.05+ballY*.04;
      circle(ctx,ballX+Math.cos(angle)*11,ballY+Math.sin(angle)*11,3.3,'#172f37');
    }
    write(ui.left,'Coral   '+match.score[0]);write(ui.right,match.score[1]+'   Azul');
    write(ui.time,clock(match.endAt-at));
    write(ui.hint,near?'¡Patea!':myRow[1]?'← Ataca a la izquierda':'Ataca a la derecha →');
    if(ui.action.classList.contains('pt-ready')!==near)ui.action.classList.toggle('pt-ready',near);
    return goalTeam>=0&&performance.now()-lastGoal<950?'¡Gol de '+teams[goalTeam]+'!':'';
  }
  function rope(at){
    const elapsed=at-match.startAt, turn=ropeTurn(elapsed);
    const all=match.roster, alive=all.filter(r=>r[2]===1), count=alive.length;
    const rows=Math.max(1,Math.ceil(count/10)), columns=Math.max(1,Math.ceil(count/rows));
    const height=Math.min(124,Math.floor(285/rows),Math.floor(710/columns));
    const angle=turn.progress*Math.PI*2;
    const ready=turn.ready&&elapsed>=0&&myRow[2]===1&&turn.turn!==sentTurn;
    const base=rows===1?324:405;
    for(let r=0;r<rows;r++){
      const y=base-(rows-r-1)*(rows===1?0:225/(rows-1));
      const dy=(1-Math.cos(angle))*(height*.62+8);
      const drawRope=()=>{
        ctx.beginPath();ctx.moveTo(24,y-height*.4);
        ctx.bezierCurveTo(111,y-dy+height*.12,673,y-dy+height*.12,760,y-height*.4);
        ctx.lineWidth=10;ctx.strokeStyle='#693e34';ctx.stroke();
        ctx.lineWidth=5;ctx.strokeStyle=ready?'#b1ff6e':'#ffde7d';ctx.stroke();
        for(const x of [24,760])circle(ctx,x,y-height*.4,10,'#f7654d','#663834',3);
      };
      if(turn.progress<.5)drawRope();
      const row=alive.slice(r*columns,(r+1)*columns);
      for(let i=0;i<row.length;i++){
        const p=row[i],x=392+(i-(row.length-1)/2)*Math.min(229,665/Math.max(1,row.length-1));
        const jumpStart=p===myRow?Math.max(p[6],jumpAt):p[6];
        const air=clamp((at-jumpStart)/480,0,1);
        const up=height*.52*Math.sin(air*Math.PI);
        ctx.fillStyle='#64351b44';ctx.beginPath();ctx.ellipse(x,y,height*.35,height*.11,0,0,Math.PI*2);ctx.fill();
        actor(p,x,y-up,height,false,'down',at);
      }
      if(turn.progress>=.5)drawRope();
    }
    // A linear cue complements the physical rope when many rows are present.
    const width=620,left=82;
    ctx.fillStyle='#143d42';ctx.beginPath();ctx.roundRect(left-4,440,width+8,29,13);ctx.fill();
    const target=width*turn.windowMs/turn.period;
    ctx.fillStyle='#94e369';ctx.fillRect(left+width-target,445,target,19);
    const marker=left+width*turn.progress;
    circle(ctx,marker,454,12,'#fffbea','#17383c',4);
    const active=myRow[2]===1;
    write(ui.left,count+' en juego');write(ui.time,'Vuelta '+turn.turn);write(ui.right,myRow[3]+' saltos');
    write(ui.hint,!active?'Fuera · Estás mirando':ready?'¡Salta ahora!':turn.turn===sentTurn?'¡Salto!':'Espera el verde');
    if(ui.action.disabled===active)ui.action.disabled=!active;
    if(ui.action.classList.contains('pt-ready')!==ready)ui.action.classList.toggle('pt-ready',ready);
    if(ready&&lastHint!==turn.turn){lastHint=turn.turn;hooks.sound?.('pac-dot');}
    return '';
  }
  function draw(timestamp){
    if(!isArena())return;
    frame=requestAnimationFrame(draw);
    const at=now(), wait=match.startAt-at;
    backgroundLayer(match.game);
    let message=match.game==='football'?football(at):rope(at);
    if(wait>0)message='En '+Math.ceil(wait/1000)+'…';
    if(!ready()||timestamp-lastReceipt>2500)message='Reconectando…';
    hide(ui.message,!message);write(ui.message,message);
  }
  window.SchoolPartidas={
    cupInvite,invitedCup:()=>availableCup()?cup.id:'',init,request,receive,showInvite,reset,period,close,open,offer,key,pad,isOpen,canPlay:ready,
    inTeam:()=>round?.open?round.game:null,score,
    add(points=0,done=false){if(round?.open)score(round.points+points,done);}
  };
})();
