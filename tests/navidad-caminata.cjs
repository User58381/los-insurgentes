'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { STUDENT_FRAMES } = require('../engine');
const { approach, contact, strideBack, rig, draw } = require('../navidad-actor');
const near = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b);

test('La caminata frena en la fuente y cada zapato conserva su apoyo hasta el paso siguiente', () => {
  const marks = [.026,.08,.132,.183,.235,.292,.349];
  for(const [i,at] of marks.entries()){
    const m=approach(at);
    if(i<6) near(m.p,0);
    else near(m.p,1);
    const before=approach(at-1e-10);
    near(m.x,before.x);
    for(const index of [0,1]){
      const scale=238/207,ax=83.5,anchor=index?73:94;
      const x=a=>a.x+scale*(contact(a,index,anchor,ax,scale).dx+anchor-ax);
      near(x(m),x(before));
      if(i===6 || i%2!==index)continue;
      for(let j=0;j<=24;j++){
        const next=approach(at+(marks[i+1]-at)*j/24);
        near(x(m),x(next));
        near(contact(next,index,anchor,ax,scale).rise,0);
        assert.ok(next.x>=m.x && next.x<=376);
      }
    }
  }
  for(const p of [.349,.35,.4,.7,1]){
    const m=approach(p);
    near(m.x,376);near(m.step,0);
    for(const index of [0,1]) near(contact(m,index,index?45:74,61.5,238/214).dx,0);
  }
});

test('Al caminar hacia el pino se alternan los apoyos y ambos zapatos vuelven a la pose original', () => {
  for(const i of [0,1]) for(const p of [0,.24,.66,1]){
    const m=strideBack(p,i);
    near(m.dx,0); near(m.dy,0); near(m.rise,0);
  }
  let switches=[];
  for(let j=240;j<=660;j++){
    const u=j/1000,raised=[0,1].filter(i=>strideBack(u,i).rise>.001);
    assert.ok(raised.length<=1);
    if(raised.length && switches.at(-1)!==raised[0]) switches.push(raised[0]);
  }
  assert.deepEqual(switches,[1,0,1]);
});

// Registro de las capas dibujadas, sin requerir un navegador ni dependencias gráficas.
test('En los ocho uniformes se usan dos zapatos independientes y nunca se superpone el par en reposo', () => {
  for(let column=0;column<8;column++){
    const layers=[];
    function canvas(width,height){
      const strokes=[];
      const c=new Proxy({
        drawImage:(...args)=>strokes.push(args),
        createLinearGradient:()=>({addColorStop(){}}),
        createRadialGradient:()=>({addColorStop(){}})
      },{get:(ctx,key)=>ctx[key]||(()=>{})});
      const fig={width,height,strokes,getContext:()=>c};
      layers.push(fig);
      return fig;
    }
    const poses=STUDENT_FRAMES.map(row=>{
      const [,,w,h,ax,ay]=row[column];
      return {fig:{},w,h,ax,ay,column};
    });
    const pose=rig(poses,!!(column%2),canvas);
    const target=canvas(960,540).getContext('2d'),buffer=layers.find(layer=>layer.width===280 && layer.height===300);
    for(const [idx,start,last] of [[2,924,979],[3,2013,2051]]){
      const {w,h,fig}=poses[idx];
      const body=layers.find(layer=>layer.strokes.some(args=>args.length===3 && args[0]===fig));
      assert.ok(body);
      for(let frame=start;frame<=last;frame++){
        buffer.strokes.length=0;
        draw(target,pose,frame/24,3);
        const draws=buffer.strokes;
        const shoes=draws.filter(([img,x,y,width,height])=>width===w && y>h-30 && y+height===h);
        assert.equal(shoes.length,2,'uniforme '+column+', fotograma '+frame);
        assert.notEqual(shoes[0][0],shoes[1][0]);
        for(const [img,,,,rows,,,,dst] of shoes){
          assert.notEqual(img,body);
          assert.equal(rows,dst);
        }
        const torso=draws.filter(([img])=>img===body);
        assert.equal(torso.length,1);
        assert.ok(torso[0][4]<shoes[0][2]);
      }
    }
  }
});
