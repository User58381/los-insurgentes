// TTS en español de México ya sintetizado. Primeros diez fragmentos de
// ambiente y ayuda, seguidos por las cantidades 0–80. Ningún nombre sale
// del juego. La misma cola y cancelación de la misión de Navidad.
const times=[
  [0,2.621],[2.935,4.161],[4.395,5.531],[5.765,6.661],[6.945,8.321],[8.415,9.931],
  [10.145,11.851],[12.135,13.431],[13.495,14.341],[14.595,16.341],[16.485,17.611],[17.895,18.641],
  [18.915,19.951],[20.245,21.171],[21.435,22.451],[22.705,23.831],[24.085,25.151],[25.395,26.481],
  [26.745,27.711],[27.945,29.021],[29.225,30.321],[30.585,31.561],[31.765,32.861],[33.115,34.061],
  [34.285,35.481],[35.705,36.681],[36.845,38.161],[38.335,39.651],[39.835,41.081],[41.255,42.551],
  [42.725,43.791],[43.965,45.131],[45.265,46.491],[46.635,47.911],[48.015,49.381],[49.685,50.631],
  [50.815,51.761],[51.945,52.881],[53.055,53.911],[54.075,54.981],[55.185,55.781],[55.975,56.811],
  [56.945,57.831],[57.975,58.861],[59.055,59.991],[60.135,61.091],[61.255,62.191],[62.355,63.261],
  [63.435,64.331],[64.435,65.271],[65.445,66.161],[66.315,67.211],[67.305,68.231],[68.345,69.281],
  [69.415,70.411],[70.505,71.521],[71.615,72.611],[72.725,73.731],[73.865,74.781],[74.855,75.811],
  [75.915,76.791],[76.915,77.901],[77.955,78.961],[79.045,80.081],[80.165,81.231],[81.315,82.421],
  [82.515,83.621],[83.675,84.761],[84.835,85.851],[85.895,86.951],[87.015,87.841],[87.945,88.891],
  [88.935,89.911],[89.985,90.981],[91.045,92.101],[92.145,93.211],[93.265,94.321],[94.385,95.461],
  [95.515,96.501],[96.565,97.581],[97.635,98.461],[98.565,99.541],[99.585,100.561],[100.615,101.641],
  [101.705,102.761],[102.825,103.921],[103.965,105.041],[105.085,106.151],[106.195,107.181],[107.235,108.271],
  [108.325,109.091]
];
const clips=Object.fromEntries(times.map(([a,b],i)=>[String(i),['pinata',a,b]]));
export function create(hooks){
  const {music}=hooks;
  let lastPick=-Infinity,noise=null,active=false,narration=0,fallback=null;
  const voice=window.VozNavidad.create({
    bankClips:{clips},asset:()=>window.SchoolAssets.url('assets/pinata/voz.mp3'),
    getContext:()=>music.context,notify:status=>music.setDucked(status==='playing')
  });
  const ready=()=>active&&hooks.sound()&&!document.hidden&&!music.paused;
  function cancelReading(){
    narration++;
    if(fallback){
      window.speechSynthesis?.cancel();fallback=null;music.setDucked(false);
    }
  }
  // Hay navegadores sin Web Audio ni búsqueda precisa en MP3. Si la
  // grabación no se puede reproducir, solo usar voces instaladas en español.
  async function read(a,b,bags){
    if(!ready())return;
    cancelReading();
    const id=narration;
    const number=(n,i)=>({key:String(n+10),element:bags[i]});
    const ok=await voice.play(['3','4',number(a,0),'5',number(b,1),'6']);
    const synth=window.speechSynthesis;
    if(ok||id!==narration||!ready()||!synth||!window.SpeechSynthesisUtterance)return;
    const local=synth.getVoices().filter(v=>v.localService&&/^es([-_]|$)/i.test(v.lang));
    const chosen=local.find(v=>/^es[-_]MX/i.test(v.lang))||local[0];
    if(!chosen)return;
    const qty=n=>n===1?'un dulce':n+' dulces';
    const line='¡Vamos a contar! En tu bolsa hay '+qty(a)+' y en la otra hay '+qty(b)+
      '. ¿Cuántos dulces tienen entre los dos?';
    const msg=new SpeechSynthesisUtterance(line);
    msg.voice=chosen;msg.lang=chosen.lang;msg.rate=.98;msg.pitch=1.25;
    msg.onstart=()=>{if(id===narration)music.setDucked(true);};
    msg.onend=msg.onerror=()=>{if(id===narration){fallback=null;music.setDucked(false);}};
    fallback=msg;synth.speak(msg);
  }
  function speak(...numbers){
    if(!ready())return;
    cancelReading();
    void voice.play(numbers.map(i=>String(i)));
  }
  function stop(){cancelReading();voice.stop();music.stopVoices();}
  function close(){active=false;stop();}
  const play=kind=>{if(ready())hooks.fx(kind);};
  function melody(notes,ms=60,level=.16){
    if(!ready()||!music.context)return;
    const t=music.context.currentTime;
    for(let i=0;i<notes.length;i++)music.note(notes[i],t+ms*i/1000,.19,level);
  }

  // Ruido filtrado para el tirón de la cuerda, los golpes de cartón y el
  // estallido del papel. Una sola muestra de ruido compartida por partida.
  function rustle(from,to,len,volume,offset=0){
    const ctx=music.context;
    if(!ready()||ctx?.state!=='running'||!ctx.createBiquadFilter)return;
    if(!noise){
      noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    const t=ctx.currentTime+offset;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    source.buffer=noise;
    filter.type='bandpass';filter.Q.value=1.1;
    filter.frequency.setValueAtTime(from,t);
    filter.frequency.exponentialRampToValueAtTime(to,t+len);
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(volume,t+len*.14);
    gain.gain.exponentialRampToValueAtTime(.0001,t+len);
    source.connect(filter);filter.connect(gain);gain.connect(music.master);
    music.attachVoice(source,gain);source.start(t,0,len);
  }
  return {
    begin(){active=true;lastPick=-Infinity;},close,stop,
    chant:()=>speak(0), rope:()=>rustle(490,2500,.25,.17),
    cheer:()=>melody([72,76,79],62,.12),
    hit(double){
      play('kick');rustle(950,145,.21,.67);
      if(double)melody([72,79],50);
    },
    burst(){
      rustle(5900,230,.8,1.2);rustle(4900,1300,.74,.67,.08);
      melody([67,72,76,79,84,88,91],54,.21);speak(1,2);
    },
    fall(){melody([90,83,93,79,88,81,91,76,86,81,72,79],57,.11);rustle(2700,600,.57,.38);},
    tick:urgent=>play(urgent?'cleanup-tick-urgent':'cleanup-tick'),
    pickup(n){
      if(performance.now()-lastPick<105)return;
      lastPick=performance.now();play('start');melody([72+[0,4,7,12][n%4]],60,.1);
    },
    finish(){play('goal');melody([84,81,79,76,72],70);},
    read,
    again(){play('try');speak(7,8);},
    win(){play('victory');melody([79,84,88,91,96],110);speak(9);}
  };
}
