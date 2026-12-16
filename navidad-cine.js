/* Reproductor a petición. El vídeo contiene la banda sonora y el escenario.
   El avatar se compone por fotograma en el dispositivo del jugador. */
(function(){
  'use strict';
  const duration=90;
  const captions=[
    [1.04,2.91,"N","Habían comenzado las vacaciones"],
    [2.91,5.16,"N","de Navidad en la escuela Los Insurgentes…"],
    [5.16,8.03,"N","y todos parecían estar listos para descansar."],
    [10.18,11.17,"A","¡Ay, caray!"],
    [11.17,13.17,"A","¡Se me olvidó apagar las luces del pino!"],
    [13.56,16.26,"E","Ángel… ya las apagué hace rato."],
    [16.61,19.18,"A","Entonces… ¿quién lo encendió?"],
    [25.62,29.01,"A","¡Eso definitivamente no venía\nen las instrucciones!"],
    [29.46,31.74,"N","Las doce estrellas del conocimiento"],
    [31.74,34.3,"N","se habían dispersado por toda la escuela…"],
    [34.3,36.35,"N","y con ellas había desaparecido"],
    [36.35,38.15,"N","la magia de la Navidad."],
    [42.78,44.19,"E","¡Espera, Ángel!"],
    [44.19,46.27,"E","Creo que ya entendí lo que está pasando."],
    [46.35,49.12,"A","¡Las estrellas están reaccionando\na lo que aprendimos!"],
    [49.23,50.84,"E","Cada cosa que aprendemos"],
    [50.84,52.39,"E","nos ayuda a descubrir algo nuevo…"],
    [52.39,54.6,"E","incluso cuando estamos de vacaciones."],
    [54.92,57.43,"A","¡Y si recordamos lo que aprendimos jugando,"],
    [57.43,59.51,"A","podremos recuperar todas las estrellas!"],
    [59.73,63.01,"N","Porque aprender también puede ser\nuna gran aventura."],
    [63.05,65.48,"E","Hay doce estrellas escondidas."],
    [65.48,68.26,"E","Cada una tiene preparado\nun desafío diferente."],
    [68.55,70.38,"A","Puedes comenzar por donde quieras,"],
    [70.38,73.26,"A","jugar a tu ritmo y regresar\ncuando tengas ganas."],
    [73.5,76.45,"A","Y dicen que quien consiga reunirlas todas…"],
    [76.45,79.07,"A","descubrirá algo verdaderamente legendario."],
    [79.11,80.83,"E","¿Ya le contaste lo del oro?"],
    [80.87,83.22,"A","¡Emilio! ¡Era una sorpresa!"],
    [83.26,84.43,"A","Entonces…"],
    [84.43,86.97,"A","¿nos ayudas a recuperar las doce estrellas?"]
  ];
  const format=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
  function bestQuality(){
    const network=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    const mbps=network?.downlink||12;
    if(network?.saveData||/2g|3g/.test(network?.effectiveType||'')||mbps<2.7)return '480';
    if(mbps<6.5||Math.max(innerWidth,innerHeight)<1160)return '720';
    return '1080';
  }
  function mount(root,{grade,pose,asset,prefs,save,sound,cabinet,automatic=false,finish}){
    let live=true,cc=prefs.cc,muted=!sound||!prefs.volume,volume=prefs.volume;
    let selected=prefs.quality,quality,playing=true,waitTarget=null,errors=new Set();
    let lastCaption='',timer=0,frame=0,raf=0,painted=false,full=false,notice=0;
    let audio=null,gain=null,source=null,lastT=-1;
    const actors=window.EstrellaActor;
    let soundBlocked=false,requestNumber=0;
    let watchdog=0,secondTry=false,retryAt=null;
    root.classList.toggle('nv-premiere',automatic);
    const names={A:'Ángel',E:'Emilio',N:'Narración'};
    root.innerHTML=`
      <div class="nv-film">
        <video preload="none" playsinline webkit-playsinline disablepictureinpicture
          x-webkit-airplay="deny" disableremoteplayback poster="${asset('portada.webp')}"
          aria-label="El misterio de las 12 estrellas. Película de ${duration} segundos."></video>
        <canvas width="960" height="540" aria-hidden="true"></canvas>
        <div class="nv-subtitles" hidden><span></span></div>
      </div>
      <span class="nv-buffer" role="status">Preparando la historia…</span>
      <button type="button" data-nv="start-audio" hidden>♫ Escuchar desde el inicio</button>
      <div class="nv-topbar">
        <button type="button" data-nv="home">‹ Menú</button>
        <button type="button" data-nv="skip">Saltar historia ▸▸</button>
      </div>
      <div class="nv-transport">
        <input type="range" class="nv-position" aria-label="Posición de la película" min="0" max="${duration}" step="0.05" value="0">
        <div class="nv-bar">
          <button type="button" data-nv="toggle" title="Pausar" aria-label="Pausar">Ⅱ</button>
          <button type="button" data-nv="replay" title="Reproducir desde el inicio" aria-label="Reproducir desde el inicio">↺</button>
          <span class="nv-clock">0:00 / ${format(duration)}</span>
          <button type="button" data-nv="mute" aria-label="Silenciar" title="Silenciar">♫</button>
          <input type="range" class="nv-volume" aria-label="Volumen" min="0" max="1" step=".05">
          <button type="button" data-nv="cc" title="Subtítulos en español" aria-label="Subtítulos en español" aria-pressed="${cc}">CC</button>
          <select class="nv-quality" title="Calidad del video" aria-label="Calidad del video">
            <option value="auto">Auto</option><option value="480">480p</option>
            <option value="720">720p</option><option value="1080">1080p</option>
          </select>
          <button type="button" data-nv="full" aria-label="Pantalla completa" title="Pantalla completa">⛶</button>
        </div>
      </div>`;
    const $=s=>root.querySelector(s),btn=a=>$('[data-nv="'+a+'"]');
    const video=$('video'),canvas=$('canvas'),ctx=canvas.getContext('2d');
    const position=$('.nv-position'),clock=$('.nv-clock'),vol=$('.nv-volume'),qual=$('.nv-quality');
    const sub=$('.nv-subtitles'),buffer=$('.nv-buffer');
    const audioPrompt=btn('start-audio');
    const listeners=[];
    function on(target,event,fn){target.addEventListener(event,fn);listeners.push(()=>target.removeEventListener(event,fn));}
    function status(text='',brief=false){
      clearTimeout(notice);buffer.hidden=!text;buffer.textContent=text;
      if(brief)notice=setTimeout(()=>status(),2300);
    }
    function reveal(){
      if(!live)return;
      root.classList.add('nv-visible');clearTimeout(timer);
      if(!watchdog&&!video.paused&&!video.ended)timer=setTimeout(()=>{
        if(!watchdog&&!video.paused&&!video.ended)root.classList.remove('nv-visible');
      },2600);
    }
    function label(b,text){b.title=text;b.setAttribute('aria-label',text);}
    function controls(){
      const b=btn('toggle');
      label(b,video.paused?'Reanudar':'Pausar');b.textContent=video.paused?'▶':'Ⅱ';reveal();
    }
    function paint(t){
      if(!live||!Number.isFinite(t))return;
      if(painted)ctx.clearRect(0,0,960,540);
      painted=actors.draw(ctx,pose,t,grade);
      const cue=cc&&captions.find(([a,b])=>a<=t&&t<b);
      const caption=cue?cue[3]:'';
      if(caption!==lastCaption){
        lastCaption=caption;sub.hidden=!caption;
        if(caption){
          sub.firstElementChild.textContent=caption;
          sub.dataset.who=cue[2];sub.setAttribute('aria-label',names[cue[2]]+'. '+caption);
        }
      }
      if(position!==document.activeElement||!position.matches(':active'))position.value=String(t);
      const stamp=format(t)+' / '+format(duration);
      if(clock.textContent!==stamp)clock.textContent=stamp;
      lastT=t;
    }
    function byVideo(now,data){
      if(!live)return;
      paint(data.mediaTime);
      frame=video.requestVideoFrameCallback(byVideo);
    }
    function byAnimation(){
      if(!live||video.paused||video.ended){raf=0;return;}
      if(Math.abs(video.currentTime-lastT)>.015)paint(video.currentTime);
      raf=requestAnimationFrame(byAnimation);
    }
    function fallback(){
      if(!video.requestVideoFrameCallback&&!raf)raf=requestAnimationFrame(byAnimation);
    }
    function adjustVolume(interactive){
      const v=muted?0:volume;
      video.muted=muted;
      if(!gain)try{video.volume=v;}catch{}
      // iOS fixes the video element at system volume. A same-origin gain node
      // provides the independent slider while preserving the device setting.
      if(interactive&&!gain&&Math.abs(video.volume-v)>.02&&v>0){
        const AC=window.AudioContext||window.webkitAudioContext;
        if(AC){
          try{
            audio=new AC();gain=audio.createGain();source=audio.createMediaElementSource(video);
            source.connect(gain);gain.connect(audio.destination);audio.resume().catch(()=>{});
            video.volume=1;
          }catch{gain=null;}
        }
      }
      if(gain)gain.gain.value=v;
      vol.value=String(v);btn('mute').textContent=muted?'×♫':'♫';
      label(btn('mute'),muted?'Activar sonido':'Silenciar');
    }
    function unwatch(){
      clearTimeout(watchdog);watchdog=0;
    }
    function smaller(){
      return ['720','480'].find(q=>+q<+quality&&!errors.has(q));
    }
    // Algunas conexiones se quedan abiertas sin entregar datos ni emitir error.
    // Solo vigilamos una espera real. Si llegan datos, respetamos la descarga.
    function watch(){
      unwatch();
      if(!live||!playing||video.ended||video.error||document.hidden)return;
      const from=video.currentTime;
      watchdog=setTimeout(()=>{
        watchdog=0;
        if(!live||!playing||video.paused||video.ended||video.error||document.hidden)return;
        if(video.currentTime>from+.05||(!video.seeking&&video.readyState>=3))return;
        const at=waitTarget??video.currentTime;
        const next=smaller();
        if(next){errors.add(quality);load(next,at,true);return;}
        if(!secondTry){secondTry=true;load(quality,at,true,true);return;}
        retryAt=at;pause();audioPrompt.hidden=true;
        status('Se interrumpió la conexión. Pulsa ▶ para reintentar o salta al mapa.');
      },10000);
      reveal();
    }
    function play(allowMuted=true){
      if(!live)return;
      if(retryAt!==null){errors.clear();secondTry=false;load(quality,retryAt,true,true);return;}
      const attempt=++requestNumber;
      playing=true;
      if(audio?.state==='suspended')audio.resume().catch(()=>{});
      const promise=video.play();
      if(video.readyState<3)watch();
      promise?.catch(e=>{
        if(!live||attempt!==requestNumber||!playing||e.name==='AbortError'||!video.paused||video.error)return;
        // Some browsers grant inline autoplay only while muted. Keep the
        // story moving with captions; a real tap can replay the opening bell.
        if(e.name==='NotAllowedError'&&allowMuted&&!muted){
          soundBlocked=true;muted=true;adjustVolume(false);
          cc=true;btn('cc').setAttribute('aria-pressed','true');
          audioPrompt.textContent='♫ Escuchar desde el inicio';
          audioPrompt.hidden=false;
          status();play(false);return;
        }
        playing=false;unwatch();status();controls();
        audioPrompt.textContent=soundBlocked?'▶ Ver historia con sonido':'▶ Reproducir historia';
        audioPrompt.hidden=false;audioPrompt.focus({preventScroll:true});
      });
    }
    function pause(){
      ++requestNumber;playing=false;unwatch();video.pause();controls();
    }
    function load(target,at,autoplay,reconnect=false){
      if(!live)return;
      unwatch();retryAt=null;
      quality=target;waitTarget=Math.max(0,Math.min(duration-.08,at||0));
      playing=autoplay;qual.value=selected;
      qual.options[0].text=innerWidth<=610?'Auto':'Auto · '+quality+'p';qual.title='Calidad · '+quality+'p';
      status((reconnect?'Reconectando en ':'Cargando ')+quality+'p…');
      const url=asset('completa-'+quality+'.mp4');
      video.src=reconnect?url+(url.includes('?')?'&':'?')+'reintento=1':url;video.load();
      if(playing)play();
    }
    function seek(time){
      if(!Number.isFinite(time))return;
      time=Math.min(duration-.04,Math.max(0,time));
      if(retryAt!==null)retryAt=time;
      if(video.readyState<1){waitTarget=time;return;}
      video.currentTime=time;paint(time);reveal();
    }
    function onFull(){
      full=(document.fullscreenElement||document.webkitFullscreenElement)===root;
      const large=full||root.classList.contains('nv-wide');
      label(btn('full'),large?'Salir de pantalla completa':'Pantalla completa');
      btn('full').textContent=large?'↙':'⛶';reveal();
    }
    function exit(){
      if(full){
        const leave=document.exitFullscreen||document.webkitExitFullscreen;
        if(leave)Promise.resolve(leave.call(document)).catch(()=>{});
        full=false;return true;
      }
      if(root.classList.contains('nv-wide')){root.classList.remove('nv-wide');onFull();return true;}
      return false;
    }
    function fullscreen(){
      if(exit())return;
      const css=()=>{if(live){root.classList.add('nv-wide');onFull();}};
      const enter=root.requestFullscreen||root.webkitRequestFullscreen;
      // The cabinet's parent clock must stay visible over its game iframe.
      if(!enter||cabinet){css();return;}
      try{Promise.resolve(enter.call(root)).catch(css);}catch{css();}
    }
    function click(a){
      if(!live)return;
      reveal();
      switch(a){
        case 'start-audio':
          audioPrompt.hidden=true;
          if(soundBlocked){
            soundBlocked=false;muted=false;adjustVolume(true);seek(0);
          }
          btn('toggle').focus({preventScroll:true});play();break;
        case 'toggle':
          if(video.paused&&!audioPrompt.hidden){click('start-audio');break;}
          if(video.error){errors.clear();load(quality,video.currentTime||waitTarget,true);}
          else if(video.paused)play();else pause();break;
        case 'replay':seek(0);play();break;
        case 'skip':finish(false);break;
        case 'cc':cc=!cc;save({cc});btn('cc').setAttribute('aria-pressed',String(cc));paint(video.currentTime);break;
        case 'full':fullscreen();break;
        case 'mute':
          muted=!muted;
          if(!muted&&!volume){volume=.8;save({volume});}
          soundBlocked=false;audioPrompt.hidden=true;adjustVolume(true);break;
      }
    }
    function key(e){
      reveal();
      if(e.target?.matches?.('input,select'))return false;
      const k=e.key.toLowerCase();
      if(k===' '||k==='k'){if(!e.repeat)click('toggle');return true;}
      if(k==='arrowright'||k==='arrowleft'){seek(video.currentTime+(k==='arrowright'?5:-5));return true;}
      if(k==='c'||k==='m'||k==='f'){if(!e.repeat)click(({c:'cc',m:'mute',f:'full'})[k]);return true;}
      return false;
    }
    on(video,'loadedmetadata',()=>{
      if(waitTarget!==null){const resume=waitTarget;waitTarget=null;if(resume>.01)video.currentTime=resume;}
    });
    on(video,'play',()=>{playing=true;controls();fallback();});
    on(video,'playing',()=>{unwatch();if(!soundBlocked)audioPrompt.hidden=true;status();controls();fallback();});
    on(video,'pause',()=>{if(live){controls();paint(video.currentTime);}});
    on(video,'loadeddata',()=>{if(video.paused&&audioPrompt.hidden&&retryAt===null)status('Pulsa ▶ para comenzar.',true);paint(video.currentTime);});
    on(video,'seeked',()=>{paint(video.currentTime);if(video.paused)status();fallback();});
    on(video,'waiting',()=>{if(!video.paused){status('Cargando…');watch();}});
    on(video,'progress',()=>{if(watchdog)watch();});
    on(video,'ended',()=>{if(live)finish(true);});
    on(video,'error',()=>{
      if(!live)return;
      unwatch();errors.add(quality);
      const next=smaller();
      if(next){load(next,waitTarget??video.currentTime,playing);return;}
      audioPrompt.hidden=true;status('No se pudo cargar. Pulsa ▶ para reintentar o salta al mapa.');reveal();
    });
    on(position,'input',()=>seek(+position.value));
    on(vol,'input',()=>{volume=+vol.value;muted=volume===0;soundBlocked=false;audioPrompt.hidden=true;adjustVolume(true);reveal();});
    on(vol,'change',()=>save({volume}));
    on(qual,'change',()=>{
      errors.clear();secondTry=false;selected=qual.value;save({quality:selected});
      const next=selected==='auto'?bestQuality():selected;
      if(next!==quality||video.error||retryAt!==null)load(next,retryAt??waitTarget??video.currentTime,retryAt!==null||!video.paused);
      reveal();
    });
    on(root,'pointermove',reveal);on(root,'focusin',reveal);on(root,'pointerdown',reveal);
    on($('.nv-film'),'click',()=>click('toggle'));
    on(document,'fullscreenchange',onFull);on(document,'webkitfullscreenchange',onFull);
    btn('toggle').focus({preventScroll:true});
    if(video.requestVideoFrameCallback)frame=video.requestVideoFrameCallback(byVideo);
    adjustVolume(false);controls();
    load(selected==='auto'?bestQuality():selected,0,true);
    return {click,key,pause,exit,reveal,destroy(){
      live=false;unwatch();clearTimeout(timer);clearTimeout(notice);
      for(const undo of listeners)undo();
      exit();if(frame)video.cancelVideoFrameCallback?.(frame);if(raf)cancelAnimationFrame(raf);
      video.pause();video.removeAttribute('src');video.load();
      if(audio){source?.disconnect();gain?.disconnect();audio.close().catch(()=>{});}
    }};
  }
  window.CineNavidad={mount};
})();
