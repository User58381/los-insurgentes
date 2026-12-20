(function () {
  'use strict';
  const G=window.SchoolGame;
  const Dir=window.SchoolDireccion;
  let normalScale=1;
  // The existing character definitions own the labels. The renderer only
  // needs the short display label of the character hosting each activity.
  const guideName=id=>G.STUDENTS.find(actor=>actor.id===id)?.name||'Compañero';
  const hostName=id=>G.TEACHERS.find(actor=>actor.id===id)?.name||'Docente';
  const guides={
    search:guideName('romina'),tops:guideName('oliver'),reading:guideName('lucia'),
    cleanup:hostName('criss'),third:hostName('angel').replace(/^Maestro /,''),
    sixth:hostName('emilio').replace(/^Maestro /,'')
  };
  const keyboard=window.SchoolKeyboard,C=window.SchoolCharacters,P=window.SchoolPlayground,M=window.SchoolMissions,Save=window.SchoolAdventureSave;
  const $=id=>document.getElementById(id);
  const schoolStore=window.SchoolSettings.createStore(G,{getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  window.InsurgentesSchool=schoolStore;
  const canvas=$('world'), ctx=canvas.getContext('2d',{alpha:false});
  let state=G.createState(), loaded=false, width=innerWidth, height=innerHeight, scale=1, lastTime=0;
  const progressStorage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value),removeItem:key=>localStorage.removeItem(key)};
  let progressStore=window.SchoolSala?null:Save.createStore(G,C,progressStorage);
  const recovered=progressStore?.load();if(recovered)Save.restore(G,C,state,recovered);
  let studentProfile=null,characterConfirmed=!!recovered,lastAutosave=0,saveNotice=false;
  let holidayArrival=null;
  let camera={x:1034,y:1080}, mapOpen=false, toastTimer=0, animationHandle=0;
  const held=new Set(), touch=new Map(), images={};
  const heldSince=new Map(),quickSteps=new Map();
  const quizDialog=$('quiz-dialog'), mapDialog=$('map-dialog'), victoryDialog=$('victory-dialog');
  const welcomeDialog=$('welcome-dialog'), trompoDialog=$('trompo-dialog');
  const uniformDialog=$('uniform-dialog'),crissDialog=$('criss-dialog');
  const trompoCanvas=$('trompo-canvas'), topCtx=trompoCanvas.getContext('2d');
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const audioSources=Object.fromEntries(Object.entries({...window.SchoolAudio.AUDIO_PATHS,...window.INSURGENTES_AUDIO}).map(([key,path])=>[key,window.SchoolAssets?.url(path)||path]));
  const music=new window.SchoolAudio.Player({sources:audioSources});
  let soundOn=true, currentFeedback='', windowActive=true,schoolEditorOpen=false,keyboardRun=false,trompoPaused=false;
  let gamepadButtons=[],gamepadIndex=null,gamepadId='',menuDirection=0,menuRepeatAt=0,selectedAnswer=0,questionKey='';
  const gamepadSamples=new Map();
  let controllerTitleStatus=null,controllerMapStatus=null,controllerStatus='';
  try {soundOn=localStorage.getItem('insurgentes-sound')!=='no';} catch (_) {}
  music.setEnabled(soundOn);
  window.MusicaMesas?.init(music);
  const eventParticles=[];
  let lastDayCheck=-Infinity;
  const overlays=new Map();
  let headerHeight=0,backdrop=null;
  function measureInterface(){
    headerHeight=$('hud').getBoundingClientRect().height;
    for(const element of overlays.keys())overlays.set(element,element.getBoundingClientRect());
  }
  function keepPlayerVisible(label){
    // Use cached rectangles: reading layout during every frame stalls mobile rendering.
    const x=width/2+(state.player.x-camera.x)*scale;
    const y=height/2+(state.player.y-camera.y)*scale;
    const labelX=label && width/2+(label.x-camera.x)*scale;
    const labelY=label && height/2+(label.top-camera.y)*scale;
    for(const [element,box] of overlays){
      if(!box)continue;
      const covers=box.width>0 && x+16*scale>box.left && x-16*scale<box.right &&
        y+5*scale>box.top && y-54*scale<box.bottom;
      const coversName=label && labelX+label.w*scale/2>box.left && labelX-label.w*scale/2<box.right &&
        labelY+16*scale>box.top && labelY<box.bottom;
      const pine=state.scene==='outside'&&element.id==='sala-sidebar'&&window.RecreoArte?.spots?.pine;
      const onTree=pine&&Math.hypot(pine.x-state.player.x,pine.y-state.player.y)<140&&
        width/2+(pine.x-camera.x-57)*scale<box.right&&height/2+(pine.y-camera.y-147)*scale<box.bottom;
      element.classList.toggle('over-player',!!(covers||coversName||onTree));
    }
  }
  function resize() {
    backdrop=null;
    width=canvas.clientWidth||innerWidth; height=canvas.clientHeight||innerHeight;
    // Density changes sharpness, never how much of the school fits on screen.
    // Bound the backing buffer to one 4K frame on high-density displays.
    const pixelRatio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(3840*2160/(width*height)));
    const w=Math.round(width*pixelRatio),h=Math.round(height*pixelRatio);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
    ctx.setTransform(w/width,0,0,h/height,0,0);

    // Aim for 485 map units vertically on phones and 760 across on desktops.
    // Keep room to navigate on short displays, even in landscape.
    const preferred=Math.max(1.38,width/760,height/485);
    normalScale=scale=Math.max(width/G.WORLD.outside.width,height/G.WORLD.classroom.height,
      Math.min(preferred,width/235,height/260));

    // A phone can report a 980px-wide layout viewport in desktop mode.
    // Scale the interface independently so buttons keep a usable touch area.
    const coarse=document.documentElement.classList.contains('tactil')||window.matchMedia('(any-pointer: coarse)').matches;
    const portraitZoom=coarse?Math.min(width/440,height/800):Math.min(width/510,height/930);
    const landscapeZoom=coarse?Math.min(width/1050,height/450):Math.min(width/1440,height/810);
    const hudZoom=Math.max(1,portraitZoom,landscapeZoom);
    $('game-shell').style.setProperty('--hud-zoom',String(hudZoom));
    document.documentElement.style.setProperty('--menu-zoom',String(Math.max(1,Math.min(hudZoom,height/800))));
    measureInterface();
    ctx.imageSmoothingEnabled=false;
    snapCamera();
  }
  function cameraTarget() {
    if (Dir.has(state.scene)) {
      scale=Dir.scale(width,height,headerHeight,normalScale);
      return Dir.camera(state.player,width,height,headerHeight,scale);
    }
    scale=normalScale;
    const world=G.WORLD[state.scene];
    const pine=window.RecreoArte?.spots?.pine;
    let nearPine=0;
    // En horizontal dar espacio a la copa y seguir viendo al jugador al acercarse.
    if(pine&&state.scene==='outside'&&height/normalScale<474){
      const d=Math.hypot(state.player.x-pine.x,state.player.y-pine.y);
      nearPine=Math.min(1,Math.max(0,(170-d)/90));
      const fit=Math.max(width/world.width,(height-headerHeight-20)/312);
      scale+=nearPine*(Math.min(scale,fit)-scale);
    }
    const halfW=width/scale/2,halfH=height/scale/2;
    const p=state.player;
    let y=p.y-Math.min(54,halfH*.30);
    if(nearPine){
      const top=halfH-(headerHeight-8)/scale;
      const floor=p.y-halfH+78/scale;
      y+=nearPine*(Math.min(y,Math.max(top,floor))-y);
    }
    let x=p.x;
    // En pantallas angostas encuadrar la fachada al acercarse sin perder al jugador.
    if(state.scene==='outside' && halfW<204 && p.y>660 && p.y<930){
      const fade=Math.min(1,(p.y-660)/75,(930-p.y)/65);
      const facade=window.PatioDetalles.frontage;
      if(p.x>823 && p.x<facade.x){
        const dx=Math.max(0,facade.x+facade.w+8-halfW-p.x);
        x+=Math.min(halfW*.51,dx)*Math.min(1,(p.x-823)/75)*fade;
      }else if(p.x>208 && p.x<439){
        const dx=Math.max(0,p.x-halfW-154);
        x-=Math.min(halfW*.55,dx)*Math.min(1,(439-p.x)/82)*fade;
      }
    }
    // Mantén visibles las escaleras al pasar junto al trompo en pantallas cortas.
    if(state.scene==='outside'&&height/scale<454&&p.y>650&&p.y<G.THEATER.y){
      const near=Math.min(1,Math.max(0,(148-Math.abs(p.x-G.THEATER.x))/95));
      y+=near*.91*Math.min(G.THEATER.y-p.y,p.y-650);
    }
    // En horizontal el control de movimiento ocupa la esquina izquierda.
    // Dale espacio al pino y al escenario sin empujar al jugador sobre A.
    if(state.scene==='outside'&&height<530&&width>height){
      const d=Math.hypot(p.x-G.THEATER.x,p.y-G.THEATER.y);
      const weight=Math.min(1,Math.max(0,(200-d)/105));
      const space=width/2-145;
      x-=weight*Math.max(0,Math.min(space/scale,p.x-191+(236-width/2)/scale));
    }
    // Frente al pizarrón, deja espacio bajo el encabezado y por encima
    // de los controles. La cámara vuelve gradualmente al jugador al alejarse.
    if((state.scene==='classroom6b'||state.scene==='classroom')&&p.y<360){
      const sixth=state.scene==='classroom6b',focus=sixth?614:563;
      const near=Math.min(1,Math.max(0,(210-Math.abs(p.x-focus))/110),(360-p.y)/100);
      const boardTop=sixth?167-91*sixthBoardZoom():97;
      const upper=boardTop+halfH-(headerHeight+10)/scale;
      const lower=p.y-halfH+Math.min(96,height*.27)/scale;
      y+=near*(Math.max(lower,Math.min(y,upper))-y);
      if(halfW<175)x+=near*(focus-p.x)*Math.min(1,(175-halfW)/45);
    }
    // At the north fence use the space behind the header as a margin.
    return {
      x:Math.max(halfW,Math.min(world.width-halfW,x)),
      y:Math.max(halfH-headerHeight/scale,Math.min(world.height-halfH,y))
    };
  }
  function snapCamera(){camera=cameraTarget();}
  function playTone(kind) {music.effect(kind);}
  window.SchoolRoulette?.setSound(playTone);
  async function activateSound(effect) {
    if(!soundOn||document.hidden)return;
    syncMusic();
    const ready=await music.activate();
    syncMusic();if(ready&&effect)playTone(effect);
    updateSoundButton();
  }
  function setSound(enabled) {
    soundOn=enabled;music.setEnabled(enabled);
    window.SchoolNavidad?.onSoundChange(enabled);
    window.SchoolRecreo?.onSound(enabled);
    window.SchoolPinata?.onSound(enabled);
    window.MusicaMesas?.sync();
    window.TheaterRehearsal.setEnabled(enabled);
    try{localStorage.setItem('insurgentes-sound',enabled?'yes':'no');}catch(_){}
    updateSoundButton();if(enabled)void activateSound();
  }
  function syncMusic() {
    if(window.SchoolPinata?.isOpen()){
      music.setScene('cleanup');
      music.setMusicPaused(false);
      music.setPaused(!!(document.hidden||!windowActive));
      music.update();
      return;
    }
    const hiding=window.RominaHideSeek?.snapshot();
    const playground=window.PlaygroundGames.isOpen()?window.PlaygroundGames.snapshot():null;
    const mission=window.MissionActivities.isOpen()?window.MissionActivities.snapshot():null,activity=hiding||playground||mission;
    const miniMusic=hiding?'cleanup':playground?({football:'football',rope:'rope',cleanup:'cleanup'}[playground.type]||null):mission?.type==='drawing'?'cleanup':null;
    music.setMusicPaused(!!(window.SchoolMemory?.isOpen()||window.SaltosArcade?.isOpen()||window.PacmanArcade.isOpen()||window.TheaterRehearsal.isOpen()||(miniMusic&&activity.phase!=='playing')));
    const scene=state.phase==='uniform'&&state.uniformReturnPhase==='welcome'?'welcome':state.phase;
    music.setScene(miniMusic||(['title','welcome','trompo'].includes(scene)?scene:state.scene));
    music.setPaused(!!(document.hidden||!windowActive||schoolEditorOpen||(settingsOpen()&&!window.SchoolPartidas?.isOpen())||trompoPaused||mission?.phase==='paused'||hiding?.phase==='paused'||(miniMusic&&activity.phase==='paused')));
    music.update();
  }
  function resumeWorldMusic(){syncMusic();if(soundOn)void activateSound();}
  function updateSoundButton() {
    window.PacmanArcade.updateSound();
    $('sound-button').setAttribute('aria-pressed',String(soundOn));
    $('sound-button').setAttribute('aria-label',soundOn?'Silenciar sonido':'Activar sonido');
    $('sound-button').title=soundOn?'Silenciar sonido':'Activar sonido';
    $('sound-button').textContent=soundOn?'♫':'♪';
    $('title-music').setAttribute('aria-pressed',String(soundOn&&music.ready));
    $('title-music').textContent=soundOn&&music.ready?'♫ Silenciar música':'♪ Escuchar música';
    $('map-sound').textContent=soundOn?'♫ Sonido activado':'♪ Sonido apagado';
    $('map-sound').setAttribute('aria-pressed',String(soundOn));
  }
  function showToast(message) {
    $('toast').textContent=message;$('toast').classList.add('visible');
    clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('visible'),4200);
  }
  function settingsOpen(){return !!(window.SchoolPinata?.isOpen()||window.SchoolRecreo?.isOpen()||window.SchoolNavidad?.isOpen()||window.SchoolPartidas?.isOpen()||window.SchoolHonor?.isOpen()||window.GuestPass?.isOpen()||window.SchoolWeather?.isOpen()||window.SchoolControls?.isOpen()||window.SchoolSala?.isOpen?.());}
  function settingsVisibility(){clearInput();enableWorldControls(!settingsOpen()&&!mapOpen&&!schoolEditorOpen&&state.phase==='play');syncMusic();}
  function uniformDescription(){
    if(window.SchoolWeather?.isWinter?.())return 'Invierno · Chamarra y pantalón del conjunto escolar: rojo para niñas y azul marino para niños, polo roja y tenis blancos.';
    const u=G.uniformDays(state.player.groupCode)[state.schoolDay];
    return u.name+' · '+u.uniform+'. '+u.description;
  }
  function clearInput() {
    held.clear();touch.clear();heldSince.clear();quickSteps.clear();
    document.querySelectorAll('[data-direction]').forEach(b=>b.classList.remove('pressed'));
    state.player.walking=false;
  }
  function enableWorldControls(enabled) {
    for(const id of ['world','hud','touch-controls'])$(id).inert=!enabled;
  }
  function flashTransition() {
    clearTimeout(toastTimer);$('toast').classList.remove('visible');
    clearInput();snapCamera();$('fade').classList.add('flash');
    setTimeout(()=>$('fade').classList.remove('flash'),150);
  }
  function resetProfileState(saved){
    backdrop=null;
    state=G.createState();
    if(saved)Save.restore(G,C,state,saved);
    if(studentProfile){
      C.selectStudent(G,state,studentProfile);
      // A previous sign-in may have been interrupted at the welcome screen.
      if(saved)state.started=true;
    }
    const guest=studentProfile?.role==='guest';
    clearDirectory();
    $('personal-saves').hidden=guest;
    $('guest-info').hidden=!guest;
    for(const section of document.querySelectorAll('.class-roster')){
      section.hidden=guest;
      if(guest||!studentProfile)section.open=false;
    }
    characterConfirmed=Boolean(studentProfile||saved);
    syncUniformSchedule();
    saveNotice=false;
    lastAutosave=0;
    eventParticles.length=0;
    questionKey='';selectedAnswer=0;currentFeedback='';
    clearInput();
    snapCamera();
    syncChallengeList();
    if(loaded){
      $('start-button').textContent=state.started?'CONTINUAR AVENTURA':'PULSA ENTER / START PARA JUGAR';
      $('load-status').textContent=state.started?'Tu partida está lista.':'Tu escuela. Tu gran aventura.';
    }
    $('adventure-save-status').hidden=!!studentProfile?.temporary;
    $('adventure-save-status').textContent=progressStore?.status()||'';
    $('adventure-save-status').classList.remove('save-error');
  }
  function loadStudentProfile(profileKey,student,restored=false){
    if(!profileKey)throw new Error('Falta el perfil de alumno.');
    // One guest pass can be shared. Never restore or write another person's adventure.
    // In a shared cabinet the teacher's local copy only lives for this turn.
    const memory=new Map();
    const storage=student?.temporary ? {
      getItem:key=>memory.get(key)??null, setItem:(key,value)=>memory.set(key,value), removeItem:key=>memory.delete(key)
    } : progressStorage;
    const nextStore=student?.role==='guest'?null:Save.createStore(G,C,storage,profileKey);
    if(progressStore)saveProgress();
    progressStore=nextStore;
    studentProfile=student;
    resetProfileState(progressStore?.load());
    holidayArrival=student?.role!=='guest'&&['3A','6B'].includes(student?.group)
      ?joinNavidad(profileKey,student,storage,restored):null;
    if(studentProfile)saveProgress();
  }
  function closeStudentProfile(){
    holidayArrival=null;
    if(progressStore)saveProgress();
    progressStore=null;
    studentProfile=null;
    resetProfileState(null);
  }
  function saveProgress(){
    if(!progressStore||(!state.started&&!characterConfirmed))return true;
    // A remote game of hide-and-seek briefly needs the courtyard scene.
    // Keep the original room and position even if the cabinet timer expires.
    const result=progressStore.save(teamReturn?{...state,...teamReturn}:state);
    setText('adventure-save-status',progressStore.status()||'Se guarda automáticamente en este navegador.');
    $('adventure-save-status').classList.toggle('save-error',!result);
    if(!result&&!saveNotice){saveNotice=true;showToast(progressStore.status());}
    return result;
  }
  function openCharacters(begin=false){
    if(!window.SchoolSala?.authenticated?.()){window.SchoolSala?.open?.();return;}
    if(studentProfile||!loaded||window.CharacterSelect.isOpen())return;
    if(mapOpen)closeMap();clearInput();enableWorldControls(false);
    window.CharacterSelect.open({game:G,images,day:state.schoolDay,playerId:state.player.id,
      onClose(){clearInput();enableWorldControls(state.phase==='play');},
      onPick(id){C.select(G,state,id);characterConfirmed=true;saveProgress();syncUI();if(begin)startGame();else if(state.started)showToast('Ahora juegas como '+state.player.name+'. Tus estrellas se conservan.');}
    });
  }
  // A tab with an older room must use the one-time keys until it reconnects.
  function scoreActivity(key){
    window.SchoolGamePoints?.record((window.SchoolSala?.repeatScores?.()?'play:':'')+key);
  }
  function awardChallenge(taskId,score){
    const old=state.challenges[taskId]||{won:false,best:0,wins:0};
    state.challenges[taskId]={won:true,best:Math.max(old.best,score),wins:old.wins+1};
    if(!old.won)state.points+=80;
    scoreActivity('challenge:'+taskId);
    saveProgress();particles();
  }
  let teamReturn=null;
  function offerTeam(game,solo){
    const match=window.SchoolPartidas;
    if(!match||match.inTeam()||!match.offer(game,solo))return false;
    // Interacting with a host may already have selected the individual phase.
    // Keep the world idle and ready to resume if the invitation is dismissed.
    if(mapOpen)closeMap();
    state.phase='play';
    settingsVisibility();syncUI();
    return true;
  }
  function finishTeam(game){
    const match=window.SchoolPartidas;
    if(match?.inTeam()===game)match.score(undefined,true);
  }
  function restoreTeamPosition(){
    if(!teamReturn)return;
    state.scene=teamReturn.scene;
    Object.assign(state.player,teamReturn.player);
    teamReturn=null;
    snapCamera();
  }
  function startTeamGame(game){
    if(!loaded||state.phase!=='play'||state.quiz||schoolEditorOpen)return false;
    if(mapOpen)closeMap();
    clearInput();
    if(game==='memoangel'||game==='memoemilio')return openMemory(game);
    if(game==='romina'){
      teamReturn={scene:state.scene,player:{...state.player}};
      state.scene='outside';
      Object.assign(state.player,{x:628,y:802,facing:'down',walking:false});
      snapCamera();openRomina();
      if(!window.RominaHideSeek.isOpen()){restoreTeamPosition();return false;}
      return true;
    }
    if(game==='trompo'){
      if(!G.startTrompo(state))return false;
      drainEvents();syncMusic();syncUI();return true;
    }
    if(game==='theater'){openTheater();return window.TheaterRehearsal.isOpen();}
    if(game==='pacman'){openPacman();return window.PacmanArcade.isOpen();}
    if(game==='saltos'){
      openArcade();
      if(!window.SaltosArcade?.isOpen())return false;
      $('arcade-mario').click();
      return true;
    }
    if(Object.hasOwn(M.TASKS,game))return openMission(game);
    if(Object.hasOwn(P.TASKS,game)){openPlayground(game);return window.PlaygroundGames.isOpen();}
    return false;
  }
  function endTeamGame(game){
    if(game==='memoangel'||game==='memoemilio')window.SchoolMemory?.close();
    else if(game==='romina')window.RominaHideSeek.close();
    else if(game==='trompo'&&state.phase==='trompo')closeTrompo();
    else if(game==='theater')window.TheaterRehearsal.close();
    else if(game==='pacman')window.PacmanArcade.close();
    else if(game==='saltos')window.SaltosArcade?.close();
    else if(Object.hasOwn(M.TASKS,game))window.MissionActivities.close();
    else if(Object.hasOwn(P.TASKS,game))window.PlaygroundGames.close();
  }
  function openRomina(){
    if(!loaded||state.quiz||window.RominaHideSeek.isOpen()||state.scene!=='outside')return;
    const host=G.classmateAnchor(state,'romina');
    if(!teamReturn&&(!host||Math.hypot(host.x-state.player.x,host.y-state.player.y)>=55)){showToast('Busca la lupa junto al teatro, al suroeste de la explanada. Acércate para jugar.');return;}
    if(offerTeam('romina',openRomina))return;
    if(mapOpen)closeMap();clearInput();state.phase='hide-seek';
    window.RominaHideSeek.open({game:G,world:state,images,sound:playTone,clearInput,focus:()=>canvas.focus({preventScroll:true}),
      onPhase(phase){clearInput();enableWorldControls(['playing','counting'].includes(phase));syncMusic();},
      onAward(){scoreActivity('challenge:romina');saveProgress();particles();syncChallengeList();},
      onClose(){restoreTeamPosition();music.stopVoices();state.phase='play';clearInput();enableWorldControls(true);resumeWorldMusic();syncUI();saveProgress();canvas.focus({preventScroll:true});finishTeam('romina');}
    });syncUI();void activateSound();
  }
  function openCrissDialogue(){
    if(!loaded||state.quiz||crissDialog.open||window.PlaygroundGames.isOpen())return;
    const criss=G.TEACHERS.find(actor=>actor.id==='criss').positions.outside;
    if(mapOpen)closeMap();
    if(state.scene!=='outside'||Math.hypot(state.player.x-criss.x,state.player.y-criss.y)>=62){showToast('Busca a '+guides.cleanup+' a la derecha de la explanada. Acércate y pulsa Enter / A para hablar con ella.');return;}
    clearInput();state.phase='criss-dialogue';enableWorldControls(false);
    $('criss-message').textContent='¡Hola, '+state.player.name+'! ¿Me ayudas a dejar limpia la explanada? Las cáscaras de fruta son orgánicas; las botellas y envolturas de plástico son inorgánicas. Usa los tres botes: Orgánica, Inorgánica: envases e Inorgánica: envolturas. Recoge y separa los nueve residuos en 90 segundos. ¡Hagamos que nuestra escuela brille!';
    const portrait=$('criss-portrait'),context=portrait.getContext('2d');context.clearRect(0,0,portrait.width,portrait.height);C.draw(context,G,images,C.find(G,'criss'),state.schoolDay,100,220,190);
    crissDialog.showModal();keyboard.focus($('criss-accept'),false);syncUI();
  }
  function closeCrissDialogue(){
    if(!crissDialog.open)return;crissDialog.close();state.phase='play';clearInput();enableWorldControls(true);syncUI();syncMusic();canvas.focus({preventScroll:true});
  }
  function acceptCrissDialogue(){
    if(!crissDialog.open)return;state.unlocks.cleanup=true;saveProgress();closeCrissDialogue();syncChallengeList();openPlayground('criss',{autoStart:true});
  }
  function openPlayground(id,options={}){
    if(!loaded||!P.TASKS[id]||window.PlaygroundGames.isOpen()||state.quiz)return;
    if(id==='criss'&&!state.unlocks.cleanup&&window.SchoolPartidas?.inTeam()!=='criss'){openCrissDialogue();return;}
    const task=P.TASKS[id];
    const mode=task.type==='cleanup'?id:task.type;
    if(offerTeam(mode,()=>openPlayground(id,options)))return;
    if(mapOpen)closeMap();clearInput();state.phase='playground';enableWorldControls(false);
    window.PlaygroundGames.open({id,game:G,images,day:state.schoolDay,player:state.player,record:state.challenges[id],sound:playTone,autoStart:options.autoStart,isSoundEnabled:()=>soundOn,onSoundChange:setSound,
      onAward:awardChallenge,
      onClose(report){music.stopVoices();state.phase='play';clearInput();enableWorldControls(true);resumeWorldMusic();syncUI();saveProgress();syncChallengeList();canvas.focus({preventScroll:true});showToast(report.won?'¡Reto conseguido! Puedes seguir explorando.':'Volviste al patio. El reto te espera cuando quieras.');finishTeam(id);}
    });syncMusic();syncUI();void activateSound();
  }
  function memoryGroup(){
    return studentProfile?.group==='6B'?'6B':'3A';
  }
  function openMemory(id){
    if(!loaded||state.quiz||window.SchoolMemory.isOpen()||!Object.hasOwn(window.SchoolMemoDeck.hosts,id))return false;
    if(mapOpen)closeMap();
    if(offerTeam(id,()=>openMemory(id)))return true;
    state.phase='memory';clearInput();enableWorldControls(false);
    const hostId=window.SchoolMemoDeck.hosts[id];
    const actor=C.find(G,hostId);
    const online=window.SchoolSala?.league?.();
    const repeat=window.SchoolSala?.repeatScores?.();
    const opts={id,host:hostName(hostId),group:memoryGroup(),speaking:soundOn,best:state.challenges[id]?.best,
      drawHost(context){ C.draw(context,G,images,actor,state.schoolDay,72,196,184,'down'); },
      sound:playTone,
      onPair(index,turns){
        if(online)window.SchoolGamePoints?.record(repeat?'play:step:'+id:'pair:'+id+':'+index);
        if(window.SchoolPartidas?.inTeam()===id)window.SchoolPartidas.score(Math.max(1,Math.round((index+1)*100/6)-Math.min(25,turns-index-1)));
      },
      onWin(score){
        const old=state.challenges[id]||{won:false,best:0,wins:0};
        opts.best=Math.max(old.best,score);
        state.challenges[id]={won:true,best:opts.best,wins:old.wins+1};
        if(online)scoreActivity('challenge:'+id);
        saveProgress();syncChallengeList();
      },
      onClose(report){
        state.phase='play';clearInput();enableWorldControls(true);resumeWorldMusic();
        if(report.won)particles();
        syncUI();saveProgress();canvas.focus({preventScroll:true});
        finishTeam(id);
      }
    };
    window.SchoolMemory.open(opts);syncUI();syncMusic();void activateSound();return true;
  }
  function openMission(id,hostId){
    if(Object.hasOwn(window.SchoolMemoDeck.hosts,id))return openMemory(id);
    if(!loaded||!M.TASKS[id]||window.MissionActivities.isOpen()||state.quiz)return false;
    if(id==='dibujo'&&state.scene!=='classroom'&&window.SchoolPartidas?.inTeam()!=='dibujo'){if(mapOpen)closeMap();showToast('Entra a '+G.STATIONS.classroom.name+' y habla con el maestro '+guides.third+' para pintar.');return false;}
    if(offerTeam(id,()=>openMission(id,hostId)))return true;
    if(mapOpen)closeMap();clearInput();state.phase='mission';enableWorldControls(false);
    // The uniform quiz draws example pupils without an individual profile.
    const groupCode=state.player.groupCode;
    const game=id==='uniforme'?{...G,UNIFORM_DAYS:G.uniformDays(groupCode),
      studentUniformColumn:(actor,day)=>G.studentUniformColumn({...actor,groupCode},day)}:G;
    window.MissionActivities.open({id,hostId,game,images,day:state.schoolDay,player:state.player,record:state.challenges[id],sound:playTone,isSoundEnabled:()=>soundOn,onSoundChange:setSound,
      onAward:awardChallenge,
      onClose(report){music.stopVoices();state.phase='play';clearInput();enableWorldControls(true);resumeWorldMusic();syncUI();saveProgress();syncChallengeList();canvas.focus({preventScroll:true});showToast(report.won?'¡Misión conseguida! Tus avances quedaron guardados.':'Volviste a la escuela. Puedes practicar la misión cuando quieras.');finishTeam(id);}
    });syncMusic();syncUI();void activateSound();return true;
  }
  function syncTeacherMissions(){
    $('teacher-mission-list').replaceChildren();const activities=[...Object.entries(P.TASKS).filter(([,task])=>task.commission),...Object.entries(M.TASKS)];
    for(const id of Object.keys(window.SchoolMemoDeck.hosts)){
      const info=window.SchoolMemoDeck.title(id,memoryGroup());
      const button=document.createElement('button'),icon=document.createElement('span'),copy=document.createElement('span'),where=document.createElement('small');
      const won=state.challenges[id]?.won;
      button.type='button';button.dataset.memo=id;button.classList.toggle('won',!!won);
      icon.textContent=won?'✓':'★';copy.textContent=info.name;
      where.textContent=hostName(info.host)+' · Memorama'+(won?' · Conseguida':'');
      copy.append(where);button.append(icon,copy);button.addEventListener('click',()=>openMemory(id));
      $('teacher-mission-list').append(button);
    }
    for(const [id,task] of activities){
      const button=document.createElement('button'),icon=document.createElement('span'),copy=document.createElement('span'),where=document.createElement('small');
      const won=state.challenges[id]?.won;button.type='button';button.classList.toggle('won',!!won);icon.textContent=won?'✓':id==='dibujo'?'🎨':task.type==='cleanup'?'♻':task.type==='punctuality'?'◷':task.type==='english'?'ABC':'👕';copy.textContent=task.title;
      where.textContent=(id==='dibujo'?G.STATIONS.classroom.name:task.commission)+(won?' · Conseguida':' · Aprender');copy.append(where);button.append(icon,copy);button.addEventListener('click',()=>P.TASKS[id]?openPlayground(id):openMission(id));$('teacher-mission-list').append(button);
    }
  }
  function syncChallengeList(){
    $('challenge-list').replaceChildren();
    for(const [id,task] of Object.entries(P.TASKS).filter(([,task])=>!task.commission)){
      const button=document.createElement('button'),icon=document.createElement('span'),copy=document.createElement('span'),where=document.createElement('small');
      const won=state.challenges[id]?.won;button.type='button';button.classList.toggle('won',!!won);icon.textContent=won?'✓':task.type==='football'?'⚽':task.type==='rope'?'↻':'♻';copy.textContent=task.title;
      const locked=id==='criss'&&!state.unlocks.cleanup;if(locked){icon.textContent='🔒';button.setAttribute('aria-label','Habla con '+guides.cleanup+' para desbloquear la limpieza');}
      where.textContent=locked?'Habla con '+guides.cleanup+' · Explanada':(task.type==='football'?'Cancha':'Explanada')+(won?' · Conseguido':' · Jugar');copy.append(where);button.append(icon,copy);button.addEventListener('click',()=>openPlayground(id));$('challenge-list').append(button);
    }
    const rominaButton=document.createElement('button');rominaButton.type='button';rominaButton.classList.toggle('won',!!state.challenges.romina?.won);rominaButton.textContent=(state.challenges.romina?.won?'✓ ':'🔎 ')+'Escondidas con '+guides.search+' · Busca la lupa junto al teatro';rominaButton.addEventListener('click',()=>{closeMap();openRomina();});$('challenge-list').append(rominaButton);
    syncTeacherMissions();
  }
  function startGame() {
    if(!loaded) return {error:'El terreno sigue cargando.'};
    if(!window.SchoolSala?.authenticated?.()){window.SchoolSala?.open?.();return {error:'Ingresa con tu ID de alumno.'};}
    if(state.phase!=='title')return G.snapshot(state);
    if(!state.started&&!characterConfirmed){openCharacters(true);return G.snapshot(state);}
    if(state.started){state.phase='play';$('start-screen').hidden=true;clearInput();enableWorldControls(true);if(state.quiz){renderQuestion();quizDialog.showModal();}else canvas.focus({preventScroll:true});syncMusic();syncUI();void activateSound();return G.snapshot(state);}
    if(!G.start(state))return G.snapshot(state);
    $('start-screen').hidden=true;clearInput();
    $('director-message').textContent=studentProfile?.role==='guest'
      ? '¡Te damos la bienvenida a Los Insurgentes! Explora la escuela y gana puntos. La ruleta los entregará a 3.º A o a 6.º B. Tus puntos se quedan en el marcador, pero tu aventura termina cuando sales.'
      : studentProfile?.role==='staff'
        ? '¡Bienvenido, Alex! Cada vez que ganes puntos, la ruleta elegirá a qué grupo se los das, 3.º A o 6.º B. Tu aventura se guarda para la próxima vez que juegues.'
        : G.WELCOME_TEXT;
    const profile=studentProfile;
    function greet(){
      if(studentProfile!==profile||state.phase!=='welcome'||welcomeDialog.open)return;
      // The seasonal premiere takes the place of the director's initial click.
      if(window.SchoolNavidad?.wantsIntro()){finishWelcome();return;}
      welcomeDialog.showModal();keyboard.focus($('welcome-continue'),false);
      syncMusic();
      void activateSound('start');
    }
    if(holidayArrival){
      if(window.SchoolSala?.enterCabinet)finishWelcome();
      else{
        // The normal welcome remains available if the optional script is slow.
        const fallback=setTimeout(greet,1200);
        holidayArrival.then(()=>{clearTimeout(fallback);greet();},greet);
      }
      void activateSound();
    }else greet();
    syncUI();return G.snapshot(state);
  }
  function finishWelcome() {
    if(!window.SchoolSala?.authenticated?.()||!G.finishWelcome(state))return null;
    welcomeDialog.close();enableWorldControls(true);clearInput();canvas.focus({preventScroll:true});
    syncMusic();syncUI();saveProgress();
    showToast(window.matchMedia?.('(pointer: coarse)').matches
      ? 'Usa las flechas para caminar y toca A para jugar.'
      : 'Juegas como '+(window.SchoolSala?.identity?.()||state.player.name)+'. Enter: A · Espacio: B · E: pausa y mapa.');
    return G.snapshot(state);
  }
  function showUniformGuide() {
    if(mapOpen)closeMap();
    if(!G.openUniformGuide(state))return false;
    drainEvents();syncUI();syncMusic();return true;
  }
  function closeUniformGuide() {
    if(!G.closeUniformGuide(state))return false;
    drainEvents();syncUI();syncMusic();return true;
  }
  function closeTrompo() {
    trompoPaused=false;
    G.leaveTrompo(state);drainEvents();clearInput();syncUI();canvas.focus({preventScroll:true});
  }
  function toggleTrompoPause(){
    if(state.phase!=='trompo')return;
    trompoPaused=!trompoPaused;clearInput();renderTrompo();syncMusic();
    keyboard.focus($('trompo-action').disabled?$('trompo-pause'):$('trompo-action'),false);
  }
  function openArcade(selected='mario',cupEntry=null){
    if(state.phase!=='play'||state.quiz||window.SaltosArcade.isOpen())return;
    if(mapOpen)closeMap();
    clearInput();state.phase='arcade';enableWorldControls(false);
    window.PacmanArcade.warm(music);
    const team=window.SchoolPartidas?.inTeam()==='saltos';
    if(team)$('arcade-pacman').disabled=true;
    $('arcade-copa').disabled=team;
    window.SaltosArcade.open({
      selected,cupEntry,cupSource:()=>({characters:C,game:G,images,actor:state.player,day:state.schoolDay}),
      recordStore:studentProfile?.role==='guest'?null:progressStore,
      sound:playTone,music,playMaze:()=>openPacman(true),
      onClose(){
        music.stopVoices();state.phase='play';clearInput();enableWorldControls(true);
        resumeWorldMusic();syncUI();canvas.focus({preventScroll:true});
        if(team){$('arcade-pacman').disabled=false;$('arcade-copa').disabled=false;finishTeam('saltos');}
      }
    });
    syncMusic();syncUI();
  }
  function openPacman(fromMenu=false){
    if(window.PacmanArcade.isOpen())return;
    clearInput();state.phase='pacman';enableWorldControls(false);
    window.PacmanArcade.open({recordStore:progressStore,playerName:state.player.name,group:studentProfile?.groupLabel||classroomLabel(),sound:playTone,
      music,isSoundEnabled:()=>soundOn,onSoundChange:setSound,
      onClose(report){music.stopVoices();state.phase='play';clearInput();
        if(fromMenu===true&&window.SchoolSala?.authenticated?.()){openArcade('pacman');return;}
        enableWorldControls(true);resumeWorldMusic();syncUI();canvas.focus({preventScroll:true});
        finishTeam('pacman');
        showToast(report.score?'Puntaje de Pac-Man · '+report.score+' · '+report.correct+' '+(report.correct===1?'suma resuelta':'sumas resueltas'):'Volviste al salón. ¡La aventura continúa!');}
    });syncMusic();syncUI();
  }
  function openTheater(venue='teatro',direct=false){
    if(window.TheaterRehearsal.isOpen())return;
    if(venue!=='posada'&&!direct&&offerTeam('theater',openTheater))return;
    clearInput();state.phase='theater';enableWorldControls(false);
    window.TheaterRehearsal.open({venue,recordStore:progressStore,player:state.player,group:studentProfile?.groupLabel||classroomLabel(),students:G.STUDENTS,teachers:G.TEACHERS,images,enabled:soundOn,
      drawStudent:(context,student,row,x,y,height)=>C.draw(context,G,images,student,state.schoolDay,x,y,height,['down','left','right','up'][row],{gold:avatarGold(student)}),
      studentFrame:(student,row)=>G.STUDENT_FRAMES[row][G.studentUniformColumn(student,state.schoolDay)],sound:playTone,onSoundChange:setSound,
      onClose(report){music.stopVoices();state.phase='play';clearInput();enableWorldControls(true);resumeWorldMusic();syncUI();canvas.focus({preventScroll:true});
        finishTeam('theater');
        if(report.completed)showToast(report.title+' · '+report.score+' · '+report.accuracy+'% de precisión.');}
    });syncMusic();syncUI();
  }
  function restart() {
    if(!window.SchoolSala?.authenticated?.()){window.SchoolSala?.open?.();return;}
    if(window.SchoolMemory?.isOpen())window.SchoolMemory.close();
    if(window.RominaHideSeek.isOpen())window.RominaHideSeek.close();
    if(crissDialog.open)closeCrissDialogue();
    if(window.PlaygroundGames.isOpen())window.PlaygroundGames.close();
    if(window.CharacterSelect.isOpen())window.CharacterSelect.close();
    if(window.TheaterRehearsal.isOpen())window.TheaterRehearsal.close();
    if(window.PacmanArcade.isOpen())window.PacmanArcade.close();
    if(window.SaltosArcade?.isOpen())window.SaltosArcade.close();
    if(victoryDialog.open) victoryDialog.close();
    if(quizDialog.open) quizDialog.close();
    if(mapDialog.open) mapDialog.close();
    if(welcomeDialog.open)welcomeDialog.close();
    if(trompoDialog.open)trompoDialog.close();
    if(uniformDialog.open)uniformDialog.close();
    const previous=state.player.id;mapOpen=false;state=G.createState();
    if(studentProfile)C.selectStudent(G,state,studentProfile);else C.select(G,state,previous);
    G.start(state);G.finishWelcome(state);saveProgress();syncChallengeList();enableWorldControls(true);clearInput();snapCamera();syncMusic();syncUI();
    showToast('Ahora juegas como '+state.player.name+'. ¡Vamos por las tres estrellas!');
  }
  function particles() {
    if(media.matches)return;
    for(let i=0;i<22;i++)eventParticles.push({x:state.player.x,y:state.player.y-30,vx:(Math.random()-.5)*170,vy:-60-Math.random()*130,life:1.1,color:i%2?'#ffdd7e':'#9edbaf'});
  }
  function updateVictoryScore(){
    const confirmed=window.SchoolSala?.personalPoints?.();
    const points=Number.isSafeInteger(confirmed)?confirmed:state.points;
    $('final-score').textContent=points+' puntos del juego · '+state.goals+' '+(state.goals===1?'gol':'goles');
  }
  window.addEventListener('sala-score',()=>{if(victoryDialog.open)updateVictoryScore();});
  function drainEvents() {
    if(!state.events.length)return;
    const events=state.events.splice(0);
    for(const event of events) {
      if(event.type==='correct')scoreActivity('quiz:'+event.station+':'+event.questionIndex);
      if(event.type==='trompo-win')window.SchoolGamePoints?.record('trompo-win');
      if(event.type==='transition')flashTransition();
      if(event.type==='quiz'){clearInput();renderQuestion();if(!quizDialog.open)quizDialog.showModal();}
      if(event.type==='star'){
        if(quizDialog.open)quizDialog.close();
        showToast('¡Una estrella de '+G.STATIONS[event.station].subject.toLowerCase()+' para ti!');particles();playTone('star');
      }
      if(event.type==='victory'){
        updateVictoryScore();
        victoryDialog.showModal();clearInput();playTone('victory');
      }
      if(event.type==='goal'){showToast(['guest','staff'].includes(studentProfile?.role) && event.text.includes('+20')?'¡Gooool! +20 puntos a la ruleta':event.text);particles();playTone('goal');}
      if(event.type==='toast')showToast(event.text);
      if(event.type==='scoreboard')showToast(scoreboardSummary());
      if(event.type==='romina-talk')openRomina();
      if(event.type==='criss-talk')openCrissDialogue();
      if(event.type==='pinata-open')window.SchoolPinata?.open();
      if(event.type==='playground-open')openPlayground(event.id);
      if(event.type==='arcade')openArcade();
      if(event.type==='theater-open')openTheater(event.venue);
      if(['correct','try','kick'].includes(event.type))playTone(event.type==='correct'?'start':event.type);
      if(event.type==='trompo-open'){
        clearInput();renderTrompo();if(!trompoDialog.open)trompoDialog.showModal();
        keyboard.focus($('trompo-action'),false);
      }
      if(event.type==='teacher-mission'){if(P.TASKS[event.id])openPlayground(event.id);else openMission(event.id,event.hostId);}
      if(event.type==='trompo-close'){if(trompoDialog.open)trompoDialog.close();clearInput();resumeWorldMusic();canvas.focus({preventScroll:true});finishTeam('trompo');}
      if(event.type==='trompo-throw')playTone('throw');
      if(event.type==='trompo-win')playTone('correct');
      if(event.type==='uniform-open'){
        clearInput();enableWorldControls(false);
        $('uniform-return').textContent=state.uniformReturnPhase==='welcome'?'Enter / A · Volver con el director':'Enter / A · Seguir explorando';
        $('uniform-today').textContent=uniformDescription();
        if(!uniformDialog.open)uniformDialog.showModal();
        uniformDialog.scrollTop=0;keyboard.focus($('uniform-return'),false);
      }
      if(event.type==='uniform-close'){
        if(uniformDialog.open)uniformDialog.close();clearInput();
        enableWorldControls(state.phase==='play');
        if(state.phase==='welcome')$('welcome-uniform').focus({preventScroll:true});else canvas.focus({preventScroll:true});
      }
    }
  }
  function treeAvailable(){
    return state.phase==='play'&&!state.quiz&&!mapOpen&&!schoolEditorOpen&&
      !settingsOpen()&&!window.CharacterSelect.isOpen()&&!document.querySelector('dialog[open]');
  }
  function nearbyAction(){
    // Keep the existing hosts, the theater and other actions reachable.
    const school=G.nearby(state),rec=window.SchoolRecreo?.nearby(state);
    const regular=rec?.id==='court'&&school?.id==='ball'&&
      Math.hypot(rec.x-state.player.x,rec.y-state.player.y)<Math.hypot(school.x-state.player.x,school.y-state.player.y)
      ?rec:school||rec;
    if(state.scene!=='outside'||!window.SchoolNavidad)return regular;
    return window.SchoolNavidad.starTarget(state.player,regular)||regular||window.SchoolNavidad.treeTarget(state.player);
  }
  function interact() {
    if(window.RominaHideSeek.isOpen()){window.RominaHideSeek.action();return;}
    if(trompoPaused){toggleTrompoPause();return null;}
    if(state.phase==='title')return startGame();
    if(state.phase==='welcome')return finishWelcome();
    if(state.phase==='uniform')return closeUniformGuide();
    if(mapOpen)return null;
    if(state.quiz){if(state.quiz.correct)nextQuestion();return null;}
    const target=nearbyAction()?.id;
    if(target==='basket'||target==='diez'||target==='court'){window.SchoolRecreo?.open(target);return target;}
    if((target==='teacher-emilio'||target==='emilio')&&window.SchoolRecreo?.available()){
      if(window.SchoolRecreo.open('emilio'))return target;
    }
    if(target==='scoreboard'&&window.SchoolRecreo?.canRank()){window.SchoolRecreo.open('tabla');return target;}
    if(target==='estrella'){window.SchoolNavidad.visitStar();return target;}
    if(target==='navidad'){window.SchoolNavidad.visitTree();return target;}
    if(target==='honor'){window.SchoolHonor.open();return;}
    if(target==='oliver'&&state.phase==='play'&&offerTeam('trompo',()=>{
      if(G.startTrompo(state)){drainEvents();syncMusic();syncUI();}
    }))return target;
    const sharedKick=window.SchoolSala?.identity?.() ? dir=>window.SchoolWorld?.kick(dir) : null;
    const action=G.interact(state,sharedKick);drainEvents();syncUI();saveProgress();return action;
  }
  function drawTop(owner,x,y,energy,angle,age) {
    const frame=energy<=10?3:media.matches?0:Math.floor(angle*3)%3;
    const [sx,sy,sw,sh,ax,ay]=G.TOP_FRAMES[owner][frame],factor=42/G.TOP_FRAMES[owner][0][3];
    const lift=age&&age<.5?Math.sin(age/.5*Math.PI)*22:0;
    topCtx.fillStyle='#173d3940';topCtx.beginPath();topCtx.ellipse(x,y,12,4,0,0,Math.PI*2);topCtx.fill();
    topCtx.drawImage(images.tops,sx,sy,sw,sh,x-ax*factor,y-ay*factor-lift,sw*factor,sh*factor);
  }
  function drawTrompoActors() {
    C.draw(topCtx,G,images,state.player,state.schoolDay,184,246,64,'right',{gold:avatarGold(state.player)});
    const oliver=state.classmates.find(actor=>actor.id==='oliver');
    C.draw(topCtx,G,images,oliver,state.schoolDay,538,246,54,'left');
    topCtx.font='bold 18px Trebuchet MS';topCtx.textAlign='center';topCtx.textBaseline='middle';
    for(const [name,x] of [[state.player.name+' (tú)',184],[guides.tops,538]]){
      const labelWidth=Math.max(76,topCtx.measureText(name).width+18);
      topCtx.fillStyle='#fff4dfed';topCtx.fillRect(x-labelWidth/2,250,labelWidth,25);
      topCtx.fillStyle='#234a3b';topCtx.fillText(name,x,263);
    }
  }
  function renderTrompo() {
    const game=state.trompo;if(!game||!loaded)return;
    setText('trompo-round','Ronda '+game.round+' de 3');
    setText('trompo-score','Tú '+game.wins+' · '+guides.tops+' '+game.oliverWins);
    const tactile=document.documentElement.classList.contains('tactil');
    const message=trompoPaused?(tactile?'En pausa. Toca Continuar para seguir.':'Pausa. Pulsa E / START o Enter / A para continuar.'):
      tactile&&game.stage==='aim'?'Toca Lanzar cuando la aguja esté en la zona dorada.':game.message;
    if($('trompo-message').textContent!==message)$('trompo-message').textContent=message;
    setText('trompo-pause',trompoPaused?'▶ Continuar':'Ⅱ Pausa');
    setAttribute($('trompo-pause'),'aria-pressed',String(trompoPaused));
    $('trompo-meter').style.visibility=game.stage==='aim'?'visible':'hidden';
    $('trompo-needle').style.left=(game.power*100)+'%';
    const wasDisabled=$('trompo-action').disabled;
    const disabled=!trompoPaused&&game.stage==='spin';
    if(wasDisabled!==disabled)$('trompo-action').disabled=disabled;
    if(wasDisabled&&!$('trompo-action').disabled&&document.activeElement!==$('trompo-close'))keyboard.focus($('trompo-action'),false);
    const action=trompoPaused?'Continuar':game.stage==='aim'?(tactile?'Lanzar':'Lanzar trompo'):game.stage==='spin'?'Girando…':
      game.stage==='complete'?'Volver al patio':game.round===3?'Ver resultado':'Siguiente ronda';
    setText('trompo-action',(tactile||disabled?'':'Enter / A · ')+action);
    topCtx.imageSmoothingEnabled=false;
    topCtx.drawImage(images.map,327,699,630,194,0,0,720,280);
    topCtx.strokeStyle='#fff2c3';topCtx.lineWidth=4;topCtx.beginPath();topCtx.ellipse(360,142,98,89,0,0,Math.PI*2);topCtx.stroke();
    topCtx.strokeStyle='#bd852dc0';topCtx.lineWidth=2;topCtx.beginPath();topCtx.ellipse(360,142,101,92,0,0,Math.PI*2);topCtx.stroke();
    if(game.tops.length)for(const top of game.tops)drawTop(top.owner,top.x,top.y,top.energy,top.angle,top.age);
    else{drawTop('red',290,185,60,0,0);drawTop('blue',430,185,60,0,0);}
    drawTrompoActors();
    if(trompoPaused){topCtx.fillStyle='#10332dd9';topCtx.fillRect(0,0,720,280);topCtx.fillStyle='#ffe295';topCtx.font='bold 32px Georgia';topCtx.textAlign='center';topCtx.fillText('PAUSA',360,140);}
  }
  function renderQuestion() {
    const quiz=state.quiz;if(!quiz)return;
    const questionId=quiz.station+':'+quiz.index;
    if(questionKey!==questionId){questionKey=questionId;selectedAnswer=0;}
    if(quiz.station==='fountain'&&!quiz.round)window.SchoolRecreo?.round(quiz);
    const station=G.STATIONS[quiz.station], question=quiz.round?.[quiz.index]||G.QUESTIONS[quiz.station][quiz.index];
    const spot=G.PATIO_MEMOS?.emilio;
    const withEmilio=quiz.station==='fountain'&&(state.scene==='classroom6b'||
      (spot&&Math.hypot(state.player.x-spot.x,state.player.y-spot.y)<46));
    $('quiz-title').textContent=withEmilio?'Sumas con el maestro Emilio':station.name;
    $('quiz-subject').textContent=withEmilio?'SUMAS · '+(memoryGroup()==='6B'?'6.º B':'3.º A'):'ESTRELLA DE '+station.subject.toUpperCase();
    $('quiz-progress').textContent=(quiz.index+1)+' de 2';
    $('question').textContent=question.text;
    $('passage').hidden=!question.passage;$('passage').textContent=question.passage||'';
    $('feedback').textContent=quiz.feedback;$('feedback').className=quiz.correct?'good':'';
    $('next-question').hidden=!quiz.correct;
    $('next-question').textContent=quiz.index===1?'Recoger mi estrella':'Siguiente pregunta';
    $('answers').replaceChildren();
    question.options.forEach((option,index)=>{
      const button=document.createElement('button'), key=document.createElement('span'), label=document.createElement('b');
      button.type='button';key.textContent=String(index+1);label.textContent=option;
      button.append(key,label);button.disabled=quiz.correct;
      if(index===selectedAnswer&&!quiz.correct)button.classList.add('controller-choice');
      if(quiz.correct&&index===question.answer)button.classList.add('correct');
      button.addEventListener('focus',()=>{
        selectedAnswer=index;
        Array.from($('answers').children).forEach((choice,n)=>choice.classList.toggle('controller-choice',!quiz.correct&&n===index));
      });
      button.addEventListener('click',()=>submitAnswer(index));$('answers').append(button);
    });
    currentFeedback=quiz.feedback;
    if(!quiz.feedback)quizDialog.scrollTop=0;
    keyboard.focus(quiz.correct?$('next-question'):$('answers').children[selectedAnswer],quiz.correct);
    if(quiz.feedback&&!quiz.correct)$('feedback').scrollIntoView?.({block:'nearest'});
  }
  function submitAnswer(index) {
    if(!state.quiz||state.quiz.correct)return false;
    selectedAnswer=index;
    const correct=G.answer(state,index);drainEvents();renderQuestion();
    if(!correct){const button=$('answers').children[index];if(button)button.classList.add('wrong');}
    syncUI();saveProgress();return correct;
  }
  function nextQuestion() {
    G.nextQuestion(state);drainEvents();saveProgress();
    if(state.quiz)renderQuestion();else if(!victoryDialog.open)canvas.focus({preventScroll:true});
    syncUI();
  }
  function openMap() {
    if(window.RominaHideSeek.isOpen()){window.RominaHideSeek.pause();return;}
    if(!loaded||state.phase!=='play'||state.quiz)return;
    mapOpen=true;clearInput();syncChallengeList();showDirectory();saveProgress();
    const repeat=Boolean(window.SchoolSala?.repeatScores?.());
    $('score-help-repeat').hidden=!repeat;
    $('score-help-legacy').hidden=repeat;
    const p=state.scene==='outside'?state.player:G.roomEntrance(state.scene);
    $('map-group-scores').textContent=scoreboardSummary();
    $('map-player').style.left=(p.x/1215*100)+'%';$('map-player').style.top=(p.y/1295*100)+'%';
    if(!mapDialog.open)mapDialog.showModal();
    keyboard.focus($('close-map'),false);
  }
  function closeMap(){mapDialog.close();mapOpen=false;clearInput();canvas.focus({preventScroll:true});}
  function classroomLabel(){return G.classroomLabel();}
  function syncSchoolNames(){
    $('map-classroom-name').textContent=G.STATIONS.classroom.name;
    const emilioPin=$('map-emilio-pin');
    emilioPin.style.left=(G.EMILIO_DOOR.x/G.WORLD.outside.width*100)+'%';
    emilioPin.style.top=(G.EMILIO_DOOR.y/G.WORLD.outside.height*100)+'%';
    $('class-roster-title').textContent=classroomLabel()+' · '+G.STUDENTS.length+' alumnos';
    clearDirectory();
    if(mapOpen)showDirectory();
  }
  // Only populate the two optional lists once a signed-in member opens the
  // map. Clear them on sign-out, including between turns on the cabinet.
  function clearDirectory(){
    $('class-list').replaceChildren();
    $('teacher-list').replaceChildren();
  }
  function showDirectory(){
    if(!studentProfile||studentProfile.role==='guest'||!window.SchoolSala?.authenticated?.()||$('class-list').childElementCount)return;
    for(const student of [...G.STUDENTS].sort((a,b)=>a.name.localeCompare(b.name,'es'))){
      const item=document.createElement('li');
      item.textContent=student.name;
      $('class-list').append(item);
    }
    for(const teacher of window.SchoolSettings.orderedTeachers(G)){
      const item=document.createElement('li'),name=document.createElement('span');
      name.textContent=teacherLabel(teacher);item.append(name);
      if(teacher.fullName){const fullName=document.createElement('small');fullName.className='staff-full-name';fullName.textContent=teacher.fullName;item.append(fullName);}
      $('teacher-list').append(item);
    }
  }
  // Setting textContent even to the same value replaces the text node. Keep
  // the HUD and live regions stable while the player walks or a timer ticks.
  function setText(id,value){
    const el=$(id);
    if(el.textContent!==value)el.textContent=value;
  }
  function setHidden(el,hidden){
    if(el.hidden!==hidden)el.hidden=hidden;
  }
  function setAttribute(el,name,value){
    if(el.getAttribute(name)!==value)el.setAttribute(name,value);
  }
  function syncUI() {
    window.SchoolSala?.refreshSidebar?.();
    const p=state.player,identity=window.SchoolSala?.identity?.();
    setText('uniform-title','Uniforme de '+(studentProfile?.groupLabel||classroomLabel()));
    setText('player-name',identity||p.name+' · '+(p.kind==='staff'?(C.find(G,p.id)?.group||'Personal'):classroomLabel()));
    const title=identity||'Juegas como '+p.name;
    if($('player-name').title!==title)$('player-name').title=title;
    setText('objective',window.RominaHideSeek.isOpen()?'Encuentra a los cinco compañeros escondidos en la explanada.':
      (state.phase==='play'&&window.SchoolNavidad?.objective())||G.objective(state));
    const stars=Object.values(state.completed).filter(Boolean).length;
    setText('stars','★'.repeat(stars)+'☆'.repeat(3-stars));
    const livePoints=window.SchoolSala?.personalPoints?.();
    const points=$('points'), score=Number.isFinite(livePoints)?livePoints:state.points;
    setText('points',score+(Number.isFinite(livePoints)?' puntos del juego':' puntos'));
    if(points.dataset.compact!==score+' pts')points.dataset.compact=score+' pts';
    setText('location-tag',Dir.has(state.scene)?Dir.names[state.scene]:state.scene==='classroom6b'?'Salón 6.º B · Maestro '+guides.sixth:state.scene==='classroom'?G.STATIONS.classroom.name:p.y>1150?'Entrada · Los Insurgentes':p.y<520?(window.SchoolRecreo?.nearby(state)?.id==='basket'?'Cancha de básquet':'Cancha de fútbol'):Math.hypot(p.x-G.SCOREBOARD.x,p.y-G.SCOREBOARD.y)<65?'Marcador · Explanada':p.y>960?'Fuente y mural':'Patio de la escuela');
    const playing=state.phase==='play'&&!state.quiz&&!mapOpen&&!schoolEditorOpen;
    window.SchoolRecreo?.hud(playing&&!settingsOpen()&&!window.CharacterSelect.isOpen());
    window.SchoolPinata?.hud(playing&&!settingsOpen()&&!window.CharacterSelect.isOpen());
    const target=playing?nearbyAction():null;
    activeHost=target?.id||'';
    musicZone=playing&&state.scene==='outside'&&
      musicSigns.some(({entry})=>Math.hypot(entry.x-p.x,entry.y-p.y)<128);
    $('game-shell').classList.toggle('music-zone',musicZone);
    const atBoard=(state.scene==='classroom'||state.scene==='classroom6b')&&p.y<310&&Math.abs(p.x-604)<186;
    $('game-shell').classList.toggle('at-board',atBoard);
    $('location-tag').classList.toggle('cerca-del-pino',target?.id==='court');
    setHidden($('interaction'),!target);
    const actionLabel=activeHost==='arcade'?'Maquinita · Mario 1 y Pac-Man':
      activeHost==='theater'?'Ensayar en el teatro':activeHost==='posada'?'Tocar en la posada':
      activeHost==='romina'?'Jugar a las escondidas':activeHost==='oliver'?'Jugar al trompo':
      activeHost==='challenge-criss'&&musicZone?'Limpiar con Criss':target?.label;
    setText('interaction-label',actionLabel||'');
    setAttribute($('action-button'),'aria-label',actionLabel||'Interactuar');
    const day=state.dayMode==='auto'?'auto':String(state.schoolDay);
    if($('school-day').value!==day)$('school-day').value=day;
    setText('uniform-summary',uniformDescription());
    const weatherBadge=$('weather-badge');
    if(weatherBadge)setHidden(weatherBadge,!playing||settingsOpen()||window.CharacterSelect.isOpen());
    if(state.trompo)renderTrompo();
  }
  // Los botones conservan un área táctil de al menos 74 × 54 px aunque cambie
  // el zoom del mundo. Las posiciones se calculan sin medir el DOM por cuadro.
  const musicSigns=[
    {el:$('venue-teatro'),entry:G.THEATER,x:256,y:814},
    {el:$('venue-posada'),entry:G.POSADA,x:1034,y:868}
  ];
  let musicZone=false,activeHost='';
  function placeMusicSigns(active,view){
    for(const sign of musicSigns){
      const {el,entry}=sign;
      const near=active&&Math.hypot(entry.x-state.player.x,entry.y-state.player.y)<112;
      if(!active||(!near&&!onScreen(view,sign.x,sign.y,0,0,0))){setHidden(el,true);continue;}
      const sx=x=>width/2+(x-camera.x)*scale,sy=y=>height/2+(y-camera.y)*scale;
      const left=sx(sign.x)-50,top=sy(sign.y)-27;
      const star=view.holidayStar,px=sx(state.player.x),py=sy(state.player.y);
      const hasTree=entry===G.THEATER&&!$('nv-pino').hidden;
      const pineEdge=hasTree?sx(219)+8:8;
      const pineTitleX=Math.max(74,Math.min(width-74,sx(191)));
      const pineTitleY=Math.max(headerHeight+4,sy(772)-34);
      let w=100;
      const clear=(x,y)=>{
        if(x<Math.floor(Math.max(8,pineEdge))||x+w+8>width||y<headerHeight+9||y+63>height)return false;
        if(hasTree&&x<pineTitleX+69&&y<pineTitleY+37&&y+61>pineTitleY)return false;
        if(star&&Math.abs(x+w/2-sx(star.x))<w/2+32&&Math.abs(y+27-sy(star.y))<60)return false;
        if(x<px+17*scale&&x+w>px-17*scale&&y<py+7*scale&&y+54>py-56*scale)return false;
        for(const [node,box] of overlays){
          if(!box?.width||node.hidden||node.id==='location-tag')continue;
          if(x+w+7>box.left&&x-7<box.right&&y+61>box.top&&y-7<box.bottom)return false;
        }
        return true;
      };
      let x=Math.round(Math.max(8,pineEdge,Math.min(width-108,left))),y=Math.round(top);
      if(!clear(x,y)){
        if(!near){setHidden(el,true);continue;}
        // En un teléfono pequeño conservar primero la ubicación del edificio.
        // Solo si faltan unos píxeles se oculta el icono, con el texto intacto.
        const base=Math.min(height-63,Math.max(Math.ceil(headerHeight)+10,y));
        const ys=[base,Math.ceil(pineTitleY+38),Math.floor(pineTitleY-63),
          Math.ceil(py+9*scale),Math.floor(py-57*scale-58),base+64,base-64,base+104,base-104];
        if(star)ys.push(Math.ceil(sy(star.y)+34),Math.floor(sy(star.y)-88));
        let best=Infinity;
        let fit=100;
        for(w of [100,74]){
          const home=Math.max(8,pineEdge,Math.min(width-w-8,left+(100-w)/2));
          const xs=[home,home-18,home+18,px-w-18*scale,px+18*scale];
          for(const dx of xs){
            const ax=Math.round(dx);
            if(Math.abs(ax-home)>40)continue;
            for(const ay of ys){
              const cost=Math.abs(ay-top)+Math.abs(ax-home)+(100-w);
              if(cost<best&&Math.abs(ay-top)<116&&clear(ax,ay)){
                best=cost;x=ax;y=ay;fit=w;
              }
            }
          }
        }
        if(!Number.isFinite(best)){setHidden(el,true);continue;}
        w=fit;
      }
      if(sign.w!==w){el.classList.toggle('compact',w<100);sign.w=w;}
      setHidden(el,false);
      if(sign.left!==x||sign.top!==y){
        el.style.transform='translate3d('+x+'px,'+y+'px,0)';
        sign.left=x;sign.top=y;
      }
      sign.bounds={x:camera.x+(x-width/2)/scale,y:camera.y+(y-height/2)/scale,w:w/scale,h:54/scale};
      (view.musicButtons??=[]).push(sign.bounds);
    }
  }
  // El acceso a puntajes ocupa el lado izquierdo del pizarrón de Ángel.
  // El centro conserva la estrella y el reto de lectura.
  function drawRankSign(){
    const x=window.RecreoArte.spots.pizarron.x;
    ctx.save();ctx.translate(x,119);
    const box=(a,b,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(a,b,w,h);};
    box(-58,-21,116,45,'#614421');box(-56,-20,112,41,'#ffcd5e');
    box(-54,-18,108,37,'#153e43');box(-52,-16,104,32,'#1b5755');
    box(-54,-18,108,2,'#fff1a4');
    // Copa de píxeles, con asas y pedestal.
    box(-48,-9,25,9,'#ffbf34');box(-46,-7,21,5,'#1b5755');
    box(-43,-11,15,12,'#ffca40');box(-43,-11,15,3,'#fff2ac');box(-41,1,11,3,'#f0a337');
    box(-40,-7,3,6,'#fff2a5');box(-37,4,3,4,'#ffe288');box(-43,8,15,3,'#ffd56e');
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='22px NvPixel, sans-serif';
    ctx.fillStyle='#fff4ce';ctx.fillText('Puntajes',14,1,70);ctx.restore();
  }
  function sixthBoardZoom(){
    const usable=height-headerHeight-10-Math.min(96,height*.27);
    return Math.max(.68,Math.min(1.39,(width-28)/scale/204,(usable/scale-63)/91));
  }
  function rankSignHit(e){
    if(!loaded||state.phase!=='play'||mapOpen||state.quiz||
       (state.scene!=='classroom'&&state.scene!=='classroom6b')||!window.SchoolRecreo?.canRank())return false;
    const r=canvas.getBoundingClientRect();
    const x=camera.x+((e.clientX-r.left)/r.width-.5)*width/scale;
    const y=camera.y+((e.clientY-r.top)/r.height-.5)*height/scale;
    if(state.scene==='classroom6b'){
      const zoom=sixthBoardZoom();
      return Math.abs(x-614)<=102*zoom&&y>=167-91*zoom&&y<=167;
    }
    return Math.abs(x-window.RecreoArte.spots.pizarron.x)<=61&&Math.abs(y-119)<=26;
  }
  function drawStar(x,y,color,size=12) {
    ctx.save();ctx.translate(x,y);ctx.fillStyle=color;ctx.strokeStyle='#173d3a';ctx.lineWidth=2;
    ctx.beginPath();for(let i=0;i<10;i++){const angle=-Math.PI/2+i*Math.PI/5,r=i%2?size*.45:size;const px=Math.cos(angle)*r,py=Math.sin(angle)*r;if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
  }
  // Bounds are in map coordinates, including the margins under the HUD.
  // Test the entire sprite (including feet, shadows and sign above it).
  function onScreen(view,x,y,halfWidth,above,below){
    return x+halfWidth>=view.left&&x-halfWidth<=view.right&&y+below>=view.viewportTop&&y-above<=view.bottom;
  }
  function marker(view,x,y,label,complete,time) {
    if(!onScreen(view,x,y,Math.max(64,label.length*10),80,10))return;
    const bob=media.matches?0:Math.sin(time*2.5)*3;
    ctx.save();ctx.translate(x,y-44+bob);
    ctx.fillStyle='#17473be8';ctx.strokeStyle=complete?'#9ee8b5':'#ffe09a';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(-20,-23,40,36,9);ctx.fill();ctx.stroke();
    drawStar(0,-6,complete?'#a3e1af':'#ffcf65',12);
    ctx.fillStyle='#fff4d4';ctx.font='bold 12px Trebuchet MS';ctx.textAlign='center';
    ctx.shadowColor='#092b27';ctx.shadowBlur=3;ctx.fillText(label,0,28);ctx.restore();
  }
  function avatarGold(actor) {
    return actor===state.player ? window.SchoolSala?.wearingGold?.()===true : actor.gold===true;
  }
  function drawStudentSprite(context,student,unitHeight) {
    const gold=avatarGold(student);
    C.draw(context,G,images,student,state.schoolDay,student.x,student.y,unitHeight,student.facing,
      {walking:student.walking,time:student.time,reducedMotion:media.matches,gold});
    if(gold){
      context.save();
      for(let i=-1;i<=1;i++){
        const phase=media.matches?0:Math.round(Math.sin((student.time||0)*3+i));
        const x=student.x+i*8,y=student.y-unitHeight-7+3*Math.abs(i)+phase;
        context.fillStyle='#70370b';context.fillRect(x-4,y-1,8,3);context.fillRect(x-1,y-4,3,9);
        context.fillStyle='#ffd331';context.fillRect(x-3,y,7,1);context.fillRect(x,y-3,1,7);
        context.fillStyle='#fffde0';context.fillRect(x-1,y-1,3,3);
      }
      context.restore();
    }
  }
  function drawPlayer() {
    const p=state.player;
    ctx.save();ctx.fillStyle='#142f2945';ctx.beginPath();ctx.ellipse(p.x,p.y-1,12,4.2,0,0,Math.PI*2);ctx.fill();
    drawStudentSprite(ctx,p,p.kind==='staff'?53:45);
    ctx.restore();
  }
  function placeInvitation(id,actor,offset) {
    const bubble=$(id),p=state.player;
    const x=actor&&width/2+(actor.x-camera.x)*scale,y=actor&&height/2+(actor.y-camera.y-offset)*scale;
    const hidden=!actor||actor.station||state.scene!=='outside'||state.phase!=='play'||!!state.quiz||mapOpen||schoolEditorOpen||
      musicZone||
      (id==='criss-invitation' && (Dir.byDoor(p,G.CLASSROOM_DOOR,G.EMILIO_DOOR)||
        (p.x>868 && (p.y<845 || window.SchoolHonor.near(p)))))||
      x<0||x>width||y<150||y>height-100||Math.hypot(actor.x-p.x,actor.y-p.y)>=180;
    setHidden(bubble,hidden);
    if(hidden)return;
    let center=Math.max(126,Math.min(width-126,x));
    if(id==='criss-invitation'){
      const edge=width/2+(window.PatioDetalles.frontage.x-camera.x)*scale;
      if(edge<252){setHidden(bubble,true);return;}
      center=Math.min(center,edge-126);
    }
    bubble.style.left=center+'px';
    bubble.style.top=y+'px';
  }
  function drawClassmate(student) {
    ctx.save();ctx.fillStyle='#142f293b';ctx.beginPath();ctx.ellipse(student.x,student.y-1,8,3,0,0,Math.PI*2);ctx.fill();
    drawStudentSprite(ctx,student,36);ctx.restore();
  }
  function drawActivitySign(anchor,icon){
    ctx.save();ctx.translate(anchor.x,anchor.y);
    ctx.fillStyle='#18343455';ctx.beginPath();ctx.ellipse(0,0,10,3,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#926234';ctx.fillRect(-3,-16,6,16);
    ctx.fillStyle='#17473b';ctx.strokeStyle='#ffdf8a';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.roundRect(-16,-37,32,28,6);ctx.fill();ctx.stroke();
    ctx.font='bold 17px Trebuchet MS';ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle='#fff0c1';ctx.fillText(icon,0,-22);ctx.restore();
  }
  function drawMemoSign(teacher) {
    // Two small cards above the host are visible before a child is in range.
    ctx.save();ctx.translate(teacher.x,teacher.y-65);
    ctx.fillStyle='#173b38';ctx.strokeStyle='#ffdb80';ctx.lineWidth=1.4;
    ctx.rotate(-.22);ctx.beginPath();ctx.roundRect(-11,-8,15,18,3);ctx.fill();ctx.stroke();
    ctx.rotate(.36);ctx.fillStyle='#fff7d3';ctx.beginPath();ctx.roundRect(-4,-10,16,19,3);ctx.fill();ctx.stroke();
    if(state.challenges[teacher.memo]?.won){
      ctx.fillStyle='#19684d';ctx.textAlign='center';ctx.font='bold 14px sans-serif';ctx.fillText('✓',4,5);
    }else drawStar(4,-1,'#ffbb27',6);
    ctx.restore();
  }
  function drawTeacher(teacher) {
    if(teacher.memo)drawMemoSign(teacher);
    if(teacher.id==='emilio'){
      ctx.save();ctx.translate(teacher.x+22,teacher.y-46);
      ctx.fillStyle='#174b45';ctx.fillRect(-9,-9,18,18);ctx.fillStyle='#ffe396';
      ctx.fillRect(-6,-2,12,4);ctx.fillRect(-2,-6,4,12);ctx.restore();
    }
    ctx.save();ctx.fillStyle='#142f2945';ctx.beginPath();ctx.ellipse(teacher.x,teacher.y-1,12,4,0,0,Math.PI*2);ctx.fill();
    C.draw(ctx,G,images,{...teacher,kind:'staff'},state.schoolDay,teacher.x,teacher.y,53,teacher.facing,{walking:teacher.walking,time:teacher.time,reducedMotion:media.matches});ctx.restore();
  }
  function drawArcade(){
    const cabinet=G.ARCADE,[sx,sy,sw,sh]=cabinet.frame;
    ctx.save();ctx.fillStyle='#142f293b';ctx.beginPath();ctx.ellipse(cabinet.x,cabinet.y-1,35,6,0,0,Math.PI*2);ctx.fill();
    ctx.drawImage(images.arcade,sx,sy,sw,sh,cabinet.x-cabinet.width/2,cabinet.y-cabinet.height,cabinet.width,cabinet.height);ctx.restore();
  }
  function teacherLabel(teacher){return teacher.name+(teacher.group?' · '+teacher.group:'');}
  // Cache widths only. The positions still follow moving characters and
  // avoid live players each frame. Keep entries local to a single session.
  const nameWidths=new Map();
  let nameFont='';
  window.addEventListener('sala-left',()=>nameWidths.clear());
  function drawActorNames(classmates,teachers,onlineNames=[]) {
    const compact=state.scene==='classroom'||musicZone;
    const range=compact?80:145,limit=compact?1:4;
    if(musicZone&&height<420)classmates=[];
    const distance=actor=>(actor.x-state.player.x)**2+(actor.y-state.player.y)**2;
    // Resolve labels by character, not by position in the roster. Older room
    // servers may still provide only a sprite, so show a single fallback.
    const nearby=[];
    // Keep the school's directory out of the guest view. Quest markers still work.
    if(studentProfile?.role==='guest')classmates=[];
    for(const actor of classmates.filter(a=>distance(a)<range*range).sort((a,b)=>distance(a)-distance(b))){
      if(actor.groupCode==='6B'){
        const name=window.SchoolSala?.classmateName?.(actor.id);
        if(!name && nearby.some(other=>other.name==='6.º B'))continue;
        nearby.push({...actor,name:name?name+' · 6.º B':'6.º B'});
      }else nearby.push({...actor,name:actor.name+' · 3.º A'});
      if(nearby.length>=limit)break;
    }
    for(const teacher of teachers)if(distance(teacher)<145*145){
      if(teacher.id==='emilio')nearby.unshift({...teacher,name:teacher.memo?'Emilio · Sumas y memorama':'Emilio · Sumas'});
      else if(teacher.memo)nearby.unshift({...teacher,name:'★ '+teacher.name+' · Memorama'});
      else if(teacher.greeting)nearby.unshift(teacher);
      else nearby.push({...teacher,name:teacherLabel(teacher)});
    }
    if(!nearby.length)return;
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    const font='bold '+Math.max(10,14/scale)+'px Trebuchet MS';
    if(font!==nameFont){nameWidths.clear();nameFont=font;}
    ctx.font=font;
    // Reserve live players and their tags before positioning nearby names.
    const placed=onlineNames.flatMap(tag=>[
      {x:tag.x-tag.w/2,y:tag.top,w:tag.w,h:16},
      {x:tag.actorX-16,y:tag.actorY-54,w:32,h:62}
    ]);
    if(state.scene==='outside'){
      for(const sign of musicSigns)if(!sign.el.hidden&&sign.bounds)placed.push(sign.bounds);
      placed.push(window.PatioDetalles.frontage, {x:Dir.door.x-35,y:Dir.door.y-9,w:70,h:47});
      const pine=window.RecreoArte?.spots?.pine;
      if(pine)placed.push({x:pine.x-82,y:pine.y-191,w:164,h:210});
      for(const teacher of teachers)if(teacher.greeting)placed.push({x:teacher.x-15,y:teacher.y-53,w:30,h:53});
    }
    for(const teacher of teachers)if(teacher.id==='emilio')placed.push({x:teacher.x-15,y:teacher.y-56,w:47,h:56});
    if(!onlineNames.length)placed.push({x:state.player.x-16,y:state.player.y-54,w:32,h:62});
    const left=camera.x-width/(2*scale),right=camera.x+width/(2*scale);
    for(const actor of nearby){
      if(actor.x<left||actor.x>right)continue;
      let measured=nameWidths.get(actor.name);
      if(measured===undefined){
        if(nameWidths.size>=128)nameWidths.clear();
        measured=ctx.measureText(actor.name).width;
        nameWidths.set(actor.name,measured);
      }
      const w=Math.min(measured+12,right-left-8),h=Math.max(16,22/scale);
      const x=Math.max(left+4,Math.min(right-w-4,actor.x-w/2));let y=actor.y+4;
      const overlaps=top=>placed.some(box=>x<box.x+box.w+3&&x+w+3>box.x&&top<box.y+box.h+3&&top+h+3>box.y);
      const above=actor.y-(actor.id==='emilio'?60:actor.groupCode?40:57)-h;
      if(overlaps(y)){
        const options=[above,y+h+3,above-h-3];
        y=options.find(top=>!overlaps(top));
        if(y===undefined)continue;
      }
      placed.push({x,y,w,h});
      ctx.fillStyle='#fff4dbea';ctx.strokeStyle='#31594bc0';ctx.lineWidth=1;
      if(y>actor.y+4 && y<actor.y+2*h){ctx.beginPath();ctx.moveTo(actor.x,actor.y+2);ctx.lineTo(actor.x,y);ctx.stroke();}
      ctx.beginPath();ctx.roundRect(x,y,w,h,4);ctx.fill();ctx.stroke();
      ctx.fillStyle='#264b40';ctx.fillText(actor.name,x+w/2,y+h/2,w-12);
    }
    ctx.restore();
  }
  const scoreFormat=new Intl.NumberFormat('es-MX');
  let previousScore;
  function scoreLabels() {
    const sala=window.SchoolSala;
    const totals=sala?.totals?.()||{};
    const guest=sala?.identity?.()==='';
    const offline=navigator.onLine===false;
    if(previousScore&&previousScore.a===totals['3A']&&previousScore.b===totals['6B']&&
        previousScore.guest===guest&&previousScore.offline===offline)return previousScore.labels;
    const labels=['3A','6B'].map(group=>{
      const value=totals[group];
      if(!guest&&!offline&&Number.isSafeInteger(value)&&value>=0) return scoreFormat.format(value);
      return guest&&!offline?'Entra con ID':'Sin conexión';
    });
    previousScore={a:totals['3A'],b:totals['6B'],guest,offline,labels};
    return labels;
  }
  function scoreboardSummary(){
    const [angel,emilio]=scoreLabels();
    return 'Puntos ganados en el juego · 3.º A, maestro '+guides.third+': '+angel+' · 6.º B, maestro '+guides.sixth+': '+emilio;
  }
  // The board changes with room totals, connectivity and display scale. One
  // bounded surface keeps the same lettering without repainting it each tick.
  let board;
  function drawScoreboard(x,y,zoom=1) {
    const scores=scoreLabels(),density=Math.min(6,scale*zoom*canvas.width/width);
    if(!board||board.density!==density||board.scores!==scores||
        board.third!==guides.third||board.sixth!==guides.sixth){
      const sheet=board?.sheet||document.createElement('canvas');
      sheet.width=Math.ceil(204*density);sheet.height=Math.ceil(87*density);
      const brush=sheet.getContext('2d');
      if(!brush){
        ctx.save();ctx.translate(x,y);ctx.scale(zoom,zoom);paintBoard(ctx,scores);ctx.restore();return;
      }
      brush.scale(sheet.width/204,sheet.height/87);brush.translate(102,91);
      paintBoard(brush,scores);
      board={sheet,density,scores,third:guides.third,sixth:guides.sixth};
    }
    ctx.drawImage(board.sheet,x-102*zoom,y-91*zoom,204*zoom,87*zoom);
  }
  function paintBoard(ctx,scores) {
    ctx.fillStyle='#65472e';ctx.fillRect(-102,-91,204,87);
    ctx.fillStyle='#efc987';ctx.fillRect(-100,-90,200,82);
    ctx.fillStyle='#173e42';ctx.fillRect(-97,-87,194,76);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#ffedce';
    ctx.font='bold 14px Trebuchet MS';ctx.fillText('★  PUNTAJES  ★',0,-72);
    ctx.fillStyle='#edbf62';ctx.fillRect(-88,-61,176,1);
    ctx.fillStyle='#76988a';ctx.fillRect(0,-55,1,37);
    for(const i of [1,0]){
      const cx=i===1?-48:48;
      ctx.fillStyle=i===0?'#ffdba0':'#b7eadf';ctx.font='bold 11px Trebuchet MS';
      ctx.fillText(i===0?'3.º A · '+guides.third:'6.º B · '+guides.sixth,cx,-49);
      ctx.font=/^[0-9]/.test(scores[i])?'bold 22px Trebuchet MS':'bold 13px Trebuchet MS';
      ctx.fillStyle='#ffffff';ctx.fillText(scores[i],cx,-29,83);
    }
  }
  // Cache the layout, not the artwork. Edits to a sign invalidate only that
  // sign. Keep the original vector text at the current screen density.
  const mapLayout=new WeakMap();
  function drawMapLabels(view) {
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font='bold 14px Trebuchet MS';
    for(const label of G.MAP_LABELS){
      if(label.text==='Teatro'&&!musicSigns[0].el.hidden)continue;
      const labelY=label.y===938&&Math.abs(label.x-G.SCOREBOARD.x)<103?label.y-41:label.y;
      let layout=mapLayout.get(label);
      if(!layout||layout.text!==label.text){
        const lines=label.text.split('\n');
        layout={text:label.text,lines,boxWidth:Math.max(...lines.map(line=>ctx.measureText(line).width))+14,boxHeight:lines.length*17+10};
        mapLayout.set(label,layout);
      }
      const {lines,boxWidth,boxHeight}=layout;
      if(!onScreen(view,label.x,labelY,boxWidth/2+3,boxHeight/2+3,boxHeight/2+3))continue;
      ctx.fillStyle='#fff3dbe8';ctx.strokeStyle='#31594bc0';ctx.lineWidth=1;
      ctx.beginPath();ctx.roundRect(label.x-boxWidth/2,labelY-boxHeight/2,boxWidth,boxHeight,5);ctx.fill();ctx.stroke();
      ctx.fillStyle='#264b40';
      lines.forEach((line,index)=>ctx.fillText(line,label.x,labelY+(index-(lines.length-1)/2)*17));
    }
    ctx.restore();
  }
  function advanceParticles(dt){
    for(let i=eventParticles.length-1;i>=0;i--){
      const e=eventParticles[i];e.life-=dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=150*dt;
      if(e.life<=0){eventParticles.splice(i,1);continue;}
    }
  }
  function drawFrame(time,dt) {
    const target=cameraTarget(),blend=media.matches?1:1-Math.exp(-9*dt);
    camera.x+=(target.x-camera.x)*blend;camera.y+=(target.y-camera.y)*blend;
    const halfW=width/(2*scale),halfH=height/(2*scale);
    const view={left:camera.x-halfW,right:camera.x+halfW,viewportTop:camera.y-halfH,
      bottom:camera.y+halfH,top:camera.y-halfH+headerHeight/scale};
    const world=G.WORLD[state.scene];
    // Clear at native resolution for consistent antialiasing on mobile GPUs.
    ctx.fillStyle='#13382e';ctx.fillRect(0,0,width,height);
    const oliver=G.classmateAnchor(state,'oliver');
    placeInvitation('oliver-invitation',oliver,48);
    const active=state.phase==='play'&&!state.quiz&&!mapOpen&&!schoolEditorOpen&&!settingsOpen()&&!window.CharacterSelect.isOpen();
    view.holidayStar=window.SchoolNavidad?.placeWorld(active,camera,scale,width,height,headerHeight,time);
    placeMusicSigns(active&&state.scene==='outside',view);
    placeInvitation('criss-invitation',G.TEACHERS.find(t=>t.id==='criss').positions.outside,61);
    ctx.save();ctx.translate(width/2,height/2);ctx.scale(scale,scale);ctx.translate(-camera.x,-camera.y);
    ctx.imageSmoothingEnabled=false;
    if (Dir.has(state.scene)) Dir.paint(ctx,state,time,media.matches);
    else ctx.drawImage(state.scene==='outside'?images.map:images.room,0,0,world.width,world.height);
    if(state.scene==='outside'){
      window.PatioDetalles.facade(ctx,view);
      window.RecreoArte?.floor(ctx,view);
      drawMapLabels(view);
      window.SchoolHonor.draw(ctx,view);
      if(onScreen(view,Dir.door.x,Dir.door.y,48,16,38))Dir.entry(ctx,time,media.matches);
      if(onScreen(view,G.SCOREBOARD.x,G.SCOREBOARD.y-37,106,95,5))drawScoreboard(G.SCOREBOARD.x,G.SCOREBOARD.y-37);
      for(const actor of G.challengeActors(state)){
        if(!onScreen(view,actor.x,actor.y,32,82,8))continue;
        const task=P.TASKS[actor.id],complete=state.challenges[actor.id]?.won;
        const icon=complete?'✓':task.type==='football'?'⚽':task.type==='rope'?'↻':'♻';
        if(actor.station){drawActivitySign(actor,icon);continue;}
        ctx.save();ctx.font='bold 19px Trebuchet MS';ctx.textAlign='center';ctx.fillStyle=complete?'#bce9a9':'#ffdd84';ctx.strokeStyle='#173c35';ctx.lineWidth=5;ctx.strokeText(icon,actor.x,actor.y-48);ctx.fillText(icon,actor.x,actor.y-48);ctx.restore();
      }
      if(oliver?.station&&onScreen(view,oliver.x,oliver.y,22,42,6))drawActivitySign(oliver,'🌀');
      else if(oliver&&musicZone&&activeHost==='oliver'){
        ctx.save();ctx.font='bold 15px Trebuchet MS';ctx.fillText('🌀',oliver.x+13,oliver.y-27);ctx.restore();
      }
      if(!window.RominaHideSeek.isOpen()){
        const anchor=G.classmateAnchor(state,'romina');
        const romina=anchor&&onScreen(view,anchor.x,anchor.y,150,78,8)?anchor:null;
        if(romina?.station)drawActivitySign(romina,'🔎');
        else if(romina){
          ctx.save();ctx.font='bold 14px Trebuchet MS';ctx.textAlign='center';
          ctx.strokeStyle='#173f3c';ctx.lineWidth=4;ctx.fillStyle='#ffe295';
          const tag=musicZone?'🔎':'🔎 '+guides.search+' · Escondidas';
          const x=romina.x+(musicZone?17:0),y=romina.y-(musicZone?30:47);
          ctx.strokeText(tag,x,y);ctx.fillText(tag,x,y);ctx.restore();
        }
      }
      const looking=window.SchoolNavidad?.guidedIndex();
      if(looking!==0)marker(view,998,1016,'Sumas',state.completed.fountain,time);
      if(looking!==3)marker(view,G.CLASSROOM_DOOR.x,G.CLASSROOM_DOOR.y-2,classroomLabel(),state.completed.classroom,time);
      if(onScreen(view,G.EMILIO_DOOR.x,G.EMILIO_DOOR.y,33,68,0)){
        ctx.save();ctx.translate(G.EMILIO_DOOR.x,G.EMILIO_DOOR.y-49);
        ctx.fillStyle='#173e42';ctx.fillRect(-28,-12,56,22);ctx.strokeStyle='#9ce0ca';ctx.lineWidth=2;ctx.strokeRect(-28,-12,56,22);
        ctx.font='bold 12px Trebuchet MS';ctx.textAlign='center';ctx.fillStyle='#ffedce';ctx.fillText(guides.sixth,0,3);ctx.restore();
      }
      if(looking!==5)marker(view,643,413,'Números',state.completed.field,time);
      const b=state.ball;
      if(onScreen(view,b.x,b.y,25,25,25)){
        ctx.save();ctx.font='25px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#153b3140';ctx.beginPath();ctx.ellipse(b.x,b.y+7,11,4,0,0,Math.PI*2);ctx.fill();ctx.fillText('⚽',b.x,b.y);ctx.restore();
      }
    }else if(state.scene==='classroom6b'){
      const zoom=sixthBoardZoom();
      drawScoreboard(614,167,zoom);
      view.rankBoard={x:614-102*zoom,y:167-91*zoom,w:204*zoom,h:87*zoom};
      if(state.player.y>278||Math.abs(state.player.x-614)>186){
        ctx.save();ctx.textAlign='center';ctx.font='bold 17px Trebuchet MS';
        ctx.fillStyle='#173e42';ctx.fillRect(503,174,222,25);ctx.fillStyle='#fff2ca';
        ctx.fillText('6.º B · Maestro '+guides.sixth,614,193,212);ctx.restore();
      }
    }else if(state.scene==='classroom'){
      window.PatioDetalles.aula(ctx,view,time,media.matches);
      if(window.SchoolRecreo?.canRank()){
        drawRankSign();
        view.rankBoard={x:window.RecreoArte.spots.pizarron.x-60,y:94,w:120,h:50};
      }
      marker(view,640,166,'Lectura',state.completed.classroom,time);
      ctx.save();ctx.font='bold 17px Trebuchet MS';ctx.fillStyle='#28554d';ctx.textAlign='center';ctx.fillText(classroomLabel()+' · El cuaderno de '+guides.reading,640,85);ctx.restore();
    }
    const hiddenIds=window.RominaHideSeek.isOpen()?window.RominaHideSeek.hiddenIds():null;
    const sixth=studentProfile?window.SchoolSala?.classmates?.()||[]:[];
    const seconds=window.SchoolWorld?.time?.()??time;
    const students=G.classmatesInScene(state,sixth,seconds);
    const classmates=hiddenIds?students.filter(actor=>!hiddenIds.has(actor.id)):students;
    const teachers=G.teachersInScene(state);
    if(state.scene==='outside'||state.scene==='classroom6b')view.greeters=teachers.filter(actor=>actor.greeting||actor.id==='emilio');
    // Keep name placement independent of sprite clipping, including names
    // moved above a player near an edge. Sort only visible bodies by depth.
    const actors=[];
    if(state.scene==='outside'&&onScreen(view,G.PINATA.x,G.PINATA.y,60,92,12))
      actors.push({pinata:true,y:G.PINATA.y-30});
    window.PatioDetalles.collect(actors,state.scene,view);
    window.RecreoArte?.collect(actors,state.scene,view);
    for(const student of classmates)if(onScreen(view,student.x,student.y,35,58,12))actors.push({student,y:student.y});
    for(const teacher of teachers)if(onScreen(view,teacher.x,teacher.y,50,75,12))actors.push({teacher,y:teacher.y});
    if(state.scene==='classroom'&&onScreen(view,G.ARCADE.x,G.ARCADE.y,40,G.ARCADE.height+3,9))actors.push({arcade:true,y:G.ARCADE.y});
    actors.push({player:true,y:state.player.y});
    actors.sort((a,b)=>a.y-b.y);
    for(const actor of actors){if(actor.pinata)window.SchoolPinata?.draw(ctx,time,media.matches);else if(actor.rec==='court')window.PinoCancha?.draw(ctx,actor,time,media.matches,state.player,state.ball);else if(actor.rec)window.RecreoArte.draw(ctx,actor,time,media.matches);else if(actor.detalle){window.PatioDetalles.draw(ctx,actor,time,media.matches);if(actor.detalle==='pino')window.SchoolRecreo?.drawPine(ctx,actor);}else if(actor.student)drawClassmate(actor.student);else if(actor.teacher)drawTeacher(actor.teacher);else if(actor.arcade)drawArcade();else drawPlayer();}
    const onlineNames=state.phase==='play'?window.SchoolSala?.draw?.(ctx,state.scene,time,media.matches,drawStudentSprite,view):undefined;
    if(Dir.has(state.scene))Dir.foreground(ctx,state);
    drawActorNames(classmates,teachers,onlineNames);
    keepPlayerVisible(onlineNames?.[0]);
    if(state.scene==='outside')window.RominaHideSeek.draw(ctx,time);
    advanceParticles(dt);
    for(let i=eventParticles.length-1;i>=0;i--){
      const e=eventParticles[i];
      ctx.globalAlpha=Math.min(1,e.life*2);ctx.fillStyle=e.color;ctx.fillRect(e.x,e.y,4,4);
    }
    ctx.restore();
    if(['play','hide-seek'].includes(state.phase))window.SchoolWeather?.draw(ctx,width,height,seconds,{scene:state.scene,reducedMotion:media.matches});
  }
  function chooseAnswer(direction) {
    if(!state.quiz||state.quiz.correct)return;
    const count=$('answers').children.length;
    selectedAnswer=(selectedAnswer+direction+count)%count;
    Array.from($('answers').children).forEach((button,index)=>{
      if(index===selectedAnswer){button.classList.add('controller-choice');button.focus({preventScroll:true});}
      else button.classList.remove('controller-choice');
    });
  }
  function isXboxGamepad(pad) {
    return /xbox|xinput|microsoft|045e/i.test(pad.id||'');
  }
  function gamepadKey(pad) {return String(pad.index)+':'+(pad.id||'');}
  function buttonPressed(button) {
    return typeof button==='number'?button>.5:!!button?.pressed||Number(button?.value)>.5;
  }
  function normalizeGamepad(pad) {
    const raw=Array.from(pad.buttons||[],buttonPressed),axes=Array.from(pad.axes||[]);
    let pressed=raw;
    // Windows Bluetooth HID can expose an unmapped Xbox layout: X/Y are
    // 3/4, View/Menu are 10/11, and the D-pad is a hat on axis 9.
    // Never remap a browser-standard or XInput layout a second time.
    const bluetoothHid=pad.mapping!=='standard'&&isXboxGamepad(pad)&&raw.length>=15&&raw.length<16&&axes.length>=10;
    if(bluetoothHid){
      pressed=Array(17).fill(false);
      [0,1,3,4,6,7,null,null,10,11,13,14,null,null,null,null,12].forEach((source,index)=>{
        if(source!==null)pressed[index]=!!raw[source];
      });
      pressed[6]=Number(axes[3])>0;pressed[7]=Number(axes[4])>0;
      const hat=Number(axes[9]);
      if(Number.isFinite(hat)&&hat!==0){
        pressed[12]=(hat>=-1&&hat<-.7)||(hat>=.95&&hat<=1);
        pressed[13]=hat>=-.2&&hat<.45;
        pressed[14]=hat>=.4&&hat<=1;
        pressed[15]=hat>=-.75&&hat<-.1;
      }
    }
    const axis=index=>Number.isFinite(Number(axes[index]))?Math.max(-1,Math.min(1,Number(axes[index]))):0;
    let x=axis(0),y=axis(1);
    const magnitude=Math.hypot(x,y),deadzone=.18;
    if(magnitude<=deadzone)x=y=0;
    else{const factor=(Math.min(1,magnitude)-deadzone)/(1-deadzone)/magnitude;x*=factor;y*=factor;}
    if(pressed[14]||pressed[15])x=(pressed[15]?1:0)-(pressed[14]?1:0);
    if(pressed[12]||pressed[13])y=(pressed[13]?1:0)-(pressed[12]?1:0);
    return {pad,pressed,x,y,active:pressed.some(Boolean)||Math.hypot(x,y)>.1,
      signature:pressed.map(Number).join('')+':'+x.toFixed(2)+','+y.toFixed(2)};
  }
  function updateControllerStatus(message) {
    if(controllerStatus===message)return;
    controllerStatus=message;
    if(controllerTitleStatus)controllerTitleStatus.textContent=message;
    if(controllerMapStatus)controllerMapStatus.textContent=message;
  }
  function resetController() {
    gamepadButtons=[];gamepadIndex=null;gamepadId='';menuDirection=0;menuRepeatAt=0;
  }
  function readController() {
    let pads=[];
    try{
      const getPads=navigator.getGamepads||navigator.webkitGetGamepads;
      if(typeof getPads!=='function'){
        resetController();gamepadSamples.clear();updateControllerStatus('Mando: abre el juego en Chrome o Edge y pulsa A.');return null;
      }
      pads=Array.from(getPads.call(navigator)||[]).filter(pad=>pad&&pad.connected!==false);
    }catch(_){
      resetController();gamepadSamples.clear();updateControllerStatus('Mando: abre el enlace del juego en su propia pestaña y pulsa A.');return null;
    }
    if(!pads.length){
      resetController();gamepadSamples.clear();updateControllerStatus('Mando Xbox: haz clic en el juego y pulsa A para activarlo.');return null;
    }
    const samples=pads.map(normalizeGamepad);
    const changed=samples.filter(sample=>sample.active&&sample.signature!==gamepadSamples.get(gamepadKey(sample.pad)));
    const current=samples.find(sample=>sample.pad.index===gamepadIndex&&(sample.pad.id||'')===gamepadId);
    const selected=changed.find(sample=>isXboxGamepad(sample.pad))||changed[0]||current||samples.find(sample=>isXboxGamepad(sample.pad))||samples.find(sample=>sample.pad.mapping==='standard')||samples[0];
    const liveKeys=new Set(samples.map(sample=>gamepadKey(sample.pad)));
    for(const key of gamepadSamples.keys())if(!liveKeys.has(key))gamepadSamples.delete(key);
    for(const sample of samples)gamepadSamples.set(gamepadKey(sample.pad),sample.signature);
    if(selected.pad.index!==gamepadIndex||(selected.pad.id||'')!==gamepadId){
      resetController();gamepadIndex=selected.pad.index;gamepadId=selected.pad.id||'';
    }
    updateControllerStatus(isXboxGamepad(selected.pad)?'Control Xbox listo · A: acción · B: correr · START: mapa':'Control listo · A: acción · B: correr · START: mapa');
    return selected;
  }
  function initControllerHints() {
    const titleControls=document.querySelector('.title-controls');
    if(titleControls){
      titleControls.innerHTML='Flechas · Mover y elegir &nbsp; | &nbsp; Enter · A<br>Espacio · B (correr / volver) &nbsp; | &nbsp; E · Pausa<br>Xbox One / 360: joystick · Caminar &nbsp; | &nbsp; A · Acción<br>';
      controllerTitleStatus=document.createElement('span');titleControls.append(controllerTitleStatus);
    }
    const mapHelp=document.querySelector('.controller-help');
    if(mapHelp){
      mapHelp.textContent='Xbox One por Bluetooth, Xbox 360 y XInput: joystick o cruceta para caminar; A para actuar; B para correr o cerrar; X / START para abrir el mapa; Y para sonido. En los retos, elige con la cruceta y confirma con A.';
      controllerMapStatus=document.createElement('p');controllerMapStatus.className='fine-print';
      mapHelp.parentElement.append(controllerMapStatus);
    }
  }
  function controllerMenu(root,x,y,confirm,timestamp,defaultTarget){
    const direction=Math.abs(x)>Math.abs(y)?(x<-.55?'ArrowLeft':x>.55?'ArrowRight':''):(y<-.55?'ArrowUp':y>.55?'ArrowDown':'');
    if(direction&&(direction!==menuDirection||timestamp>=menuRepeatAt)){keyboard.key({key:direction},root,{defaultTarget});menuRepeatAt=timestamp+(direction===menuDirection?170:350);}
    menuDirection=direction;if(confirm)keyboard.key({key:'Enter'},root,{defaultTarget});
  }
  function controllerInput(timestamp) {
    const controller=readController();
    if(!controller&&window.SchoolPartidas?.isOpen())window.SchoolPartidas.pad(0,0);
    if(!controller&&window.SchoolPinata?.isOpen())window.SchoolPinata.pad(0,0);
    if(!controller){if(window.SaltosArcade?.isOpen())window.SaltosArcade.pad({});if(window.PlaygroundGames.isOpen())window.PlaygroundGames.pad({x:0,y:0});if(window.MissionActivities.isOpen())window.MissionActivities.pad({x:0,y:0});return {x:0,y:0,run:false};}
    const pressed=controller.pressed,{x,y}=controller;
    const edge=index=>!!pressed[index]&&!gamepadButtons[index];
    if(window.SchoolPinata?.isOpen()){
      window.SchoolPinata.pad(x,y,edge(0),edge(1)||edge(9),timestamp,controllerMenu);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolRecreo?.isOpen()){
      window.SchoolRecreo.pad(x,y,edge(0),edge(1)||edge(9),timestamp,controllerMenu);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolNavidad?.isOpen()){
      if(Math.abs(x)>.4||Math.abs(y)>.4||edge(0)||edge(1)||edge(9))window.SchoolNavidad.pad(x,y,edge(0),edge(1),edge(9),timestamp,controllerMenu);
      else menuDirection=0;
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolMemory?.isOpen()){
      window.SchoolMemory.pad(x,y,edge(0),edge(1)||edge(9),timestamp);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolPartidas?.isOpen()){
      window.SchoolPartidas.pad(x,y,edge(0),edge(1)||edge(9),timestamp,controllerMenu);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.GuestPass?.isOpen()){
      window.GuestPass.pad(x,y,edge(0),edge(1)||edge(9));
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolSala?.isOpen?.()){
      window.SchoolSala.pad(x,y,edge(0),edge(1)||edge(9),timestamp,controllerMenu);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SchoolHonor?.isOpen()){window.SchoolHonor.pad({x,y,confirm:edge(0),back:edge(1),pause:edge(9),timestamp});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(window.SchoolWeather?.isOpen()){window.SchoolWeather.pad({x,y,confirm:edge(0),back:edge(1),pause:edge(9),timestamp});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(window.SchoolControls?.isOpen()){window.SchoolControls.pad({x,y,confirm:edge(0),back:edge(1)||edge(9),timestamp});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(schoolEditorOpen){
      if(edge(1))window.SchoolEditor?.close();else controllerMenu($('school-editor'),x,y,edge(0),timestamp);
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(edge(3))setSound(window.TheaterRehearsal.isOpen()?!soundOn:!(soundOn&&music.ready));
    if(window.RominaHideSeek.isOpen()){window.RominaHideSeek.pad({x,y,confirm:edge(0),back:edge(1),pause:edge(9),hint:edge(2),timestamp});gamepadButtons=pressed.slice();return {x,y,run:!!pressed[1]};}
    if(window.CharacterSelect.isOpen()){window.CharacterSelect.pad({x,y,confirm:edge(0),back:edge(1),timestamp});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(window.MissionActivities.isOpen()){window.MissionActivities.pad({x,y,confirm:edge(0),pause:edge(9),back:edge(1),previous:edge(4),next:edge(5),timestamp});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(window.PlaygroundGames.isOpen()){window.PlaygroundGames.pad({x,y,confirm:edge(0),pause:edge(9),back:edge(1)});gamepadButtons=pressed.slice();return {x:0,y:0,run:false};}
    if(window.TheaterRehearsal.isOpen()){
      window.TheaterRehearsal.pad({x,y,confirm:edge(0),pause:edge(9),back:edge(1),timestamp});
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.SaltosArcade?.isOpen()){
      window.SaltosArcade.pad({x,y,confirm:edge(0),jump:!!pressed[0],select:edge(2),next:edge(5),previous:edge(4),pause:edge(9),back:edge(1),timestamp});
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(window.PacmanArcade.isOpen()){
      window.PacmanArcade.pad({x,y,confirm:edge(0),pause:edge(9),back:edge(1)});
      gamepadButtons=pressed.slice();return {x:0,y:0,run:false};
    }
    if(state.phase==='title'){if(edge(9))startGame();else controllerMenu($('start-screen'),x,y,edge(0),timestamp,$('start-button'));}
    else if(state.phase==='welcome'){if(edge(2))showUniformGuide();else if(edge(9))finishWelcome();else controllerMenu(welcomeDialog,x,y,edge(0),timestamp,$('welcome-continue'));}
    else if(state.phase==='criss-dialogue'){if(edge(1))closeCrissDialogue();else if(edge(9))acceptCrissDialogue();else controllerMenu(crissDialog,x,y,edge(0),timestamp,$('criss-accept'));}
    else if(state.phase==='uniform'){if(edge(1)||edge(2)||edge(9))closeUniformGuide();else controllerMenu(uniformDialog,x,y,edge(0),timestamp,$('uniform-return'));}
    else if(mapOpen){if(edge(1)||edge(2)||edge(8)||edge(9))closeMap();else controllerMenu(mapDialog,x,y,edge(0),timestamp,$('close-map'));}
    else if(state.quiz){
      const direction=y<-.55||x<-.55?-1:y>.55||x>.55?1:0;
      if(direction&&(direction!==menuDirection||timestamp>=menuRepeatAt)){chooseAnswer(direction);menuRepeatAt=timestamp+(direction===menuDirection?180:350);}
      menuDirection=direction;
      if(edge(0)){if(state.quiz.correct)nextQuestion();else submitAnswer(selectedAnswer);}
      else if(edge(9)&&state.quiz.correct)nextQuestion();
    }
    else if(state.phase==='trompo'){if(edge(1))closeTrompo();else if(edge(9))toggleTrompoPause();else controllerMenu(trompoDialog,x,y,edge(0),timestamp,$('trompo-action'));}
    else if(state.phase==='victory'){
      if(edge(0)||edge(1)||edge(9)){victoryDialog.close();state.phase='play';clearInput();canvas.focus({preventScroll:true});}
    }
    else if(state.phase==='play'){
      menuDirection=0;
      if(edge(2)||edge(8)||edge(9))openMap();else if(edge(0))interact();
    }
    gamepadButtons=pressed.slice();
    return {x,y,run:!!pressed[1]};
  }
  function inputVector(controller) {
    let x=(held.has('arrowright')||held.has('d')?1:0)-(held.has('arrowleft')||held.has('a')?1:0);
    let y=(held.has('arrowdown')||held.has('s')?1:0)-(held.has('arrowup')||held.has('w')?1:0);
    if(quickSteps.size){
      const now=performance.now();
      for(const [dir,end] of quickSteps){
        if(now>=end){quickSteps.delete(dir);continue;}
        if(Array.from(touch.values()).includes(dir))continue;
        if(dir==='right')x++;if(dir==='left')x--;if(dir==='down')y++;if(dir==='up')y--;
      }
    }
    for(const direction of touch.values()){if(direction==='right')x++;if(direction==='left')x--;if(direction==='down')y++;if(direction==='up')y--;}
    if(controller.x)x=controller.x;if(controller.y)y=controller.y;
    return{x,y,run:window.SchoolControls?.alwaysRun()||keyboardRun||held.has(' ')||held.has('shift')||controller.run};
  }
  function frame(timestamp) {
    const dt=Math.min(.05,lastTime?(timestamp-lastTime)/1000:1/60);lastTime=timestamp;
    if(timestamp-lastDayCheck>30000){G.refreshSchoolDay(state);lastDayCheck=timestamp;}
    if(document.hasFocus?.())windowActive=true;
    const sharedWorld=Boolean(window.SchoolSala?.authenticated?.()&&studentProfile);
    if(studentProfile){
      const active=window.SchoolSala?.activeCharacters?.()||new Set();
      const self=studentProfile.characterId;
      state.activeCharacters=self&&!active.has(self)?new Set(active).add(self):active;
    }
    if(sharedWorld&&loaded)window.SchoolWorld?.apply(state,G.canStand);
    if(!document.hidden&&windowActive&&loaded){
      if(window.SchoolNavidad?.wantsIntro()&&sharedWorld&&!state.quiz&&!mapOpen&&!schoolEditorOpen&&!settingsOpen()){
        if(state.phase==='welcome'&&welcomeDialog.open&&!document.querySelector('dialog[open]:not(#welcome-dialog)'))finishWelcome();
        if(state.phase==='play'&&!document.querySelector('dialog[open]'))window.SchoolNavidad.offer();
      }
      const controller=controllerInput(timestamp);
      window.SchoolPinata?.tick(timestamp);
      if(settingsOpen()){}
      else if(window.RominaHideSeek.isOpen())window.RominaHideSeek.tick(dt,inputVector(controller));
      else if(window.CharacterSelect.isOpen()){}
      else if(window.MissionActivities.isOpen())window.MissionActivities.tick(dt);
      else if(window.PlaygroundGames.isOpen())window.PlaygroundGames.tick(dt);
      else if(window.TheaterRehearsal.isOpen())window.TheaterRehearsal.tick();
      else if(window.SaltosArcade?.isOpen())window.SaltosArcade.tick(dt);
      else if(window.PacmanArcade.isOpen())window.PacmanArcade.tick(dt);
      else if(!mapOpen&&!schoolEditorOpen&&!trompoPaused)G.tick(state,dt,{...inputVector(controller),sharedWorld});
    }
    drainEvents();
    if(state.started&&timestamp-lastAutosave>2000){saveProgress();lastAutosave=timestamp;}
    syncUI();
    syncMusic();
    // A modal takes a still background, never a second running canvas. Input,
    // network, music, timers and saves keep their original clocks. Hide-and-seek
    // is played in the world itself and needs every frame.
    const covered=mapOpen||schoolEditorOpen||settingsOpen()||!!state.quiz||window.CharacterSelect.isOpen()||
      window.PacmanArcade.isOpen()||window.TheaterRehearsal.isOpen()||window.PlaygroundGames.isOpen()||
      window.MissionActivities.isOpen()||(state.phase!=='play'&&state.phase!=='hide-seek');
    if(covered&&backdrop===state.phase&&eventParticles.length){
      // Effects hidden by a long activity must not reappear minutes later.
      advanceParticles(dt);
    }
    if(loaded&&!document.hidden&&(!covered||backdrop!==state.phase)){
      if(state.phase==='title'){
        // Clear the previous player's name and position on shared devices.
        ctx.fillStyle='#13382e';ctx.fillRect(0,0,width,height);
        placeMusicSigns(false);
        setHidden($('oliver-invitation'),true);setHidden($('criss-invitation'),true);
      }else drawFrame(timestamp/1000,dt);
      backdrop=covered?state.phase:null;
    }
    animationHandle=requestAnimationFrame(frame);
  }
  $('criss-accept').addEventListener('click',acceptCrissDialogue);
  $('criss-later').addEventListener('click',closeCrissDialogue);$('criss-close').addEventListener('click',closeCrissDialogue);
  crissDialog.addEventListener('cancel',event=>{event.preventDefault();closeCrissDialogue();});
  $('start-button').addEventListener('click',startGame);
  $('guest-start').addEventListener('click',()=>{
    if(!loaded || !window.GuestPass || !window.SchoolSala || window.SchoolSala.authenticated() || window.SchoolSala.isResuming?.())return;
    window.GuestPass.open({submit:window.SchoolSala.enterGuest,close:settingsVisibility});
    settingsVisibility();
  });
  $('title-character').addEventListener('click',()=>openCharacters(false));
  $('map-character').addEventListener('click',()=>openCharacters(false));
  if(window.SchoolSala){
    $('map-character').hidden=true;
    $('map-character').disabled=true;
  }
  $('welcome-continue').addEventListener('click',finishWelcome);
  $('welcome-uniform').addEventListener('click',showUniformGuide);
  $('map-uniform').addEventListener('click',showUniformGuide);
  $('uniform-close').addEventListener('click',closeUniformGuide);
  $('uniform-return').addEventListener('click',closeUniformGuide);
  uniformDialog.addEventListener('cancel',event=>{event.preventDefault();closeUniformGuide();});
  welcomeDialog.addEventListener('cancel',event=>event.preventDefault());
  $('title-music').addEventListener('click',()=>setSound(!(soundOn&&music.ready)));
  // The needle keeps moving while a finger rests on the screen. Read it
  // at contact, then ignore the synthetic click from that same gesture.
  let launchPointer=null;
  $('trompo-action').addEventListener('pointerdown',ev=>{
    launchPointer=null;
    if(ev.button!==0||ev.pointerType!=='touch'||trompoPaused||state.trompo?.stage!=='aim')return;
    ev.preventDefault();launchPointer=ev.pointerId;interact();
  });
  $('trompo-action').addEventListener('click',ev=>{
    if(ev.detail&&launchPointer!==null){launchPointer=null;return;}
    interact();
  });
  $('trompo-close').addEventListener('click',closeTrompo);
  $('trompo-pause').addEventListener('click',toggleTrompoPause);
  trompoDialog.addEventListener('cancel',event=>{event.preventDefault();closeTrompo();});
  $('action-button').addEventListener('click',interact);
  $('next-question').addEventListener('click',nextQuestion);
  $('map-button').addEventListener('click',openMap);
  $('school-day').addEventListener('change',()=>{
    const value=$('school-day').value;G.setSchoolDay(state,value==='auto'?'auto':Number(value));clearInput();syncUI();saveProgress();
  });
  $('close-map').addEventListener('click',closeMap);
  mapDialog.addEventListener('close',()=>{mapOpen=false;clearInput();});
  mapDialog.addEventListener('click',event=>{if(event.target===mapDialog){const r=mapDialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeMap();}});
  quizDialog.addEventListener('cancel',event=>{event.preventDefault();showToast('Termina las dos preguntas para recoger tu estrella.');});
  victoryDialog.addEventListener('cancel',event=>{event.preventDefault();victoryDialog.close();state.phase='play';clearInput();});
  $('continue-button').addEventListener('click',()=>{victoryDialog.close();state.phase='play';clearInput();canvas.focus({preventScroll:true});});
  $('restart-button').addEventListener('click',restart);
  $('sound-button').addEventListener('click',()=>setSound(!soundOn));
  $('map-sound').addEventListener('click',()=>setSound(!soundOn));
  $('map-arcade').addEventListener('click',()=>openArcade());
  for(const venue of ['teatro','posada']){
    const sign=$('venue-'+venue);
    sign.addEventListener('click',()=>{
      if(!sign.hidden&&state.scene==='outside'&&treeAvailable())openTheater(venue,true);
    });
    $('map-'+venue).addEventListener('click',()=>{
      if(!mapOpen||state.phase!=='play'||state.quiz)return;
      closeMap();openTheater(venue,true);
    });
  }
  function pinataHit(e){
    if(state.scene!=='outside'||!treeAvailable())return false;
    const r=canvas.getBoundingClientRect();
    const x=camera.x+((e.clientX-r.left)/r.width-.5)*width/scale;
    const y=camera.y+((e.clientY-r.top)/r.height-.5)*height/scale;
    return Math.abs(x-G.PINATA.x)<=47&&y>G.PINATA.y-82&&y<G.PINATA.y+5;
  }
  canvas.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button!==0)return;
    if(pinataHit(event)){window.SchoolPinata?.open();return;}
    if(rankSignHit(event)&&treeAvailable())window.SchoolRecreo.open('tabla');
  });
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerType==='mouse')canvas.classList.toggle('venue-hover',rankSignHit(event)||pinataHit(event));
  });
  canvas.addEventListener('pointerleave',()=>canvas.classList.remove('venue-hover'));
  $('map-run').addEventListener('click',()=>{
    keyboardRun=!keyboardRun;$('map-run').setAttribute('aria-pressed',String(keyboardRun));
    $('map-run').textContent=keyboardRun?'Paso: correr':'Paso: caminar';
    $('movement-hint').textContent=keyboardRun?'Flechas · Correr':'Flechas · Caminar';
  });
  // Multiple contacts on the d-pad can point in different directions.
  // Track each independently so a released finger cannot stop a second one.
  const pad=$('dpad'),walkButtons=Array.from(pad.querySelectorAll('[data-direction]'));
  function paintWalkButtons(){
    for(const b of walkButtons)b.classList.toggle('pressed',Array.from(touch.values()).includes(b.dataset.direction));
  }
  function setWalkContact(ev,direction){
    if(touch.get(ev.pointerId)===direction)return;
    if(direction){
      const opposite={left:'right',right:'left',up:'down',down:'up'}[direction];
      quickSteps.delete(opposite);
    }
    touch.set(ev.pointerId,direction);
    paintWalkButtons();
  }
  function endWalk(ev){
    const direction=touch.get(ev.pointerId),start=heldSince.get(ev.pointerId);
    if(ev.type==='pointerup'&&direction&&start!=null&&performance.now()-start<45){
      quickSteps.set(direction,start+45);
    }
    heldSince.delete(ev.pointerId);
    if(touch.delete(ev.pointerId))paintWalkButtons();
  }
  for(const button of walkButtons){
    button.addEventListener('pointerdown',ev=>{
      if(ev.button!==0||!['play','hide-seek'].includes(state.phase))return;
      ev.preventDefault();
      if(button.hasPointerCapture?.(ev.pointerId)!==true)button.setPointerCapture(ev.pointerId);
      heldSince.set(ev.pointerId,performance.now());
      setWalkContact(ev,button.dataset.direction);
    });
    button.addEventListener('pointermove',ev=>{
      if(!touch.has(ev.pointerId))return;
      const hit=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-direction]');
      if(hit&&pad.contains(hit)){setWalkContact(ev,hit.dataset.direction);return;}
      // Ignore narrow gaps between keys, stop in the middle or off the pad.
      const r=pad.getBoundingClientRect(),x=(ev.clientX-r.left)/r.width-.5,y=(ev.clientY-r.top)/r.height-.5;
      if(Math.max(Math.abs(x),Math.abs(y))<.15||Math.max(Math.abs(x),Math.abs(y))>.56)setWalkContact(ev,null);
    });
    for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,endWalk);
    button.addEventListener('click',ev=>{
      if(ev.detail===0&&['play','hide-seek'].includes(state.phase))
        quickSteps.set(button.dataset.direction,performance.now()+150);
    });
  }
  // A secondary touch may never produce a click on Android. Let a second
  // finger interact while the first one holds a direction.
  for(const id of ['action-button','gold-hud-button']){
    const button=$(id);
    button.addEventListener('pointerup',ev=>{
      if(ev.pointerType!=='touch'||ev.isPrimary)return;
      if(document.elementFromPoint(ev.clientX,ev.clientY)?.closest('#'+id)!==button)return;
      ev.preventDefault();
      if(id==='action-button')interact();
      else button.click();
    });
  }
  window.addEventListener('keydown',event=>{
    if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey)return;
    if(['gold-hud-button','chat-quick','venue-teatro','venue-posada'].includes(event.target?.id)&&(event.key==='Enter'||event.key===' ')){
      if(event.repeat)event.preventDefault();
      return;
    }
    if(window.SchoolPinata?.isOpen()){if(window.SchoolPinata.key(event))event.preventDefault();return;}
    if(window.SchoolRecreo?.isOpen()){if(window.SchoolRecreo.key(event))event.preventDefault();return;}
    if(window.SchoolNavidad?.isOpen()){if(window.SchoolNavidad.key(event))event.preventDefault();return;}
    if(window.SchoolPartidas?.isOpen()){if(window.SchoolPartidas.key(event))event.preventDefault();return;}
    if(window.SchoolMemory?.isOpen()){if(window.SchoolMemory.key(event))event.preventDefault();return;}
    if(window.GuestPass?.isOpen() || window.SchoolSala?.isOpen?.())return;
    if(window.SchoolHonor?.isOpen()){if(window.SchoolHonor.key(event))event.preventDefault();return;}
    if(window.SchoolWeather?.isOpen()){if(window.SchoolWeather.key(event))event.preventDefault();return;}
    if(window.SchoolControls?.isOpen())return;
    if(window.RominaHideSeek.isOpen()&&window.RominaHideSeek.key(event)){event.preventDefault();return;}
    if(window.CharacterSelect.isOpen()){if(window.CharacterSelect.key(event))event.preventDefault();return;}
    if(window.MissionActivities.isOpen()){if(window.MissionActivities.key(event))event.preventDefault();return;}
    if(window.PlaygroundGames.isOpen()){if(window.PlaygroundGames.key(event))event.preventDefault();return;}
    if(window.TheaterRehearsal.isOpen()){if(window.TheaterRehearsal.key(event))event.preventDefault();return;}
    if(window.SaltosArcade?.isOpen()){if(window.SaltosArcade.key(event))event.preventDefault();return;}
    if(window.PacmanArcade.isOpen()){if(window.PacmanArcade.key(event))event.preventDefault();return;}
    const key=event.key.toLowerCase();
    if(schoolEditorOpen){
      if(keyboard.isBack(event)||(key==='e'&&!keyboard.isEditing(event))){event.preventDefault();if(!event.repeat)window.SchoolEditor.close();}
      else if(keyboard.key(event,$('school-editor')))event.preventDefault();
      return;
    }
    const menu=state.phase==='criss-dialogue'?crissDialog:mapOpen?mapDialog:state.phase==='title'?$('start-screen'):state.phase==='uniform'?uniformDialog:state.phase==='welcome'?welcomeDialog:state.phase==='trompo'?trompoDialog:state.quiz?quizDialog:state.phase==='victory'?victoryDialog:null;
    if(menu&&keyboard.isBack(event)){
      event.preventDefault();if(event.repeat)return;
      if(state.phase==='criss-dialogue')closeCrissDialogue();
      else if(mapOpen)closeMap();
      else if(state.phase==='uniform')closeUniformGuide();
      else if(state.phase==='trompo')closeTrompo();
      else if(state.phase==='victory')$('continue-button').click();
      return;
    }
    if(key==='e'&&!keyboard.isEditing(event)){
      event.preventDefault();if(event.repeat)return;
      if(mapOpen)closeMap();else if(state.phase==='trompo')toggleTrompoPause();else if(state.phase==='play'&&!state.quiz)openMap();
      return;
    }
    if(state.phase==='trompo'&&!trompoPaused&&state.trompo.stage==='spin'&&key==='enter'&&![$('trompo-close'),$('trompo-pause')].includes(document.activeElement)){event.preventDefault();return;}
    if(menu&&keyboard.key(event,menu,{defaultTarget:state.phase==='title'?$('start-button'):null})){event.preventDefault();return;}
    if(menu&&document.activeElement?.matches('input,select,textarea,[contenteditable="true"]'))return;
    const gameKeys=['arrowup','arrowdown','arrowleft','arrowright','w','a','s','d',' ','enter','m','shift'];
    if(state.phase==='title')return;
    if(state.phase==='uniform'){
      if(['a','u','x'].includes(key)){event.preventDefault();if(!event.repeat)closeUniformGuide();}return;
    }
    if(state.phase==='welcome'&&['u','x'].includes(key)){event.preventDefault();if(!event.repeat)showUniformGuide();return;}
    if(state.phase==='welcome'||state.phase==='trompo'){
      if(key==='a'){event.preventDefault();if(!event.repeat)interact();}
      return;
    }
    if(mapOpen){if(key==='m'||key==='escape'){event.preventDefault();closeMap();}return;}
    if(state.quiz){
      if(['1','2','3'].includes(key)){event.preventDefault();submitAnswer(Number(key)-1);}
      return;
    }
    if(!['play','hide-seek'].includes(state.phase))return;
    if(state.phase==='play'&&key==='c'&&!event.repeat&&window.SchoolRecreo?.available()&&!settingsOpen()){
      event.preventDefault();window.SchoolRecreo.open('chat');return;
    }
    if(gameKeys.includes(key))event.preventDefault();
    if(key==='m'&&!event.repeat){openMap();return;}
    if(key==='enter'){if(!event.repeat)interact();return;}
    held.add(key);
  });
  window.addEventListener('keyup',event=>{
    const key=event.key.toLowerCase();held.delete(key);
    if(window.SaltosArcade?.isOpen())window.SaltosArcade.release(key);
    if(window.SchoolPinata?.isOpen())window.SchoolPinata.release(key);
    if(key===' '&&!['gold-hud-button','venue-teatro','venue-posada'].includes(event.target?.id)&&!keyboard.isEditing(event))event.preventDefault();
  });
  window.addEventListener('school-controls-visibility',settingsVisibility);
  window.addEventListener('school-editor-visibility',event=>{
    schoolEditorOpen=!!event.detail.open;clearInput();
    enableWorldControls(state.phase==='play'&&!schoolEditorOpen);syncMusic();
  });
  window.addEventListener('pointerdown',()=>{if(soundOn&&(!music.ready||music.blocked||music.context?.state==='suspended'))void activateSound();});
  window.addEventListener('gamepadconnected',event=>{
    if(event.gamepad)gamepadSamples.delete(gamepadKey(event.gamepad));
    readController();if(document.hasFocus?.())windowActive=true;
  });
  window.addEventListener('gamepaddisconnected',event=>{
    if(event.gamepad){gamepadSamples.delete(gamepadKey(event.gamepad));if(event.gamepad.index===gamepadIndex){resetController();clearInput();}}
    readController();
  });
  window.addEventListener('blur',()=>{windowActive=false;clearInput();gamepadButtons=[];menuDirection=0;window.SaltosArcade?.suspend();window.PacmanArcade.suspend();window.TheaterRehearsal.suspend();window.PlaygroundGames.suspend();window.MissionActivities.suspend();window.RominaHideSeek.suspend();saveProgress();music.setPaused(true);});
  window.addEventListener('focus',()=>{windowActive=true;lastTime=0;resumeWorldMusic();});
  document.addEventListener('visibilitychange',()=>{clearInput();lastTime=0;if(document.hidden){window.SaltosArcade?.suspend();window.PacmanArcade.suspend();window.TheaterRehearsal.suspend();window.PlaygroundGames.suspend();window.MissionActivities.suspend();window.RominaHideSeek.suspend();saveProgress();}G.refreshSchoolDay(state);syncUI();syncMusic();});
  window.addEventListener('pagehide',()=>{saveProgress();clearInput();window.TheaterRehearsal.destroy();music.destroy();cancelAnimationFrame(animationHandle);},{once:true});
  window.addEventListener('resize',resize);
  canvas.addEventListener('contextrestored',resize);
  window.addEventListener('school-controls-change',measureInterface);
  function loadImage(key,path) {
    return new Promise((resolve,reject)=>{
      const img=new Image();
      img.decoding='async';
      if(key==='introBg')img.fetchPriority='high';
      img.onload=()=>{
        images[key]=img;
        if(key==='introBg')$('title-school').src=img.src;
        resolve();
      };
      img.onerror=()=>reject(new Error('No se pudo cargar '+key));
      img.src=window.INSURGENTES_ASSETS?.[key]||window.SchoolAssets?.url(path)||path;
    });
  }
  const teacherAssets=new Map(G.TEACHERS.filter(teacher=>teacher.assetKey&&teacher.assetPath).map(teacher=>[teacher.assetKey,teacher.assetPath]));
  // The old single-character image was replaced by the uniform sheet.
  const artwork=Object.entries(G.ASSET_PATHS).filter(([key])=>key!=='player');
  Promise.all([...artwork.map(([key,path])=>loadImage(key,path)),...Array.from(teacherAssets,([key,path])=>loadImage(key,path))]).then(()=>{
    C.prepare?.(G,images);
    loaded=true;$('start-button').disabled=false;$('guest-start').disabled=!window.GuestPass;$('title-character').hidden=true;$('title-character').disabled=true;
    $('start-button').textContent='ENTRAR CON MI ID';$('load-status').textContent='3.º A y 6.º B · Turno matutino';
    for(const [id,key] of [['welcome-school','introBg'],['director-portrait','directorPortrait'],['uniform-director-portrait','directorPortrait'],['uniform-poster','uniformGuide'],['overview-image','map']])$(id).src=images[key].src;
    if(window.SchoolSala?.authenticated?.()&&state.phase==='title'&&window.SchoolSala?.identity?.())startGame();
    else if(window.SchoolSala?.isResuming?.()){
      $('load-status').textContent='Juego actualizado. Recuperando tu partida…';
    }else if(!schoolEditorOpen&&!settingsOpen())keyboard.focus($('start-button'),false);
    resize();
    if(window.INSURGENTES_ASSETS){$('overview-image').src=window.INSURGENTES_ASSETS.map;document.querySelector('.download-link').hidden=true;}
  }).catch(error=>{
    console.error(error);$('start-button').textContent='Intentar de nuevo';$('start-button').disabled=false;$('load-status').textContent='No se pudo cargar el terreno. Revisa tu conexión y vuelve a intentarlo.';
    $('start-button').addEventListener('click',()=>location.reload(),{once:true});
  });
  function downloadBackup(){
    if(!progressStore)return;
    const value=progressStore.bundle(state,schoolStore),url=URL.createObjectURL(new Blob([value],{type:'application/json;charset=utf-8'})),link=document.createElement('a');
    link.href=url;link.download='Los_Insurgentes_Partida.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);showToast('Copia completa exportada.');
  }
  $('adventure-export').addEventListener('click',downloadBackup);
  $('adventure-import').addEventListener('click',()=>$('adventure-import-file').click());
  $('adventure-import-file').addEventListener('change',async event=>{
    const file=event.target.files[0],profile=progressStore;if(!file||!profile)return;
    try{
      if(file.size>262144)throw new Error('La copia debe pesar menos de 256 KB.');
      const content=await file.text();
      if(profile!==progressStore)return;
      const data=profile.parseBundle(content,schoolStore.getConfig(),window.SchoolSettings);
      const next=G.createState();
      Save.restore(G,C,next,data.progress);
      if(studentProfile)C.selectStudent(G,next,studentProfile);
      next.phase='play';next.started=true;
      profile.importProgress(next,data.records);
      if(data.school)schoolStore.importSave(JSON.stringify(data.school));
      state=next;characterConfirmed=true;saveProgress();
      if(data.records['insurgentes-sound'])setSound(data.records['insurgentes-sound']==='yes');
      if(data.records['insurgentes-controls-v15'])window.SchoolControls?.restore?.(JSON.parse(data.records['insurgentes-controls-v15']));
      if(data.records['insurgentes-weather-settings-v15'])window.SchoolWeather?.setSettings(JSON.parse(data.records['insurgentes-weather-settings-v15']));
      closeMap();snapCamera();syncChallengeList();syncUI();
      if(state.quiz){renderQuestion();quizDialog.showModal();}
      showToast('Recuperaste tus avances y tus récords.');
    }catch(error){$('adventure-save-status').textContent=error.message;$('adventure-save-status').classList.add('save-error');}
    finally{event.target.value='';}
  });
  function canUpdateGame() {
    if (window.SchoolPartidas?.inTeam()) return false;
    if (!loaded || settingsOpen() || schoolEditorOpen || mapOpen || state.quiz || studentProfile?.role==='guest') return false;
    if (!['title', 'play'].includes(state.phase)) return false;
    if (window.CharacterSelect.isOpen() || window.RominaHideSeek.isOpen() || window.MissionActivities.isOpen()) return false;
    if (window.SchoolSala?.isResuming?.() || window.SchoolGamePoints?.hasPending?.()) return false;
    return !window.SchoolWorld?.request?.().ballKick && !window.SchoolWorld?.moving?.();
  }
  window.SchoolUpdater?.configure({canReload: canUpdateGame, save: saveProgress});
  function installAgentTools(){
    const model=document.modelContext;if(!model?.registerTool)return;
    const lifecycle=new AbortController();
    const tool={name:'read_school_adventure',title:'Leer estado de la aventura',description:'Consulta la posición, estrellas, reto actual y acción cercana del juego de Los Insurgentes.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true,untrustedContentHint:false},execute(input){if(input&&Object.keys(input).length)throw new Error('Esta consulta no acepta parámetros.');return {...G.snapshot(state),pacman:window.PacmanArcade.snapshot(),theater:window.TheaterRehearsal.snapshot(),playground:window.PlaygroundGames.snapshot(),missions:window.MissionActivities.snapshot(),memory:window.SchoolMemory?.snapshot(),hideSeek:window.RominaHideSeek.snapshot(),challenges:{...state.challenges}};}};
    const startTool={name:'start_school_adventure',title:'Pulsar START',description:'Pulsa START en la portada y abre la bienvenida del director. No reinicia una partida en curso.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:false,untrustedContentHint:false},execute(input){if(input&&Object.keys(input).length)throw new Error('Esta acción no acepta parámetros.');if(state.phase!=='title')throw new Error('La aventura ya está en curso.');return startGame();}};
    for(const item of [tool,startTool]){try{void Promise.resolve(model.registerTool(item,{signal:lifecycle.signal})).catch(error=>console.warn('No se pudo registrar la herramienta del juego',error));}catch(error){console.warn('Herramientas del juego no disponibles',error);}}
    window.addEventListener('pagehide',()=>lifecycle.abort(),{once:true});
  }
  schoolStore.subscribe(()=>{syncSchoolNames();syncUI();});
  syncSchoolNames();syncChallengeList();
  function syncUniformSchedule(){
    const details=$('uniform-daily-details'),choices=$('school-day').options;
    details.replaceChildren();
    for(const [day,uniform] of Object.entries(G.uniformDays(state.player.groupCode))){
      const term=document.createElement('dt'),description=document.createElement('dd');
      term.textContent=uniform.name+' · '+uniform.uniform;
      description.textContent=uniform.description;
      details.append(term,description);
      if(choices[day])choices[day].textContent=term.textContent;
    }
  }
  syncUniformSchedule();
  function refreshMapScores(){
    if(mapOpen)$('map-group-scores').textContent=scoreboardSummary();
  }
  window.addEventListener('sala-totals',refreshMapScores);
  window.addEventListener('offline',refreshMapScores);
  window.addEventListener('online',refreshMapScores);
  // The event never holds up startup, authentication or a return to play.
  let navidadLoading=null;
  function joinNavidad(profileKey,student,storage,restored=false){
    if(!navidadLoading){
      navidadLoading=window.SchoolAssets.load('navidad.js').then(()=>{
        window.SchoolNavidad.init({
          avatar:()=>({game:G,characters:C,images,actor:state.player,day:state.schoolDay}),
          changed:settingsVisibility,closeMap,focus:()=>canvas.focus({preventScroll:true}),
          sound:()=>soundOn,tone:playTone,canVisit:treeAvailable,voiceContext:()=>music.context,
          openCup:entry=>openArcade('copa',entry),
          onReading:active=>{if(!window.SchoolMemory?.isOpen())music.setDucked?.(active);},
          scene:()=>state.scene,direction:Dir,notify:showToast
        });
        return window.SchoolNavidad;
      }).catch(()=>{navidadLoading=null;return null;});
    }
    return navidadLoading.then(event=>{
      if(studentProfile!==student)return;
      const entry=$('map-navidad');
      entry.onclick=null;
      if(event)event.join(profileKey,student,storage,restored);
      else{
        entry.hidden=false;entry.textContent='★ Volver a cargar la misión navideña';
        entry.onclick=()=>{if(studentProfile===student)joinNavidad(profileKey,student,storage);};
      }
    });
  }
  window.SchoolPinata?.init({
    changed:settingsVisibility,notify:showToast,closeMap:()=>{if(mapOpen)closeMap();},
    player:()=>state.player,profile:()=>studentProfile,canOpen:treeAvailable,
    focus:()=>canvas.focus({preventScroll:true}),reduced:()=>media.matches,
    sound:()=>soundOn,enable:setSound,music,fx:playTone,
    character:id=>C.find(G,id),
    sprite:(ctx,actor,x,y,h,facing,walking,time)=>C.draw(ctx,G,images,actor,state.schoolDay,x,y,h,facing,
      {walking,time,reducedMotion:media.matches,gold:avatarGold(actor)})
  });
  window.SchoolRecreo?.init({
    changed:settingsVisibility,notify:showToast,sound:()=>soundOn,enable:setSound,fx:playTone,
    emilioPortrait(canvas){
      const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;
      C.draw(c,G,images,C.find(G,'emilio'),state.schoolDay,48,124,119,'down');
    },
    lesson(){
      if(!G.emilioSums(state))return;
      clearInput();drainEvents();syncUI();saveProgress();
    },
    emilioMemory:()=>openMemory('memoemilio'),
    context:()=>music.context,duck:v=>music.setDucked?.(v),scene:()=>state.scene,closeMap:()=>{if(mapOpen)closeMap();},
    player:(ctx,x,y,h,dir)=>C.draw(ctx,G,images,state.player,state.schoolDay,x,y,h,dir,{gold:avatarGold(state.player)})
  });
  window.SchoolSala?.init({
    position:()=>{
      const {scene,player}=teamReturn||state;
      return {room:scene,x:Math.round(player.x),y:Math.round(player.y),dir:player.facing,avatar:player.style==='girl'?'girl':'boy'};
    },
    sound:playTone,drawLeagueSprite:drawStudentSprite,
    onTeamGame:startTeamGame,onTeamEnd:endTeamGame,onCup:entry=>openArcade('copa',entry),
    onModalChange:settingsVisibility,
    isPlaying:()=>state.phase==='play'&&!mapOpen&&!schoolEditorOpen&&!state.quiz&&!window.SchoolPinata?.isOpen()&&!window.SchoolRecreo?.isOpen()&&!window.SchoolPartidas?.isOpen()&&!window.SchoolNavidad?.isOpen(),
    onResumeFailed(){ $('load-status').textContent='Ingresa con tu ID para continuar tu partida.'; },
    onJoined(profileKey, restored, student){
      window.SchoolRecreo?.join(profileKey,student);
      loadStudentProfile(profileKey,student,restored);
      if(loaded)startGame();
      showToast(restored ? '¡Juego actualizado! Continúa tu aventura.' : 'Entraste a la sala como '+window.SchoolSala.identity()+'.');
    },
    onLeft(pagehide){
      window.SchoolPinata?.reset();
      window.SchoolRecreo?.reset();
      window.SchoolNavidad?.leave();
      $('map-navidad').hidden=true;$('map-navidad').onclick=null;
      // Finish activity-specific cleanup while the outgoing profile still owns its record store.
      for(const module of [window.SchoolMemory,window.RominaHideSeek,window.CharacterSelect,window.MissionActivities,window.PlaygroundGames,window.TheaterRehearsal,window.PacmanArcade,window.SaltosArcade,window.SchoolEditor,window.SchoolControls,window.SchoolWeather,window.SchoolHonor]){
        if(module?.isOpen?.())module.close?.();
      }
      for(const popup of [welcomeDialog,trompoDialog,quizDialog,victoryDialog,uniformDialog,crissDialog,mapDialog]){
        if(popup.open)popup.close();
      }
      mapOpen=false;schoolEditorOpen=false;trompoPaused=false;music.stopVoices();
      closeStudentProfile();
      $('start-screen').hidden=false;$('start-button').textContent='ENTRAR CON MI ID';
      $('load-status').textContent='3.º A y 6.º B · Turno matutino';
      enableWorldControls(false);syncMusic();syncUI();
      if(!pagehide)keyboard.focus($('start-button'),false);
    },
    notify:showToast
  });
  window.SchoolHonor.init({onModalChange:settingsVisibility,canOpen:()=>loaded&&state.phase==='play'&&state.scene==='outside'&&!state.quiz&&!mapOpen&&!schoolEditorOpen&&!settingsOpen()&&!document.querySelector('dialog[open]')});
  window.SchoolWeather?.init({onModalChange:settingsVisibility});
  if(window.ResizeObserver){
    // Mobile browser chrome can change 100dvh without a window resize.
    // Changing HUD zoom inside the observation itself can resize its parent.
    let resizeQueued=false;
    new ResizeObserver(()=>{
      if(resizeQueued)return;
      resizeQueued=true;
      requestAnimationFrame(()=>{
        resizeQueued=false;
        if(canvas.clientWidth!==width||canvas.clientHeight!==height)resize();
      });
    }).observe(canvas);
    const observer=new ResizeObserver(measureInterface);
    observer.observe($('hud'));
    for(const id of ['location-tag','sala-sidebar','weather-badge','dpad','action-button','chat-quick','interaction','nv-brujula']){
      const element=$(id);
      if(element){overlays.set(element,null);observer.observe(element);}
    }
  }
  $('map-weather')?.addEventListener('click',()=>window.SchoolWeather.open());
  initControllerHints();readController();
  enableWorldControls(false);updateSoundButton();resize();installAgentTools();animationHandle=requestAnimationFrame(frame);
})();
