(function(){
  'use strict';
  const R=window.TheaterRhythm,song=window.TheaterSong,K=window.SchoolKeyboard,$=id=>document.getElementById(id);
  const dialog=$('theater-dialog'),scene=$('theater-scene'),stageCtx=scene.getContext('2d'),laneCanvas=$('theater-lanes'),laneCtx=laneCanvas.getContext('2d');
  const audio=new Audio(),RECORD_KEY='insurgentes-theater-record-v1',heldKeys=new Set();
  const directions={arrowleft:0,a:0,arrowdown:1,s:1,arrowup:2,w:2,arrowright:3,d:3};
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let opened=false,state=null,callbacks={},record={easy:0,hard:0,mode:'easy',offsetMs:0},cast=null,uiPhase='',playEpoch=0,buffering=false,enabled=true;
  let padHeld=Array(4).fill(false),menuDirection=0,menuAt=0;
  audio.preload='metadata';audio.loop=false;audio.volume=.48;
  scene.width=960;scene.height=640;laneCanvas.width=360;laneCanvas.height=420;
  // The narrow layout can hide the entire stage. Observe its actual size
  // rather than asking for layout in the animation loop or on every tap.
  let stageVisible=true,hud={};
  const progress=$('theater-progress');
  const pads=Array.from(dialog.querySelectorAll('[data-theater-direction]'));
  const touchLayout=()=>document.documentElement.classList.contains('tactil');
  // Adapt the drawing surface, not the song timing. Each interactive column
  // always spans one quarter of the board, in line with the four buttons.
  function drawLanes(){
    R.draw(state,laneCtx,{width:laneCanvas.width,height:laneCanvas.height,reducedMotion});
  }
  if(window.ResizeObserver){
    new ResizeObserver(([entry])=>{
      const visible=entry.contentRect.width>0&&entry.contentRect.height>0;
      if(visible&&!stageVisible&&opened)drawScene();
      stageVisible=visible;
    }).observe(scene);
    new ResizeObserver(([entry])=>{
      const {width:w,height:h}=entry.contentRect;
      if(!opened||w<=0||h<=0)return;
      const scale=Math.max(288/w,275/h,Math.min(420/w,500/h));
      const width=Math.min(680,Math.round(w*scale/4)*4),height=Math.min(860,Math.round(h*scale));
      if(laneCanvas.width===width&&laneCanvas.height===height)return;
      laneCanvas.width=width;laneCanvas.height=height;
      drawLanes();
    }).observe(laneCanvas);
  }
  function text(id,value){const node=$(id),next=String(value);if(node.textContent!==next)node.textContent=next;}
  function timeLabel(seconds){seconds=Math.max(0,Math.floor(seconds));return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
  function readRecord(){
    record={easy:0,hard:0,mode:'easy',offsetMs:0};
    try{const value=JSON.parse(callbacks.recordStore?.readRecord(RECORD_KEY));if(value&&typeof value==='object'){
      for(const mode of ['easy','hard'])if(Number.isFinite(value[mode]))record[mode]=Math.max(0,Math.floor(value[mode]));
      if(R.MODES[value.mode])record.mode=value.mode;if(Number.isFinite(value.offsetMs))record.offsetMs=Math.max(-250,Math.min(250,value.offsetMs));
    }}catch(_){}
  }
  function saveRecord(){
    if(state){record[state.mode]=Math.max(record[state.mode],state.highScore,state.score);record.mode=state.mode;record.offsetMs=state.offsetMs;}
    try{callbacks.recordStore?.writeRecord(RECORD_KEY,JSON.stringify(record));}catch(_){}
  }
  function resetState(mode=record.mode){state=R.createState(song,{mode,offsetMs:record.offsetMs,highScore:record[mode],finishAtDuration:false});if(Number.isFinite(audio.duration)&&audio.duration>song.beats.at(-1)+.3)state.duration=audio.duration;uiPhase='';hud={};}
  function buildCast(){
    const students=callbacks.students||[],player=callbacks.player||students[0];
    const choir=player?[player,...students.filter(actor=>actor.id!==player.id).slice(0,5)]:[];
    const choirIds=new Set(choir.map(actor=>actor.id));
    const staff=(callbacks.teachers||[]).filter(actor=>actor.id!=='angel'&&actor.id!==player?.id&&actor.assetKey&&actor.frames);
    const director=staff.find(actor=>actor.id==='guadalupe'),admin=staff.find(actor=>actor.id==='mauricio');
    return {choir,audience:students.filter(actor=>!choirIds.has(actor.id)),staff,director,admin,
      seated:staff.filter(actor=>actor!==director&&actor!==admin),captions:new Map()};
  }
  function drawStudent(student,row,x,y,height){
    if(student.kind==='staff'&&student.frames&&student.assetKey){drawStaff(student,row,x,y,height);return;}
    if(callbacks.drawStudent){callbacks.drawStudent(stageCtx,student,row,x,y,height);return;}
    const frame=callbacks.studentFrame?.(student,row);if(!frame||!callbacks.images?.students)return;
    const [sx,sy,sw,sh,ax,ay]=frame,scale=height/sh;stageCtx.drawImage(callbacks.images.students,sx,sy,sw,sh,x-ax*scale,y-ay*scale,sw*scale,sh*scale);
  }
  function drawStaff(teacher,row,x,y,height){
    const image=callbacks.images?.[teacher.assetKey];if(!image)return;
    const [sx,sy,sw,sh,ax,ay]=teacher.frames[row],scale=height/sh;stageCtx.drawImage(image,sx,sy,sw,sh,x-ax*scale,y-ay*scale,sw*scale,sh*scale);
  }
  function note(x,y,color,scale=1){
    stageCtx.save();stageCtx.translate(Math.round(x),Math.round(y));stageCtx.scale(scale,scale);stageCtx.fillStyle=color;
    stageCtx.fillRect(0,9,7,5);stageCtx.fillRect(3,7,5,6);stageCtx.fillRect(6,-5,3,17);stageCtx.fillRect(8,-5,6,3);stageCtx.fillRect(11,-2,3,4);stageCtx.restore();
  }
  function caption(label,x,y,color='#fff0c9'){
    stageCtx.font='bold 14px Trebuchet MS';stageCtx.textAlign='center';
    let width=cast.captions.get(label);
    if(width===undefined){width=stageCtx.measureText(label).width+18;cast.captions.set(label,width);}
    stageCtx.fillStyle='#143e37e8';stageCtx.fillRect(x-width/2,y-13,width,22);stageCtx.fillStyle=color;stageCtx.fillText(label,x,y+3);
  }
  function drawScene(){
    if(!cast)return;const images=callbacks.images||{},time=state.elapsed,performing=['playing','paused','complete'].includes(state.phase);
    stageCtx.imageSmoothingEnabled=false;stageCtx.fillStyle='#baceaf';stageCtx.fillRect(0,0,960,640);
    if(images.theaterBackdrop)stageCtx.drawImage(images.theaterBackdrop,0,0,960,640);
    const beat=Math.max(0,(time-song.offset)/song.beatPeriod),bounce=performing&&!reducedMotion?Math.sin(beat*Math.PI*2)*1.2:0;
    const choirX=[200,280,360,610,690,770];
    cast.choir.forEach((student,i)=>{
      const x=choirX[i],y=326+bounce;drawStudent(student,0,x,y,67);
      if(performing){const age=reducedMotion?.3:(time*.65+i*.21)%1.5;stageCtx.globalAlpha=reducedMotion?.85:1-age/1.5;note(x+14,253-age*25,R.COLORS[i%4],1.05);stageCtx.globalAlpha=1;}
      if(student.id===callbacks.player?.id)caption(student.name+' · tú',x,346,'#ffe487');
    });
    if(images.guitarAngel){
      const singing=state.lastJudgment&&['perfect','good','ok'].includes(state.lastJudgment.kind)&&state.judgeTime-state.lastJudgment.at<.3;
      const frame=singing?3:performing&&!reducedMotion?[0,2,1,2][Math.floor(beat*2)%4]:0;
      const [sx,sy,sw,sh,ax,ay]=song.guitarFrames[frame],scale=125/sh;
      stageCtx.drawImage(images.guitarAngel,sx,sy,sw,sh,480-ax*scale,324-ay*scale,sw*scale,sh*scale);
    }
    caption('Maestro Ángel · guitarra',480,348);
    if(performing)for(let i=0;i<3;i++){const age=reducedMotion?.5:(time*.7+i*.65)%1.9;stageCtx.globalAlpha=reducedMotion?.85:1-age/1.9;note(459+i*23,196-age*24,['#ffc747','#87d9fb','#f997b1'][i],1.2);stageCtx.globalAlpha=1;}
    cast.audience.forEach((student,i)=>{const x=245+(i%7)*75,y=428+Math.floor(i/7)*49;drawStudent(student,3,x,y+(performing&&!reducedMotion?Math.sin(beat*Math.PI+i)*.55:0),43);});
    const {director,admin}=cast;
    if(director){drawStaff(director,1,836,434,62);caption('Director José Guadalupe',829,450);}
    if(admin)drawStaff(admin,2,121,435,52);
    const columns=Math.max(7,Math.ceil(cast.seated.length/2));
    cast.seated.forEach((teacher,i)=>drawStaff(teacher,3,222+(i%columns)*498/(columns-1),584+Math.floor(i/columns)*48,53));
    const hit=state.lastJudgment&&['perfect','good','ok'].includes(state.lastJudgment.kind),age=hit?state.judgeTime-state.lastJudgment.at:2;
    if(hit&&age>=0&&age<.6&&!reducedMotion){
      stageCtx.globalAlpha=1-age/.6;for(let i=0;i<8;i++){stageCtx.fillStyle=R.COLORS[i%4];const x=176+i*87,y=367-Math.sin(i+age*5)*6-age*17;stageCtx.fillRect(x,y,4,4);}stageCtx.globalAlpha=1;
    }
    if((hit&&age>=0&&age<.6)||state.phase==='complete'){
      // The front row joins the music with small clapping hands.
      stageCtx.fillStyle='#e5a26c';for(let i=0;i<7;i++){const x=245+i*75;stageCtx.fillRect(x-12,411,4,5);stageCtx.fillRect(x+8,411,4,5);}
    }
  }
  let notesHit=0;
  function events(){
    if(!state.events.length)return;
    for(const event of state.events.splice(0)){
      if(event.type==='start')notesHit=0;
      if(event.type==='hit'){
        notesHit++;
        if(notesHit%10===0&&window.SchoolSala?.repeatScores?.())window.SchoolGamePoints?.record('play:theater-notes');
      }
      if(event.type!=='complete')continue;
      const accuracy=R.snapshot(state).accuracy;
      if(window.SchoolSala?.repeatScores?.()){
        // One bonus for the highest threshold reached in this performance.
        const threshold=[90,75,50].find(level=>accuracy>=level);
        if(threshold)window.SchoolGamePoints?.record('play:theater-'+threshold);
      }else{
        const guest=window.SchoolSala?.isGuest?.();
        for(const threshold of guest?[90,75,50]:[50,75,90]){
          if(accuracy<threshold)continue;
          window.SchoolGamePoints?.record('theater:'+threshold);
          if(guest)break;
        }
      }
      saveRecord();callbacks.sound?.('victory');
    }
  }
  function render(){
    if(!state||!opened)return;
    const stage=state.phase,changed=uiPhase!==stage,second=Math.floor(state.elapsed);
    const report=changed||hud.judgment!==state.lastJudgment?R.snapshot(state):null;
    if(report){
      hud.judgment=state.lastJudgment;
      text('theater-score',state.score.toLocaleString('es-MX'));text('theater-record',Math.max(record[state.mode],state.highScore).toLocaleString('es-MX'));
      text('theater-combo',state.combo);text('theater-accuracy',report.hits+state.misses?report.accuracy+'%':'—');
    }
    if(hud.second!==second||hud.duration!==state.duration){
      text('theater-time',timeLabel(state.elapsed)+' / '+timeLabel(state.duration));
      if(hud.duration!==state.duration)progress.max=state.duration;
      hud.second=second;hud.duration=state.duration;
    }
    if(hud.elapsed!==state.elapsed){hud.elapsed=state.elapsed;progress.value=state.elapsed;}
    if(changed||hud.buffering!==buffering){
      hud.buffering=buffering;
      text('theater-now',stage==='playing'?(buffering?'Cargando la canción…':'Al coincidir las flechas, toca el botón o la columna'):stage==='complete'?'¡Canción completa!':stage==='paused'?'Música y flechas detenidas':'Flechas para elegir · Enter para confirmar');
    }
    if(stageVisible)drawScene();
    drawLanes();
    if(!changed)return;
    const menu=['intro','paused','complete','audioerror'].includes(stage);
    dialog.dataset.phase=stage;dialog.classList.toggle('theater-compact',!['intro','audioerror'].includes(stage));
    $('theater-overlay').hidden=!menu;$('theater-mode-row').hidden=!['intro','complete','audioerror'].includes(stage);$('theater-offset-row').hidden=!menu;
    $('theater-play').hidden=!menu;$('theater-pause').disabled=!['playing','paused'].includes(stage);text('theater-pause',stage==='paused'?'▶ Continuar':'Ⅱ Pausa');
    text('theater-mode-info',R.MODES[state.mode].label+' · '+state.notes.length+' flechas · canción completa');
    if(stage==='intro'){
      text('theater-overlay-title','¡La escuela hace música!');
      const rewards=window.SchoolSala?.repeatScores?.()
        ?'Cada 10 aciertos suman 5 puntos al marcador. Al terminar, gana 10, 20 o 30 más al alcanzar 50 %, 75 % o 90 % de precisión.'
        :'Tu grupo gana 10 puntos por cada meta nueva de precisión (50%, 75% y 90%).';
      text('theater-overlay-copy','Sigue la guitarra del maestro Ángel. Cuando las flechas coincidan arriba, toca el botón o la columna del mismo color. '+rewards);
      text('theater-play','Enter / A · Sí, ensayar');
    }
    else if(stage==='paused'){text('theater-overlay-title','Ensayo en pausa');text('theater-overlay-copy','La canción y las flechas te esperan. Elige continuar o volver a la explanada.');text('theater-play','Enter / A · Continuar ensayo');}
    else if(stage==='complete'){text('theater-overlay-title','¡Bravo, '+(callbacks.player?.name||'artista')+'!');text('theater-overlay-copy','Ensayaron toda la canción. '+report.hits+' de '+report.notes+' flechas · '+report.accuracy+'% de precisión · mejor racha: '+report.bestCombo+'. ¡El director José Guadalupe y toda la escuela los aplauden!');text('theater-play','Enter / A · Ensayar otra vez');}
    else if(stage==='audioerror'){text('theater-overlay-title','La canción no se pudo cargar');text('theater-overlay-copy','Vuelve a intentarlo o actualiza el juego con el paquete completo. También puedes regresar a la explanada.');text('theater-play','Enter / A · Volver a intentar');}
    if(menu&&touchLayout())text('theater-play',$('theater-play').textContent.replace('Enter / A · ',''));
    uiPhase=stage;
    if(menu)K.focus($('theater-play'));else{dialog.scrollTop=0;K.clear();laneCanvas.focus({preventScroll:true});}
  }
  function setEnabled(value){enabled=!!value;audio.muted=!enabled;const button=$('theater-sound');button.setAttribute('aria-pressed',String(enabled));button.setAttribute('aria-label',enabled?'Silenciar ensayo':'Activar sonido del ensayo');button.textContent=enabled?'♫':'♪';}
  function open(options={}){
    if(opened)return;callbacks=options;readRecord();resetState();cast=buildCast();heldKeys.clear();padHeld.fill(false);menuDirection=0;menuAt=0;buffering=false;
    audio.src=window.SchoolAssets?.url(song.audioPath)||song.audioPath;audio.loop=false;audio.playbackRate=1;setEnabled(options.enabled!==false);
    text('theater-player',(options.player?.name||'Alumno')+' · '+(options.group||'3.º A'));$('theater-mode').value=record.mode;$('theater-offset').value=String(record.offsetMs);
    opened=true;dialog.showModal();render();
  }
  function close(){
    if(!opened)return;const report=R.snapshot(state);saveRecord();opened=false;playEpoch++;audio.pause();heldKeys.clear();padHeld.fill(false);
    if(dialog.open)dialog.close();callbacks.onClose?.(report);
  }
  function playAudio(){
    const epoch=++playEpoch;buffering=false;
    try{Promise.resolve(audio.play()).catch(()=>{if(epoch===playEpoch&&opened&&state.phase==='playing')failAudio();});}catch(_){failAudio();}
  }
  function begin(){
    if(!opened)return;
    if(state.phase==='paused'){R.pause(state);heldKeys.clear();playAudio();render();return;}
    if(!['intro','complete','audioerror'].includes(state.phase))return;
    saveRecord();resetState(record.mode);audio.pause();audio.currentTime=0;R.start(state);heldKeys.clear();callbacks.sound?.('start');playAudio();events();render();
  }
  function togglePause(){
    if(!opened)return;if(['intro','complete','audioerror'].includes(state.phase)){begin();return;}
    if(state.phase==='paused'){begin();return;}
    if(state.phase==='playing'){R.advance(state,audio.currentTime);audio.pause();playEpoch++;R.pause(state);heldKeys.clear();padHeld.fill(false);saveRecord();render();}
  }
  function failAudio(){if(!opened||state.phase==='complete')return;playEpoch++;audio.pause();state.phase='audioerror';buffering=false;render();}
  const releaseTimers=[];
  function hit(lane){
    if(!opened||state.phase!=='playing'||audio.paused||buffering)return;
    R.hit(state,lane,audio.currentTime);
    const button=pads[lane];
    if(button){
      button.classList.add('note-active');
      clearTimeout(releaseTimers[lane]);
      releaseTimers[lane]=setTimeout(()=>button.classList.remove('note-active'),125);
    }
    events();render();
  }
  function key(event){
    if(!opened||event.altKey||event.ctrlKey||event.metaKey)return false;const key=event.key.toLowerCase();
    if(state.phase==='playing'&&(key==='enter'||key===' ')&&pads.includes(document.activeElement)){
      if(!event.repeat)hit(pads.indexOf(document.activeElement));
      return true;
    }
    if(K.isBack(event)){if(!event.repeat)close();return true;}
    if(key==='e'||key==='p'){if(!event.repeat)togglePause();return true;}
    if(state.phase!=='playing')return K.key(event,dialog,{filter:node=>!node.hasAttribute('data-theater-direction'),defaultTarget:$('theater-play')});
    if(Object.hasOwn(directions,key)){if(!event.repeat&&!heldKeys.has(key)){heldKeys.add(key);hit(directions[key]);}return true;}
    if(key==='enter'){if(!event.repeat){const active=document.activeElement;if([$('theater-close'),$('theater-pause'),$('theater-sound')].includes(active))active.click();else togglePause();}return true;}
    return false;
  }
  function pad({x=0,y=0,confirm=false,pause=false,back=false,timestamp=performance.now()}={}){
    if(!opened)return;if(back){close();return;}
    const down=[x<-.45,y>.45,y<-.45,x>.45];
    if(state.phase==='playing'){
      if(confirm||pause)togglePause();else down.forEach((pressed,lane)=>{if(pressed&&!padHeld[lane])hit(lane);});
    }else{
      const direction=y<-.55||x<-.55?-1:y>.55||x>.55?1:0;
      if(direction&&(direction!==menuDirection||timestamp>=menuAt)){K.move(dialog,direction,{filter:node=>!node.hasAttribute('data-theater-direction')});menuAt=timestamp+(direction===menuDirection?180:350);}
      menuDirection=direction;
      if(confirm)K.key({key:'Enter',repeat:false},dialog,{filter:node=>!node.hasAttribute('data-theater-direction'),defaultTarget:$('theater-play')});else if(pause)togglePause();
    }
    padHeld=down;
  }
  function tick(){
    if(!opened||state.phase!=='playing'||audio.paused||buffering)return;
    const time=audio.currentTime;
    if(time===state.elapsed&&hud.buffering===buffering)return;
    R.advance(state,time);events();render();
  }
  function suspend(){if(opened&&state.phase==='playing')togglePause();heldKeys.clear();padHeld.fill(false);}
  function snapshot(){return opened?{...R.snapshot(state),roster:{choir:cast.choir.map(actor=>actor.id),audience:cast.audience.map(actor=>actor.id),staff:cast.staff.map(actor=>actor.id),guitarist:'angel'}}:null;}
  $('theater-play').addEventListener('click',begin);$('theater-close').addEventListener('click',close);$('theater-pause').addEventListener('click',togglePause);
  $('theater-sound').addEventListener('click',()=>{setEnabled(!enabled);callbacks.onSoundChange?.(enabled);});
  $('theater-mode').addEventListener('change',()=>{if(!['intro','complete','audioerror'].includes(state.phase))return;saveRecord();record.mode=R.MODES[$('theater-mode').value]?$('theater-mode').value:'easy';resetState();saveRecord();render();});
  $('theater-offset').addEventListener('change',()=>{state.offsetMs=Number($('theater-offset').value)||0;record.offsetMs=state.offsetMs;saveRecord();render();});
  laneCanvas.addEventListener('pointerdown',event=>{
    if(event.button!==0||!opened||state.phase!=='playing')return;
    const bounds=laneCanvas.getBoundingClientRect();
    const lane=Math.floor((event.clientX-bounds.left)*4/bounds.width);
    if(!Number.isInteger(lane)||lane<0||lane>3)return;
    event.preventDefault();hit(lane);
  });
  for(const button of pads){
    button.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;
      event.preventDefault();hit(Number(button.dataset.theaterDirection));
    });
    button.addEventListener('click',event=>{if(event.detail===0)hit(Number(button.dataset.theaterDirection));});
  }
  window.addEventListener('keyup',event=>heldKeys.delete(event.key.toLowerCase()));
  audio.addEventListener('durationchange',()=>{
    if(opened&&Number.isFinite(audio.duration)&&audio.duration>song.beats.at(-1)+.3){state.duration=audio.duration;render();}
  });
  scene.addEventListener('contextrestored',render);laneCanvas.addEventListener('contextrestored',render);
  document.addEventListener?.('school-weather-change',()=>{if(opened&&stageVisible&&state.phase!=='playing')drawScene();});
  audio.addEventListener('waiting',()=>{if(opened){buffering=true;render();}});audio.addEventListener('playing',()=>{buffering=false;});
  audio.addEventListener('error',failAudio);
  audio.addEventListener('ended',()=>{if(opened&&state.phase==='playing'){R.advance(state,audio.currentTime);R.finish(state);events();render();}});
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});dialog.addEventListener('close',()=>{if(opened)close();});
  window.TheaterRehearsal={open,close,begin,togglePause,key,pad,tick,suspend,setEnabled,snapshot,isOpen:()=>opened,destroy(){if(opened)close();playEpoch++;audio.pause();audio.removeAttribute?.('src');audio.load?.();}};
})();
