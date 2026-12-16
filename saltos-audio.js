// Música por zonas y banco de efectos del episodio aportado por el maestro.
// Un solo AudioContext, compartido con el patio y los demás juegos.
(function(root){
  'use strict';
  // La mesa y la maquinita pueden abrir este módulo en cualquier orden.
  if(root.SaltosAudio)return;
  const clips={"jump":[0.05,0.30788],"double":[0.40787,0.43088],"coin":[0.88875,0.39716],"bump":[1.33591,0.05962],"stomp":[1.44553,0.32375],"kick":[1.81928,0.1075],"warp":[1.97678,0.65934],"checkpoint":[2.68613,0.80044],"mushroom":[3.53656,0.82128],"star":[4.40784,0.96003],"wing":[5.41788,0.42144],"magnet":[5.88931,0.54325],"yoshi":[6.48256,0.51994],"life":[7.0525,0.4715],"flower":[7.574,0.81491],"head":[8.43891,0.10544],"shoot":[8.59434,0.0835],"crash":[8.72784,0.35966],"start":[9.1375,0.74069],"eat":[9.92819,0.27028],"break":[10.24847,0.35391],"shield":[10.65237,0.43897],"hit":[11.14134,0.44266],"item":[11.634,0.49159],"wrong":[12.17559,0.28266],"timeout":[12.50825,0.39659],"pick":[12.95484,0.10572],"question":[13.11056,0.4895],"over":[13.65006,0.85222],"bridge":[14.55228,0.58856],"prize":[15.19084,0.87841],"pause":[16.11925,0.54312],"resume":[16.71238,0.54303],"combo":[17.30541,0.10597]};
  const intros={pradera:3.96,jefe:4.045,bonus:2.977};
  const themes=['','pradera','subsuelo','cielo','castillo'];
  const cache=new Map(),pending=new Map(),retry=new Map(),playing=new Set(),recent=new Map();
  let song=null,theme='',offset=0,background=null,gen=0,player=null;
  let spoken=null,voiceEnabled=true,voiceAt=0,spokenCount=0;
  try{voiceEnabled=localStorage.getItem('sal-voz')!=='no';}catch{}
  const context=()=>player?.enabled&&!player.paused&&player.context?.state==='running'?player.context:null;
  const audioUrl=id=>root.SchoolAssets.url('assets/audio/saltos/'+id+'.mp3');
  function load(id,ctx=context()){
    if(!ctx||!id||pending.has(id)||cache.has(id)||(retry.get(id)||0)>Date.now())return;
    const req=fetch(audioUrl(id)).then(r=>{
      if(!r.ok)throw Error('audio');
      return r.arrayBuffer();
    }).then(buf=>ctx.decodeAudioData(buf)).then(buf=>{
      if(!buf.duration)throw Error('audio');
      // Keep only the current zone, the last few tracks and the short SFX bank.
      if(id!=='efectos'&&cache.size>=5){
        for(const key of cache.keys())if(key!=='efectos'&&key!==theme&&key!==id){cache.delete(key);break;}
      }
      cache.set(id,buf);
    }).catch(()=>{retry.set(id,Date.now()+20000);}).finally(()=>pending.delete(id));
    pending.set(id,req);
  }
  // Acceso al banco del episodio SMBX sin iniciar la música ni cambiar el estado de Saltos.
  async function effectsBank(ctx){
    if(ctx?.decodeAudioData&&ctx.state!=='closed'){
      load('efectos',ctx);
      if(!cache.has('efectos'))await pending.get('efectos');
    }
    return {buffer:cache.get('efectos'),clips,url:audioUrl('efectos')};
  }
  // La mesa comparte la caché y los puntos de bucle sin entrar en la maquinita.
  async function musicTrack(id,ctx){
    load(id,ctx);
    if(!cache.has(id))await pending.get(id);
    return {buffer:cache.get(id),intro:intros[id]||0};
  }
  function zone(s){
    if(s.player.star>0)return 'estrella';
    if(s.level===4&&!s.bridgeDown&&s.bridgeEnd&&s.player.x>=s.bridgeEnd-420)return 'jefe';
    if(s.level===1&&s.segment.left===5040||s.level===2&&s.segment.left===5160)return 'bonus';
    return themes[s.segment.theme]||'pradera';
  }
  function warm(m,s){
    player=m;
    if(context()){load('efectos');load(zone(s));}
  }
  function silence(track){
    if(!track)return;
    const ctx=track.node.context,t=ctx.currentTime;
    track.gain.gain.cancelScheduledValues(t);
    track.gain.gain.setTargetAtTime(0,t,.009);
    try{track.node.stop(t+.045);}catch{}
  }
  function musicOff(remember){
    if(song){
      if(remember){
        offset+=Math.max(0,song.node.context.currentTime-song.started);
        const intro=intros[theme]||0, end=song.node.buffer.duration;
        if(offset>=end)offset=intro+(offset-intro)%(end-intro);
      }
      silence(song);song=null;
    }
    if(!remember){offset=0;theme='';}
  }
  function track(key,once=false){
    const ctx=context();if(!ctx)return false;
    if(key!==theme){musicOff(false);theme=key;}
    if(song)return true;
    const buffer=cache.get(key);
    if(!buffer){load(key);return false;}
    const node=ctx.createBufferSource(),gain=ctx.createGain();
    node.buffer=buffer;node.loop=!once;node.loopStart=intros[key]||0;
    const at=ctx.currentTime;
    gain.gain.value=0;
    gain.gain.setTargetAtTime(spoken ? .11 : once ? .44 : .36,at,.024);
    node.connect(gain);gain.connect(ctx.destination);
    node.onended=()=>{node.disconnect();gain.disconnect();};
    song={node,gain,started:at};
    node.start(at,once?0:offset);
    return true;
  }
  function clip(name,vol=.47,delay=0,pitch=1){
    const ctx=context(),bank=cache.get('efectos'),span=clips[name];
    if(!ctx||!span||!bank)return false;
    const now=ctx.currentTime;
    if(now-(recent.get(name)??-1)<(name==='coin' ? .052 :.085))return true;
    if(playing.size>=8){const oldest=playing.values().next().value;silence(oldest);playing.delete(oldest);}
    const node=ctx.createBufferSource(),gain=ctx.createGain(),voice={node,gain};
    node.buffer=bank;node.playbackRate.value=pitch;
    gain.gain.value=vol;node.connect(gain);gain.connect(ctx.destination);
    playing.add(voice);recent.set(name,now);
    node.onended=()=>{playing.delete(voice);node.disconnect();gain.disconnect();};
    node.start(now+delay,span[0],span[1]);
    return true;
  }
  function fx(e){
    const ctx=context();if(!ctx)return;
    if(!cache.has('efectos')){load('efectos');root.SaltosFX?.play(ctx,e);return;}
    switch(e.type){
      case 'jump':clip(e.extra?'double':'jump',.36);break;
      case 'correct':case 'power':case 'life':
        if(e.byJump)clip('head',.46);
        else if(e.type==='power')clip('item',.27);
        clip(e.power||'prize',.49,e.byJump ? .065 :e.type==='power' ? .085 :0);break;
      case 'wrong':if(e.byJump)clip('bump');clip('wrong',.42,e.byJump ? .06 :0);break;
      case 'coin':clip('coin',.35);if(e.coins%25===0)clip('prize',.32,.12);break;
      case 'pick':clip('pick',.20,0,.9+(e.index||0)*.1);break;
      case 'question':clip('question',.25);break;
      case 'stomp':clip(e.shot?'kick':'stomp',.40);break;
      case 'shoot':clip('shoot',.3);break;
      case 'bridge':clip('bridge');clip('crash',.33,.18);break;
      case 'break':clip('break');clip('crash',.26);break;
      case 'eat':clip('eat');clip('combo',.24,.16);break;
      case 'clear':case 'won':break;
      default:clip(e.type);
    }
  }
  function duck(on){
    if(song)song.gain.gain.setTargetAtTime(on ? .11 :.36,song.node.context.currentTime,.055);
  }
  function hush(){
    if(!spoken)return;
    spoken=null;duck(false);
    try{root.speechSynthesis.cancel();}catch{}
  }
  function hint(){
    const speech=root.speechSynthesis,now=Date.now();
    if(!voiceEnabled||!context()||spoken||!speech||!root.SpeechSynthesisUtterance||
       speech.speaking||speech.pending||now<voiceAt)return;
    try{
      const lines=['Elige la respuesta para ganar un poder.','Salta bajo el número o tócalo.','¡Resuelve la suma y gana un poder!'];
      const u=new root.SpeechSynthesisUtterance(lines[spokenCount%lines.length]);
      u.lang='es-MX';u.rate=1.03;u.volume=.78;
      const voices=speech.getVoices().filter(v=>/^es[-_]/i.test(v.lang));
      const local=voices.find(v=>v.localService&&/^es[-_]MX/i.test(v.lang))||voices.find(v=>v.localService);
      if(local)u.voice=local;
      u.onstart=()=>{if(spoken===u)duck(true);};
      u.onend=u.onerror=()=>{if(spoken===u){spoken=null;duck(false);}};
      spoken=u;voiceAt=now+48000;spokenCount++;speech.speak(u);
      setTimeout(()=>{if(spoken===u)hush();},4800);
    }catch{hush();}
  }
  function toggleVoice(){
    voiceEnabled=!voiceEnabled;
    if(!voiceEnabled)hush();
    try{localStorage.setItem('sal-voz',voiceEnabled?'yes':'no');}catch{}
    return voiceEnabled;
  }
  function stop(remember=false){
    gen++;hush();musicOff(remember);
    for(const v of playing)silence(v);
    playing.clear();recent.clear();root.SaltosFX?.stop();
    if(!remember)background=null;
  }
  function sync(m,s){
    player=m;
    if(!context()){
      if(song||playing.size||spoken)stop(true);
      return true;
    }
    load('efectos');
    const key=zone(s);
    if(key==='estrella'&&theme&&theme!=='estrella'){
      musicOff(true);background={theme,offset};
    }else if(key!=='estrella'&&background){
      musicOff(false);
      if(background.theme===key){theme=key;offset=background.offset;}
      background=null;
    }
    if(s.level===4&&s.bridgeEnd&&s.player.x>s.bridgeEnd-780&&!s.bridgeDown)load('jefe');
    return track(key);
  }
  function finish(type){
    const key=type==='won'?'victoria':'meta',token=gen;
    if(!context()||track(key,true))return;
    const attempt=()=>{if(gen===token&&!track(key,true))root.SaltosFX?.play(context(),{type});};
    const req=pending.get(key);if(req)req.then(attempt);else attempt();
  }
  function mute(){
    if(song||playing.size||spoken)stop(true);
  }
  root.SaltosAudio={effectsBank,musicTrack,warm,fx,stop,sync,finish,mute,hint,hush,toggleVoice,voiceOn:()=>voiceEnabled};
})(window);
