'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const source=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function setup({store=new Map(),enabled=true,decode,native=false,blocked=false}={}){
  const files=[],events={},nodes=[],playing=new Set(),media=[];
  const on=(name,fn)=>{events[name]=fn;};
  const document={hidden:false,addEventListener:on,createElement(){
    const hint={hidden:true};
    return {setAttribute(k,v){this[k]=v;},addEventListener(k,v){this[k]=v;},
      remove(){this.removed=true;},querySelector(){return hint;}};
  }};
  const context={
    state:'running',currentTime:1,destination:{},decodeAudioData:decode||(async file=>({duration:file.includes('pradera')?30:15})),
    createGain(){return {connect(){},disconnect(){},gain:{cancelScheduledValues(){},setTargetAtTime(v){this.level=v;}}};},
    createBufferSource(){return {context,connect(g){this.gain=g.gain;},disconnect(){},
      start(t,offset){this.offset=offset;nodes.push(this);playing.add(this);},
      stop(){playing.delete(this);this.onended?.();}
    };}
  };
  const player={enabled,context:native?null:context};
  const sandbox=vm.createContext({
    document,addEventListener:on,clearTimeout(){},setTimeout(){return 1;},
    localStorage:{getItem(k){if(blocked)throw Error();return store.get(k);},setItem(k,v){if(blocked)throw Error();store.set(k,v);}},
    SchoolAssets:{url:f=>f+'?v=test',load:async file=>{files.push(file);vm.runInContext(source(file),sandbox);}},
    fetch:async file=>{files.push(file);return {ok:true,arrayBuffer:async()=>file};},
    Audio:class{async play(){media.push(this);this.paused=false;}pause(){this.paused=true;}}
  });
  sandbox.window=sandbox;
  vm.runInContext(source('musica-mesas.js'),sandbox);
  const music=sandbox.MusicaMesas;music.init(player);
  function show(game){
    let button;music.show(game,{before:b=>{button=b;}});return button;
  }
  return {files,events,playing,nodes,media,show,music,store,context,document,player};
}

test('la mesa espera al primer turno, repite sin la introducción y no reinicia al actualizar el tablero',async()=>{
  const x=setup(),btn=x.show('diez');
  assert.deepEqual(x.files,[]);assert.equal(btn['aria-pressed'],'true');
  x.music.play(true);await flush();
  for(let n=0;n<25;n++)x.music.play(true);
  assert.deepEqual(x.files,['saltos-audio.js','assets/audio/saltos/bonus.mp3?v=test']);
  assert.equal(x.nodes.length,1);assert.equal(x.nodes[0].loop,true);assert.equal(x.nodes[0].loopStart,2.977);
  assert.ok(x.nodes[0].gain.level>0&&x.nodes[0].gain.level<.25);
  x.context.currentTime+=16;
  btn.click();assert.equal(x.playing.size,0);assert.equal(x.player.enabled,true);
  btn.click();await flush();assert.equal(x.playing.size,1);
  assert.ok(Math.abs(x.nodes[1].offset-3.977)<.0001);
  x.music.play(false);assert.equal(x.playing.size,0);
  x.music.play(true);await flush();assert.equal(x.nodes.at(-1).offset,0);assert.equal(x.files.length,2);
  x.music.hide();assert.equal(x.playing.size,0);assert.ok(btn.removed);
});

test('cada juego guarda su preferencia en este navegador y no altera el interruptor general',async()=>{
  const x=setup(),b=x.show('diez');
  b.click();x.music.play(true);await flush();assert.deepEqual(x.files,[]);
  const y=setup({store:x.store});
  assert.equal(y.show('diez')['aria-pressed'],'false');
  assert.equal(y.show('ajedrez')['aria-pressed'],'true');
  y.music.play(true);await flush();
  assert.ok(y.files.at(-1).includes('pradera.mp3?v=test'));assert.equal(y.nodes[0].loopStart,3.96);
  assert.deepEqual([...y.store],[['insurgentes-musica-mesas-diez','no']]);
  const z=setup({blocked:true}),toggle=z.show('ajedrez');toggle.click();z.music.hide();
  assert.equal(z.show('ajedrez')['aria-pressed'],'false');
});

test('básquet tiene su propia pista y una preferencia independiente de cartas y ajedrez',async()=>{
  const x=setup(),button=x.show('basket');
  x.music.play(true);await flush();
  assert.ok(x.files.includes('assets/audio/saltos/cancha.mp3?v=test'));assert.equal(x.nodes[0].loopStart,0);
  assert.ok(x.nodes[0].loop);button.click();assert.equal(x.playing.size,0);
  const y=setup({store:x.store});
  for(const other of ['ajedrez','diez'])assert.equal(y.show(other)['aria-pressed'],'true');
  assert.equal(y.show('basket')['aria-pressed'],'false');y.music.play(true);await flush();
  assert.deepEqual(y.files,[]);assert.equal(y.player.enabled,true);
});

test('silencio, pérdida de foco, pestaña oculta y salida nunca dejan la pista encendida',async()=>{
  const x=setup({enabled:false}),b=x.show('ajedrez');
  x.music.play(true);b.click();await flush();assert.equal(x.player.enabled,false);
  assert.equal(b.querySelector('span').hidden,false);assert.deepEqual(x.files,[]);
  x.player.enabled=true;x.music.sync();await flush();assert.equal(x.playing.size,1);
  x.events.blur();assert.equal(x.playing.size,0);
  x.document.hidden=true;x.events.focus();await flush();assert.equal(x.playing.size,0);
  x.document.hidden=false;x.events.visibilitychange();await flush();assert.equal(x.playing.size,1);
  x.player.enabled=false;x.music.sync();assert.equal(x.playing.size,0);
  x.player.enabled=true;x.music.sync();await flush();assert.equal(x.playing.size,1);
  x.events.pagehide();assert.equal(x.playing.size,0);assert.ok(b.removed);
});

test('una descarga lenta de cartas no reaparece al cambiar rápido de mesa ni al cerrar',async()=>{
  let release;
  const x=setup({decode:file=>file.includes('bonus')?new Promise(r=>{release=r;}):Promise.resolve({duration:30})});
  const b=x.show('diez');x.music.play(true);await flush();assert.equal(x.nodes.length,0);
  for(let n=0;n<20;n++)b.click();
  x.music.hide();x.show('ajedrez');x.music.play(true);
  release({duration:15});await flush();
  assert.deepEqual(x.nodes.map(n=>n.loopStart),[3.96]);assert.equal(x.playing.size,1);
  x.music.hide();x.show('diez');x.music.play(true);x.music.hide();await flush();
  assert.equal(x.nodes.length,1);assert.equal(x.playing.size,0);
});

test('el reproductor nativo funciona sin Web Audio y se detiene incluso al salir rápido',async()=>{
  const x=setup({native:true}),b=x.show('ajedrez');
  x.music.play(true);await flush();const [first]=x.media;
  assert.ok(first.loop);assert.ok(first.src.endsWith('pradera.mp3?v=test'));
  first.currentTime=6.2;b.click();assert.ok(first.paused);b.click();await flush();
  assert.equal(x.media[1].currentTime,6.2);x.music.hide();assert.ok(x.media.every(m=>m.paused));
});
