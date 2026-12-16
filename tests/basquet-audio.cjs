'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.resolve(__dirname,'../'+f),'utf8');
const clips=JSON.parse(read('saltos-audio.js').split('const clips=')[1].split(';')[0]);
function court(slow=false){
  let clock=0,tick=null,stopped=0,loads=0;
  const log=[],music=[],elements=new Map();
  const el=s=>{
    if(!elements.has(s))elements.set(s,{
      style:{},classList:{toggle(){},remove(){}},setAttribute(){},removeAttribute(){},
      getContext(){return {drawImage(){}};}
    });
    return elements.get(s);
  };
  const root={
    RecreoArte:{court(){},ball(){},hoop(){},star(){},dot(){}},
    MusicaMesas:{play:on=>music.push(on)},
    performance:{now:()=>clock},matchMedia:()=>({matches:slow}),
    requestAnimationFrame(fn){tick=fn;return 1;},cancelAnimationFrame(){tick=null;}
  };
  root.window=root;vm.runInNewContext(read('recreo-retos.js'),root);
  const game=root.RecreoRetos.basketball({querySelector:el},{player(){}},{
    warm(){loads++;},silence(){stopped++;},
    play(cue,finish=false){
      for(const [name,volume,delay=0,rate=1] of cue){
        assert.ok(clips[name],name);
        assert.ok(volume>0&&volume<.5);
        log.push({name,time:clock+delay*1000,rate,finish});
      }
    }
  });
  function advance(t){clock+=t;const draw=tick;tick=null;draw?.();}
  function release(i,aim){
    game.shoot();
    const zone=el('#rec-meter span').style;
    const target=aim==='hit'?(parseFloat(zone.left)+parseFloat(zone.width)/2)/100:aim==='long' ? .96 : .12;
    advance((slow?2350:1330-i*80)*target);game.shoot();
  }
  function shot(i,aim){
    release(i,aim);
    for(let ms=0;ms<1160;ms+=10)advance(10);
    advance(1);
  }
  return {game,log,music,el,advance,shot,release,loads:()=>loads,stopped:()=>stopped,names:()=>log.map(e=>e.name)};
}

test('cinco canastas suben de tono, cierran la música y celebran una sola vez',()=>{
  for(const reduced of [false,true]){
    const x=court(reduced);
    assert.deepEqual(x.music,[true]);assert.equal(x.loads(),1);
    for(let n=0;n<5;n++){
      x.shot(n,'hit');
      assert.equal(x.el('#rec-count').textContent,(n+1)+' de 5 canastas');
    }
    assert.deepEqual(x.names(),[...Array.from({length:5},()=>['pick','kick','jump','coin','stomp']).flat(),'star','life']);
    const rates=x.log.filter(e=>e.name==='coin').map(e=>e.rate);
    assert.ok(rates.every((r,i)=>i===0?r===1:r>rates[i-1]));
    assert.deepEqual(x.music,[true,false]);assert.ok(x.log.at(-1).finish);
    assert.equal(x.el('#rec-shot-msg').textContent,'¡Ronda perfecta!');
    x.advance(3200);x.game.shoot();assert.equal(x.stopped(),1);
    assert.deepEqual(x.music,[true,false,true]);assert.equal(x.el('#rec-count').textContent,'0 de 5 canastas');
  }
});

test('el golpe del tablero pertenece al tiro largo y la racha vuelve al tono inicial tras fallar',()=>{
  const x=court();
  ['hit','hit','long','short','hit'].forEach((a,i)=>x.shot(i,a));
  const by=name=>x.log.filter(e=>e.name===name);
  assert.equal(by('stomp').length,5);
  assert.equal(by('bump').length,1);
  const from=by('kick')[2].time;
  assert.ok(by('bump')[0].time>from+300&&by('bump')[0].time<from+710);
  assert.ok(Math.abs(by('stomp')[2].time-from-923)<11);
  assert.equal(by('coin')[0].rate,by('coin')[2].rate);
  assert.equal(x.names().at(-1),'life');assert.equal(x.el('#rec-count').textContent,'3 de 5 canastas');
});

test('la ronda de práctica da un aviso suave y salir antes del rebote corta los efectos',()=>{
  const x=court();
  for(let i=0;i<5;i++)x.shot(i,'short');
  assert.equal(x.names().at(-1),'pause');assert.ok(!x.names().includes('coin'));
  x.game.shoot();x.release(0,'long');x.advance(90);const before=x.log.length;
  x.game.stop();x.advance(1450);assert.equal(x.log.length,before);assert.equal(x.stopped(),2);
});

test('al reanudar tras un cuadro muy tardío se conserva el marcador y se descartan los sonidos pasados',()=>{
  const x=court();
  x.release(0,'hit');x.advance(4000);
  assert.equal(x.el('#rec-count').textContent,'1 de 5 canastas');
  assert.deepEqual(x.names(),['pick','kick','jump']);
});
