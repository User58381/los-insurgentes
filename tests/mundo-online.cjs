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

const sixth = Array.from({length:31},(_,i)=>({
  id:'s6b-'+String(i+1).padStart(2,'0'), style:i%2?'boy':'girl', name:'Prueba privada'
}));

test('6.º B tiene 31 recorridos sincronizados en patio y salón, fuera de puertas y muebles',()=>{
  const s=G.createState(),walked=new Set(),seen=new Set();
  for(const scene of ['outside','classroom6b']){
    s.scene=scene;
    const count=scene==='outside'?13:18;
    const staff=G.teachersInScene(s);
    const entrances=scene==='outside'?[G.EMILIO_DOOR,G.CLASSROOM_DOOR,G.SCOREBOARD]:[{x:640,y:721},{x:618,y:205}];
    for(let t=0;t<30;t+=.25){
      const actors=G.classmatesInScene(s,sixth,t),students=actors.filter(a=>a.groupCode==='6B');
      assert.equal(students.length,count);
      assert.deepEqual(students,G.classmatesInScene(s,sixth,t).filter(a=>a.groupCode==='6B'));
      for(const actor of students){
        assert.equal(actor.name,undefined);
        assert(G.canStand(scene,actor.x,actor.y));
        assert(entrances.every(p=>Math.hypot(actor.x-p.x,actor.y-p.y)>70));
        assert([...actors,...staff].every(p=>p.id===actor.id||Math.hypot(actor.x-p.x,actor.y-p.y)>39));
        if(actor.walking)walked.add(actor.id);
        seen.add(actor.id);
      }
    }
  }
  assert.equal(seen.size,31);assert.equal(walked.size,31);
  s.scene='classroom';assert.equal(G.classmatesInScene(s,sixth).length,G.STUDENTS.length);
  s.scene='classroom6b';assert.deepEqual(G.classmatesInScene(s),[]);
});

test('al entrar o salir solo cambia el doble de cada jugador, sin mover a los demás',()=>{
  const s=G.createState();
  const first=G.STUDENTS[1].id;
  for(const scene of ['outside','classroom','classroom6b']){
    s.scene=scene;
    const before=G.classmatesInScene(s,sixth,7);
    s.activeCharacters=new Set([first,sixth[0].id,sixth[30].id]);
    const during=G.classmatesInScene(s,[...sixth,sixth[0],null,{id:'s6b-00'},{id:'s6b-32'}],7);
    assert.deepEqual(during,before.filter(actor=>!s.activeCharacters.has(actor.id)));
    assert(during.length<before.length);
    s.activeCharacters.clear();
    assert.deepEqual(G.classmatesInScene(s,sixth,7),before);
  }
});

test('las misiones permanecen en su sitio sin duplicar al compañero que entró en línea',()=>{
  const s=G.createState();G.start(s);G.finishWelcome(s);
  s.activeCharacters=new Set(G.STUDENTS.map(a=>a.id));
  assert.equal(G.classmatesInScene(s).length,0);
  assert(G.teachersInScene(s).length);
  for(const actor of G.challengeActors(s)){
    if(actor.id==='criss')continue;
    assert(actor.station);
    Object.assign(s.player,{x:actor.x,y:actor.y});
    assert.equal(G.nearby(s).id,'challenge-'+actor.id);
  }
  for(const id of ['oliver','romina']){
    const host=s.classmates.find(a=>a.id===id);host.x+=14;
    const sign=G.classmateAnchor(s,id);
    assert(sign.station);assert.equal(sign.x,host.homeX);
    Object.assign(s.player,{x:sign.x,y:sign.y});
    assert.equal(G.nearby(s).id,id);
    s.activeCharacters.delete(id);
    assert.equal(G.classmateAnchor(s,id),host);
  }
});
