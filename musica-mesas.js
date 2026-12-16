// Música local de Recreo. El patio y los efectos conservan sus propios controles.
(function(root){
  'use strict';
  const themes={
    diez:{id:'bonus',volume:.18},ajedrez:{id:'pradera',volume:.15},
    basket:{id:'cancha',volume:.20}
  };
  const key=kind=>'insurgentes-musica-mesas-'+kind;
  const preferences=new Map();
  let player,kind='',button,active=null,playing=false,focused=true,offset=0;
  let loading=null,retry=false,noticeTimer;
  function episode(){
    if(root.SaltosAudio)return Promise.resolve(root.SaltosAudio);
    if(!loading)loading=root.SchoolAssets.load('saltos-audio.js')
      .then(()=>root.SaltosAudio).finally(()=>{loading=null;});
    return loading;
  }
  function enabled(){return player?.enabled&&preferences.get(kind);}
  function paint(){
    const on=!!enabled();
    const label=!player?.enabled?'El sonido general está apagado. Actívalo en el mapa.':
      on?'Silenciar música':'Activar música';
    button.setAttribute('aria-pressed',String(on));
    button.setAttribute('aria-label',label);
    button.title=label;
  }
  function toggle(){
    if(!player?.enabled){
      const hint=button.querySelector('span');
      hint.hidden=false;hint.textContent=button.title;
      clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>{hint.hidden=true;},3000);
      return;
    }
    const on=!preferences.get(kind);
    preferences.set(kind,on);
    try{localStorage.setItem(key(kind),on?'yes':'no');}catch{}
    sync();
  }
  function pause(){
    const song=active;active=null;retry=false;
    if(song?.media){
      offset=song.media.currentTime||0;
      song.media.pause();
    }
    if(song?.node){
      const {node,gain,started}=song,t=node.context.currentTime;
      offset+=Math.max(0,t-started);
      const intro=node.loopStart,end=node.buffer.duration;
      if(offset>=end)offset=intro+(offset-intro)%(end-intro);
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0,t,.005);
      node.stop(t+.025);
    }
    if(!playing)offset=0;
  }
  // Sin Web Audio, el reproductor nativo también reproduce la pista en bucle.
  function native(song,theme){
    if(!root.Audio||active!==song)return;
    const media=song.media=new root.Audio();
    media.loop=true;media.volume=theme.volume;
    media.src=root.SchoolAssets.url('assets/audio/saltos/'+theme.id+'.mp3');
    if(offset)media.currentTime=offset;
    media.play()?.catch(()=>{
      if(active===song){active=null;retry=true;}
    });
  }
  async function start(song,theme){
    const ctx=player.context;
    if(!ctx?.decodeAudioData||ctx.state==='closed')return native(song,theme);
    try{
      const bank=await episode();
      if(active!==song)return;
      const {buffer,intro}=await bank.musicTrack(theme.id,ctx);
      if(active!==song)return;
      if(!buffer)return native(song,theme);
      const node=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime;
      node.buffer=buffer;node.loop=true;node.loopStart=intro;
      gain.gain.value=0;gain.gain.setTargetAtTime(theme.volume,t,.04);
      node.connect(gain);gain.connect(ctx.destination);
      node.onended=()=>{node.disconnect();gain.disconnect();};
      node.start(t,offset);
      Object.assign(song,{node,gain,started:t});
    }catch{native(song,theme);}
  }
  function sync(){
    if(!button)return;
    paint();
    if(!playing||!enabled()||!focused||document.hidden)return pause();
    if(active)return;
    retry=false;active={};
    void start(active,themes[kind]);
  }
  function play(value){
    if(playing===value)return;
    playing=value;sync();
  }
  function hide(){
    playing=false;pause();clearTimeout(noticeTimer);
    button?.remove();button=null;kind='';
  }
  function show(game,exit){
    hide();kind=game;
    if(!preferences.has(kind)){
      let on=true;
      try{on=localStorage.getItem(key(kind))!=='no';}catch{}
      preferences.set(kind,on);
    }
    button=document.createElement('button');
    button.type='button';button.className='mesa-musica';
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor">'+
      '<path d="M8 5 21 2v15a3.6 3 0 1 1-2-2.7V8L10 10v9a3.6 3 0 1 1-2-2.7Z"/>'+
      '<path class="mute-line" d="m2 3 19 19" stroke="#163c36" stroke-width="5"/>'+
      '<path class="mute-line" d="m2 3 19 19" stroke="#ffbc97" stroke-width="2.4" stroke-linecap="round"/></svg>'+
      'Música<span hidden role="status"></span>';
    button.addEventListener('click',toggle);
    exit.before(button);paint();
  }
  function init(value){
    player=value;
    document.addEventListener('visibilitychange',sync);
    root.addEventListener('blur',()=>{focused=false;sync();});
    root.addEventListener('focus',()=>{focused=true;sync();});
    root.addEventListener('pagehide',hide);
    const unlock=()=>{if(retry)sync();};
    root.addEventListener('pointerdown',unlock);
    root.addEventListener('keydown',unlock);
  }
  root.MusicaMesas={init,show,play,hide,sync,episode};
})(window);
