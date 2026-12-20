/* Frases grabadas en español de México. Nunca envía datos del jugador a un
   sintetizador. Los archivos sólo se solicitan al escuchar una actividad. */
(function(root){
  'use strict';
  // En navegadores sin Web Audio se reproducen los mismos MP3 con el
  // reproductor nativo. Solo puede haber una frase activa a la vez.
  function createMedia(sound=new root.Audio()){
    sound.preload='auto';
    let cancel=null;
    function stop(){cancel?.(false);sound.pause();}
    function slice(url,start,end,onPlaying){
      stop();
      return new Promise(resolve=>{
        let active=true,announced=false;
        function finish(ok){
          if(!active)return;
          active=false;cancel=null;clearInterval(timer);clearTimeout(deadline);
          sound.onloadedmetadata=sound.ontimeupdate=sound.onended=sound.onerror=sound.onplaying=sound.onseeked=null;
          sound.pause();resolve(ok);
        }
        function check(){
          if(!active||document.hidden){finish(false);return;}
          if(sound.seeking||sound.readyState<2)return;
          const t=sound.currentTime;
          if(t>=end-.008){finish(announced);return;}
          if(t>=start-.04&&!sound.paused&&!announced){announced=true;onPlaying?.();}
        }
        const timer=setInterval(check,20);
        const deadline=setTimeout(()=>finish(false),10000+(end-start)*1000);
        cancel=finish;
        sound.onerror=()=>finish(false);
        sound.onended=()=>finish(announced);
        sound.ontimeupdate=sound.onseeked=sound.onplaying=check;
        sound.onloadedmetadata=()=>{
          if(!sound.seeking&&Math.abs(sound.currentTime-start)>.08){
            try{sound.currentTime=start;}catch{finish(false);}
          }
        };
        try{
          if(sound.getAttribute('src')!==url||sound.error)sound.src=url;
          sound.currentTime=start;
          Promise.resolve(sound.play()).catch(()=>finish(false));
        }catch{finish(false);}
      });
    }
    function destroy(){stop();sound.removeAttribute('src');sound.load();}
    return {slice,stop,destroy};
  }
  function create({asset,getContext,notify,bankClips}){
    const loaded=new Map(),pending=new Map();
    let serial=0,source=null,own=null,signal=null,reading=null,media=null;
    const file=key=>key==='patio'?root.SchoolAssets.url('assets/audio/voz-memorama.mp3'):asset('voz/'+key+'.mp3');
    function context(){
      const shared=getContext?.();
      if(shared?.decodeAudioData&&shared.state!=='closed')return shared;
      const AC=root.AudioContext||root.webkitAudioContext;
      if(!own&&AC)own=new AC();
      return own;
    }
    function stop(){
      serial++;
      media?.stop();
      if(source){
        source.onended=null;
        try{source.stop();source.disconnect();}catch{}
        source=null;
      }
      if(signal){signal();signal=null;}
      reading?.classList.remove('nv-speaking');reading=null;
      notify('off');
    }
    function remember(name,buffer){
      loaded.delete(name);loaded.set(name,buffer);
      let bytes=0;
      for(const b of loaded.values())bytes+=b.length*b.numberOfChannels*4;
      while(loaded.size>1&&(loaded.size>5||bytes>26000000)){
        const [key,b]=loaded.entries().next().value;
        bytes-=b.length*b.numberOfChannels*4;loaded.delete(key);
      }
      return buffer;
    }
    function bank(ctx,key){
      if(loaded.has(key))return Promise.resolve(remember(key,loaded.get(key)));
      if(pending.has(key))return pending.get(key);
      const url=file(key);
      const controller=new AbortController();
      const timer=setTimeout(()=>controller.abort(),10000);
      const p=fetch(url,{signal:controller.signal}).then(r=>{
        if(!r.ok)throw Error('Audio no disponible');return r.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).then(b=>remember(key,b))
        .finally(()=>{clearTimeout(timer);pending.delete(key);});
      pending.set(key,p);
      return p;
    }
    function unpack(cue){
      const clips=bankClips||root.ClipsNavidad;
      const key=typeof cue==='string'?cue:cue.key||clips.words[cue.word];
      return {segment:clips.clips[key],element:cue.element};
    }
    async function play(parts){
      stop();
      const now=serial;
      if(document.hidden||!parts.length)return false;
      try{
        let ctx;
        try{ctx=context();}catch{}
        notify('loading');
        const queue=parts.map(unpack);
        if(!ctx?.decodeAudioData){
          media??=createMedia();
          for(const {segment,element} of queue){
            if(now!==serial||document.hidden)return false;
            const [key,start,end]=segment;
            const ok=await media.slice(file(key),start,end,()=>{
              notify('playing');
              if(element?.isConnected){reading=element;reading.classList.add('nv-speaking');}
            });
            if(now!==serial)return false;
            reading?.classList.remove('nv-speaking');reading=null;
            if(!ok)throw Error('Toca escuchar');
          }
          notify('off');return true;
        }
        if(ctx.state!=='running'){
          const ready=ctx.resume();
          let timer;
          try{await Promise.race([ready,new Promise(resolve=>{timer=setTimeout(resolve,1400);})]);}
          finally{clearTimeout(timer);}
          if(ctx.state!=='running')throw Error('Toca escuchar');
        }
        if(now!==serial)return false;
        // Start fetching only the banks used for this precise instruction.
        const work=queue.map(({segment})=>segment?bank(ctx,segment[0]).catch(()=>null):null);
        for(let i=0;i<queue.length;i++){
          const {segment,element}=queue[i],buffer=await work[i];
          if(now!==serial||document.hidden)return false;
          if(!segment||!buffer||ctx.state!=='running')throw Error('No disponible');
          const [,a,b]=segment;
          source=ctx.createBufferSource();
          source.buffer=buffer;source.connect(ctx.destination);
          notify('playing');
          if(element?.isConnected){reading=element;reading.classList.add('nv-speaking');}
          await new Promise(resolve=>{
            signal=resolve;source.onended=resolve;
            source.start(ctx.currentTime+(i?.145:.015),a,b-a);
          });
          if(now!==serial)return false;
          signal=null;source.disconnect();source=null;
          reading?.classList.remove('nv-speaking');reading=null;
        }
        notify('off');
        return true;
      }catch{
        if(now===serial){stop();notify('blocked');}
        return false;
      }
    }
    function destroy(){
      stop();loaded.clear();
      media?.destroy();media=null;
      if(own){own.close().catch(()=>{});own=null;}
    }
    return {play,stop,destroy};
  }
  root.VozNavidad={create,createMedia};
})(globalThis);
