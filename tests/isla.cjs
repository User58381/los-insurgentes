'use strict';
const {test,before}=require('node:test');
const assert=require('node:assert/strict');
let B,M,Net;
before(async()=>{
  [B,M,Net]=await Promise.all([import('../servidor/src/isla-base.mjs'),import('../isla-motor.js'),import('../isla-red.js')]);
});
test('isla · la portada deja un blanco libre y visible en las dos orientaciones',()=>{
  const engine=M.createEngine(B);
  for(const ratio of [320/568,390/844,412/839,1,1366/768,844/390]){
    const c=engine.camera(ratio,.16),a=engine.pick(c,.5,.55);
    assert.ok(a);assert.ok(B.buildable(a.adj));assert.ok(!engine.intersects(a.adj));
    assert.deepEqual(a.normal,[0,1,0]);
    const p=engine.p;
    const [x]=engine.project(c,p.x,p.y+1.45,p.z);
    const [left]=engine.project(c,p.x+.42,p.y+1.45,p.z);
    assert.ok(x<left&&left<.5,'El alumno no tapa el blanco');
  }
  assert.equal(engine.pick(engine.camera(1,0),.5,0),null);
  assert.equal(engine.high(48,57),4);
});
test('isla · apilar en cualquier cara, límites y escenario permanente',()=>{
  const w=M.createEngine(B),k=B.cell(48,4,52);
  const initial=w.voxels.slice();
  for(const key of [B.cell(48,4,57),B.cell(0,6,8),B.cell(50,8,28),B.cell(34,2,46),B.cell(34,36,46)])w.set(key,5);
  assert.deepEqual(w.voxels,initial);
  w.set(k,5);
  const front=w.cast([48.5,4.5,55.4],[0,0,-1],4);
  assert.equal(front.key,k);assert.deepEqual(front.normal,[0,0,1]);assert.equal(front.adj,k+B.N);
  const top=w.cast([48.5,10,52.5],[0,-1,0],8);
  assert.equal(top.key,k);assert.equal(top.adj,k+B.PLANE);
  w.set(top.adj,32);assert.equal(w.high(48,52),6);
  w.set(k,0);w.set(top.adj,0);assert.deepEqual(w.voxels,initial);
});
test('isla · física sin atravesar paredes, vuelo, salida de un encierro y llegada a una azotea',()=>{
  const w=M.createEngine(B),{p}=w;
  for(const y of [4,5,6])w.set(B.cell(48,y,54),5);
  for(let i=0;i<50;i++)w.move(.05,0,1,false,false);
  assert.ok(p.z>55&&p.z<55.5);assert.equal(p.y,4);
  w.flight();
  for(let i=0;i<150;i++)w.move(.06,0,0,true,false);
  assert.equal(p.y,B.H+3);
  w.warp(48.5,54.5);assert.equal(p.y,7);
  w.set(B.cell(48,7,54),3);w.resolve();assert.equal(p.y,8);
  w.warp(48.5,55.5);assert.equal(p.y,4);assert.equal(p.fly,false);
  w.move(.05,0,0,true,false);assert.ok(p.y>4);
  for(let i=0;i<75;i++)w.move(.03,0,0,false,false);
  assert.equal(p.y,4);assert.ok(p.on);
  w.home();assert.deepEqual([p.x,p.y,p.z],B.SPAWN);
});
test('isla · cada semilla del mapa da la misma geometría, sin divergencias servidor/cliente',()=>{
  const w=M.createEngine(B);
  for(let z=0;z<B.N;z++)for(let x=0;x<B.N;x++){
    const top=B.height(x,z);
    assert.ok(w.read(x,top-1,z));assert.equal(B.buildable(B.cell(x,top-1,z)),false);
    for(const y of [top,top+1,top+5,35]){
      if(B.buildable(B.cell(x,y,z)))assert.equal(w.read(x,y,z),0);
    }
  }
  for(const [k,m] of B.scenery()){assert.equal(w.voxels[k],m);assert.equal(B.buildable(k),false);}
});
function example(edit){
  const E=M.createEngine(B),messages=[];
  const school={islandSlot:()=>null,wake(){},editIsland:edit};
  const net=Net.connect(B,E,school,{}, {},m=>messages.push(m),()=>{});
  net.start();
  const frame=(rev,changes=[],props={},req=net.request())=>net.receive({rev,changes,people:[],edit:true,...props},req,()=>null);
  frame(0);
  return {E,net,frame,messages};
}
test('isla · los recibos adelantados no se comen la edición de otro dispositivo',async()=>{
  const a=B.cell(49,4,51),b=a+1;
  const {E,net,frame}=example(async edits=>{
    assert.deepEqual(edits,[[a,13,0]]);
    return {rev:2,receipts:[[a,13,1,2,0]]};
  });
  assert.ok(net.place(a,13));assert.equal(net.place(a,5),false);await net.flush();
  assert.equal(net.request().rev,0);assert.equal(net.pending.size,0);
  frame(2,[[b,7,0,1],[a,13,1,2]]);
  assert.equal(E.voxels[b],7);assert.equal(E.voxels[a],13);assert.equal(net.get(b).mine,false);
  frame(3,[[a,0,0,3]]);assert.equal(E.voxels[a],0);net.dispose();
});
test('isla · desconexión, reintento y conflicto restauran la versión de la sala',async()=>{
  const k=B.cell(49,4,51);let i=0;
  const {E,net,frame,messages}=example(async()=>{
    if(!i++)throw Error('corte de red');
    return {rev:1,receipts:[[k,7,0,1,2]]};
  });
  net.place(k,5);await net.flush();
  assert.equal(net.pending.size,1);assert.equal(E.voxels[k],5);
  frame(1,[[k,7,0,1]]);await net.flush();
  assert.equal(net.pending.size,0);assert.equal(E.voxels[k],7);assert.equal(net.get(k).mine,false);
  assert.match(messages.at(-1),/compañero/);
  const old=net.request();net.stop();net.start();
  frame(2,[[k,0,0,2]],{},old);assert.equal(E.voxels[k],7);assert.equal(net.ready,false);
  frame(0,[],{reset:true,edit:false});assert.equal(E.voxels[k],0);assert.equal(net.place(k,10),false);net.dispose();
});
test('isla · si un maestro retira un bloque en tránsito, la respuesta anterior no lo restaura',async()=>{
  const k=B.cell(49,4,51);
  let done;
  const {E,net,frame}=example(()=>new Promise(resolve=>{done=resolve;}));
  net.place(k,6);const started=net.flush();
  frame(2,[[k,0,0,2]]);done({receipts:[[k,6,1,1,0]]});await started;
  assert.equal(E.voxels[k],0);net.dispose();
});
