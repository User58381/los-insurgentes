'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const flush=()=>new Promise(resolve=>setImmediate(resolve));

async function game(t){
  const [M,A,Q,net]=await Promise.all([
    import('../servidor/src/copa-motor.mjs'),import('../servidor/src/copa-mates.mjs'),
    import('../servidor/src/copa-partida.mjs'),
    import('data:text/javascript;base64,'+Buffer.from(read('copa-red.js')).toString('base64'))
  ]);
  let now=2000;
  t.mock.method(performance,'now',()=>now);
  const events=[],updates=[],pending=[];
  const link={
    isFast:()=>true,
    cut(){},
    call(cmd){
      if(cmd.op==='leave')return Promise.resolve({left:true});
      return new Promise(resolve=>pending.push({cmd,resolve}));
    }
  };
  const play=net.createPlay({M,A,Q},link,s=>updates.push(s),err=>events.push(err));
  const frame={id:'ensayo',seat:'asiento',slot:0,rev:1,ack:0,elapsed:3800,t:800,end:8000,
    stage:2,round:0,index:0,phase:'play',limit:56000,moves:[null],roster:[{girl:true}],
    p:M.arenaPlayer(0,1,true),q:{text:'7 + 7',options:['13','14','15']},qv:0,ring:M.roller()};
  return {play,pending,events,updates,frame,advance:ms=>now+=ms};
}

test('Salto y respuesta con retraso, máximo dos solicitudes. Un acuse viejo no hace retroceder el juego',async t=>{
  const {play,pending,frame,advance,events}=await game(t);
  const ready=play.command('solo',{game:'roller',format:'normal'});
  pending.shift().resolve(frame);await ready;
  play.tick(advance(15));assert.equal(pending.length,1);
  advance(38);play.input(0,0,true,2);
  assert.equal(pending.length,2);assert.equal(pending[1].cmd.jump,true);
  assert.equal(pending[1].cmd.pick,2);assert.equal(pending[1].cmd.seq,2);
  assert.ok(play.tick(advance(48)).p.y>0);
  play.input(0,0,false,1);play.tick(advance(52));assert.equal(pending.length,2);
  pending[1].resolve({...frame,ack:2,t:938,elapsed:3938,seat:undefined});await flush();
  pending[0].resolve({...frame,ack:1,t:884,elapsed:3884,seat:undefined});await flush();
  assert.equal(play.current().ack,2);assert.equal(play.current().t,938);
  play.tick(advance(25));assert.equal(pending[2].cmd.pick,1);
  assert.equal(pending[2].cmd.jump,false);
  play.leave();pending[2].resolve({...frame,ack:3});await flush();
  assert.equal(play.current(),null);assert.deepEqual(events,[]);
});

test('Práctica local con avatar femenino, traje y acompañante, sin red ni avance durante suspensión',async t=>{
  const {play,pending,advance}=await game(t);
  play.startLocal({level:'3A',game:'race',format:'practice',slots:12},{girl:true,gear:'owl',pet:'penguin'});
  const s=play.current();
  assert.equal(s.roster.length,12);assert.equal(s.roster[0].girl,true);
  assert.equal(s.roster[0].gear,'owl');assert.equal(s.roster[0].pet,'penguin');
  assert.ok(s.roster.slice(1).every(r=>r.cpu));assert.equal(s.points,0);
  play.clear();advance(17000);play.clear();play.tick(advance(25));
  assert.equal(play.current().t,20);assert.deepEqual(pending,[]);
  play.leave();assert.equal(play.current(),null);
});

test('Carga al elegir la tarjeta, manifiesto completo, sin dependencias de construcción ni guardados de saldo locales',()=>{
  const page=read('index.html'),boot=read('saltos-ui.js'),manifest=JSON.parse(read('version.json'));
  const names=Object.keys(manifest.assets).filter(f=>/(^|\/)copa[-.]/.test(f));
  assert.ok(names.includes('copa-prueba.html'));assert.ok(names.includes('assets/copa-portada.webp'));
  for(const part of ['motor','mates','partida'])assert.ok(names.includes('servidor/src/copa-'+part+'.mjs'));
  assert.match(page,/id="arcade-copa"/);
  assert.doesNotMatch(page,/<script[^>]+src="copa-/);
  assert.match(boot,/async function startCup/);
  assert.doesNotMatch(names.join(' '),/vestidor\.mjs|copa\.mjs|isla/i);
  for(const file of names.filter(s=>/\.(?:m?js|html|css)$/.test(s))){
    const data=read(file);
    assert.doesNotMatch(data,/isla[-_.]|islandEdit|sala_isla|localStorage\.setItem\([^\n]*(?:balance|puntos|wallet|oro|gold|earned)/i);
    assert.doesNotMatch(data,/\beval\s*\(|new Function\s*\(/);
  }
  assert.doesNotMatch(read('copa-prueba.html'),/api\/sala|sala-online\.js|\.workers\.dev/);
});

const browserModule=file=>import('data:text/javascript;base64,'+Buffer.from(read(file)).toString('base64'));
test('Solo abre la hoja del cruce autorizado, tanto para el corredor como para los demás',async()=>{
  const M=await import('../servidor/src/copa-motor.mjs');
  const S=await browserModule('copa-escena.js');
  for(const g of [0,4])for(const pick of [0,1,2]){
    const face=M.DOOR_FACE-M.GATES[g],x=M.center(pick);
    const a={x,z:face},v={actors:[a],t:1180};
    const result=()=>[0,1,2].map(i=>S.doorOpening(M,v,g,i));
    const closed=[0,0,0],open=closed.map((_,i)=>Number(i===pick));
    assert.deepEqual(result(),closed);
    a.door={at:1100,pick};assert.deepEqual(result(),open.map(n=>n*.5));
    a.doorClock=1100;assert.deepEqual(result(),closed);
    delete a.doorClock;delete a.door;
    a.doorAt=1100;assert.deepEqual(result(),open.map(n=>n*.5));
    v.t+=100;assert.deepEqual(result(),open);
    a.online=false;assert.deepEqual(result(),closed);a.online=true;
    a.z=-M.GATES[g];a.doorAt=0;assert.deepEqual(result(),open);
    a.z-=.65;
    a.gate=g+1;assert.deepEqual(result(),closed);
    delete a.gate;a.fx={mode:'void'};assert.deepEqual(result(),closed);
    delete a.fx;a.spin=-5.2;assert.deepEqual(result(),closed);
    a.spin=0;a.x=2.2;assert.deepEqual(result(),closed);
    a.x=M.center((pick+1)%3);a.z=-M.GATES[g]-M.DOOR_EXIT;
    assert.deepEqual(result(),closed);
  }
});
test('En las dos puertas se ven los tres números incluso desde la orilla en vertical y horizontal',async()=>{
  const [M,S,G]=await Promise.all([import('../servidor/src/copa-motor.mjs'),browserModule('copa-escena.js'),browserModule('copa-graficos.js')]);
  for(const [w,h] of [[320,568],[412,839],[860,390],[1200,820]])for(const x of [-6.6,-4.4,0,4.4,6.6]){
    for(const gate of [0,4])for(const gap of [M.DOOR_FACE,2,4,7]){
      const line=M.GATES[gate],p={x,y:0,z:gap-line,gate};
      const cam=S.lens(G,M,{p,stage:0,ground:0},w,h);
      const xs=[0,1,2].map(i=>G.project(cam,M.center(i),3.698,-line)[0]);
      assert.ok(xs[0]>0&&xs[2]<1&&xs[0]<xs[1]&&xs[1]<xs[2],w+' '+x+' '+gap+' '+xs);
    }
  }
});
test('La señal de salto aparece antes del peligro y no pide saltar en los trampolines automáticos',async()=>{
  const M=await import('../servidor/src/copa-motor.mjs');
  for(const h of M.challenges.slice(1)){
    const p={...M.racePlayer(),z:-(h.s-2.16),gate:M.challenges.indexOf(h)};
    assert.deepEqual(M.raceCue(p),{kind:h.kind,jump:h.kind!=='pad'});
    p.on=false;assert.equal(M.raceCue(p).jump,false);
    p.fx={mode:'void'};assert.equal(M.raceCue(p),null);
  }
});
