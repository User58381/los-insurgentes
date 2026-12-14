(function(){
  'use strict';
  const P=window.PacmanGame,$=id=>document.getElementById(id),dialog=$('pacman-dialog'),canvas=$('pacman-canvas'),ctx=canvas.getContext('2d');
  const keyboard=window.SchoolKeyboard,guide=$('pacman-guide');
  const dpad=dialog.querySelector('.pac-dpad');
  let openingTurn='',held=null,swipe=null;
  // Recheck after rotation, a change in text size or a new round, never per frame.
  function guideHint(){
    guide.classList.toggle('more',guide.scrollHeight>guide.clientHeight+1);
  }
  if(window.ResizeObserver){
    const observer=new ResizeObserver(guideHint);
    observer.observe(guide);
    observer.observe($('pacman-overlay-copy'));
  }
  const RECORD_KEY='insurgentes-pacman-record-v1';let opened=false,state=null,callbacks={},savedRecord={highScore:0,maxAddend:9},uiPhase='',lastRecord=0,lastSavedAt=0;
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  canvas.width=P.COLS*P.TILE;canvas.height=P.ROWS*P.TILE;
  function text(id,value){const node=$(id),next=String(value);if(node.textContent!==next)node.textContent=next;}
  function readRecord(){
    savedRecord={highScore:0,maxAddend:9};
    try{const value=JSON.parse(callbacks.recordStore?.readRecord(RECORD_KEY));if(value&&typeof value==='object'){savedRecord.highScore=Number.isFinite(value.highScore)?Math.max(0,Math.floor(value.highScore)):0;savedRecord.maxAddend=value.maxAddend===49?49:9;}}catch(_){}
  }
  function saveRecord(){
    if(state)savedRecord={highScore:Math.max(savedRecord.highScore,state.highScore),maxAddend:state.maxAddend};
    try{callbacks.recordStore?.writeRecord(RECORD_KEY,JSON.stringify(savedRecord));}catch(_){}lastRecord=savedRecord.highScore;lastSavedAt=state?.time||0;
  }
  function sound(kind){callbacks.sound?.(kind);}
  // Load only when the cabinet is opened. A missing optional audio file
  // must never keep the school or the maze from starting.
  let loading=null,soundtrack=null,startAt=-Infinity,retryAt=0;
  const soundKey=$('pacman-sound');
  function warm(music){
    if(!music?.enabled)return;
    if(window.PacmanAudio){window.PacmanAudio.warm(music);return;}
    if(!window.SchoolAssets?.load||loading||Date.now()<retryAt)return;
    loading=window.SchoolAssets.load('pacman-audio.js').then(()=>{
      window.PacmanAudio.warm(music);
    }).catch(()=>{retryAt=Date.now()+12000;}).finally(()=>{loading=null;});
  }
  function syncAudio(){
    if(!opened||!callbacks.music)return;
    if(!soundtrack){
      if(!window.PacmanAudio){warm(callbacks.music);return;}
      soundtrack=window.PacmanAudio.create(callbacks.music);
    }
    soundtrack.sync(state,startAt);
  }
  function updateSound(){
    if(!opened)return;
    const on=callbacks.isSoundEnabled?.()!==false;
    soundKey.setAttribute('aria-pressed',String(on));
    soundKey.title=on?'Silenciar sonido':'Activar sonido';
    soundKey.setAttribute('aria-label',soundKey.title);
    syncAudio();
  }
  function toggleSound(){
    if(!opened)return;
    callbacks.onSoundChange?.(callbacks.isSoundEnabled?.()===false);
    updateSound();
  }
  // Both pellet sizes count across levels, but a new game starts at zero.
  let pellets=0;
  const tones={dot:'pac-dot',power:'pac-power',correct:'start',wrong:'try',death:'pac-hit',start:'pac-ready',level:'pac-ready',gameover:'pac-hit',fruit:'star','extra-life':'star'};
  function events(){
    if(state.events.length)for(const event of state.events.splice(0)){
      if(event.type==='start'){pellets=0;startAt=state.time;}
      if(!soundtrack?.cue(event.type)&&tones[event.type])sound(tones[event.type]);
      if(event.type==='dot'||event.type==='power'){
        pellets++;
        if(pellets%25===0&&window.SchoolSala?.repeatScores?.())window.SchoolGamePoints?.record('play:pacman-dots');
      }
      if(event.type==='correct'){
        if(window.SchoolSala?.repeatScores?.())window.SchoolGamePoints?.record('play:pacman-sum');
        else if([1,3,5,10].includes(state.correct))window.SchoolGamePoints?.record('pacman:'+state.correct);
        callbacks.onCorrect?.(event);
      }
    }
    if(state.highScore>lastRecord&&(state.time-lastSavedAt>=5||['levelclear','gameover'].includes(state.phase)))saveRecord();
  }
  let hud={};
  function render(){
    if(!state)return;
    const stage=state.phase,seconds=Math.ceil(state.power);
    if(hud.score!==state.score){hud.score=state.score;text('pacman-score',state.score.toLocaleString('es-MX'));}
    if(hud.record!==state.highScore){hud.record=state.highScore;text('pacman-record',state.highScore.toLocaleString('es-MX'));}
    if(hud.lives!==state.lives){hud.lives=state.lives;text('pacman-lives',state.lives>3?'♥ × '+state.lives:'♥'.repeat(state.lives)||'0');}
    if(hud.seconds!==seconds){
      hud.seconds=seconds;text('pacman-power',seconds>0?'PODER · '+seconds+' s':'SIN PODER');
      $('pacman-power').classList.toggle('pac-power-on',seconds>0);
    }
    if(hud.message!==state.message){hud.message=state.message;text('pacman-message',state.message);}
    if(hud.educational!==state.educational||hud.ghosts!==state.ghosts||uiPhase!==stage){
      hud.educational=state.educational;
      text('pacman-level',state.level);
      text('pacman-operation',state.educational||stage==='levelclear'?state.question.text+' = ?':'Busca una bolita grande');
      $('pacman-answers').hidden=!state.educational;
    }
    if(hud.ghosts!==state.ghosts){
      hud.ghosts=state.ghosts;
      for(const ghost of state.ghosts){const node=$('pacman-answer-'+ghost.id);node.style.setProperty('--ghost-color',ghost.color);node.title=ghost.name;text('pacman-answer-'+ghost.id,ghost.answer);}
    }
    P.draw(state,ctx,{reducedMotion});
    if(uiPhase===stage)return;
    if(stage!=='playing'&&stage!=='ready')resetControls();
    const overlay=$('pacman-overlay');overlay.hidden=stage==='playing'||stage==='dying';$('pacman-range-row').hidden=stage!=='intro'&&stage!=='gameover';
    $('pacman-start').hidden=!['intro','paused','gameover'].includes(stage);$('pacman-pause').disabled=['intro','gameover'].includes(stage);text('pacman-pause',stage==='paused'?'▶ Continuar':'Pausa');
    if(stage==='intro'){
      text('pacman-overlay-title','Cómo jugar');
      const rewards=window.SchoolSala?.repeatScores?.()
        ?'Suma 5 puntos al marcador por cada 25 bolitas y 10 por cada suma correcta.'
        :'Tu grupo gana 10 puntos al llegar por primera vez a 1, 3, 5 y 10 aciertos en la partida.';
      text('pacman-overlay-copy','Come una bolita grande, resuelve la suma y atrapa al fantasma azul con la respuesta. '+rewards);
      text('pacman-start','Jugar');
    }
    else if(stage==='paused'){text('pacman-overlay-title','PAUSA');text('pacman-overlay-copy','Tu partida está detenida. Continúa cuando estés listo.');text('pacman-start','Continuar');}
    else if(stage==='levelclear'){text('pacman-overlay-title','¡CORRECTO!');text('pacman-overlay-copy',state.question.text+' = '+state.question.answer+' · +500 puntos. ¡Vamos al siguiente nivel!');}
    else if(stage==='ready'){text('pacman-overlay-title','¡LISTO!');text('pacman-overlay-copy','Usa las flechas o desliza en el laberinto. Evita a los fantasmas hasta tener poder.');}
    else if(stage==='gameover'){text('pacman-overlay-title','¡BUENA PARTIDA!');text('pacman-overlay-copy',state.score.toLocaleString('es-MX')+' puntos · '+state.correct+' '+(state.correct===1?'suma resuelta':'sumas resueltas')+'. Inténtalo de nuevo.');text('pacman-start','Volver a jugar');}
    uiPhase=stage;
    dialog.classList.toggle('pac-menu',['intro','paused','gameover'].includes(stage));
    guide.scrollTop=0;
    if(['intro','paused','gameover'].includes(stage))keyboard.focus($('pacman-start'),false);
    else if(['ready','playing'].includes(stage)){keyboard.clear();canvas.focus({preventScroll:true});}
  }
  function open(options={}){
    if(opened)return;callbacks=options;readRecord();state=P.createState({highScore:savedRecord.highScore,maxAddend:savedRecord.maxAddend});lastRecord=state.highScore;lastSavedAt=0;uiPhase='';
    text('pacman-player',(options.playerName||'Jugador')+(options.group?' · '+options.group:''));$('pacman-range').value=String(state.maxAddend);
    opened=true;startAt=-Infinity;dialog.showModal();render();updateSound();
  }
  function close(){
    if(!opened)return;
    soundtrack?.silence();soundtrack=null;
    resetControls();const report=P.snapshot(state);saveRecord();opened=false;state=null;hud={};if(dialog.open)dialog.close();callbacks.onClose?.(report);
  }
  function confirm(){if(!opened)return;if(state.phase==='paused')P.pause(state);else P.start(state);events();syncAudio();render();}
  function togglePause(){if(!opened)return;if(state.phase==='intro'||state.phase==='gameover')confirm();else{P.pause(state);syncAudio();render();}}
  function direction(dir){
    if(!opened)return;
    // Conserva el último toque durante el aviso «¡LISTO!».
    if(state.phase==='ready')openingTurn=dir;
    else P.setDirection(state,dir);
  }
  function pad({x=0,y=0,confirm:go=false,pause:toggle=false,back=false}={}){
    if(!opened)return;if(back){close();return;}if(go)confirm();else if(toggle)togglePause();
    if(Math.abs(x)>.35||Math.abs(y)>.35)direction(Math.abs(x)>Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down'));
  }
  function key(event){
    if(!opened)return false;
    const key=event.key.toLowerCase(),directions={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'up',w:'up',arrowdown:'down',s:'down'};
    if(keyboard.isBack(event)){if(!event.repeat)close();return true;}
    if(key==='m'&&!event.ctrlKey&&!event.metaKey){if(!event.repeat)toggleSound();return true;}
    if(key==='e'||key==='p'){if(!event.repeat)togglePause();return true;}
    if(['intro','paused','gameover'].includes(state.phase)){
      return keyboard.key(event,dialog,{filter:node=>!node.hasAttribute('data-pac-direction'),defaultTarget:$('pacman-start')});
    }
    if(directions[key]){direction(directions[key]);return true;}
    if(key==='enter'){
      if(!event.repeat){
        const active=document.activeElement;
        if(active?.matches('#pacman-close,#pacman-sound,#pacman-pause,[data-pac-direction]'))active.click();else confirm();
      }
      return true;
    }
    return false;
  }
  function tick(dt){
    if(!opened||state.phase==='paused')return;
    if(state.phase==='intro'||state.phase==='gameover'){syncAudio();return;}
    P.tick(state,dt);
    if(openingTurn&&state.phase==='playing'){direction(openingTurn);openingTurn='';}
    events();syncAudio();render();
  }
  canvas.addEventListener('contextrestored',()=>{if(opened)render();});
  function suspend(){soundtrack?.silence();if(opened&&state.phase!=='paused'&&P.pause(state))render();}
  // Chrome can omit the click immediately after a held direction is released
  // or when a second finger operates Pause. Commit on release inside the key.
  function touchButton(button,activate){
    let handled=false;
    button.addEventListener('pointerdown',()=>{handled=false;});
    button.addEventListener('pointerup',e=>{
      if(e.pointerType!=='touch'||button.disabled||!opened)return;
      if(!button.contains(document.elementFromPoint(e.clientX,e.clientY)))return;
      handled=true;activate();
    });
    button.addEventListener('touchend',e=>{
      if(handled&&e.cancelable)e.preventDefault();
    },{passive:false});
    button.addEventListener('click',e=>{
      if(!handled||!e.detail)activate();
      handled=false;
    });
  }
  touchButton($('pacman-start'),confirm);
  touchButton($('pacman-pause'),togglePause);
  touchButton(soundKey,toggleSound);
  $('pacman-close').addEventListener('click',close);
  $('pacman-range').addEventListener('change',()=>{P.setRange(state,Number($('pacman-range').value));saveRecord();render();});
  // El motor recuerda el giro. Solo marcamos la flecha mientras el dedo la toca.
  function press(button){
    if(held.button===button)return;
    held.button?.classList.remove('is-pressed');
    held.button=button;
    if(button){button.classList.add('is-pressed');direction(button.dataset.pacDirection);}
  }
  function release(event){
    if(held&&(!event||event.pointerId===held.id)){press(null);held=null;}
    if(swipe&&(!event||event.pointerId===swipe.id))swipe=null;
  }
  function resetControls(){release();openingTurn='';}
  dpad.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    event.preventDefault();
    release();
    held={id:event.pointerId,button:null};
    dpad.setPointerCapture(event.pointerId);
    press(event.target.closest('[data-pac-direction]'));
  });
  function slide(event){
    if(!held||event.pointerId!==held.id)return;
    const at=document.elementFromPoint(event.clientX,event.clientY);
    press(at?.closest('[data-pac-direction]')||null);
  }
  dpad.addEventListener('pointermove',slide);
  dpad.addEventListener('click',event=>{
    // El clic sintetizado al soltar no debe deshacer el último giro.
    const button=event.target.closest('[data-pac-direction]');
    if(button&&(!event.detail||!window.PointerEvent))direction(button.dataset.pacDirection);
  });
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0){swipe=null;return;}
    swipe={id:event.pointerId,x:event.clientX,y:event.clientY,threshold:Math.max(14,canvas.clientWidth*.045)};
    canvas.setPointerCapture(event.pointerId);
  });
  function turn(event){
    if(!swipe||swipe.id!==event.pointerId)return;
    const x=event.clientX-swipe.x,y=event.clientY-swipe.y;
    if(Math.max(Math.abs(x),Math.abs(y))<swipe.threshold)return;
    const dir=Math.abs(x)>Math.abs(y)?(x<0?'left':'right'):(y<0?'up':'down');
    if(swipe.dir!==dir){swipe.dir=dir;direction(dir);}
    swipe.x=event.clientX;swipe.y=event.clientY;
  }
  canvas.addEventListener('pointermove',turn);
  dialog.addEventListener('pointerup',event=>{slide(event);turn(event);release(event);});
  dialog.addEventListener('pointercancel',release);
  dialog.addEventListener('lostpointercapture',release);
  window.addEventListener('blur',resetControls);
  window.matchMedia('(orientation: portrait)').addEventListener?.('change',()=>release());
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',()=>{if(opened&&!dialog.open)close();});
  window.PacmanArcade={open,close,confirm,togglePause,direction,pad,key,tick,suspend,warm,updateSound,isOpen:()=>opened,snapshot:()=>opened?P.snapshot(state):null};
})();
