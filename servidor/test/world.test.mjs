import {test} from 'node:test';
import assert from 'node:assert/strict';
import {testEnv} from './test-db.mjs';
import {readWorld} from '../src/world.mjs';

const a={memberHash:'member-azul',group:'3A',playerId:'primero'};
const b={memberHash:'member-rojo',group:'6B',playerId:'segundo'};
const now=1800000000000;
const here={room:'outside',x:605,y:286,dir:'right'};
const kick={...here,ballKick:{revision:0,dir:'right'}};

test('un solo balón, elementos de la cancha compartidos y crédito único al autor real',async()=>{
  const env=testEnv();
  assert.equal((await readWorld(env,a,here,now)).ball.revision,0);
  const [one,two]=await Promise.all([readWorld(env,a,kick,now+10),readWorld(env,b,kick,now+10)]);
  assert.equal(one.ball.revision,1);
  assert.deepEqual(one.ball,two.ball);
  const intercept=await readWorld(env,b,{...here,room:'classroom',ballKick:{revision:1,dir:'right'}},now+350);
  assert.deepEqual(intercept.ball,one.ball);
  const far=await readWorld(env,b,{...here,x:1155,y:715,ballKick:{revision:1,dir:'right'}},now+550);
  assert.deepEqual(far.ball,one.ball);
  const due=one.ball.goalAt+5;
  const [settled, duplicate]=await Promise.all([readWorld(env,b,here,due),readWorld(env,a,here,due)]);
  assert.equal(settled.ball.revision,2);assert.deepEqual(settled.ball,duplicate.ball);
  assert.equal(settled.ball.segments[0].x,605);
  const original=settled.lastGoal.by===a.playerId?a:b;
  const awards=env.DB.prepare('SELECT member_hash,group_id,points FROM sala_awards').all().results;
  assert.equal(awards.length,1);assert.equal(awards[0].member_hash,original.memberHash);
  assert.equal(awards[0].group_id,original.group);assert.equal(awards[0].points,20);
});

test('un segundo jugador puede interceptar el balón y evitar el gol anterior',async()=>{
  const env=testEnv();
  const first=await readWorld(env,a,kick,now);
  const second=await readWorld(env,b,{room:'outside',x:730,y:285,dir:'up',ballKick:{revision:1,dir:'up'}},now+220);
  assert.equal(second.ball.revision,2);assert.equal(second.ball.goalAt,0);
  assert.ok(second.ball.segments.length>1,'rebote en la línea de fondo');
  const old=await readWorld(env,a,kick,first.ball.goalAt+200);
  assert.deepEqual(old.ball,second.ball);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_awards').first().n,0);
});

test('el clima de una observación se comparte en los dos jugadores sin frenar el movimiento',async()=>{
  const env=testEnv([],{WORLD_WEATHER:'1'});
  const data={temperature:13,code:45,cloud:80,precipitation:0,receivedAt:now};
  env.DB.prepare('INSERT INTO sala_shared_weather(slot,next_check,observation) VALUES(1,?,?)')
    .bind(now+900000,JSON.stringify(data)).run();
  assert.deepEqual((await readWorld(env,a,here,now)).weather,data);
  assert.deepEqual((await readWorld(env,b,here,now+1000)).weather,data);
});
