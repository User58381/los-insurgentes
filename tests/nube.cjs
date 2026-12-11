'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const game=require('../engine.js'), chars=require('../characters.js'), Save=require('../adventure-save.js');
const {create,pack,unpack,intervals}=require('../cloud-save.js');
const key='a'.repeat(64), other='b'.repeat(64);
const empty={rev:0,seq:0,data:null};
const validate=p=>Save.validate(game,chars,p);
function demo(x=500){
  const s=game.createState();
  chars.selectStudent(game,s,{group:'6B',displayName:'Nube',avatar:'girl'});
  s.started=true;
  s.player.x=x;
  return validate(Save.capture(s));
}
function setup(){
  let time=0;
  const entries=new Map(), localStorage={getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v),removeItem:k=>entries.delete(k)};
  const label={dataset:{}},button={};
  const cloud=create({localStorage,document:{getElementById:id=>id==='cloud-status'?label:button}},()=>time);
  const start=(remote=empty,p=null,records={})=>{cloud.begin(key,remote,40);return cloud.hydrate(key,p,records,validate);};
  return {cloud,start,label,button,localStorage,tick:dt=>{time+=dt;}};
}
test('primera visita, espera de bienvenida, migración y reintento sin duplicar una copia',()=>{
  const {cloud,start,tick,label,button}=setup();
  assert.equal(start(),null);
  const p=demo(); cloud.stage(key,{...p,started:false});
  assert.equal(cloud.packet(true),null);
  cloud.stage(key,p); assert.equal(button.disabled,false);
  tick(3999);assert.equal(cloud.packet(),null);
  tick(1);const sent=cloud.packet();assert.equal(sent.seq,1);
  assert.equal(sent.data.points,undefined);
  assert(!JSON.stringify(sent.data).includes(key));
  cloud.acknowledge(sent,null);assert.equal(label.dataset.state,'pending');
  tick(intervals.retry-1);assert.equal(cloud.packet(),null);tick(1);
  assert.equal(cloud.packet(),sent);
  cloud.acknowledge(sent,{seq:1,rev:1});
  assert.equal(label.dataset.state,'ok');assert(button.disabled);
  assert.equal(cloud.packet(true),null);
  const recovered=start({rev:1,seq:1,data:sent.data});
  assert.equal(recovered.progress.points,40);
  assert.equal(recovered.progress.position.x,p.position.x);
  assert.equal(cloud.packet(true),null);
});
test('el guardado del equipo anterior no revierte lo avanzado ni restituye un logro tras un reinicio confirmado',()=>{
  const {cloud,start}=setup();
  const old=demo(120);old.completed.field=true;
  start(empty,old);
  const first=cloud.packet(true);cloud.acknowledge(first,{seq:1,rev:1});cloud.end();
  const latest=demo(333);latest.completed.classroom=true;
  const next=start({seq:0,rev:3,data:pack(latest,{})},old);
  assert.equal(next.progress.position.x,333);
  assert(!next.progress.completed.field);
  assert(next.progress.completed.classroom);assert.equal(cloud.packet(true),null);
});
test('conflicto entre equipos: conserva la ubicación confirmada más reciente y los logros compatibles sin sumar victorias',()=>{
  const {cloud,start}=setup();
  const p=demo(400);
  p.challenges.romina={won:true,best:42,wins:8};
  p.completed.field=true;
  start(empty,p,{'insurgentes-pacman-record-v1':'{"highScore":930}'});
  const a=cloud.packet(true);cloud.acknowledge(a,{seq:1,rev:1});
  const local=demo(550);local.completed.field=true;
  local.challenges.romina={won:true,best:100,wins:9};
  cloud.stage(key,local);
  cloud.end();
  const latest=demo(710);latest.completed.fountain=true;
  latest.challenges.romina={won:true,best:90,wins:12};
  const restored=start({rev:2,seq:0,data:pack(latest,{})},local,{'insurgentes-pacman-record-v1':'{"highScore":930}'});
  assert.equal(restored.progress.position.x,710);
  assert(restored.progress.completed.field&&restored.progress.completed.fountain);
  assert.deepEqual(restored.progress.challenges.romina,{won:true,best:100,wins:12});
  assert.deepEqual(cloud.packet(true).data.pac,[930,9]);
});
test('pregunta y récords vuelven sin reenviar respuestas ni datos personales',()=>{
  const {cloud,start}=setup();
  const p=demo();p.quiz={station:'fountain',index:1,correct:true,awarded:true,feedback:'local'};
  const records={'insurgentes-theater-record-v1':'{"easy":22,"hard":44,"offsetMs":-10,"mode":"hard"}'};
  start(empty,p,records); const sent=cloud.packet(true);
  assert(!Object.hasOwn(sent.data.quiz,'feedback'));
  const result=unpack(sent.data,20);
  assert.deepEqual(JSON.parse(result.records['insurgentes-theater-record-v1']),JSON.parse(records['insurgentes-theater-record-v1']));
  assert.equal(result.progress.quiz.index,1);
  assert(result.progress.quiz.awarded);
  cloud.end();cloud.begin(other,empty,0);cloud.hydrate(other,null,{},validate);
  cloud.stage(key,p);cloud.acknowledge(sent,{seq:sent.seq,rev:100});
  assert.equal(cloud.packet(true),null);
});
test('recupera lo pendiente al regresar sin revisión más reciente y conserva la última confirmación al recibir mensajes desordenados',()=>{
  const {cloud,start,label}=setup();
  start(empty,demo(101));const first=cloud.packet(true);
  cloud.acknowledge(first,{seq:1,rev:1});
  cloud.stage(key,demo(202));const second=cloud.packet(true);
  cloud.end();
  const pending=start({rev:1,seq:1,data:first.data},demo(202));
  assert.equal(pending.progress.position.x,202);
  const retry=cloud.packet(true);
  cloud.acknowledge(second,{seq:2,rev:2});
  assert.notEqual(label.dataset.state,'ok');
  cloud.stage(key,demo(303));const newest=cloud.packet(true);
  cloud.acknowledge(newest,{seq:newest.seq,rev:3});
  cloud.acknowledge(retry,{seq:retry.seq,rev:2});
  assert.equal(cloud.packet(true),null);
  assert.equal(label.dataset.state,'ok');
});
test('58 jugadores durante 5 horas: sin envíos en reposo y un máximo de 200 copias por alumno solo por movimiento',()=>{
  const {cloud,start,tick}=setup(),p=demo(500);
  start({seq:0,rev:1,data:pack(p,{})});
  let saves=0;
  for(let i=0;i<9000;i++){
    tick(2000);
    assert.equal(cloud.packet(),null);
  }
  for(let i=0;i<9000;i++){
    tick(2000);
    cloud.stage(key,demo(350+i%300));
    const sent=cloud.packet();
    if(sent){saves++;cloud.acknowledge(sent,{seq:sent.seq,rev:1+saves});}
  }
  assert(saves>=190 && saves<=200);
  assert(saves*58<=11600);
  assert.equal(cloud.packet(true)?.data.x,649);
});
