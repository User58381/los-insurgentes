// Comparte AudioContext, búferes decodificados y fronteras de bucle con la
// escuela. La Copa solo detiene las fuentes que ella misma creó.
export function createSound(player,pref){
  const voices=new Set(),last=new Map();
  let track='',offset=0,song=null,closed=false,paused=false,bank,gen=0,pending=false,done=false;
  const ready=()=>!closed&&!paused&&!document.hidden&&player?.enabled&&!player.paused;
  const current=()=>ready()&&player.context?.state==='running'?player.context:null;
  const once=k=>k==='victoria'||k==='meta';
  function cut(v,fade=.015){
    if(!v)return;
    const {node,gain}=v,t=node.context.currentTime;
    gain.gain.cancelScheduledValues(t);gain.gain.setTargetAtTime(0,t,.004);
    try{node.stop(t+fade);}catch{}
  }
  function voice(ctx,node,amplitude,priority=0,musical=false){
    const gain=ctx.createGain(),v={node,gain,priority,musical};
    gain.gain.value=amplitude;node.connect(gain);gain.connect(ctx.destination);
    if(!musical)voices.add(v);
    node.onended=()=>{voices.delete(v);node.disconnect();gain.disconnect();};
    return v;
  }
  function tone(hz,end,duration,vol,kind='sine',delay=0,priority=1){
    const ctx=current();
    if(!ctx||!pref.fx)return;
    const t=ctx.currentTime+delay,node=ctx.createOscillator(),v=voice(ctx,node,0,priority);
    node.type=kind;node.frequency.setValueAtTime(hz,t);node.frequency.exponentialRampToValueAtTime(end,t+duration);
    v.gain.gain.setValueAtTime(.0001,t);v.gain.gain.linearRampToValueAtTime(vol,t+.009);
    v.gain.gain.exponentialRampToValueAtTime(.0001,t+duration);
    node.start(t);node.stop(t+duration+.005);
  }
  function fx(k){
    const ctx=current(),now=performance.now();
    if(!ctx||!pref.fx||!k||now-(last.get(k)??-1e4)<(k==='pick'?63:115))return;
    last.set(k,now);
    const important=k==='jump'||k==='warning'||k==='pulse';
    if(voices.size>=4&&!important)return;
    if(important)for(const v of voices)if(!v.priority)cut(v);
    if(k==='spring'){tone(145,1240,.32,.26,'triangle');tone(680,395,.29,.139,'sine',.071);return;}
    if(k==='plop'){tone(882,93,.136,.342);tone(411,109,.145,.18,'sine',.092);return;}
    if(k==='puff'){tone(133,784,.212,.263,'triangle');tone(321,1197,.288,.097,'sine',.041);return;}
    if(k==='warning'||k==='pulse'){
      tone(659,630,.185,.29);tone(880,902,.18,.22,'sine',.106);return;
    }
    if(k==='bell'){tone(1175,1175,.672,.124);tone(2349,2366,.626,.067);return;}
    const clip=bank?.clips?.[k];
    if(!clip||!bank.buffer){tone(380,k==='wrong'?182:724,.15,.154,'triangle');return;}
    const node=ctx.createBufferSource();
    node.buffer=bank.buffer;
    const t=ctx.currentTime,d=Math.min(clip[1],node.buffer.duration-clip[0]);
    if(d<=0)return;
    const v=voice(ctx,node,k==='jump'?.35:.316,important?1:0);
    v.gain.gain.setValueAtTime(v.gain.gain.value,t+Math.max(0,d-.017));
    v.gain.gain.linearRampToValueAtTime(0,t+d);node.start(t,clip[0],d);
  }
  function silence(remember){
    gen++;pending=false;
    if(song){
      const {node,start}=song;
      if(remember){
        offset+=Math.max(0,node.context.currentTime-start);
        const loop=node.loopStart,end=node.buffer.duration;
        if(node.loop&&offset>=end)offset=loop+(offset-loop)%(end-loop);
      }
      cut(song,0);song=null;
    }
    if(!remember){offset=0;done=false;}
  }
  function backup(ctx){
    // Una frase original y breve si el MP3 no llegó. No hay peticiones externas.
    const ar=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),pcm=ar.getChannelData(0);
    const notes=[62,69,74,71,69,66,64,62,59,66,69,74,73,69,66,64];
    for(let n=0;n<pcm.length;n++){
      const t=n/ctx.sampleRate,i=Math.floor(t*4),p=t%.25;
      const f=440*Math.pow(2,(notes[i]-69)/12);
      pcm[n]=.28*Math.sin(6.283*f*p)*Math.sin(Math.PI*p*4)*Math.exp(-p*6);
    }
    return ar;
  }
  // Una grabación fija para todo el aviso. Las actualizaciones del saldo
  // y los cambios de traje no crean ni reinician una locución.
  let notice=null,noticeBuffer=null;
  const songLevel=name=>(once(name)?.225:name==='jefe'?.156:.183)*(notice?.playing ? .22 : 1);
  function balance(){
    if(song)song.gain.gain.setTargetAtTime(songLevel(track),song.node.context.currentTime,.055);
  }
  function stopNotice(failed=false){
    if(!notice)return;
    const previous=notice;notice=null;
    if(previous.clip)cut(previous.clip);
    if(previous.media){
      const media=previous.media;
      media.onplaying=media.onended=media.onerror=null;
      media.pause();media.removeAttribute('src');media.load();
    }
    balance();previous.finished(failed);
  }
  // La salida nativa también permite escuchar el MP3 en navegadores sin Web Audio.
  function nativeNotice(run,src){
    if(notice!==run)return;
    if(!ready()||!pref.fx){stopNotice();return;}
    try{
      const media=run.media=new Audio();
      const finish=failed=>{if(notice===run)stopNotice(failed);};
      media.onplaying=()=>{if(notice===run){run.playing=true;balance();}};
      media.onended=()=>finish(false);
      media.onerror=()=>finish(true);
      media.src=src;
      media.play()?.catch(()=>finish(true));
    }catch{stopNotice(true);}
  }
  async function speakNotice(finished){
    stopNotice();
    if(!ready()||!pref.fx){finished(false);return;}
    const run=notice={finished};
    const src=window.SchoolAssets.url('assets/navidad/voz/aviso-trajes.mp3');
    if(!window.AudioContext&&!window.webkitAudioContext){nativeNotice(run,src);return;}
    try{
      if(!current())await player.activate();
      if(notice!==run)return;
      const ctx=current();
      if(!ctx||!pref.fx){nativeNotice(run,src);return;}
      if(!noticeBuffer){
        noticeBuffer=fetch(src).then(response=>{
          if(!response.ok)throw Error('Locución no disponible');
          return response.arrayBuffer();
        }).then(bytes=>ctx.decodeAudioData(bytes)).catch(error=>{noticeBuffer=null;throw error;});
      }
      const buffer=await noticeBuffer;
      if(notice!==run)return;
      if(current()!==ctx||!pref.fx){stopNotice();return;}
      const node=ctx.createBufferSource();
      node.buffer=buffer;
      run.clip=voice(ctx,node,1,2,true);
      const clean=node.onended;
      node.onended=()=>{
        clean();
        if(notice===run){run.clip=null;stopNotice();}
      };
      run.playing=true;balance();node.start(ctx.currentTime+.045);
    }catch{if(notice===run)nativeNotice(run,src);}
  }
  async function play(){
    const ctx=current(),audio=window.SaltosAudio;
    if(!ctx||!pref.music||!track||pending||song||done)return;
    const id=gen,name=track;pending=true;
    let buf;
    try{buf=await audio?.musicTrack(name,ctx);}catch{}
    if(id!==gen)return;
    pending=false;
    if(!current()||!pref.music)return;
    const node=ctx.createBufferSource();
    node.buffer=buf?.buffer||backup(ctx);node.loop=!once(name);
    node.loopStart=buf?.buffer?buf.intro:0;node.loopEnd=node.buffer.duration;
    if(offset>=node.buffer.duration)offset=0;
    const v=voice(ctx,node,0,0,true),now=ctx.currentTime;
    v.gain.gain.setTargetAtTime(songLevel(name),now,.036);
    v.start=now;song=v;
    const cleanup=node.onended;
    node.onended=()=>{cleanup();if(song===v){song=null;done=true;}};
    node.start(now,offset);
  }
  function sync(){
    if(!current()||!pref.music){if(song||pending)silence(true);}else void play();
    if(!ready()||!pref.fx||notice?.clip&&!current())stopNotice();
    if(!current()||!pref.fx)for(const v of voices)cut(v,0);
  }
  async function unlock(){
    if(closed||document.hidden||!player.enabled)return;
    try{
      if(player.context?.state!=='running')await player.activate();
      if(!current())return;
      if(!bank)bank=await window.SaltosAudio?.effectsBank(current());
      sync();
    }catch{}
  }
  function music(k){
    if(k!==track){silence(false);track=k;}
    sync();
  }
  function suspend(flag){paused=flag;sync();}
  function close(){closed=true;stopNotice();noticeBuffer=null;silence(false);for(const v of voices)cut(v,0);voices.clear();bank=null;}
  return {music,suspend,unlock,sync,fx,speakNotice,stopNotice,close};
}
