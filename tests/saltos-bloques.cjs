'use strict';
// Run with node tests/saltos-bloques.cjs. Exercise the real maps and engine.
const assert = require('node:assert/strict');
const E = require('../saltos-engine.js');
const tick = 1/120;
let cases = 0;

function start(width, correct, level=1, spot) {
  // Place the correct answer at each possible index via the normal shuffle.
  const draws = [.4,.6,.3,.7,correct===2 ? .1 : .9,correct===1 ? .1 : .9];
  const s = E.create({level,random:()=>draws.shift() ?? .5});
  s.viewWidth = width;
  if(spot) {
    const [x,y] = spot;
    Object.assign(s.player,{x:x-9,y:y-23,invuln:4});
    s.segment = s.segments.find(z=>x>=z.left && x<z.right);
    s.camX = x-100;
    s.camY = Math.min(0,y-149);
    s.nextChallenge = 0;
  }
  for(let i=0;i<360 && !s.challenge;i++) E.step(s,tick);
  if(level===4 && !spot) {
    // No quiz until all three answers fit after the entrance stairs.
    assert.equal(s.challenge,null);
    assert(!s.events.some(e=>e.type==='question'));
    for(let i=0;i<120 && !s.challenge;i++) E.step(s,tick,{axis:1});
    assert.equal(s.challenge.time,15);
    assert.equal(s.events.filter(e=>e.type==='question').length,1);
  }
  const q = s.challenge;
  assert.equal(q.answers[correct],q.a+q.b);
  assert.equal(new Set(q.answers).size,3);
  return s;
}

function walk(s,target,rotate) {
  const row = s.challenge.blocks;
  for(let i=0;i<135;i++) {
    if(rotate && i===16) s.viewWidth = s.viewWidth===274 ? 600 : 274;
    const dx = target-(s.player.x+9);
    E.step(s,tick,{axis:Math.abs(dx)>9 ? Math.sign(dx) : 0});
    assert.equal(s.challenge.blocks,row,'The row moved before the jump');
    assert(row[0].x>=s.camX && row[2].x+row[2].w<=s.camX+s.viewWidth);
  }
  assert(Math.abs(s.player.x+9-target)<=9);
}

function check(s,index,jump,rotate=false,short=false) {
  const q = s.challenge, b = q.blocks[index], ok = q.answers[index]===q.correct;
  if(jump) {
    assert.equal(q.blocks.length,3);
    walk(s,b.x+b.w/2,rotate);
    E.step(s,.12,short ? {jumpPressed:true} : {jump:true});
    if(short) E.step(s,.12);
  } else {
    assert.equal(E.answer(s,index),ok);
  }
  assert.equal(s.challenge,null);
  assert.equal(E.answer(s,index),false,'A repeated tap submitted twice');
  const events = s.events.filter(e=>['correct','wrong','timeout'].includes(e.type));
  assert.equal(events.length,1);
  const e = events[0];
  assert.equal(e.type,ok ? 'correct' : 'wrong');
  assert.equal(e.index,index);
  assert.equal(e.byJump,jump);
  assert.equal(e.hitBlock,b||null);
  assert.equal(e.answer,q.correct);
  assert.equal(Boolean(e.power),ok);
  assert.equal(s.correct,Number(ok));
  cases++;
}

for(const width of [274,285,300,320,360,375,390,400,412,440,480,540,600])
  for(const correct of [0,1,2])
    for(const index of [0,1,2])
      for(const jump of [true,false]) check(start(width,correct),index,jump);

for(const width of [274,600])
  for(const index of [0,1,2])
    for(const level of [1,2,3,4]) check(start(width,index,level),index,true,true);

// Low ceiling, pipes, short ledge and castle. Even a short tap must work.
for(const [level,x,y] of [[1,408,222],[2,2604,222],[3,1092,6],[3,684,30],[4,252,150],[4,1092,126]])
  for(const index of [0,1,2])
    for(const tall of [true,false]) {
      const s = start(274,index,level,[x,y]);
      s.player.shield = tall;
      check(s,index,true,false,true);
    }

// Leave the row with a jump. Touch stays available in the air, the same
// answers return on landing and the announcement is made only once.
for(const tap of [false,true]) {
  const s = start(274,2), q = s.challenge, answers=[...q.answers];
  for(let i=0;i<120 && s.player.x+9<210;i++) E.step(s,tick,{axis:1});
  E.step(s,.12,{jump:true,axis:1});
  assert.equal(q.blocks.length,0);
  assert.equal(s.challenge,q);
  if(tap) check(s,2,false);
  else {
    for(let i=0;i<120 && !q.blocks.length;i++) E.step(s,tick);
    assert.equal(q.blocks.length,3);
    assert.deepEqual(q.answers,answers);
    assert(q.time<14);
    assert.equal(s.events.filter(e=>e.type==='question').length,1);
    check(s,2,true);
  }
}

{
  const s = start(274,1), q = s.challenge;
  // A brush between two answers or an automatic upward bounce must not score.
  s.player.x = q.blocks[1].x-10;
  E.step(s,.12,{jump:true});
  assert.equal(s.challenge,q);
  for(let i=0;i<120;i++) E.step(s,tick);
  s.player.x = q.blocks[1].x+14;
  s.player.vy = -490;
  E.step(s,.12);
  assert.equal(s.challenge,q);
  for(let i=0;i<120;i++) E.step(s,tick);
  // Exiting the row releases the camera and eventually the timer expires.
  for(let i=0;i<145;i++) E.step(s,tick,{axis:1});
  assert(s.camX>150);
  assert.equal(s.challenge,q);
  for(let i=0;i<1600 && s.challenge;i++) E.step(s,tick);
  assert.equal(s.events.filter(e=>e.type==='timeout').length,1);
  assert.equal(s.correct,0);
  cases++;
}
{
  const s = E.create();
  s.player.flower=5;
  s.enemies[0].x=s.player.x+100;
  E.step(s,.1);
  assert.equal(s.events.filter(e=>e.type==='shoot').length,1);
  cases++;
}
console.log(cases+' block checks passed');
