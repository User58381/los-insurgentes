'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Player}=require('../audio.js');
const Weather=require('../weather.js');

test('el uniforme se consulta por alumno sin leer el reloj ni copiar todo el clima',()=>{
  let reads=0;
  const controller=Weather.createController({now:()=>{reads++;return 1234;}});
  controller.setShared({temperature:16,code:0,receivedAt:1234},true);
  const before=reads;
  for(let i=0;i<60;i++)assert.equal(controller.isWinter(),true);
  assert.equal(reads,before);
  controller.setDemo('clear');
  assert.equal(controller.isWinter(),false);
  controller.setDemo(null);
  assert.equal(controller.isWinter(),true);
  controller.setSettings({uniform:'daily'});
  assert.equal(controller.isWinter(),false);
  assert.equal(controller.snapshot().age,0);
});

test('el dibujo responde al cambiar entre el clima de la sala y una demostración',()=>{
  const brush=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{
    get:(obj,key)=>obj[key]||(()=>{})
  });
  let sheets=0,images=0,flakes=0;
  const document={createElement(){sheets++;return {getContext:()=>brush};}};
  const weather=Weather.createBrowser({document});
  const canvas={save(){},restore(){},drawImage(){images++;},beginPath(){},moveTo(){},rect(){},arc(){flakes++;},fill(){}};
  function frame(){
    images=flakes=0;
    weather.draw(canvas,360,740,1);
    return images>0?flakes>0?'snow':'clouds':'clear';
  }
  assert.equal(frame(),'clear');
  assert.equal(sheets,0);
  weather.setShared({temperature:12,code:3,receivedAt:1},true);
  assert.equal(frame(),'clouds');
  weather.setDemo('clear');
  assert.equal(frame(),'clear');
  weather.setShared({temperature:0,code:71,receivedAt:2},true);
  assert.equal(frame(),'clear');
  weather.setDemo(null);
  assert.equal(frame(),'snow');
  assert(flakes>60&&flakes<=208);
  assert.equal(sheets,2,'niebla, nubes y nieve comparten la misma textura y capa de luz');
  weather.setShared(null,false);
  assert.equal(frame(),'clear');
});

test('cada WAV comparte su carga y al cerrar se descartan las descargas en curso',async()=>{
  let fetches=0,decodes=0,release;
  const slow=new Promise(resolve=>{release=resolve;});
  class AudioContext{
    constructor(){this.state='running';}
    createGain(){return {gain:{},connect(){}};}
    async resume(){}
    async close(){this.state='closed';}
    async decodeAudioData(bytes){decodes++;return {bytes};}
  }
  const player=new Player({AudioContext,fetch:async url=>{
    fetches++;
    return {ok:true,arrayBuffer:()=>url.endsWith('contador-criss.wav')?slow:new ArrayBuffer(4)};
  }});
  await player.activate();
  const tick=player.loadBuffer('cleanup-tick');
  await player.activate();
  assert.equal(tick,player.loadBuffer('cleanup-tick'));
  await Promise.all(['start','throw','kick'].map(kind=>player.loadBuffer(kind)));
  assert.equal(fetches,4);
  assert.equal(decodes,3);
  player.destroy();
  release(new ArrayBuffer(4));
  assert.equal(await tick,null);
  assert.equal(decodes,3);
  assert.equal(player.bufferPromises.size,0);
});
