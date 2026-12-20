import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {testEnv} from './test-db.mjs';
import {prepare} from '../armar-config.mjs';
import api from '../src/sala.mjs';
import {SalaEscolar} from '../src/worker.mjs';
import {
  MIN_PLAYERS,MAX_PLAYERS,STEP,READY,FIELD,SPEED,RUSH,
  createGame,advance,view,pendulum,control,scatter,candyPose,question,randomFrom
} from '../src/pinata-motor.mjs';

const origin='https://user58381.github.io';
const teacher='DOC'+'F'.repeat(24), guest='INV-ABA98765';
const digest=s=>createHash('sha256').update(s).digest('hex');
const id=i=>'ID'+String(i+1).padStart(8,'0');
const group=i=>i<8?'3A':'6B';
function school(t){
  let time=Date.now();
  t.mock.method(Date,'now',()=>time);
  t.mock.method(globalThis,'fetch',async()=>{throw Error('Prueba sin red');});
  const names=['Nube','Sol','Luz','Río','Mar','Brisa','Luna','Cielo'];
  const roster=['3A','6B'].map((classId,k)=>({classId,rows:names.map((displayName,i)=>({
    displayName,id:id(i+8*k),characterId:k?'s6b-0'+(i+1):'nube'+i,avatar:i%2?'girl':'boy'
  }))}));
  const sheets=roster.map(({classId})=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const env=testEnv([],{
    SCHOOL_CONFIG:prepare(sheets,roster),GUEST_ACCESS:digest(guest),
    TEACHER_ACCESS:JSON.stringify({'6B':digest(teacher)})
  });
  const send=async(body,site=origin)=>{
    const r=await api.fetch(new Request('https://sala.test/api/sala',{
      method:'POST',headers:{Origin:site},body:JSON.stringify(body)}),env);
    return r.json();
  };
  const login=i=>send({action:'join',studentId:typeof i==='number'?id(i):i,avatar:'boy'});
  const command=async(p,op,m,data={})=>{
    const result=await send({action:'pinata',token:p.token,op,id:m?.id,...data});
    assert.equal(result.ok,true,result.code);
    return result.party;
  };
  const sync=(p,extra={pinata:1})=>send({action:'sync',token:p.token,x:620,y:880,
    room:'outside',dir:'up',...extra});
  const board=p=>send({action:'classBoard',token:p.token,both:1});
  return {env,send,command,login,sync,board,wait:ms=>time+=ms};
}
function profiles(humans=1,size=MIN_PLAYERS){
  return Array.from({length:size},(_,i)=>({cpu:i>=humans,group:group(i)}));
}
function correct(v){
  const {mate,choices}=v.question;
  return choices.indexOf(v.moves[v.slot][2]+v.moves[mate][2]);
}
function verifyCandy(v){
  const {moves,owners,question:q}=v;
  assert.equal(v.phase,'quiz');
  assert.match(owners,/^[0-7.]+$/);
  for(let i=0;i<moves.length;i++)
    assert.equal(moves[i][2],[...owners].filter(o=>o===String(i)).length);
  assert(moves.reduce((n,m)=>n+m[2],0)<=owners.length);
  assert.notEqual(q.mate,v.slot);
  assert.equal(q.choices.length,3);
  assert.equal(new Set(q.choices).size,3);
  assert(correct(v)>=0);
}

test('Piñata · grupos, preferencias de grado, distractores y posiciones de la respuesta con bolsas reales',()=>{
  const rng=randomFrom(9217);
  const where=new Set(),peers=new Set();
  let easy=0,advanced=0;
  for(let z=0;z<3600;z++){
    const rows=(z%2?[0,0,0,0]:[9,2,5,18,13,19]).map(count=>({count}));
    for(const g of ['3A','6B']){
      const {mate,choices}=question(rows,0,g,rng);
      const sum=rows[0].count+rows[mate].count;
      assert(mate>0&&mate<rows.length);
      assert.equal(choices.length,3);
      assert.equal(new Set(choices).size,3);
      assert(choices.every(n=>Number.isInteger(n)&&n>=Math.max(rows[0].count,rows[mate].count)));
      assert(choices.includes(sum));
      where.add(choices.indexOf(sum));peers.add(mate);
      if(z%2===0&&sum<=20){if(g==='3A')easy++;else advanced++;}
    }
  }
  assert(easy>advanced+200);
  assert.equal(where.size,3);assert.equal(peers.size,5);
});

test('Piñata · lluvia determinista, trayectorias, rebotes y cantidades diferentes en cada grupo',()=>{
  const types=new Set(),counts=new Set(),rng=randomFrom(734757);
  for(let i=0;i<120;i++){
    const seed=Math.floor(rng()*4294967296),g=i%2?'3A':'6B';
    const drops=scatter(seed,g);
    assert.deepEqual(drops,scatter(seed,g));
    assert(g==='3A'?drops.length>=49&&drops.length<=61:drops.length>=63&&drops.length<=80);
    counts.add(drops.length);
    for(const c of drops){
      types.add(c.type);
      assert(c.x>=FIELD.left&&c.x<=FIELD.right&&c.y>=FIELD.top&&c.y<=FIELD.bottom);
      const from={x:470,y:196};
      assert.equal(candyPose(c,from,c.launch-1),null);
      assert.equal(candyPose(c,from,c.launch).x,from.x);
      const land=c.launch+c.flight;
      assert(candyPose(c,from,land+100).h>0);
      assert(candyPose(c,from,land+350).h>0);
      const final=candyPose(c,from,land+460);
      assert(Math.abs(final.x-c.x)<.00001&&Math.abs(final.y-c.y)<.00001&&final.h===0);
    }
  }
  assert.equal(types.size,6);assert(counts.size>24);
});

test('Piñata · golpe válido, doble a tiempo, porra única y cuerda exclusiva del maestro del grupo',()=>{
  const pp=profiles(3);
  pp[1]={role:'teacher',group:'6B'};pp[2]={role:'teacher',group:'3A'};
  const s=createGame(331,'3A',pp),hp=s.hp;
  const cmd={turn:1,swing:0};
  control(s,0,cmd);
  assert.equal(s.hp,hp);
  advance(s,READY+250);
  const before=pendulum(s,s.t);
  control(s,1,{dx:.4,dy:-1,...cmd,cheer:1});
  assert.deepEqual(pendulum(s,s.t),before);assert.equal(s.hp,hp);
  assert.equal(s.cheer.slot,1);
  const at=s.cheer.at;
  advance(s,s.t+90);control(s,1,{cheer:1});
  assert.equal(s.cheer.at,at);
  const auto=pendulum(s,s.t);
  control(s,2,{dx:1,dy:1});
  assert.equal(s.teacher,2);
  assert.notEqual(pendulum(s,s.t).pivot,auto.pivot);
  assert(pendulum(s,s.t).y>=auto.y);
  const damage=pendulum(s,s.t).low?2:1;
  control(s,0,cmd);
  assert.equal(s.hp,hp-damage);
  control(s,0,{turn:1,swing:1});assert.equal(s.hp,hp-damage);
  advance(s,s.nextHit);control(s,0,cmd);assert.equal(s.hp,hp-damage);
  control(s,0,{turn:1,swing:1});assert.equal(s.current,1);
  const left=s.hp;
  advance(s,s.nextHit);control(s,0,{turn:2,swing:0});assert.equal(s.hp,left);
});

test('Piñata · dos niños sobre el mismo dulce, controles limitados, NPC y cierre con reloj único',()=>{
  const play=()=>{
    const s=createGame(411,'6B',profiles(2));
    while(s.phase==='hit'){
      if(s.current<2){
        advance(s,s.nextHit);control(s,s.current,{turn:s.turn,swing:s.used});
      }else advance(s,s.until);
    }
    return s;
  };
  const a=play(),b=play(),t=a.brokenAt;
  assert.equal(a.phase,'burst');assert.equal(a.until,a.tick+RUSH);
  for(const s of [a,b]){
    const drop=s.candies.find(c=>c.ready<=1140);
    for(const p of s.rows.slice(0,2))Object.assign(p,{x:drop.x,y:drop.y});
    advance(s,s.tick+STEP);
    assert([0,1].includes(drop.owner));
    assert.equal(s.rows[0].count+s.rows[1].count,1);
    const p=s.rows[0],x=p.x,y=p.y;
    control(s,0,{dx:9999,dy:9999,tx:-5000,ty:-5000,count:5000});
    advance(s,s.tick+STEP);
    assert.equal(p.x,x);assert.equal(p.y,y);
    control(s,0,{dx:1,dy:1});
    advance(s,s.tick+STEP);
    assert(Math.hypot(p.x-x,p.y-y)<=SPEED*STEP/1000+.00001);
    control(s,0,{dx:0,dy:0,tx:-9000,ty:4000});
    assert.equal(p.tx,FIELD.left);assert.equal(p.ty,FIELD.bottom);
  }
  while(a.phase!=='quiz')advance(a,a.t+STEP);
  advance(b,b.until);
  assert.equal(view(a,0).owners,view(b,0).owners);
  assert(a.t<=t+RUSH+1200);
  assert(a.rows.slice(2).every(p=>p.count>0&&p.steps>0));
  assert(new Set(a.rows.slice(2).map(p=>p.speed)).size>1);
  const first=view(a,0);verifyCandy(first);
  advance(a,t+999999);control(a,0,{turn:a.turn,swing:1,dx:1,dy:1});
  assert.deepEqual(view(a,0),first);
});

test('Piñata · hasta ocho jugadores, un turno para todos, el tiempo avanza aun si se ausentan',()=>{
  for(let n=1;n<=MAX_PLAYERS;n++){
    const s=createGame(151+n,'3A',profiles(n,Math.max(MIN_PLAYERS,n)));
    while(s.phase==='hit'){
      const p=s.current;
      if(p>=n)advance(s,s.until);
      else{advance(s,s.nextHit);control(s,p,{turn:s.turn,swing:s.used});}
    }
    assert(s.rows.every(row=>row.hits>0));
    advance(s,s.until);
    for(let i=0;i<n;i++)verifyCandy(view(s,i));
    const idle=createGame(151+n,'6B',profiles(n,Math.max(MIN_PLAYERS,n)));
    advance(idle,180000);verifyCandy(view(idle,0));
  }
});

test('Piñata · la sala decide turnos, reparto, reto y premio. El pizarrón acredita una vez a cada grupo',async t=>{
  const {login,send,command,sync,board,wait,env}=school(t);
  const a=await login(0),b=await login(8),c=await login(2);
  assert.equal(a.pinata,1);assert.equal(b.pinata,1);
  const before=await board(a);
  assert(!('pinataInvites' in await sync(a,{})));
  const m=await command(a,'create',null,{group:'3A',guests:[b.playerId]});
  assert.equal(m.phase,'lobby');
  assert.equal((await sync(b)).pinataInvites[0].id,m.id);
  assert.deepEqual((await sync(c)).pinataInvites,[]);
  assert.equal((await command(c,'join',m)).issue,'closed');
  const lobby=await command(b,'join',m,{role:'teacher',characterId:'angel',group:'3A'});
  assert.equal(lobby.roster[1].group,'6B');assert.equal(lobby.roster[1].role,'student');
  assert.equal((await command(b,'start',m)).issue,'host');
  const s=await command(a,'start',m);
  assert.equal(s.roster.length,MIN_PLAYERS);assert.equal(s.roster.filter(p=>p.cpu).length,4);
  assert.equal(new Set(s.roster.map(p=>p.characterId)).size,MIN_PLAYERS);
  assert.equal(s.teacher,-1);assert.equal(s.phase,'hit');
  assert.equal((await command(a,'answer',m,{choice:0,solved:true})).issue,'wait');
  assert.equal((await send({action:'score',token:a.token,key:'play:pinata-suma',eventId:crypto.randomUUID()})).ok,false);
  assert.equal((await send({action:'pinata',op:'frame',id:m.id,token:a.token},'https://otro.test')).ok,false);
  assert.equal((await send({action:'pinata',op:'frame',id:m.id,token:'f'.repeat(64)})).ok,false);
  wait(2200);
  const attempt={seq:1,turn:1,swing:0,x:0,y:0,slot:0,hp:0,count:77,at:900000};
  assert.equal((await command(b,'frame',m,attempt)).hp,s.hp);
  const hit=await command(a,'frame',m,attempt);
  assert([1,2].includes(s.hp-hit.hp));
  assert.equal(hit.moves[0][2],0);
  wait(850);
  assert.equal((await command(a,'frame',m,{...attempt,swing:1})).hp,hit.hp);
  const recovered=await command(a,'solo',null,{group:'6B'});
  assert.equal(recovered.id,m.id);assert.equal(recovered.ack,1);
  let v=await command(a,'frame',m,{seq:2,turn:1,swing:1,rev:hit.rev});
  assert(!v.roster);assert.equal(v.current,1);
  while(v.phase==='hit'){
    wait(710);
    const i=v.current,who=i===1?b:a;
    v=await command(who,'frame',m,{seq:100+v.t,turn:v.turn,swing:v.used});
  }
  assert(['burst','collect'].includes(v.phase));
  wait(15000);
  const pa=await command(a,'frame',m),pb=await command(b,'frame',m);
  assert.deepEqual(pa.moves,pb.moves);assert.equal(pa.owners,pb.owners);
  verifyCandy(pa);verifyCandy(pb);
  assert(!('questions' in pa)&&!('questions' in pb));
  assert.deepEqual(await board(a),before);
  const right=correct(pa),wrong=await command(a,'answer',m,{choice:(right+1)%3,points:500});
  assert.equal(wrong.attempts,1);assert(!wrong.receipt);assert(!wrong.solved);
  assert.deepEqual(await board(a),before);
  assert.equal((await command(a,'answer',m,{choice:right})).issue,'wait');
  wait(600);
  const both=await Promise.all([0,1].map(()=>command(a,'answer',m,{choice:right})));
  assert(both.every(res=>res.solved));
  assert.deepEqual(both.map(p=>p.receipt.added).sort((a,b)=>a-b),[0,10]);
  assert.equal((await command(b,'answer',m,{choice:correct(pb)})).receipt.added,10);
  const after=await board(a);
  assert.equal(after.boards['3A'].total,10);
  assert.equal(after.boards['6B'].total,10);
  assert.equal((await sync(a)).personalPoints,10);
  assert.equal(env.DB.prepare("SELECT COUNT(*) AS n FROM sala_awards WHERE reward_key='play:pinata-suma'").first().n,2);
  assert.deepEqual(await command(a,'leave',m),{left:true});
  assert.equal((await command(a,'answer',m,{choice:right})).issue,'closed');
  assert.notEqual((await command(a,'solo',null,{group:'3A'})).id,m.id);
  assert.deepEqual(await board(a),after);
});

test('Piñata · invitado sin datos del padrón y docente con control de cuerda, sin puntos personales',async t=>{
  const {login,command,board,wait}=school(t);
  const a=await login(9),g=await login(guest),e=await login(teacher);
  assert.equal(e.role,'teacher');assert.equal(g.group,'G');
  const m=await command(a,'create',null,{group:'6B'});
  await command(e,'join',m);await command(g,'join',m);
  const s=await command(a,'start',m);
  assert.equal(s.teacher,1);assert.equal(s.roster[1].characterId,'emilio');
  const pub=await command(g,'frame',m,{seq:1,dx:-1,dy:-1,role:'teacher'});
  assert.equal(pub.pullX,0);assert(!JSON.stringify(pub).includes('s6b-'));
  assert(!JSON.stringify(pub).includes('emilio'));
  assert(!JSON.stringify(pub).includes('Nube'));assert(!JSON.stringify(pub).includes('ID0000'));
  const manual=await command(e,'frame',m,{seq:1,dx:-.9,dy:.7});
  assert.equal(manual.pullX,-.9);assert.equal(manual.pullY,.7);
  wait(99000);
  const pv=await command(g,'frame',m),pe=await command(e,'frame',m);
  const one=await command(g,'answer',m,{choice:correct(pv)});
  assert.equal(one.receipt.added,10);assert.equal(one.receipt.spin.points,10);
  const two=await command(g,'answer',m,{choice:correct(pv)});
  assert.equal(two.receipt.added,0);assert.deepEqual(two.receipt.spin,one.receipt.spin);
  const teach=await command(e,'answer',m,{choice:correct(pe)});
  assert.equal(teach.receipt.added,0);assert.equal(teach.solved,true);
  const scores=await board(a);
  assert(!scores.boards['6B'].rows.some(row=>row.name.includes('Emilio')));
});

test('Piñata · fila llena, relevo del anfitrión, inicio automático, salida y vencimiento',async t=>{
  const {login,command,send,sync,wait}=school(t);
  const players=[];
  for(let i=0;i<=MAX_PLAYERS;i++)players.push(await login(i));
  const [a,b,c]=players;
  const m=await command(a,'create',null,{group:'3A'});
  for(const p of players.slice(1,8))await command(p,'join',m);
  assert.equal((await command(players[8],'join',m)).issue,'full');
  assert.deepEqual((await sync(players[8])).pinataInvites,[]);
  await command(a,'leave',m);
  assert.equal((await command(b,'frame',m)).slot,0);
  assert.equal((await command(a,'create',null,{group:'6B'})).issue,'soon');
  wait(40500);
  const live=await command(b,'frame',m);
  assert.equal(live.phase,'hit');assert.equal(live.roster.length,7);
  await send({action:'leave',token:c.token});
  const after=await command(b,'frame',m,{rev:live.rev});
  assert.equal(after.moves[1][5],1);
  assert.equal(after.roster.length,7);
  const original=players[4];
  await login(4);
  assert.equal((await send({action:'pinata',op:'frame',id:m.id,token:original.token})).ok,false);
  assert.equal((await command(b,'frame',m)).moves[3][5],1);
  wait(800000);
  assert.equal((await command(b,'frame',m)).issue,'closed');
});

test('Piñata · canal WebSocket dedicado, misma sesión y continuidad al volver a HTTPS',async t=>{
  const {env,login,command,wait}=school(t);
  const a=await login(1);
  const s=await command(a,'solo',null,{group:'6B'});
  const server={env,ctx:{},connections:new WeakMap()};
  let saved={at:Date.now()},response,closed=false;
  const socket={serializeAttachment:v=>{saved=v;},deserializeAttachment:()=>saved,
    send:raw=>{response=JSON.parse(raw);},close(){closed=true;}};
  const write=cmd=>SalaEscolar.prototype.webSocketMessage.call(server,socket,JSON.stringify({
    action:'pinata',token:a.token,id:s.id,op:'frame',rev:s.rev,...cmd
  }));
  wait(2200);
  await write({seq:1,swing:0,turn:1});
  assert(response.ok);assert.equal(response.party.used,1);
  assert(!JSON.stringify(saved).includes(a.token));
  assert(!closed);
  wait(800);
  const h=await command(a,'frame',s,{seq:2,swing:1,turn:1});
  assert.equal(h.current,1);assert(h.hp<response.party.hp);
  await write({op:'answer',choice:0});
  assert.equal(closed,true);assert.equal(response.ok,false);
});

test('Piñata · el límite de premios no impide terminar la actividad ni crea un cobro diferido',async t=>{
  const {login,command,send,wait}=school(t);
  const a=await login(0),m=await command(a,'solo',null,{group:'3A'});
  wait(90000);
  const final=await command(a,'frame',m);
  for(let i=0;i<80;i++){
    const award=await send({action:'score',token:a.token,key:'trompo-win',eventId:crypto.randomUUID()});
    assert.equal(award.added,20);
  }
  const solve=()=>command(a,'answer',m,{choice:correct(final)});
  const first=await solve();
  assert(first.solved);
  assert.deepEqual(first.receipt,{limited:true,added:0});
  wait(61000);
  assert.deepEqual((await solve()).receipt,first.receipt);
});
