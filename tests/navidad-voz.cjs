'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('../navidad-voz.js'),'utf8');
const {clips,words}=require('../navidad-clips.js');

// Simula un dispositivo con reproducción de MP3, pero sin AudioContext.
function harness(){
  const sounds=[],states=[],timers=new Set();
  const schedule=cb=>(timers.add(cb),cb);
  const clear=cb=>timers.delete(cb);
  class Audio{
    constructor(){this.paused=true;this.readyState=2;this.currentTime=0;this.calls=[];sounds.push(this);}
    getAttribute(k){return this[k];}
    removeAttribute(k){delete this[k];}
    load(){}
    play(){
      this.calls.push([this.src,this.currentTime]);
      if(this.blocked)return Promise.reject(Error('Se necesita un toque'));
      this.paused=false;
      this.onplaying?.();
      return Promise.resolve();
    }
    pause(){this.paused=true;}
    advance(t){this.currentTime=t;this.ontimeupdate?.();}
  }
  const document={hidden:false};
  const scope={Audio,document,ClipsNavidad:{clips,words},setInterval:schedule,setTimeout:schedule,clearTimeout:clear,clearInterval:clear};
  vm.runInNewContext(source,scope);
  const voice=scope.VozNavidad.create({asset:p=>'assets/navidad/'+p,notify:s=>states.push(s)});
  return {sounds,states,timers,voice,document};
}
test('El reproductor nativo encadena las instrucciones sin bajar audio al inicio',async()=>{
  const {sounds,voice,states,timers}=harness();
  assert.equal(sounds.length,0);
  const done=voice.play(['salvar','brujula']);
  const [player]=sounds;
  assert.deepEqual(player.calls,[['assets/navidad/voz/brujula.mp3',clips.salvar[1]]]);
  player.advance(clips.salvar[2]);
  await Promise.resolve();
  assert.deepEqual(player.calls[1],['assets/navidad/voz/brujula.mp3',clips.brujula[1]]);
  assert.equal(sounds.length,1);
  player.advance(clips.brujula[2]);
  assert.equal(await done,true);
  assert.equal(player.paused,true);
  assert.equal(timers.size,0);
  assert.equal(states.at(-1),'off');
  voice.destroy();
  assert.equal(player.src,undefined);
});
test('Cambiar de tarjeta corta la frase anterior y no reproduce su siguiente indicación',async()=>{
  const {sounds,voice,states,timers}=harness();
  const before=voice.play(['mem','noPar']);
  const after=voice.play([{word:'9'}]);
  const [player]=sounds;
  assert.equal(await before,false);
  const [bank,start]=clips[words['9']];
  assert.deepEqual(player.calls.at(-1),['assets/navidad/voz/'+bank+'.mp3',start]);
  assert.equal(player.calls.length,2);
  assert.equal(states.at(-1),'playing');
  voice.stop();
  assert.equal(await after,false);
  assert.equal(states.at(-1),'off');
  assert.ok(player.paused&&!player.ontimeupdate);
  assert.equal(timers.size,0);
});
test('Un rechazo del navegador permite reintentar y ocultar la página frena la lectura',async()=>{
  const {sounds,voice,states,document,timers}=harness();
  const a=voice.play(['salvar']);
  const [player]=sounds;
  voice.stop();
  assert.equal(await a,false);
  player.blocked=true;
  assert.equal(await voice.play(['salvar']),false);
  assert.equal(states.at(-1),'blocked');
  player.blocked=false;
  const b=voice.play(['salvar','brujula']);
  assert.equal(states.at(-1),'playing');
  document.hidden=true;
  player.advance(.55);
  assert.equal(await b,false);
  assert.ok(player.paused);
  assert.equal(timers.size,0);
  const n=player.calls.length;
  assert.equal(await voice.play(['entrada']),false);
  assert.equal(player.calls.length,n);
});
