'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const G = require('../engine.js'), W = require('../mundo-online.js'), Weather = require('../weather.js');

test('dos dispositivos con relojes locales distintos ven la misma jugada y los mismos NPC', () => {
  let firstTime=100, secondTime=12000, woke=0;
  const first=W.create(()=>firstTime,()=>woke++,()=>{}), second=W.create(()=>secondTime,()=>{},()=>{});
  const a=G.createState(),b=G.createState();a.phase=b.phase='play';
  const epoch=1800000000000;
  const defaultBall={revision:0,kickedAt:0,goalAt:0,segments:[{t:0,x:605,y:285,vx:0,vy:0}]};
  const incoming={serverTime:epoch,ball:defaultBall,weather:null};
  first.receive(incoming,'a',100);second.receive(incoming,'b',12000);
  Object.assign(a.player,{x:606,y:286,facing:'right'});
  assert.equal(G.interact(a,first.kick),'ball');assert.equal(woke,1);
  const wire=first.request();assert.deepEqual(wire,{ballKick:{revision:0,dir:'right'}});
  assert.equal(first.kick('down'),false);
  // A snapshot already in flight before the button press must leave the kick pending.
  first.receive(incoming,'a',100,{});
  assert.deepEqual(first.request(),wire);
  const kicked={...incoming,ball:{revision:1,kickedAt:epoch,goalAt:epoch+1200,segments:[{t:0,x:605,y:285,vx:600,vy:0}]}};
  first.receive(kicked,'a',100,wire);second.receive(kicked,'b',12000,{});
  firstTime+=500;secondTime+=500;
  first.apply(a,G.canStand);second.apply(b,G.canStand);
  assert.ok(a.ball.x>830&&a.ball.x<870);
  assert.deepEqual(a.ball,b.ball);
  assert.deepEqual(a.classmates,b.classmates);
  assert.equal(a.classmates.length,G.STUDENTS.length);
  assert.ok(G.teachersInScene(a).length>0);
  // Engine cannot award the shared goal independently in every browser.
  G.tick(a,.04,{sharedWorld:true});
  const settled={...incoming,serverTime:epoch+1250,ball:{...defaultBall,revision:2},lastGoal:{at:epoch+1200,by:'a'}};
  firstTime+=750;secondTime+=750;
  for(const [client,state,self] of [[first,a,'a'],[second,b,'b']]){
    client.receive(settled,self);client.apply(state,G.canStand);client.apply(state,G.canStand);
    assert.equal(state.goals,self==='a'?1:0);
    assert.equal(state.points,0);assert.equal(state.events.filter(x=>x.type==='goal').length,1);
  }
  assert.deepEqual(first.request(),{});first.reset();assert.equal(first.kick('right'),false);
});

test('una réplica de clima alimenta el patio de todos y las demostraciones quedan identificadas', () => {
  const c=Weather.createController({now:()=>150000});
  const sample={code:63,temperature:13,precipitation:4,cloud:90,receivedAt:140000};
  c.setShared(sample,true);assert.equal(c.snapshot().condition.id,'rain');
  c.setDemo('fog');assert.equal(c.snapshot().source,'demo');
  c.setDemo(null);assert.equal(c.snapshot().condition.id,'rain');
  c.setShared(null,true);assert.equal(c.snapshot().condition,null);
  c.setShared(null,false);assert.equal(c.snapshot().inRoom,false);
});
