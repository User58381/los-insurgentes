'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {readFileSync}=require('node:fs'),path=require('node:path');
const T=require('../pino-cancha.js'),A=require('../pino-arte.js'),G=require('../engine.js');
const fresh=(rev=0,changes=[])=>{
  const pieces=T.initial.slice();
  for(const [i,id] of changes)pieces[i]=id;
  return {rev,pieces};
};
function client(t,config){
  const sync=T.createSync({delay:60000,...config});
  t.after(()=>sync.stop());return sync;
}
test('cancha · catálogo, tamaños y diseño compatibles con la sala',()=>{
  const source=readFileSync(path.resolve(__dirname,'../servidor/src/sala.mjs'),'utf8');
  assert.deepEqual(JSON.parse(source.match(/const initialCourtTree=(\[[\d,]+\])/)[1]),T.initial);
  assert.ok(T.valid(fresh()));
  assert.equal(A.positions.length,16);
  assert.equal(A.sections.length,8);
  assert.equal(A.names.length,41);
  assert.equal(new Set(A.names).size,A.names.length);
  for(const family of [A.tops,A.ribbons,A.strings])assert.equal(new Set(family).size,6);
  for(const [x,y] of A.positions)assert.ok(x>=13&&y>=13&&x<=A.W-13&&y<=A.H-13);
  for(let i=0;i<18;i++)for(let id=-1;id<=42;id++)
    assert.equal(T.validSlot(i,id),i<15?id>=0&&id<=40:id>0&&id<=6);
  for(const wrong of [null,{},fresh(-1),fresh(.5),fresh(1,[[15,0]]),fresh(1,[[16,7]]),
    fresh(1,[[1,'18']]),fresh(3,[[6,'dibujo']]),{rev:0,pieces:new Array(18)},{rev:0,pieces:[...T.initial,1]}])
    assert.equal(T.valid(wrong),false);
});
test('cancha · visitas y sesiones en espera solo observan el diseño',async t=>{
  const send=()=>assert.fail('no debe enviar');
  const guest=client(t,{writer:false,send}),school=client(t,{send});
  assert.equal(school.edit(0,40),false);
  guest.receive(fresh());assert.equal(guest.view().writer,false);
  assert.equal(guest.edit(0,23),false);assert.equal(guest.edit(15,4),false);
  guest.receive(fresh(3,[[10,14]]));assert.equal(guest.view().pieces[10],14);
  await guest.flush();assert.equal(guest.view().pending,0);
  school.receive(fresh());assert.equal(school.view().writer,true);
  for(const [i,id] of [[0,1],[0,41],[0,'texto'],[0,.5],[1,-1],[15,0],[18,1],[-1,1]])assert.equal(school.edit(i,id),false);
  await school.flush();assert.equal(school.view().pending,0);
});
test('cancha · conserva solo el último toque por rama y combina revisiones distintas',async t=>{
  const sent=[],next=fresh(6,[[0,20],[3,0],[11,34],[17,5]]);
  const s=client(t,{async send(changes){sent.push(changes);return {court:next,conflicts:[]};}});
  s.receive(fresh(4));
  for(let i=2;i<=20;i++)assert.equal(s.edit(0,i),true);
  assert.equal(s.edit(0,20),false);
  s.edit(3,0);
  const other=fresh(5,[[11,34]]);s.receive(other);other.pieces[11]=1;
  s.edit(17,5);
  assert.equal(s.view().pending,3);assert.deepEqual(s.view().pieces,next.pieces);
  await s.flush();assert.deepEqual(sent,[[[0,20,4],[3,0,4],[17,5,5]]]);
  assert.equal(s.view().status,'saved');assert.equal(s.view().pending,0);
  assert.equal(s.receive(fresh(2)),false);assert.equal(s.receive(fresh(6)),false);
  s.view().pieces[11]=0;assert.deepEqual(s.view().pieces,next.pieces);
});
test('cancha · un toque nuevo mientras se guarda viaja después de la confirmación',async t=>{
  let release;const sent=[];
  const s=client(t,{send(changes){
    sent.push(changes);
    if(sent.length===1)return new Promise(resolve=>{release=resolve;});
    return {court:fresh(2,[[1,25],[2,20]]),conflicts:[]};
  }});
  s.receive(fresh());s.edit(1,24);const first=s.flush();
  s.edit(1,25);s.edit(2,20);await s.flush();assert.equal(sent.length,1);
  release({court:fresh(1,[[1,24]]),conflicts:[]});await first;
  assert.equal(s.view().pending,2);assert.equal(s.view().pieces[1],25);
  await s.flush();assert.deepEqual(sent,[[[1,24,0]],[[1,25,1],[2,20,0]]]);
  assert.equal(s.view().pending,0);assert.equal(s.revision(),2);
});
test('cancha · dos personas eligen una rama, se conserva la primera y se avisa a la segunda',async t=>{
  const sent=[];const a=fresh(8,[[0,38],[1,27]]);
  const s=client(t,{send(changes){
    sent.push(changes);return sent.length===1?{court:a,conflicts:[0]}:{court:fresh(9,[[0,10],[1,27]]),conflicts:[]};
  }});
  s.receive(fresh(6));s.edit(0,10);s.edit(1,27);await s.flush();
  assert.deepEqual(s.view().pieces,a.pieces);
  assert.equal(s.view().status,'conflict');assert.equal(s.view().pending,0);
  s.edit(0,10);await s.flush();
  assert.deepEqual(sent[1],[[0,10,8]]);assert.equal(s.view().pieces[0],10);
});
test('cancha · una respuesta atrasada no reemplaza el diseño más reciente',async t=>{
  let release;
  const s=client(t,{send:()=>new Promise(resolve=>{release=resolve;})});
  s.receive(fresh());s.edit(3,10);const f=s.flush();
  s.receive(fresh(2,[[3,39],[5,33]]));
  release({court:fresh(1,[[3,10]]),conflicts:[]});await f;
  assert.equal(s.revision(),2);assert.equal(s.view().pieces[3],39);assert.equal(s.view().pieces[5],33);
});
test('cancha · reintentos tras un corte o una respuesta incompleta, sin perder ramas ajenas',async t=>{
  const sent=[];
  const s=client(t,{send(list){
    sent.push(list);
    if(sent.length===1)throw Error('sin red');
    if(sent.length===2)return {court:null};
    return {court:fresh(2,[[0,14],[4,40]]),conflicts:[]};
  }});
  s.receive(fresh());s.edit(0,14);await s.flush();
  assert.equal(s.view().status,'error');assert.equal(s.view().pieces[0],14);
  s.receive(fresh(1,[[4,40]]));await s.flush();assert.equal(s.view().pending,1);
  await s.flush();assert.equal(s.view().pending,0);assert.equal(s.view().pieces[4],40);
  assert.deepEqual(sent,Array(3).fill([[0,14,0]]));
});
test('cancha · descarta un cambio rechazado y detiene la cola al cambiar de cuenta',async t=>{
  let calls=0;
  const s=client(t,{send(){calls++;throw Object.assign(Error('caducó'),{status:401});}});
  s.receive(fresh());s.edit(0,14);await s.flush();
  assert.equal(s.view().status,'blocked');assert.equal(s.view().pieces[0],T.initial[0]);
  assert.equal(s.view().pending,0);
  s.edit(2,6);s.stop();await s.flush();assert.equal(calls,1);
  assert.equal(s.edit(0,39),false);assert.equal(s.receive(fresh(5)),false);
});
test('Emilio en 6.º B da la estrella de sumas y conserva los otros retos',()=>{
  const state=G.createState();state.phase='play';state.scene='classroom6b';
  Object.assign(state.player,{x:167,y:345,walking:true});
  assert.equal(G.nearby(state).id,'emilio');
  assert.equal(G.interact(state),'emilio');assert.equal(state.player.walking,false);
  assert.equal(state.quiz.station,'fountain');assert.equal(G.emilioSums(state),false);
  for(const q of G.QUESTIONS.fountain){assert.equal(G.answer(state,q.answer),true);assert.equal(G.nextQuestion(state),true);}
  assert.deepEqual(state.completed,{fountain:true,field:false,classroom:false});assert.equal(state.points,20);
  assert.equal(state.quiz,null);assert.equal(G.emilioSums(state),true);assert.equal(state.quiz.awarded,true);
});
