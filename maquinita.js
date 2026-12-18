(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const frame=$('juego'), body=document.body, screenButton=$('pantalla');
  const guestButton=$('guest-button'), pass=window.GuestPass;
  const duration=180000;
  const state=()=>body.dataset.estado;
  const clock=new Intl.DateTimeFormat('es-MX',{hour:'2-digit',minute:'2-digit',hour12:true});
  const hora=()=>{$('hora').textContent=clock.format(new Date());};
  hora(); setInterval(hora,10000);

  let game, joinedAt, joinedMono, lastSecond, timer, readyTimer, hintTimer, closing, durationTimer;
  let readLength=0, sound, attempt=0, scannerUntil=0;
  const readyText='Lector listo';
  function status(text,error=false) {
    clearTimeout(hintTimer);
    body.classList.toggle('error',error);
    $('estado').textContent=text;
    if(error)hintTimer=setTimeout(()=>{if(state()==='listo')status(readyText);},5200);
  }
  function show(mode,text){
    const playing=mode==='jugando';
    body.dataset.estado=mode;
    frame.dataset.turno=['invitado','jugando','validando','cerrando'].includes(mode)?'activo':'libre';
    frame.inert=!playing;
    frame.setAttribute('aria-hidden',String(!playing));
    $('espera').hidden=playing;
    $('partida').hidden=!playing;
    $('reintentar').hidden=true;
    guestButton.hidden=mode!=='listo' || !pass || typeof game?.enterGuest!=='function';
    if(text)status(text);
  }
  function hint(){
    $('titulo').textContent='Escanea tu ID';
    $('guia').textContent='Acerca tu QR o escribe tu código de 5 letras.';
    $('pie').textContent='Continúa la misma partida que juegas en casa.';
  }
  function idle(message=''){
    scanner.limpiar();hint();
    show('listo',readyText);
    if(message)status(message,true);
    body.classList.remove('ultimo');
    $('reloj').textContent='03:00';
    $('aviso').textContent='';
    $('avance').style.transform='';
    $('espera').focus({preventScroll:true});
  }
  function available(){
    return !!game && game===frame.contentWindow?.SchoolSala && typeof game.enterCabinet==='function' &&
      frame.contentDocument?.getElementById('start-button')?.disabled===false;
  }

  // Fullscreen is only requested in response to a real button or reader key.
  function fullscreen(){
    if(document.fullscreenElement || !document.fullscreenEnabled)return;
    document.documentElement.requestFullscreen({navigationUI:'hide'}).catch(()=>{});
  }
  function unlock(){
    if(!sound && window.AudioContext) {
      try{sound=new AudioContext();}catch{}
    }
    if(sound?.state==='suspended')void sound.resume().catch(()=>{});
  }
  function beep(notes){
    if(sound?.state!=='running')return;
    const at=sound.currentTime;
    notes.forEach((hz,i)=>{
      const tone=sound.createOscillator(), gain=sound.createGain(), t=at+i*.095;
      tone.type='triangle';tone.frequency.value=hz;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.115,t+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,t+.195);
      tone.connect(gain).connect(sound.destination);tone.start(t);tone.stop(t+.2);
    });
  }
  function focusGame(){
    if(state()!=='jugando')return;
    frame.contentWindow.focus();
    const doc=frame.contentDocument;
    if(!doc.querySelector('dialog[open]'))doc.getElementById('world').focus({preventScroll:true});
  }
  screenButton.hidden=!document.fullscreenEnabled;
  screenButton.onclick=()=>{unlock();fullscreen();focusGame();};
  document.addEventListener('fullscreenchange',focusGame);
  $('espera').tabIndex=-1;
  $('reintentar').onclick=()=>{fullscreen();load();};

  // Wall time includes suspension. Monotonic time prevents a clock adjustment
  // backwards from extending the current turn.
  function remaining(){
    return duration-Math.max(0,Date.now()-joinedAt,performance.now()-joinedMono);
  }
  function tick(){
    if(state()!=='jugando')return;
    const left=remaining();
    if(left<=0){finish();return;}
    const s=Math.ceil(left/1000);
    if(s===lastSecond)return;
    lastSecond=s;
    $('reloj').textContent='0'+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');
    $('avance').style.transform='scaleX('+(s/180)+')';
    $('aviso').textContent=s<=10?'¡Últimos segundos!':s<=30?'Últimos 30 s':'';
    body.classList.toggle('ultimo',s<=10);
    if(s===30 || s===10 || s<=3)beep([s<=3?740:554]);
  }
  function stop(){
    ++attempt;
    clearInterval(timer);clearTimeout(durationTimer);
    scannerUntil=0;
    cancelD();
    scanner.limpiar();
    show('cerrando','Cerrando sesión…');
    $('titulo').textContent='Fin del turno';
    $('guia').textContent='Preparando el lector…';
    $('pie').textContent='Un momento para el siguiente jugador.';
    $('espera').focus({preventScroll:true});
    beep([659,523,392]);
  }
  function onClosed(event){
    if(!['jugando','validando','cerrando'].includes(state()))return;
    if(state()!=='cerrando')stop();
    const seq=attempt;
    closing=true;
    // Do not leave the previous player on screen while waiting for a slow
    // connection. The keepalive request finishes independently if needed.
    Promise.race([event.detail.done,new Promise(resolve=>setTimeout(()=>resolve(false),4200))])
      .then(ok=>{
        if(seq!==attempt)return;
        status(ok?'Sesión cerrada':'No se confirmó el guardado en la nube',!ok);
        $('guia').textContent=ok?'¡Gracias por jugar!':'Revisa la conexión.';
        setTimeout(()=>{
          if(seq!==attempt)return;
          closing=false;
          if(available()&&!game.authenticated())idle();
          else load();
        },ok?1350:2900);
      });
  }
  function finish(){
    if(state()!=='jugando')return;
    stop();
    try{game.leaveCabinet();}finally{if(!closing)load();}
  }
  // The pin stays in the dialog. The turn starts only after choosing an avatar
  // and a successful join, just as a pupil's turn starts after validation.
  let guestTimer;
  function guestActivity(){
    clearTimeout(guestTimer);
    if(state()==='invitado')guestTimer=setTimeout(()=>pass.close(),60000);
  }
  function guest(code=''){
    if(state()!=='listo'||!available()||guestButton.hidden)return;
    scanner.limpiar();unlock();
    show('invitado','Elige tu personaje');
    guestActivity();
    pass.open({code,
      submit:(id,avatar)=>read(id,avatar),
      close(){
        clearTimeout(guestTimer);
        if(state()==='jugando')focusGame();
        else if(state()==='invitado')idle();
        else if(state()==='validando'){
          ++attempt;
          game?.leaveCabinet();
          if(state()==='validando')idle();
        }
      }
    });
  }
  guestButton.onclick=()=>guest();
  window.addEventListener('pointerdown',guestActivity,true);
  window.addEventListener('input',guestActivity,true);
  async function read(id,avatar){
    const visiting=avatar!==undefined;
    if(state()!==(visiting?'invitado':'listo'))return;
    if(!available()){load();return;}
    if(document.hidden){idle();return;}
    if(!visiting && id.startsWith('INV-')){
      if(guestButton.hidden){status('Actualiza la maquinita para usar invitados.',true);return;}
      return guest(id);
    }
    if(!navigator.onLine){
      if(visiting)return 'Sin conexión. Revisa internet y vuelve a intentar.';
      status('Sin conexión. Vuelve a escanear cuando haya internet.',true);return;
    }
    const seq=++attempt;
    show('validando',visiting?'Validando tu pase…':id.length===5?'Validando tu código…':'Validando tu tarjeta…');
    clearTimeout(guestTimer);
    const target=game;
    function failed(message){
      beep([293,220]);
      if(!visiting){idle(message);return;}
      show('invitado','Elige tu personaje');
      guestActivity();
      return message;
    }
    try {
      const error=visiting?await target.enterGuest(id,avatar):await target.enterCabinet(id);
      if(attempt!==seq || target!==game)return;
      if(document.hidden && target.authenticated()){target.leaveCabinet();return;}
      if(error || !target.authenticated()){
        return failed(error || (visiting?'Revisa tu pase.':'Vuelve a escanear tu tarjeta.'));
      }
      // Start only after validation and automatic welcome, never at first scan.
      joinedAt=Date.now();joinedMono=performance.now();lastSecond=0;
      show('jugando');tick();
      timer=setInterval(tick,160);
      durationTimer=setTimeout(tick,duration);
      focusGame();beep([523,659,784,1047]);
    }catch{
      if(attempt!==seq)return;
      if(target.authenticated())target.leaveCabinet();
      else return failed('No pudimos entrar. Vuelve a intentar.');
    }
  }
  const scanner=window.LectorMaquinita.crear({
    leer:read,
    parcial(n, corto){
      readLength=n;
      if(state()!=='listo')return;
      frame.dataset.turno=n?'activo':'libre';
      if(corto)status(n<=5 ? 'Código · '+n+' de 5 letras' : 'Usa solo 5 letras');
      else status(n?'Leyendo tarjeta…':readyText);
    },
    error(){if(state()==='listo'){status('Lectura incompleta. Escanea de nuevo.',true);beep([293,220]);}}
  });
  function consume(e){e.preventDefault();e.stopImmediatePropagation();}
  // A teacher scan starts with D, also the right-hand movement key. Hold
  // that first key briefly so a scan cannot nudge another player's avatar.
  let pendingD=null;
  function cancelD(){
    if(pendingD)clearTimeout(pendingD.timer);
    pendingD=null;
  }
  function waitForPrefix(e){
    cancelD();
    const w=frame.contentWindow, target=e.target;
    const press=pendingD={released:false};
    const replay=type=>target.dispatchEvent(new w.KeyboardEvent(type,{
      key:e.key,code:e.code,bubbles:true,cancelable:true,shiftKey:e.shiftKey
    }));
    press.timer=setTimeout(()=>{
      pendingD=null;
      if(state()!=='jugando'||document.hidden||!target.isConnected)return;
      replay('keydown');
      if(press.released)w.requestAnimationFrame(()=>replay('keyup'));
    },55);
  }
  function onKeyUp(e){
    if(pendingD && /^[Dd]$/.test(e.key))pendingD.released=true;
  }
  function onKey(e){
    const key=e.key, end=key==='Enter'||key==='Tab'||e.code==='NumpadEnter';
    if(e.altKey || e.metaKey || e.ctrlKey || key==='F11')return;
    const visitor=pass?.isOpen(), playing=state()==='jugando';
    if(visitor || playing){
      if(playing && remaining()<=0){consume(e);finish();return;}
      // D can be a hex digit in a guest pass. O never is.
      if((playing && /^[Ii]$/.test(key)) || /^[Oo]$/.test(key)){
        cancelD();
        scannerUntil=performance.now()+1400;
      }
      if(performance.now()<scannerUntil && (key.length===1 || end)){
        consume(e);scannerUntil=end?0:performance.now()+1050;
      }else if(playing && e.isTrusted && !e.repeat && /^[Dd]$/.test(key)){
        consume(e);waitForPrefix(e);
      }
      if(visitor)guestActivity();
      return;
    }
    if(state()!=='listo'){
      if(key.length===1 || end)consume(e);
      return;
    }
    if(e.repeat)return;
    if(key==='F8'){consume(e);$('espera').focus({preventScroll:true});if(!readLength)status(readyText);return;}
    if(key==='Escape'){scanner.limpiar();return;}
    if(end && !readLength)return;
    if(end){consume(e);scanner.terminar();return;}
    if(key==='Backspace'){consume(e);scanner.borrar();return;}
    if(key.length!==1)return;
    const start=/^[a-z]$/i.test(key);
    if(!readLength && !start)return;
    consume(e);
    if(!readLength && start){unlock();fullscreen();}
    scanner.escribir(key);
  }
  function paste(e){
    const text=e.clipboardData?.getData('text/plain')||'';
    if(pass?.isOpen() || state()!=='listo'){
      if(/DOC/i.test(text))consume(e);
      return;
    }
    consume(e);unlock();
    // Pegar las cinco letras reemplaza una escritura parcial.
    if(/^[A-CE-HJ-NP-Z][A-HJ-NP-Z]{4}$/i.test(text.trim())){
      scanner.limpiar();
      scanner.escribir(text.trim());
    }else scanner.escribir(text);
  }
  window.addEventListener('keydown',onKey,true);
  window.addEventListener('keyup',onKeyUp,true);
  window.addEventListener('blur',cancelD);
  window.addEventListener('paste',paste,true);
  window.addEventListener('focus',tick);
  window.addEventListener('online',()=>{if(state()==='listo'&&!readLength)status(readyText);});
  window.addEventListener('offline',()=>{if(state()==='listo')status('Sin conexión a internet');});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && state()==='invitado')pass.close();
    if(document.hidden && state()==='listo')scanner.limpiar();
    if(!document.hidden){tick();focusGame();}
  });
  window.addEventListener('pageshow',e=>{if(e.persisted)load();});
  // Use a single copy of the published engine for every turn. Its updater
  // navigates inside this same-origin frame, never in the middle of a scan.
  function load(){
    ++attempt;
    game=null;closing=false;
    clearInterval(timer);clearInterval(readyTimer);clearTimeout(durationTimer);
    scanner.limpiar();hint();show('cargando','Preparando la escuela…');
    pass?.close();
    frame.src='index.html?maquinita=1';
    waitForGame();
  }
  function waitForGame(doc){
    clearInterval(readyTimer);
    const since=performance.now();
    readyTimer=setInterval(()=>{
      if(doc && frame.contentDocument===doc)game=frame.contentWindow.SchoolSala;
      if(available()){
        clearInterval(readyTimer);idle(navigator.onLine?'':'Sin conexión a internet');return;
      }
      if(performance.now()-since>22000 && $('reintentar').hidden){
        status('La escuela tarda en cargar. Revisa la conexión.');
        $('reintentar').hidden=false;
      }
    },150);
  }
  frame.addEventListener('load',()=>{
    const doc=frame.contentDocument, w=frame.contentWindow;
    if(!doc || doc.URL==='about:blank')return;
    const controller=doc.getElementById('start-button');
    if(!controller)return;
    ++attempt;
    clearInterval(timer);clearTimeout(durationTimer);
    game=null;scanner.limpiar();hint();show('cargando','Preparando la escuela…');
    pass?.close();
    // Una llamada del mismo documento solo puede leer los milisegundos.
    // La referencia queda invalidada al cambiar de ventana, turno o sesión.
    w.schoolTurnLeft=source=>{
      if(source!==w||frame.contentWindow!==w||frame.contentDocument!==doc||
        w.location.origin!==location.origin||game!==w.SchoolSala||state()!=='jugando')return 0;
      return Math.max(0,Math.floor(remaining()));
    };
    w.addEventListener('maquinita-fin',onClosed);
    w.addEventListener('keydown',onKey,true);
    w.addEventListener('keyup',onKeyUp,true);
    w.addEventListener('blur',cancelD);
    w.addEventListener('paste',paste,true);
    w.addEventListener('pagehide',()=>{
      game=null;
      if(state()==='listo')show('cargando','Actualizando la escuela…');
    });
    // Deferred assets and scripts can finish after the frame load event.
    waitForGame(doc);
  });
  load();
})();
