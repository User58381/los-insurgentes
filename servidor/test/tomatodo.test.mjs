import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchSync} from '../src/partidas.mjs';
import api from '../src/sala.mjs';
import {testEnv} from './test-db.mjs';

function school(n=2, game='tomatodo') {
  const online=Array.from({length:n}, (_,i)=>({playerId:'p'+i}));
  const cache={};
  let now=1800000000000;
  function sync(i, cmd, fields={}) {
    return matchSync(cache,{v:1,id:cache.match?.id,cmd,...fields},'p'+i,online,now);
  }
  const lobby=sync(0,'create',{game});
  for(let i=1;i<n;i++) sync(i,'join');
  const intro=sync(0,'start');
  now=intro.startAt;
  return {sync,cache,lobby,intro,online,tick(ms){now+=ms;}};
}
function force(t,face) {
  t.mock.method(Math,'random',()=> (face+.5)/6);
}
function total(s) {
  assert.ok(s.chips.every(n=>Number.isInteger(n)&&n>=0));
  assert.ok(s.pot>=0);
  return s.chips.reduce((sum,n)=>sum+n,s.pot);
}
test('Mesa llena, turno autenticado, reintentos, observadores y animación',t=>{
  force(t,3);
  const {intro,online,sync,tick}=school(7);
  assert.equal(intro.count,6);
  assert.equal(intro.toma.pot,6);
  assert.equal(total(intro.toma),60);
  assert.equal(sync(6).toma,undefined);
  assert.equal(sync(6,'spin',{turn:1,actor:online[0].playerId}).toma,undefined);
  assert.deepEqual(sync(1,'spin',{turn:1}).toma,intro.toma);
  assert.deepEqual(sync(0,'score',{points:100,done:true}).toma,intro.toma);
  assert.deepEqual(sync(0,'spin',{turn:'1'}).toma,intro.toma);
  assert.deepEqual(sync(0,'spin',{turn:1,id:'otra-mesa'}).toma,intro.toma);
  const state=sync(0,'spin',{turn:1,face:2,winners:['p0'],pot:7}).toma;
  assert.equal(state.last.face,3);
  assert.equal(state.last.at,intro.startAt);
  assert.equal(state.last.id,'p0');
  assert.equal(state.pot,7);assert.equal(state.active,1);
  assert.deepEqual(state.last.chips,intro.toma.chips);
  assert.deepEqual(state.chips,[8,9,9,9,9,9]);
  assert.deepEqual(sync(0,'spin',{turn:1}).toma,state);
  tick(4599);
  assert.deepEqual(sync(1,'spin',{turn:2}).toma,state);
  tick(1);
  assert.equal(sync(1,'spin',{turn:2}).toma.turn,3);
});
[
  [[10,9,9],2], [[11,9,9],1], [[11,8,8],3],
  [[8,9,9],4], [[7,9,9],5], [[8,8,8],6]
].forEach(([chips,pot],face)=>{
  test('Cara '+face+' reparte las fichas y conserva el total',t=>{
    force(t,face);
    const {sync}=school(3);
    const state=sync(0,'spin',{turn:1}).toma;
    assert.equal(state.last.face,face);
    assert.deepEqual(state.chips,chips);
    assert.equal(state.pot,pot);
    assert.equal(total(state),30);
  });
});
test('Se toma solo lo disponible, se repone el centro y quien se queda a cero sale',t=>{
  force(t,1);
  const {cache,sync,tick}=school(3);
  Object.assign(cache.match.toma,{chips:[20,1,8],pot:1});
  const state=sync(0,'spin',{turn:1}).toma;
  assert.deepEqual(state.chips,[20,0,7]);
  assert.equal(state.active,2);assert.equal(total(state),30);
  tick(4600);assert.equal(sync(1,'spin',{turn:2}).toma.turn,2);
});
test('Un pago nunca deja saldo negativo. El resultado espera la caída de la pirinola',t=>{
  force(t,4);
  const {cache,sync,tick}=school();
  Object.assign(cache.match.toma,{chips:[1,9],pot:10});
  const state=sync(0,'spin',{turn:1}).toma;
  assert.deepEqual(state.chips,[0,9]);
  assert.deepEqual(state.winners,['p1']);
  assert.equal(total(state),20);
  tick(4599);assert.equal(sync(1).phase,'play');
  tick(1);assert.equal(sync(1).phase,'end');assert.equal(sync(1).winner,'p1');
});
test('Empate al poner todos su última ficha, sin reincorporar a quien ya salió',t=>{
  force(t,5);
  const {cache,sync,tick}=school(3);
  Object.assign(cache.match.toma,{chips:[1,0,1],pot:28});
  const state=sync(0,'spin',{turn:1}).toma;
  assert.deepEqual(state.chips,[0,0,0]);
  assert.deepEqual(state.winners,['p0','p2']);
  tick(4600);assert.equal(sync(2).winner,-1);
});
test('Turnos automáticos, pérdida de conexión y último en juego',t=>{
  force(t,2);
  const {online,sync,tick}=school(4);
  tick(19999);
  for(let i=0;i<4;i++)assert.equal(sync(i).toma.turn,1);
  tick(1);assert.equal(sync(2).toma.last.id,'p0');
  online.splice(1,1); // p1 se desconecta antes de su turno
  const state=sync(2).toma;
  assert.equal(state.active,2);assert.equal(state.chips[1],0);
  assert.equal(total(state),40);
  tick(4600);sync(2,'leave');sync(3,'leave');
  const end=sync(0);assert.equal(end.phase,'end');assert.equal(end.winner,'p0');
  assert.equal(total(end.toma),40);
});
test('Cinco vueltas de dos a seis, empate con más fichas y límite de giros',t=>{
  force(t,3);
  for(let n=2;n<=6;n++){
    const {sync,tick}=school(n);
    for(let i=0;i<n*5;i++){
      const state=sync(i%n,'spin',{turn:i+1}).toma;
      assert.equal(state.turn,i+2);
      assert.equal(total(state),10*n);
      tick(4600);
      for(let p=0;p<n;p++)sync(p);
    }
    const end=sync(0,'spin',{turn:n*5+1});
    assert.equal(end.phase,'end');
    assert.deepEqual(end.toma.winners,end.toma.ids);
    assert.equal(end.toma.last.turn,n*5);
    assert.equal(end.winner,-1);
  }
});
test('Una sesión del memorama admite más de dos minutos y termina al concluir ambos',()=>{
  for(const game of ['memoangel','memoemilio']){
    const {sync,tick}=school(2,game);
    assert.equal(sync(0).endAt,null);
    for(let i=0;i<20;i++){
      tick(25000);
      assert.equal(sync(0).phase,'play');
      assert.equal(sync(1).phase,'play');
    }
    assert.equal(sync(1,'score',{points:80,done:true}).phase,'play');
    const end=sync(0,'score',{points:95,done:true});
    assert.equal(end.phase,'end');assert.equal(end.winner,0);
    assert.deepEqual(end.score,[95,80]);
  }
});
test('La API comparte una mesa entre salones y conserva los puntos escolares separados',async t=>{
  const env=testEnv(['3A','6B'].map((classId,n)=>({classId,rows:[{id:'ID0000000'+n,displayName:n?'Nombre2':'Nombre1'}]})));
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const call=async body=>(await api.fetch(new Request('https://sala.test/api/sala',{
    method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(body)
  }),env)).json();
  const a=await call({action:'join',studentId:'ID00000000'});
  const b=await call({action:'join',studentId:'ID00000001'});
  const sync=(session,cmd,fields={})=>call({action:'sync',token:session.token,x:300,y:300,dir:'down',
    room:session===a?'classroom':'classroom6b',match:{v:1,cmd,...fields}});
  const before=await sync(a);
  const {match:{id}}=await sync(a,'create',{game:'tomatodo'});
  await sync(b,'join',{id});
  await sync(a,'start',{id});
  now+=3000;
  const turn=await sync(a,'spin',{id,turn:1});
  assert.equal(turn.match.toma.turn,2);
  assert.deepEqual(turn.match.toma,(await sync(b)).match.toma);
  assert.doesNotMatch(JSON.stringify(turn.match),/Nombre|ID0000000/);
  assert.deepEqual(turn.totals,before.totals);
});
