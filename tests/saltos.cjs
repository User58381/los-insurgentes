'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const G=require('../saltos-engine.js');

function advance(s,frames,input={}) {
  for(let i=0;i<frames;i++) G.step(s,1/60,input);
}
function correct(s) {
  const q=s.challenge;
  return G.answer(s,q.answers.indexOf(q.a+q.b));
}

test('Sumas de 1 a 12, tres opciones cercanas, límite de tiempo y reintento',()=>{
  for (const random of [0,.25,.5,.75,.9999]) {
    const s=G.create({random:()=>random});
    advance(s,179);
    assert.equal(s.challenge,null);
    advance(s,1);
    const q=s.challenge;
    assert.equal(q.time,15);
    assert.ok([q.a,q.b].every(n=>n>=1&&n<=12));
    assert.equal(q.correct,q.a+q.b);
    assert.equal(new Set(q.answers).size,3);
    assert.ok(q.answers.every(n=>n>=1&&Math.abs(n-q.correct)<=4));
    assert.ok(q.answers.includes(q.correct));
    assert.equal(G.answer(s,3),false);
    assert.equal(s.challenge,q);
    advance(s,899);
    assert.ok(s.challenge);
    advance(s,1);
    assert.equal(s.challenge,null);
    assert.equal(s.events.at(-1).type,'timeout');
    assert.equal(s.events.at(-1).answer,q.correct);
    assert.ok(s.nextChallenge>=6 && s.nextChallenge<=12);
    assert.ok(s.enemies.some(e=>e.extra&&Math.abs(e.x-s.player.x)>100));
    assert.equal(s.lives,3);
    advance(s,s.nextChallenge*60);
    const wrong=s.challenge.answers.findIndex(n=>n!==s.challenge.correct);
    assert.equal(G.answer(s,wrong),false);
    assert.equal(s.events.at(-1).type,'wrong');
    assert.equal(s.correct,0);
  }
});

test('Un salto en el bloque central responde una sola vez, incluso con pocos cuadros',()=>{
  const s=G.create({random:()=>.42});
  s.viewWidth=336;
  advance(s,180);
  assert.equal(s.challenge.correct,s.challenge.answers[1]);
  assert.equal(s.challenge.blocks.length,3);
  for(let i=0;i<4;i++) G.step(s,.1,{jump:true});
  assert.equal(s.correct,1);
  assert.equal(s.challenge,null);
  assert.equal(G.answer(s,1),false);
  assert.equal(s.score,500);
  assert.equal(s.events.filter(e=>e.type==='correct').length,1);
});

test('Cada ronda de premios reparte poderes distintos y una flor o Yoshi desde los dos primeros aciertos',()=>{
  for(const n of [0,.33,.77,.99]) {
    const s=G.create({random:()=>n});
    let last;
    for(let bag=0;bag<2;bag++) {
      const powers=[];
      for(let i=0;i<6;i++) {
        advance(s,s.nextChallenge*60);
        assert.ok(correct(s));
        const e=s.events.at(-1);
        assert.notEqual(e.power,last);
        powers.push(e.power);
        last=e.power;
      }
      assert.deepEqual([...powers].sort(),['flower','magnet','mushroom','star','wing','yoshi']);
      assert.ok(powers.slice(0,2).some(key=>key==='flower'||key==='yoshi'));
    }
  }
  const s=G.create({random:()=>.99});
  s.lives=2; advance(s,180); correct(s);
  assert.equal(s.events.at(-1).power,'life');
  assert.equal(s.lives,3);
});

test('Yoshi alcanza al enemigo frontal, flota y no sigue comiendo tras caducar',()=>{
  const s=G.create({random:()=>.99});
  advance(s,180); correct(s);
  assert.equal(s.player.yoshi,16);
  advance(s,145,{axis:1});
  assert.ok(s.events.some(e=>e.type==='eat'));
  assert.equal(s.lives,3);
  advance(s,48,{jump:true});
  assert.ok(s.player.vy<=145);
  advance(s,14*60);
  assert.equal(s.player.yoshi,0);
});

test('Estrella, imán, ala y disparos automáticos con los controles básicos',()=>{
  const star=G.create({random:()=>.2});
  advance(star,180);correct(star);
  assert.equal(star.player.star,8);
  advance(star,165,{axis:1});
  assert.equal(star.lives,3);
  assert.ok(star.events.some(e=>e.type==='stomp'));
  const magnet=G.create({random:()=>.55});
  magnet.tokens.push({x:200,y:185},{x:196,y:186});
  magnet.coins=24;
  advance(magnet,180);correct(magnet);
  assert.equal(magnet.player.magnet,12);
  advance(magnet,1);
  assert.equal(magnet.coins,26);
  assert.deepEqual(magnet.events.filter(e=>e.type==='coin').map(e=>e.coins),[25,26]);
  const wing=G.create({random:()=>.4});
  advance(wing,180);correct(wing);
  assert.equal(wing.player.wing,12);
  advance(wing,16,{jump:true});advance(wing,4);
  advance(wing,16,{jump:true});advance(wing,4);
  advance(wing,1,{jump:true});
  assert.equal(wing.events.filter(e=>e.type==='jump'&&e.extra).length,1);
  const flower=G.create({random:()=>.75});
  advance(flower,180);correct(flower);
  assert.equal(flower.player.flower,12);
  advance(flower,85,{axis:1});
  assert.ok(flower.shots.length);
  advance(flower,60,{axis:1});
  assert.ok(flower.events.some(e=>e.type==='stomp'));
  assert.equal(flower.lives,3);
});

test('Un salto largo llega más alto. Una pulsación antes de aterrizar queda guardada',()=>{
  const high=G.create(), low=G.create();
  advance(high,26,{jump:true});
  advance(low,1,{jumpPressed:true});advance(low,25);
  assert.ok(high.player.y+40<low.player.y);
  advance(high,24);
  advance(high,8,{jump:true});
  assert.equal(high.events.filter(e=>e.type==='jump').length,2);
});

test('Las cajas de cada partida son independientes y solo entregan su contenido una vez',()=>{
  for(const [content,kind] of [[1,'coin'],[1182,'power'],[1186,'life']]) {
    const s=G.create(), b=s.platforms.find(b=>b.content===content && b.y>=100);
    s.player.x=b.x+3;
    advance(s,24,{jump:true});
    assert.ok(b.used);assert.equal(b.hidden,false);
    assert.ok(s.events.some(e=>e.type===kind));
    if(content===1182) assert.ok(s.player.shield);
    if(content===1186) assert.equal(s.lives,4);
    advance(s,36);
    advance(s,24,{jump:true});
    assert.equal(s.events.filter(e=>e.type===kind).length,1);
    assert.ok(G.create().platforms.some(c=>b.x===c.x&&c.y===b.y&&c.content===content));
  }
});

test('Las dos salas secretas tienen entrada sin botón extra y salida al recorrido principal',()=>{
  for(const level of [1,2]) {
    const s=G.create({level}), p=s.player;
    const pipe=s.warps.find(w=>w.dir==='down');
    if(level===2) advance(s,60,{axis:1});
    p.x=pipe.x+pipe.w/2-p.w/2; p.y=pipe.y+pipe.h-p.h; p.vx=p.vy=0;
    advance(s,37);
    assert.equal(s.events.filter(e=>e.type==='warp').length,level);
    assert.ok(s.segment.left<=pipe.toX && pipe.toX<s.segment.right);
    for(let f=0;f<260&&s.segment.left>pipe.x;f++) {
      const wait=level===1 ? f>=71 && f<120 : f<42;
      G.step(s,1/60,{axis:wait?0:1,jump:level===1&&f>=28&&f<42});
    }
    assert.equal(s.events.filter(e=>e.type==='warp').length,level+1);
    assert.ok(s.segment.left<=pipe.x&&pipe.x<s.segment.right);
    assert.ok(p.x>pipe.x);
  }
});

test('Caer gasta una vida y vuelve al punto de control. El fin de partida detiene la simulación',()=>{
  const s=G.create({level:3});
  const c=s.checkpoints[0];
  s.player.x=c.x; s.player.y=c.y-s.player.h;
  advance(s,1);
  assert.ok(c.active);
  for(let n=2;n>=0;n--) {
    s.player.y=271;
    advance(s,1);
    assert.equal(s.lives,n);
    if(n>0) assert.equal(s.player.x+s.player.w/2,c.x);
  }
  assert.equal(s.phase,'over');
  const t=s.time;
  advance(s,60,{axis:1});
  assert.equal(s.time,t);
  assert.equal(G.next(s),false);
});

// Input-only replays: no edits to position, lives, collisions or map. For the
// treetops, wait until the edge of each canopy and tap (don't hold) at x=1560.
for(const level of [1,2,3,4]) test('El nivel 1-'+level+' se puede terminar solo con dirección, saltos y sumas',()=>{
  const s=G.create({level,random:()=>.01}),p=s.player;
  const treetops=[334,488,690,840,975,1315,1560,1667,1770,2080,2280,2450,2600,2820,2910,3070,3230,3400,3550];
  let at=0,held=false;
  for(let i=0;i<60*40 && s.phase==='playing';i++) {
    if(s.challenge) correct(s);
    let jump=p.grounded ? !held : held && p.vy<0;
    if(level===2 && ((p.x>1430&&p.x<2350)||(p.x>4350&&p.x<5200))) jump=false;
    if(level===3) {
      if(p.grounded) {
        jump=p.x>=treetops[at];
        if(jump) at++;
      }
      if(at===7&&held) jump=false;
    }
    G.step(s,1/60,{axis:1,jump});
    held=jump;
  }
  assert.equal(s.phase,level===4?'won':'clear');
  assert.ok(s.score>=1000&&s.correct>=1&&s.lives>0);
  assert.ok(s.checkpoints[0].active);
  if(level===2) assert.equal(s.events.filter(e=>e.type==='warp').length,2);
  if(level===4) {
    assert.ok(s.bridgeDown);
    assert.ok(s.enemies.find(e=>e.kind==='boss').dead);
    assert.equal(G.next(s),false);
  } else {
    const score=s.score;
    assert.equal(G.next(s),true);
    assert.equal(s.level,level+1);
    assert.equal(s.score,score);
    assert.equal(s.phase,'playing');
  }
});
