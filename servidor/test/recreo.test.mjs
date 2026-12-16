import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {testEnv} from './test-db.mjs';
import {prepare} from '../armar-config.mjs';
import server from '../src/sala.mjs';
import {SalaEscolar} from '../src/worker.mjs';
import {tableSync} from '../src/mesas.mjs';
const roster=[
  {classId:'3A',rows:[{id:'ID00000001',displayName:'Sol',characterId:'sol',avatar:'girl'},{id:'ID00000003',displayName:'Luz',characterId:'luz',avatar:'boy'}]},
  {classId:'6B',rows:[{id:'ID00000002',displayName:'Mar',characterId:'s6b-03',avatar:'boy'}]}
];
const origin='https://user58381.github.io';
const move={action:'sync',x:250,y:230,dir:'up',room:'outside'};
async function setup(){
  const sources=roster.map(({classId})=>({classId,spreadsheetId:'t-'+classId,gid:'0'}));
  const env=testEnv([],{SCHOOL_CONFIG:prepare(sources,roster)});
  const send=async(data,from=origin)=> (await server.fetch(new Request('https://sala.test/api/sala',{method:'POST',headers:{Origin:from},body:JSON.stringify(data)}),env)).json();
  const login=n=>send({action:'join',studentId:'ID0000000'+n});
  const [a,b,c]=await Promise.all([1,2,3].map(login));
  assert.equal(a.recreo,1);assert.equal(c.ok,true);
  return {send,login,env,a,b,c};
}
test('frases cerradas, una por intervalo, habitación, avatar y traje en ambos transportes',async()=>{
  const {send,env,a,b}=await setup();
  for(const greeting of ['mensaje',42,{},['hola'],'constructor','   '])
    assert.equal((await send({...move,token:a.token,greeting})).code,'invalid_request');
  assert.equal((await send({...move,token:a.token,greeting:'cancha',gold:true})).spoken,true);
  assert.equal((await send({...move,token:a.token,greeting:'pino',gold:true})).spoken,false);
  const observer=await send({...move,token:b.token});
  assert.equal(observer.players[0].greeting,'cancha');
  assert.equal(observer.players[0].avatar,'girl');
  assert.ok(!JSON.stringify(observer.online).includes('cancha'));
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,connections:new WeakMap()});
  const sock={send(t){this.data=JSON.parse(t)},deserializeAttachment(){},serializeAttachment(){},close(){}};
  await room.webSocketMessage(sock,JSON.stringify({...move,token:b.token,compact:1}));
  assert.deepEqual(sock.data.moves[0].slice(6),[1,'cancha']);
  await send({...move,room:'classroom',token:a.token});
  assert.equal((await send({...move,token:b.token})).players.length,0);
  assert.equal((await send({...move,token:b.token,room:'classroom'})).players[0].greeting,null);
});
test('tabla de mi grupo, con los puntos ya registrados, sin IDs ni filas ajenas',async()=>{
  const {send,a,b,c,env}=await setup();
  for(const user of [a,b,c,c])assert.equal((await send({action:'score',token:user.token,key:'trompo-win',eventId:crypto.randomUUID()})).ok,true);
  await send({action:'leave',token:c.token});
  const result=await send({action:'classBoard',token:a.token,group:'6B'});
  assert.equal(result.group,'3A');
  assert.deepEqual(result.rows,[{name:'Luz',me:false,points:40},{name:'Sol',me:true,points:20}]);
  assert.deepEqual((await send({action:'classBoard',token:b.token})).rows,[{name:'Mar',me:true,points:20}]);
  assert.equal((await send({action:'classBoard',token:c.token})).code,'expired');
  assert.equal((await send({action:'classBoard',token:a.token},'https://otra.test')).code,'forbidden');
  const guest='INV-FFEEDDCC';
  env.GUEST_ACCESS=createHash('sha256').update(guest).digest('hex');
  const visitor=await send({action:'join',studentId:guest,avatar:'girl'});
  assert.ok(visitor.token);
  for(const action of ['classBoard','pine'])assert.equal((await send({action,token:visitor.token})).code,'forbidden');
});
test('el pino se recupera por perfil y no interviene en las doce estrellas ni en el oro',async()=>{
  const {send,login,a,b,env}=await setup();
  assert.equal((await send({action:'pine',token:a.token})).design,null);
  for(const design of ['','texto','123451230','123451234',123451233,'1111111111'])
    assert.equal((await send({action:'pine',token:a.token,design})).code,'invalid_request');
  assert.equal((await send({action:'pine',token:a.token,design:'123451232'})).ok,true);
  const renewed=await login(1);
  assert.equal((await send({action:'pine',token:renewed.token})).design,'123451232');
  assert.equal((await send({action:'pine',token:b.token})).design,null);
  assert.equal((await send({action:'pine',token:a.token})).code,'expired');
  for(const table of ['sala_holiday_2026','sala_gold_2026','sala_awards'])assert.equal(env.DB.prepare('SELECT COUNT(*) n FROM '+table).first().n,0);
});
function lab(){
  const room={},online=['a','b','c','d'].map(playerId=>({playerId}));
  let time=1000;
  const run=(who,req={})=>tableSync(room,req,who,online,++time);
  function pair(kind,who='a',other='b'){
    const {current:{id}}=run(who,{op:'create',kind});
    assert.ok(run(other,{op:'list'}).tables.some(t=>t[0]===id));
    assert.equal(run(other,{op:'join',id,kind}).current.seat,1);
    return id;
  }
  return {run,pair,tick:t=>time+=t,online};
}
test('dos mesas a la vez, control del turno y mate real sin mover por el rival',()=>{
  const {run,pair}=lab();
  const id=pair('ajedrez');
  pair('colores','c','d');
  const play=(who,turn,from,to)=>run(who,{op:'move',id,turn,from,to}).current;
  assert.equal(play('b',0,53,45).board.turn,0);
  assert.equal(play('a',0,52,12).board.turn,0);
  assert.equal(play('a',0,53,45).board.turn,1);
  assert.equal(play('a',0,53,45).board.turn,1);
  assert.equal(play('b',1,12,28).board.turn,2);
  assert.equal(play('a',2,54,38).board.turn,3);
  const last=play('b',3,3,39);
  assert.equal(last.phase,'end');assert.equal(last.reason,'mate');assert.equal(last.winner,1);
  assert.equal(run('c').current.board,undefined);
  assert.equal(run('a').current.winner,1);
});
test('cartas ocultas, no hay tercero en una mesa, el servidor resuelve cada tirada',()=>{
  const {run,pair}=lab();
  const id=pair('colores'),m=run('a').current.cards;
  assert.equal(m.hand.length,5);
  assert.ok(!m.deck&&!m.hands&&!m.discard);
  const third=run('c',{op:'join',id,kind:'colores'});
  assert.equal(third.current,null);assert.equal(third.error,'ocupada');
  assert.equal(run('a',{id,op:'move',card:99,pile:0,turn:0}).current.cards.turn,0);
  for(let t=0;t<80;t++){
    const who=t%2?'b':'a',s=run(who).current.cards;
    const fit=(a,b)=>Math.floor((a%20)/5)===Math.floor((b%20)/5)||a%5===b%5;
    let card=s.hand.find(n=>s.lanterns.some(x=>fit(n,x)));
    let pile=card===undefined?-1:s.lanterns.findIndex(x=>fit(card,x));
    const cmd={id,op:'move',card:card??s.hand[0],pile,turn:t};
    const result=run(who,cmd).current;
    assert.equal(result.cards.turn,t+1);assert.equal(run(who,cmd).current.cards.turn,t+1);
    if(result.phase==='end'){assert.ok(result.winner!==null);return;}
  }
  assert.fail('Falta fin de ronda');
});
test('mesa desocupada al salir, cerrar por inactividad o perder sesión',()=>{
  const {run,tick,pair,online}=lab();
  const id=pair('ajedrez');
  run('a',{op:'leave',id});assert.equal(run('a').current,null);
  assert.equal(run('b').current.reason,'salida');
  tick(95000);assert.equal(run('b').current,null);
  pair('colores');online.shift();assert.equal(run('b').current.reason,'salida');
  pair('ajedrez','c','d');tick(301000);assert.equal(run('c').current.reason,'tiempo');
});
test('la sala usa la sesión y no acepta el jugador que intenta elegir el cliente',async()=>{
  const {send,a,b,c}=await setup();
  const frame=(who,op,more={})=>send({...move,token:who.token,table:{v:1,kind:'ajedrez',op,...more}});
  const {table:{current}}=await frame(a,'create',{actor:b.playerId});
  const {id}=current;
  assert.deepEqual(current.seats,[a.playerId]);
  assert.deepEqual((await frame(b,'list')).table.tables,[[id,'ajedrez',a.playerId]]);
  assert.equal((await frame(b,'join',{id})).table.current.seat,1);
  assert.equal((await frame(a,'move',{id,turn:0,from:52,to:36})).table.current.board.turn,1);
  assert.equal((await frame(c,'move',{id,turn:1,from:12,to:28,actor:b.playerId})).table.current,null);
  assert.equal((await frame(b,'list')).table.current.board.turn,1);
  await send({action:'leave',token:b.token});
  assert.equal((await frame(a,'list')).table.current.reason,'salida');
});
