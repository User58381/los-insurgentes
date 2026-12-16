(function(){
  'use strict';
  const Deck=window.SchoolMemoDeck;
  const $=id=>document.getElementById('memo-'+id);
  const dialog=$('dialog'),grid=$('grid'),tip=$('tip'),status=$('feedback');
  const voice=$('speak'),repeat=$('repeat'),end=$('end');
  const music=document.createElement('button');
  music.type='button';music.id='memo-music';
  music.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" width="22" height="22" fill="currentColor"><path d="M8 5v10.4a4.4 4.4 0 0 0-2-.4c-2.3 0-4 1.4-4 3.2s1.7 3.2 4 3.2 4-1.4 4-3.2V9l10-2.2v6.5a5 5 0 0 0-2-.4c-2.3 0-4 1.4-4 3.2s1.7 3.2 4 3.2 4-1.4 4-3.2V2z"/></svg>';
  voice.before(music);
  const synth=window.speechSynthesis, supported=!!synth&&typeof SpeechSynthesisUtterance==='function';
  let current=null,options=null,voiceOn=false,lastText='',utterance=null,timer=0;
  let input=0,next=0,voiceFailed=false,musicOn=true,previewTrack=null,readingTimer=0;
  // The school uses its shared player. An offline practice page can supply
  // its own embedded track instead, without starting another player in-game.
  function syncPreview(){
    if(!previewTrack)return;
    if(!musicOn||document.hidden)previewTrack.pause();
    else if(previewTrack.paused)previewTrack.play().catch(()=>{});
  }
  function updateMusic(){
    music.setAttribute('aria-pressed',String(musicOn));
    music.title=musicOn?'Silenciar música':'Activar música';
    music.setAttribute('aria-label',music.title);
    syncPreview();
  }
  music.addEventListener('click',()=>{
    if(!current||music.hidden)return;
    musicOn=!musicOn;
    updateMusic();
    options.onMusicChange?.(musicOn);
  });
  function reading(active){
    clearTimeout(readingTimer);
    if(previewTrack)previewTrack.volume=active ? .09 : .32;
    options?.onReading?.(active);
    // Some mobile voices never send their final event.
    if(active)readingTimer=setTimeout(()=>reading(false),18000);
  }
  // Una descarga bajo demanda. Los cortes se hacen en las pausas entre palabras.
  // 0 es la bienvenida, 1–16 las ilustraciones, 17–24 las reacciones.
  const cuts=[
    [0,3.28],[3.68,4.95],[5.323,6.387],[6.79,7.61],[8.01,9.17],
    [9.56,10.4],[10.74,12.0],[12.333,13.267],[13.59,14.55],[14.912,15.878],
    [16.2,17.21],[17.556,18.384],[18.78,19.56],[19.929,20.651],[20.991,21.909],
    [22.235,23.265],[23.563,24.457],[24.74,26.07],[26.16,27.55],[27.696,28.984],
    [29.16,30.37],[30.63,31.56],[31.654,32.886],[33.06,34.34],[34.56,38.0]
  ];
  const praise=['¡Muy bien!','¡Son iguales!','¡Otra pareja!','¡Lo tienes!'];
  const cheer=['¡Casi!','¡Sigue buscando!','¡Intenta otra vez!'];
  const won='¡Encontraste las seis parejas! ¡Misión cumplida!';
  const asset=path=>window.SchoolAssets?.url(path)||path;
  const context=()=>options?.voiceContext?.();
  const mp3=!!window.Audio&&!!document.createElement('audio').canPlayType?.('audio/mpeg');
  const nativeAvailable=()=>mp3&&typeof window.SchoolAssets?.load==='function';
  const canSpeak=()=>supported||!!context()?.decodeAudioData||nativeAvailable();
  let retryRecording=false, voiceBuffer, voiceJob, lastClips=[],mediaPlayer=null,mediaLoading=null;
  function recorded(ctx){
    if(!voiceBuffer){
      const config=typeof AbortSignal!=='undefined'&&AbortSignal.timeout?{signal:AbortSignal.timeout(6000)}:{};
      voiceBuffer=fetch(asset('assets/audio/voz-memorama.mp3'),config)
        .then(r=>{if(!r.ok)throw Error('Voz sin conexión');return r.arrayBuffer();})
        .then(bytes=>ctx.decodeAudioData(bytes))
        .catch(()=>{retryRecording=true;return null;});
    }
    return voiceBuffer;
  }
  function silence(job){
    mediaPlayer?.stop();
    for(const node of job.nodes){
      node.onended=null;
      try{node.stop();node.disconnect?.();}catch{}
    }
    job.nodes.length=0;
  }
  function finish(job){
    if(job!==voiceJob)return;
    voiceJob=null;utterance=null;
    reading(false);
  }
  function stop(){
    const job=voiceJob;
    if(!job)return;
    const talking=!!utterance;
    finish(job);silence(job);
    if(talking)synth.cancel();
  }
  function failed(job){
    if(job!==voiceJob)return;
    finish(job);voiceFailed=true;voiceOn=false;updateVoice();
  }
  function fallback(job){
    if(voiceJob!==job)return;
    if(!supported)return failed(job);
    try{
      const u=new SpeechSynthesisUtterance(job.text);
      const voices=synth.getVoices().filter(v=>/^es(?:[-_]|$)/i.test(v.lang));
      const rank=v=>(/^es[-_]mx$/i.test(v.lang)?8:0)+(/Dalia|Sabina|Paulina|Mónica|Francisca|Elvira|Luciana|Helena/i.test(v.name)?4:0)+(v.localService?1:0);
      const best=voices.sort((a,b)=>rank(b)-rank(a))[0];
      u.lang=best?.lang||'es-MX';
      if(best)u.voice=best;
      u.rate=.90;u.pitch=1.10;
      u.onend=()=>finish(job);
      u.onerror=e=>['canceled','interrupted'].includes(e.error)?finish(job):failed(job);
      utterance=u;synth.speak(u);
    }catch{failed(job);}
  }
  async function nativeVoice(job,clips){
    try{
      if(!window.VozNavidad){
        mediaLoading??=window.SchoolAssets.load('navidad-voz.js').finally(()=>{mediaLoading=null;});
        await mediaLoading;
      }
      if(voiceJob!==job)return;
      mediaPlayer??=window.VozNavidad.createMedia();
      for(const clip of clips){
        if(voiceJob!==job||document.hidden)return;
        const [a,b]=cuts[clip];
        if(!await mediaPlayer.slice(asset('assets/audio/voz-memorama.mp3'),a,b))return fallback(job);
      }
      finish(job);
    }catch{fallback(job);}
  }
  async function playVoice(ctx,job,clips,delay){
    try{
      if(ctx.state==='suspended')await ctx.resume();
      const buffer=await recorded(ctx);
      if(job!==voiceJob)return;
      if(!buffer||ctx.state!=='running')return fallback(job);
      let when=ctx.currentTime+delay;
      for(const [i,clip] of clips.entries()){
        const [start,endAt]=cuts[clip];
        const node=ctx.createBufferSource();
        node.buffer=buffer;node.connect(ctx.destination);job.nodes.push(node);
        node.onended=()=>{
          node.disconnect?.();
          if(i===clips.length-1)finish(job);
        };
        node.start(when,start,endAt-start);
        when+=endAt-start+.035;
      }
    }catch{
      if(voiceJob===job){silence(job);fallback(job);}
    }
  }
  function speak(text,clips=lastClips,delay=0){
    lastText=text;lastClips=clips;
    stop();
    if(!voiceOn||document.hidden)return;
    const job=voiceJob={nodes:[],text};
    reading(true);
    const ctx=context();
    if(ctx?.decodeAudioData&&ctx.state!=='closed'&&clips.length)void playVoice(ctx,job,clips,delay);
    else if(clips.length&&nativeAvailable())void nativeVoice(job,clips);
    else fallback(job);
  }
  function updateVoice(){
    voice.setAttribute('aria-pressed',String(voiceOn));
    voice.setAttribute('aria-label',voiceOn?'Silenciar voz':'Activar voz en español');
    voice.disabled=!canSpeak();
    repeat.disabled=!canSpeak();
    voice.querySelector('b').textContent=voiceOn?'Voz':'Sin voz';
    if(!canSpeak()||voiceFailed)status.textContent='Voz no disponible. Lee el texto de las tarjetas.';
  }
  function showCard(button,item,n){
    const open=item.matched||current.first===n||current.second===n;
    button.classList.toggle('up',open);
    button.classList.toggle('found',item.matched);
    button.classList.toggle('miss',open&&!item.matched&&current.second>=0);
    button.setAttribute('aria-pressed',String(open));
    button.setAttribute('aria-label',open?(item.matched?'Pareja encontrada. ':'')+item.speech:'Tarjeta '+(n+1)+', oculta');
    if(!open){
      button.replaceChildren();
      const index=document.createElement('span');
      index.textContent=n+1; index.className='memo-number';button.append(index);
      return;
    }
    if(!button.querySelector('.memo-word')){
      button.replaceChildren();
      if(item.icon!==null){
        const img=document.createElement('span');
        img.className='memo-art';
        img.style.backgroundPosition=(item.icon%4)*100/3+'% '+Math.floor(item.icon/4)*100/3+'%';
        button.append(img);
      }
      const label=document.createElement('span');
      label.textContent=item.label;
      label.className='memo-word';
      button.append(label);
    }
  }
  function refresh(){
    const s=current;
    for(let n=0;n<s.cards.length;n++)showCard(grid.children[n],s.cards[n],n);
    $('found').textContent=s.found+' / 6 parejas';
    $('turns').textContent=s.turns+(s.turns===1?' intento':' intentos');
    dialog.style.setProperty('--memo-pct',(s.found*100/6)+'%');
  }
  function flip(n){
    if(!current)return;
    const s=current, target=s.cards[n];
    if(target.matched||s.first===n){
      if(target.matched)status.textContent=target.note;
      speak(target.speech,[target.icon+1]);
      return;
    }
    const event=Deck.flip(s,n);
    if(!event)return;
    refresh();
    const message=event.item.speech;
    if(event.type==='first'){
      status.textContent=message;
      speak(message,[event.item.icon+1]);
      return;
    }
    const found=event.type!=='miss';
    options.sound(s.done?'victory':found?'start':'try');
    if(found){
      const i=(s.found-1)%praise.length;
      status.textContent=praise[i]+' '+target.note;
      if(s.done)speak(message+'. '+won,[target.icon+1,24],.08);
      else speak(message+'. '+praise[i],[target.icon+1,17+i],.08);
      options.onPair(s.found-1,s.turns);
    }else{
      const i=(s.turns-s.found-1)%cheer.length;
      status.textContent='No forman pareja. '+cheer[i];
      speak(message+'. '+cheer[i],[target.icon+1,21+i],.12);
    }
    if(s.done){
      // Fewer turns produce a higher best. Awards are separate from the record.
      options.onWin(Math.max(1,106-s.turns));
      tip.textContent=s.turns===6?'¡Ronda perfecta!':'¡Misión cumplida!';
      status.textContent=target.note;
      end.hidden=false;
      $('again').hidden=!!window.SchoolPartidas?.inTeam();
      $('back').textContent=$('again').hidden?'Ver marcador':'Volver al patio';
      dialog.classList.add('finished');
      ($('again').hidden?$('back'):$('again')).focus({preventScroll:true});
    }else if(found){
      Deck.settle(s);
    }else{
      // Keep the labels visible, but never block the game on a voice callback.
      timer=setTimeout(()=>{
        if(s!==current)return;
        Deck.settle(s);refresh();status.textContent='Intenta con otras dos tarjetas.';
      },options.group==='6B'?1800:1450);
    }
  }
  function start(){
    clearTimeout(timer);stop();
    const s=current=Deck.create(options.id,options.group);
    grid.replaceChildren();
    $('title').textContent=s.info.name;
    $('host').textContent=options.host+'  ·  '+(s.group==='6B'?'6.º B':'3.º A');
    dialog.dataset.host=s.info.host;
    dialog.classList.remove('finished');
    end.hidden=true;input=0;next=0;
    tip.textContent=s.info.instruction;
    status.textContent=options.best?'Tu mejor ronda fue de '+(106-options.best)+' intentos.':'Elige dos tarjetas.';
    updateVoice();
    for(let i=0;i<s.cards.length;i++){
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='memo-card';
      btn.addEventListener('click',()=>flip(i));
      grid.append(btn);
    }
    refresh();
    if(!dialog.open)dialog.showModal();
    const canvas=$('portrait'),ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,144,144);
    options.drawHost(ctx);
    grid.firstChild.focus({preventScroll:true});
    speak(s.info.instruction,[0]);
  }
  function open(o){
    if(dialog.open)return;
    options=o;
    if(voiceFailed||retryRecording){voiceBuffer=null;retryRecording=false;}
    voiceFailed=false;
    voiceOn=canSpeak()&&o.speaking!==false;
    musicOn=o.speaking!==false;
    if(o.track&&window.Audio){
      previewTrack=new Audio(o.track);
      previewTrack.loop=true;previewTrack.volume=.32;
    }
    music.hidden=!musicOn||!(previewTrack||o.onMusicChange);
    updateMusic();
    const artwork=asset('assets/memo-parejas.webp');
    dialog.style.setProperty('--memo-sheet','url("'+artwork+'")');
    start();
  }
  function close(){
    if(!current)return;
    const report={won:current.done,found:current.found,turns:current.turns};
    stop();clearTimeout(timer);dialog.close();
    mediaPlayer?.destroy();mediaPlayer=null;
    if(previewTrack){
      previewTrack.pause();previewTrack.removeAttribute('src');previewTrack.load();previewTrack=null;
    }
    const callback=options.onClose;
    grid.replaceChildren();lastText='';lastClips=[];current=options=null;
    callback(report);
  }
  voice.addEventListener('click',()=>{
    voiceOn=!voiceOn;voiceFailed=false;
    updateVoice();
    if(voiceOn)speak(lastText);else stop();
  });
  repeat.addEventListener('click',()=>{
    voiceOn=true;voiceFailed=false;updateVoice();speak(lastText);
  });
  $('again').addEventListener('click',start);
  $('close').addEventListener('click',close);
  $('back').addEventListener('click',close);
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();syncPreview();});
  window.addEventListener('pagehide',()=>{stop();previewTrack?.pause();});
  function move(x,y){
    const cards=Array.from(grid.children),i=cards.indexOf(document.activeElement);
    const list=[music,voice,$('close'),...(end.hidden?cards:[$('again'),$('back')]),repeat].filter(b=>!b.hidden&&!b.disabled);
    const index=list.indexOf(document.activeElement);
    let target;
    if(i>=0){
      const columns=getComputedStyle(grid).gridTemplateColumns.split(' ').length;
      const j=i+x+y*columns;
      target=cards[j]||(j<0?voice:repeat);
    }else target=list[(index+(x||y)+list.length)%list.length];
    if(target?.disabled)target=$('close');
    target?.focus({preventScroll:true});
  }
  function key(e){
    const key=e.key.toLowerCase();
    if(['escape','b','backspace'].includes(key)){if(!e.repeat)close();return true;}
    if(['enter',' ','a'].includes(key)){if(!e.repeat&&dialog.contains(document.activeElement))document.activeElement.click();return true;}
    if(key==='r'){if(!e.repeat)repeat.click();return true;}
    if(key==='m'&&!music.hidden){if(!e.repeat)music.click();return true;}
    const dir={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[key];
    if(dir){move(...dir);return true;}
    return false;
  }
  function pad(x,y,confirm,back,timestamp){
    if(back)return close();
    const d=Math.abs(x)>.5?Math.sign(x):Math.abs(y)>.5?Math.sign(y)*2:0;
    if(d&&(d!==input||timestamp>=next)){
      move(Math.abs(d)===1?d:0,Math.abs(d)===2?d/2:0);
      next=timestamp+(d!==input?350:160);
    }
    input=d;
    if(confirm&&dialog.contains(document.activeElement))document.activeElement.click();
  }
  window.SchoolMemory={open,close,key,pad,isOpen:()=>!!current,
    musicMuted:()=>!!current&&!musicOn,
    snapshot:()=>current&&({id:current.id,found:current.found,turns:current.turns,won:current.done})};
})();
