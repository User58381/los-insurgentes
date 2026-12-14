'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../pacman-audio.js'),'utf8');
const flush=()=>new Promise(setImmediate);

async function cabinet(fail=false){
  const requests=[],sources=[];
  const pcm=new Float32Array(48000);
  pcm[3449]=.2;
  const window={SchoolAssets:{url:p=>p+'?v=test'}};
  const fetch=async url=>{
    requests.push(url);
    return {ok:!fail,arrayBuffer:async()=>new ArrayBuffer(16)};
  };
  const context={
    state:'running',currentTime:0,
    async decodeAudioData(){return {sampleRate:48000,duration:26.611,getChannelData:()=>pcm};},
    createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}};},
    createBufferSource(){
      return {context,playbackRate:{value:1},connect(){},disconnect(){},
        start(at,offset,length){this.at=at;this.offset=offset;this.length=length;sources.push(this);},
        stop(){this.stopped=true;this.onended();}
      };
    }
  };
  vm.runInNewContext(source,{window,fetch});
  const player={enabled:true,context,master:{}},api=window.PacmanAudio;
  api.warm(player);api.warm(player);await flush();
  const sound=api.create(player);
  const state={phase:'intro',level:1,lives:3,time:0,ghosts:[{mode:'normal'}],foodEaten:0,power:0};
  const active=()=>sources.filter(n=>!n.stopped);
  const sync=()=>sound.sync(state,0);
  return {player,sound,sync,state,active,requests,sources};
}

test('Laberinto: una descarga, moneda y presentación una sola vez, silencio y reactivación',async()=>{
  const {requests,player,active,sources,sync,sound}=await cabinet();
  assert.deepEqual(requests,['assets/audio/pacman/arcade.mp3?v=test']);
  sync();sync();assert.equal(sources.length,2);
  assert(active()[1].at>=active()[0].length);
  player.enabled=false;sync();assert.equal(active().length,0);
  player.enabled=true;sync();assert.equal(active().length,2);
  sound.silence();assert.equal(active().length,0);
});

test('Laberinto: las bolitas alternan las dos partes del sonido y la pausa respeta la melodía',async()=>{
  const {sound,state,sync,active}=await cabinet();
  sync();sound.cue('start');state.phase='ready';sync();
  assert.equal(active().length,1);const start=active()[0].offset;
  state.phase='playing';state.time=1.8;sync();
  for(let i=0;i<3;i++)sound.cue('dot');
  const [,a,b,c]=active();
  assert.notEqual(a.offset,b.offset);assert.equal(a.offset,c.offset);
  state.phase='paused';sync();assert.equal(active().length,0);
  state.phase='playing';sync();assert.equal(active().length,1);
  assert(Math.abs(active()[0].offset-start-state.time)<.0001);
});

test('Laberinto: una sola sirena, cuatro intensidades, poder, regreso, acierto y salida',async()=>{
  const {sound,state,sync,active}=await cabinet();
  state.phase='playing';state.time=6;
  const loops=new Set();
  function checkLoop(){
    sync();sync();const list=active().filter(n=>n.loop);
    assert.equal(list.length,1);
    const loop=list[0];
    assert(loop.loopStart>=0&&loop.loopEnd>loop.loopStart&&loop.loopEnd<=loop.buffer.duration);
    loops.add(loop.offset);return loop;
  }
  for(const eaten of [0,30,60,90]){state.foodEaten=eaten;checkLoop();}
  assert.equal(loops.size,4);
  state.power=21;sound.cue('power');checkLoop();
  state.power=3;assert(checkLoop().playbackRate.value>1);
  sound.cue('wrong');state.ghosts[0].mode='returning';checkLoop();
  assert.equal(loops.size,6);
  state.phase='levelclear';sound.cue('correct');sync();
  assert.equal(active().length,2);assert(!active().some(n=>n.loop));
  sound.silence();assert.equal(active().length,0);
});

test('Laberinto: la muerte precede al final y un reintento corta el audio anterior',async()=>{
  const {sound,active,state,sync,player}=await cabinet();
  state.phase='dying';sound.cue('death');sync();
  player.context.currentTime=1.1;state.phase='gameover';sound.cue('gameover');sync();
  assert.equal(active().length,2);
  assert(active()[1].at>=active()[0].length);
  sound.cue('start');assert.equal(active().length,0);
});

test('Laberinto: si falla el MP3, conserva los tonos locales sin descargar cada fotograma',async()=>{
  const {sound,state,sync,requests,active}=await cabinet(true);
  state.phase='playing';state.time=9;
  for(let i=0;i<120;i++)sync();
  await flush();
  assert.equal(sound.cue('dot'),false);
  assert.equal(requests.length,1);assert.equal(active().length,0);
});
