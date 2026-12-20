'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const G=require('../visita.js')(require('../engine.js'),require('../direccion.js'));
const read=name=>fs.readFileSync(path.resolve(__dirname,'..',name),'utf8');
const moduleAt=name=>import('data:text/javascript;base64,'+Buffer.from(read(name)).toString('base64'));
const motor=()=>import('../servidor/src/pinata-motor.mjs');

test('Piñata · el puesto es accesible a pie y no cambia el estado de la aventura',()=>{
  const s=G.createState();s.phase='play';s.scene='outside';
  const {x,y}=G.PINATA;
  assert(G.canStand('outside',x,y));
  Object.assign(s.player,{x:x+34,y:y-12});
  assert.equal(G.nearby(s)?.label,'¡Romper la piñata!');
  const progress=JSON.stringify([s.completed,s.challenges,s.stars,s.score,s.ball]);
  assert.equal(G.interact(s),'pinata');
  assert.equal(s.events.at(-1).type,'pinata-open');
  assert.equal(s.phase,'play');
  assert.equal(JSON.stringify([s.completed,s.challenges,s.stars,s.score,s.ball]),progress);
  for(const [actor,want] of [['alex','greet-alex'],['claudia','greet-claudia'],['raul','teacher-raul'],['criss','challenge-criss']]){
    Object.assign(s.player,G.TEACHERS.find(t=>t.id===actor).positions.outside);
    assert.equal(G.nearby(s)?.id,want);
  }
  for(const spot of Object.values(G.PATIO_MEMOS)){
    Object.assign(s.player,spot);assert.equal(G.nearby(s).memo,spot.id);
  }
  s.scene='classroom';Object.assign(s.player,{x,y});
  assert.notEqual(G.nearby(s)?.id,'pinata');
});

test('Piñata · el atlas es ligero y los módulos, la voz y el fondo pertenecen a la publicación',()=>{
  const {assets}=JSON.parse(read('version.json'));
  const hashes=require('node:crypto');
  for(const rel of ['assets/pinata/fiesta.webp','assets/pinata/dulces.webp','assets/pinata/explanada.webp',
    'assets/pinata/voz.mp3','pinata.js','pinata-ui.js','pinata-arte.js','pinata-red.js','pinata-sonido.js',
    'pinata.css','servidor/src/pinata-motor.mjs']){
    const bytes=fs.readFileSync(path.resolve(__dirname,'..',rel));
    assert.equal(assets[rel],hashes.createHash('sha256').update(bytes).digest('hex').slice(0,20),rel);
    if(rel.endsWith('fiesta.webp'))assert(bytes.length<160*1024);
  }
  assert(!assets['servidor/src/pinata.mjs']);
  assert(!read('pinata.js').includes('voz.mp3'));
});

test('Piñata · práctica local con NPC, reintento, sin petición ni recibo de puntos',async t=>{
  const {create}=await moduleAt('pinata-red.js'),M=await motor();
  let time=900,v;
  t.mock.method(performance,'now',()=>time);
  const net=create(M,null,res=>{v=res;},err=>assert.fail(err));
  const start=()=>net.local(Array.from({length:6},(_,i)=>({cpu:i!==0,group:'3A'})),'3A');
  start();
  assert(v.practice&&v.roster.length===6);
  let active=false;
  for(let i=0;i<1300&&v.phase!=='quiz';i++){
    time+=80;
    if(v.phase==='hit')net.swing();
    if(v.phase==='collect'){net.move(1,0);active=true;}
    net.tick(time);
  }
  assert.equal(v.phase,'quiz');assert(active);
  const right=v.question.choices.indexOf(v.moves[0][2]+v.moves[v.question.mate][2]);
  await net.command('answer',{choice:(right+1)%3});
  assert.equal(v.attempts,1);assert(!v.solved&&!v.receipt);
  await net.command('answer',{choice:right});
  assert(v.solved&&!v.receipt);
  await net.leave();assert.equal(net.current(),null);start();
  assert.equal(v.phase,'hit');assert(!v.solved&&!v.receipt);
  net.close();assert.equal(net.current(),null);
});

test('Piñata · una respuesta tardía de la fila no interrumpe la partida que ya empezó',async t=>{
  const {create}=await moduleAt('pinata-red.js'),M=await motor();
  const queue={id:'fila',slot:0,phase:'lobby',wait:31000,rev:2,roster:[{},{}]};
  const ready={...queue,phase:'hit',rev:3,t:0,roster:[{},{},{cpu:true}]};
  let delayed;
  const phases=[];
  const link={isFast:()=>true,cut(){},close(){},call:async ({op})=>{
    if(op==='create')return queue;
    if(op==='frame')return new Promise(resolve=>{delayed=resolve;});
    if(op==='start')return ready;
    return {left:true};
  }};
  t.mock.method(performance,'now',()=>1000);
  const net=create(M,link,s=>phases.push(s.phase),code=>assert.fail(code));
  await net.command('create',{group:'3A'});
  net.tick(1000);
  await net.command('start');
  delayed({...queue,wait:30000});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(phases,['lobby','hit']);
  assert.equal(net.current().roster.length,3);
  net.close();
});

test('Piñata · se ignoran tramas tardías al salir y se recupera el número de secuencia',async t=>{
  const {create}=await moduleAt('pinata-red.js'),M=await motor();
  let now=1400,resolveFrame,paint=0;
  t.mock.method(performance,'now',()=>now);
  const sent=[];
  const view={id:'prueba',rev:1,ack:95,phase:'hit',roster:[{},{}],slot:0,current:0,turn:1,t:2400,nextHit:2100,used:0};
  const link={cut(){},close(){},isFast:()=>true,call:async packet=>{
    sent.push(packet);
    if(packet.op==='solo')return view;
    if(packet.op==='frame')return new Promise(resolve=>{resolveFrame=resolve;});
    return {left:true};
  }};
  const net=create(M,link,()=>paint++,code=>assert.fail(code));
  await net.command('solo',{group:'3A'});
  for(let i=0;i<6;i++){net.swing();now+=100;net.tick(now);}
  const frames=sent.filter(p=>p.op==='frame');
  assert.equal(frames.length,1);assert.equal(frames[0].seq,96);assert.equal(frames[0].swing,0);
  net.close();assert.equal(sent.at(-1).op,'leave');
  resolveFrame({...view,t:2500});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(net.current(),null);assert.equal(paint,1);
});

test('Piñata · narración de cantidades reales, repetición, voz local de respaldo y silencio',async t=>{
  const {create}=await moduleAt('pinata-sonido.js');
  let bank,parts,spoken,stops=0,available=true,sound=true;
  const fx=[];
  const local={lang:'es-MX',localService:true};
  const prior=Object.getOwnPropertyDescriptors(global);
  const stubs={
    window:{VozNavidad:{create:opts=>{
      bank=opts.bankClips.clips;
      return {play:async cues=>{parts=cues;return available;},stop:()=>stops++};
    }},speechSynthesis:{
      getVoices:()=>[{lang:'es-MX',localService:false},local],speak:line=>{spoken=line;},cancel:()=>{spoken=null;}
    }},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
    document:{hidden:false}
  };
  stubs.window.SpeechSynthesisUtterance=stubs.SpeechSynthesisUtterance;
  for(const [key,val] of Object.entries(stubs))Object.defineProperty(global,key,{value:val,configurable:true});
  t.after(()=>{for(const k of Object.keys(stubs)){if(prior[k])Object.defineProperty(global,k,prior[k]);else delete global[k];}});
  const audio=create({sound:()=>sound,fx:kind=>fx.push(kind),music:{stopVoices(){},setDucked(){}}});
  const bags=[{},{}];
  audio.begin();
  for(let i=0;i<=80;i++){
    await audio.read(i,80-i,bags);
    assert.deepEqual(parts.map(v=>v.key??v),['3','4',String(i+10),'5',String(90-i),'6']);
    assert.equal(parts[2].element,bags[0]);assert.equal(parts[4].element,bags[1]);
    const [name,a,b]=bank[String(i+10)];assert.equal(name,'pinata');assert(a<b&&a>0&&b<110);
  }
  assert(!spoken);available=false;
  await audio.read(1,12,bags);
  assert.equal(spoken.voice,local);assert.match(spoken.text,/un dulce.*12 dulces/);
  audio.tick(false);audio.tick(true);audio.pickup(1);
  assert.deepEqual(fx,['cleanup-tick','cleanup-tick-urgent','start']);
  audio.stop();sound=false;assert(!spoken&&stops);
  await audio.read(4,7,bags);assert(!spoken);
  audio.close();
});
