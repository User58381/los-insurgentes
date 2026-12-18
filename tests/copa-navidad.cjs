'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const file=name=>fs.readFileSync(path.resolve(__dirname,'..',name));
const actors=()=>import('data:text/javascript;base64,'+file('copa-personas.js').toString('base64'));

test('Nochebuena conserva la variante y los detalles de oro, incluso en la vista lejana',async()=>{
  const P=await actors();
  for(const girl of [true,false])for(const gold of [true,false]){
    const actor={kind:'student',style:girl?'girl':'boy'};
    const look=Object.freeze(P.costume({actor,gold}));
    assert.equal(look.girl,girl);
    assert.equal(look.gold,gold);
    for(const dist of [5,21,34])for(const on of [true,false]){
      const colors=new Set();
      const block=(x,y,z,w,h,d,color)=>{
        assert.ok([x,y,z,w,h,d].every(Number.isFinite)&&Math.min(w,h,d)>0);
        colors.add(color);
      };
      P.drawActor(block,{x:0,y:0,z:0,gear:'noel',on,look,air:.2,walk:1,pace:.7,vy:2},3.2,dist);
      assert.ok(colors.has('df1539')&&colors.has('007766'));
      assert.equal(colors.has('ffcc35'),gold);
    }
  }
});

test('Los dibujos de los dos profesores se reconocen con y sin información de estilo',async()=>{
  const P=await actors();
  for(const [id,shirt] of [['angel','db1f30'],['emilio','342831']]){
    for(const style of [undefined,'boy','girl']){
      const look=P.costume({actor:{kind:'staff',id,style}});
      assert.equal(look.id,id);
      assert.equal(look.staff,true);
      assert.equal(look.girl,false);
      assert.equal(look.shirt,shirt);
    }
  }
});

test('El corto es breve, con inicio progresivo, audio AAC y video H.264',()=>{
  const video=file('assets/navidad/copa-navidad.mp4');
  const cover=file('assets/navidad/copa-navidad.webp');
  assert.equal(cover.toString('ascii',8,12),'WEBP');
  // Leer las cajas ISO BMFF de primer nivel para verificar que no se deba
  // descargar toda la película antes de localizar su índice.
  const boxes=new Map();
  for(let i=0;i<video.length;){
    const n=video.readUInt32BE(i);
    assert.ok(n>=8&&i+n<=video.length);
    boxes.set(video.toString('ascii',i+4,i+8),i);
    i+=n;
  }
  assert.ok(boxes.get('moov')<boxes.get('mdat'));
  const header=video.subarray(boxes.get('moov'),boxes.get('mdat'));
  assert.ok(header.includes('avc1')&&header.includes('mp4a'));
  const t=header.indexOf('mvhd')+4;
  assert.ok(t>3);
  const scale=t+(header[t]===1?20:12);
  const duration=header[t]===1?Number(header.readBigUInt64BE(scale+4)):header.readUInt32BE(scale+4);
  assert.ok(Math.abs(duration/header.readUInt32BE(scale)-465/24)<.01);
});
