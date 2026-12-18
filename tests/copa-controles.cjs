'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const load=name=>import('data:text/javascript;base64,'+fs.readFileSync(path.join(__dirname,'..',name)).toString('base64'));
const modules=Promise.all([import('../servidor/src/copa-motor.mjs'),load('copa-controles.js'),load('copa-graficos.js'),load('copa-escena.js')]);

test('La palanca tolera la desviación de un pulgar y respeta diagonales y pasos cortos',async()=>{
  const [,C]=await modules;
  assert.deepEqual(C.stickVector(.05,-.04,true),[0,0]);
  assert.deepEqual(C.stickVector(.16,.77,true),[0,1]);
  assert.deepEqual(C.stickVector(-.8,.11,true),[-1,0]);
  const [x,z]=C.stickVector(1,1,true);
  assert.ok(Math.abs(x-z)<1e-6&&Math.hypot(x,z)<1.001);
  assert.ok(C.stickVector(.4,0,false)[0]<C.stickVector(.4,0,true)[0]);
});

test('Cada cartel conduce a su propio carril. El motor juzga la respuesta solo al llegar',async()=>{
  const [M,C]=await modules;
  for(const start of [0,1,2])for(const lane of [0,1,2])for(const answer of [0,1,2]){
    const p=Object.assign(M.racePlayer(),{x:M.center(start),z:-22,cp:22});
    let crossed=false;
    for(let t=0;t<4200;t+=M.STEP){
      const [x,f]=C.towardLane(M,p,lane);
      M.stepRace(p,{x,f,jump:false},t,{answer});
      assert.equal(p.y,0);
      if(!p.tries)continue;
      crossed=true;
      assert.equal(M.doorway(p.x),lane);
      if(lane===answer)assert.equal(p.door.pick,lane);
      else{assert.equal(p.fx.mode,'wrong');assert.equal(p.correct,0);}
      break;
    }
    assert.ok(crossed);
  }
});

test('Elegir un cartel no salta los obstáculos ni entrega la corona',async()=>{
  const [M,C]=await modules;
  for(const gate of [1,2,5]){
    const s=gate===1?32:gate===2?65:146;
    const p=Object.assign(M.racePlayer(),{z:-s,gate,route:1,cp:s-1});
    for(let t=0;t<5000&&!p.fx;t+=M.STEP){
      const [x,f]=C.towardLane(M,p,1);
      M.stepRace(p,{x,f,jump:false},t,{answer:1});
    }
    assert.equal(p.finish,0);assert.equal(p.gate,gate);
    assert.ok(p.fx,'Hay que saltar a mano');
  }
});

test('Los 256 trayectos del piso llegan caminando sin saber cuál es la respuesta',async()=>{
  const [M,C]=await modules;
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
    const p=M.runner(...M.site(i));
    for(let t=0;t<3300;t+=M.STEP){
      const [x,f]=C.towardTile(M,p,j);
      assert.ok(Math.hypot(x,f)<1.00001);
      M.stepFloor(p,{x,f,jump:false},t,false);
      assert.ok(Math.hypot(p.vx,p.vz)<5.64);
    }
    assert.equal(M.cell(p.x,p.z),j);
    assert.deepEqual(C.towardTile(M,p,j),[0,0]);
    assert.equal(p.y,0);
  }
});

test('El tablero respeta los márgenes de los controles y mantiene los dieciséis centros en pantalla',async()=>{
  const [M,,G,S]=await modules;
  for(const [width,height] of [[320,480],[412,839],[980,1798],[667,375],[800,1280],[1280,720],[3840,2160]]){
    const playArea={top:.235,bottom:.71};
    const cam=S.lens(G,M,{stage:1,p:{},playArea},width,height);
    for(const x of [-6,6])for(const z of [-6,6]){
      const [left,top]=G.project(cam,x,0,z);
      assert.ok(left>.01&&left<.99&&top>playArea.top&&top<playArea.bottom);
    }
    for(let i=0;i<16;i++){
      const [x,z]=M.site(i),[u,v]=G.project(cam,x,.112,z);
      assert.ok(u>0&&u<1&&v>playArea.top&&v<playArea.bottom);
    }
  }
});
