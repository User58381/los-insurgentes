'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const {readFileSync}=require('node:fs'),path=require('node:path');
const D=require('../cartas.js');
const source=name=>readFileSync(path.resolve(__dirname,'../'+name),'utf8');
const arcade=source('saltos-audio.js'),tables=source('recreo-mesas.js');
const clips=JSON.parse(arcade.split('const clips=')[1].split(';')[0]);
const flush=()=>new Promise(resolve=>setImmediate(resolve));

function setup({native=false,decode,enabled=true}={}){
  const played=[],paths=[],loaded=[],oldFX=[],active=new Set();
  const ctx={
    state:'running',currentTime:2,destination:{},decodeAudioData:decode||(()=>Promise.resolve({duration:17.46})),
    createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){},setTargetAtTime(){}}};},
    createBufferSource(){return {context:ctx,playbackRate:{value:1},connect(){},disconnect(){},
      start(at,t,len){active.add(this);record(t,len,at,this.playbackRate.value);},
      stop(){active.delete(this);this.onended?.();}
    };}
  };
  function record(t,len,at,rate){
    const name=Object.keys(clips).find(k=>clips[k][0]===t);
    played.push({name,t,len,at,rate});
  }
  const hooks={sound:()=>enabled,context:()=>native?null:ctx,fx:v=>oldFX.push(v)};
  const document={hidden:false,activeElement:null,getElementById:()=>null};
  const scope=vm.createContext({
    document,clearTimeout(){},setTimeout(){return 1;},Ajedrez:{reglas:{}},CartasInsurgentes:D,
    SchoolSala:{wake(){},cardTable:()=>true,recess:()=>true,tableName:()=>''},
    Audio:class {},VozNavidad:{createMedia(el){return {stop(){},async slice(url,start,end){
      paths.push(url);record(start,end-start,0,el.playbackRate);return true;
    }};}},
    async fetch(url){paths.push(url);return {ok:true,async arrayBuffer(){return new ArrayBuffer(1);}};},
    SchoolAssets:{url:key=>key+'?v=prueba',async load(file){loaded.push(file);vm.runInContext(arcade,scope);}}
  });
  scope.window=scope;vm.runInContext(tables,scope);
  const body={contains:()=>false,querySelector:()=>null,querySelectorAll:()=>[]};
  const table=scope.RecreoMesas.create({body,hooks,style(){},focus(){},icon:()=>''});
  const receive=async m=>{table.receive({current:m},table.request());await flush();};
  return {table,scope,ctx,loaded,played,paths,active,oldFX,receive,names:()=>played.map(v=>v.name)};
}
function frame(turn=0,last=null,fields={}){
  const cards={side:0,turn,winner:null,top:2,active:0,hand:[6,7,11,13,25,26],otherCount:6,stock:37,last,...fields};
  return {id:'mesa',kind:'diez',seats:['a','b'],seat:0,phase:'play',winner:null,cards};
}
test('Cartas · reutiliza el banco SMBX del maestro sin iniciar la música ni cargarlo en ajedrez',async()=>{
  const x=setup();
  x.table.start('ajedrez');await flush();assert.deepEqual(x.loaded,[]);x.table.stop();
  x.table.start('diez');await flush();assert.deepEqual(x.names(),[]);
  x.table.act('solo');await flush();
  assert.deepEqual(x.names(),['shoot','shoot','shoot','coin']);
  assert.ok(x.played.every((p,i)=>p.len===clips[p.name][1]&&(!i||x.played[i-1].at<p.at)));
  assert.ok(x.played[0].rate<x.played[1].rate&&x.played[1].rate<x.played[2].rate);
  const original=x.scope.SaltosAudio;vm.runInContext(arcade,x.scope);
  assert.equal(x.scope.SaltosAudio,original);
  await original.effectsBank(x.ctx);
  x.table.stop();x.table.start('diez');x.table.act('solo');await flush();
  assert.deepEqual(x.loaded,['saltos-audio.js']);
  assert.deepEqual(x.paths,['assets/audio/saltos/efectos.mp3?v=prueba']);
  assert.equal(x.names().length,8);assert.deepEqual(x.oldFX,[]);
});
test('Cartas · cambios confirmados, suma diez y última carta sin repetir en cada sondeo',async()=>{
  const x=setup();x.table.start('diez');await x.receive(frame());
  x.table.act('card',6);await flush();
  assert.equal(x.names().length,4);
  const ten=frame(1,{seat:0,card:6,count:0,previous:3,extra:true},{hand:[7]});
  await x.receive(ten);await x.receive(structuredClone(ten));await x.receive(structuredClone(ten));
  assert.deepEqual(x.names().slice(4),['kick','life','pause']);
  const taken=frame(2,{seat:1,card:11,count:2,previous:8,extra:true},{side:1,otherCount:3});
  await x.receive(taken);assert.deepEqual(x.names().slice(7),['jump','jump','life']);
  assert.ok(x.active.size<=6);
  const win={...frame(3,{seat:0,card:7,count:0,previous:2,extra:true}),winner:0,phase:'end'};
  await x.receive(win);await x.receive(structuredClone(win));
  assert.deepEqual(x.names().slice(10),['star']);assert.equal(x.active.size,1);
  x.table.stop();assert.equal(x.active.size,0);assert.deepEqual(x.oldFX,[]);
});
test('Cartas · elegir el ocho, cancelar y aplicar cinco tonos según el color',async()=>{
  const x=setup();x.table.start('diez');await x.receive(frame());
  x.table.act('card',7);await flush();assert.equal(x.names().at(-1),'pick');
  x.table.act('cancelColor');await flush();assert.equal(x.names().length,5);
  for(let c=0;c<5;c++)await x.receive(frame(c+1,{seat:1,card:7,count:0,previous:5,extra:false},{active:c}));
  const changes=x.played.slice(5);
  assert.equal(new Set(changes.map(p=>p.rate)).size,5);
  assert.ok(changes.every(p=>p.name==='wing'));
});
test('Cartas · se distingue robar una, pasar, recibir dos, y el aviso de una del rival',async()=>{
  const x=setup();x.table.start('diez');await x.receive(frame());
  await x.receive(frame(1,{seat:0,card:-1,count:1}));
  await x.receive(frame(2,{seat:1,card:-1,count:0}));
  await x.receive(frame(3,{seat:1,card:1,count:2},{otherCount:1}));
  await x.receive(frame(4,{seat:0,card:3,count:0},{otherCount:1}));
  assert.deepEqual(x.names().slice(4),['jump','bump','jump','jump','pause','kick']);
});
test('Cartas · cada participante escucha su resultado y también se detecta un final sin jugada',async()=>{
  for(const [reason,winner,name] of [['vacia',0,'star'],['vacia',1,'over'],['limite',-1,'item'],['salida',-1,'timeout'],['tiempo',-1,'timeout']]){
    const x=setup();x.table.start('diez');await x.receive(frame());
    const end={...frame(),phase:'end',reason,winner};
    await x.receive(end);await x.receive(end);
    assert.deepEqual(x.names().slice(4),[name]);
  }
});
test('Cartas · respeta el silencio, el segundo plano y el cierre durante una descarga',async()=>{
  const muted=setup({enabled:false});muted.table.start('diez');muted.table.act('solo');await flush();
  assert.deepEqual(muted.loaded,[]);assert.deepEqual(muted.names(),[]);
  let resolve;
  const late=setup({decode:()=>new Promise(ok=>{resolve=ok;})});
  late.table.start('diez');late.table.act('solo');await flush();late.table.stop();
  resolve({duration:17.46});await flush();assert.deepEqual(late.names(),[]);
  const x=setup();x.table.start('diez');await x.receive(frame());
  x.table.focusAudio(false);assert.equal(x.active.size,0);
  await x.receive(frame(1,{seat:1,card:1,count:2}));assert.equal(x.names().length,4);
  x.table.focusAudio(true);x.scope.document.hidden=true;
  await x.receive(frame(2,{seat:0,card:10}));assert.equal(x.names().length,4);
  x.scope.document.hidden=false;await x.receive(frame(3,{seat:1,card:10}));
  assert.equal(x.names().length,5);x.table.silence();assert.equal(x.active.size,0);
});
test('Cartas · si falta Web Audio o falla la decodificación se encadenan cortes nativos a velocidad original',async()=>{
  for(const options of [{native:true},{decode:async()=>{throw Error('MP3 nativo');}}]){
    const x=setup(options);x.table.start('diez');await x.receive(frame());
    await x.receive(frame(1,{seat:0,card:1,count:2,previous:8,extra:true}));
    assert.deepEqual(x.names(),['shoot','shoot','shoot','coin','jump','jump','life']);
    assert.ok(x.played.every(p=>Math.abs(p.len-clips[p.name][1])<1e-6&&p.rate===undefined));
    assert.ok(x.paths.every(p=>p==='assets/audio/saltos/efectos.mp3?v=prueba'));
  }
});
