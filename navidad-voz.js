/* Frases grabadas en español de México. Nunca envía datos del jugador a un
   sintetizador. Los archivos sólo se solicitan al escuchar una actividad. */
(function(root){
  'use strict';
  function create({asset,getContext,notify}){
    const loaded=new Map(),pending=new Map();
    let serial=0,source=null,own=null,signal=null,reading=null;
    function context(){
      const shared=getContext?.();
      if(shared?.decodeAudioData&&shared.state!=='closed')return shared;
      const AC=root.AudioContext||root.webkitAudioContext;
      if(!own&&AC)own=new AC();
      return own;
    }
    function stop(){
      serial++;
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
      const url=key==='patio'?root.SchoolAssets.url('assets/audio/voz-memorama.mp3'):asset('voz/'+key+'.mp3');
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
      const clips=root.ClipsNavidad;
      const key=typeof cue==='string'?cue:cue.key||clips.words[cue.word];
      return {segment:clips.clips[key],element:cue.element};
    }
    async function play(parts){
      stop();
      const now=serial;
      if(document.hidden||!parts.length)return false;
      try{
        const ctx=context();
        if(!ctx)throw Error('Sin sonido');
        notify('loading');
        if(ctx.state!=='running'){
          const ready=ctx.resume();
          let timer;
          try{await Promise.race([ready,new Promise(resolve=>{timer=setTimeout(resolve,1400);})]);}
          finally{clearTimeout(timer);}
          if(ctx.state!=='running')throw Error('Toca escuchar');
        }
        if(now!==serial)return false;
        const queue=parts.map(unpack);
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
      if(own){own.close().catch(()=>{});own=null;}
    }
    return {play,stop,destroy};
  }
  root.VozNavidad={create};
})(globalThis);
