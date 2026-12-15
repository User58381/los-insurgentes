import {test} from 'node:test';
import assert from 'node:assert/strict';
import {matchSync} from '../src/partidas.mjs';
import api from '../src/sala.mjs';
import {testEnv} from './test-db.mjs';

function school(size=2) {
  const online=Array.from({length:size}, (_,n) => ({
    playerId:'jugador-'+n, displayName:'privado', member_hash:'privado'
  }));
  const cache={};
  let now=1800000000000;
  const at = time => now = time;
  const tick = milliseconds => now += milliseconds;
  function sync(i,cmd,extra={}) {
    return matchSync(cache,{v:1,id:cache.match?.id,cmd,...extra},online[i].playerId,online,now);
  }
  function open(game,n=size) {
    let state=sync(0,'create',{game});
    for(let i=1;i<n;i++) state=sync(i,'join');
    return state;
  }
  function play(game,n=size) {
    open(game,n);
    const m=sync(0,'start');
    assert.equal(m.phase,'play');
    at(m.startAt);
    return sync(0);
  }
  return {online,cache,at,tick,sync,open,play};
}

test('Invitación opcional, un anfitrión, vencimiento y suplencia al salir',()=>{
  const {online,open,sync,tick}=school(5);
  assert.equal(sync(0,'create',{game:'texto libre'}),null);
  const m=open('memoangel',1);
  assert.equal(sync(0,'start').phase,'lobby');
  assert.equal(sync(1,'join',{id:'anterior'}).count,1);
  assert.equal(sync(1,'create',{game:'football'}).game,'memoangel');
  tick(25000);
  assert.equal(sync(3),null);
  const n=open('football',4);
  assert.notEqual(m.id,n.id);
  assert.equal(sync(2,'start').phase,'lobby');
  assert.equal(sync(1,'join').count,4);
  const left=sync(0,'leave');
  assert.equal(left.host,online[1].playerId);
  assert.deepEqual(left.roster.map(r=>r[1]),[0,1,0]);
  tick(25000);
  const started=sync(4,'join');
  assert.equal(started.phase,'play');
  assert.equal(started.count,3);
  assert.deepEqual(started.roster,[]);
  assert.equal(sync(4,'score',{points:100}).score[0],0);
  assert.ok(!JSON.stringify(sync(1)).includes('privado'));
});

test('Fútbol admite 30 vs 30, limita altas y mantiene posiciones y balón compartidos',()=>{
  const {play,sync,tick}=school(61);
  const field=play('football');
  assert.equal(field.count,60);
  assert.equal(field.roster.filter(p=>p[1]===0).length,30);
  assert.equal(field.roster.filter(p=>p[1]===1).length,30);
  assert.equal(new Set(field.roster.map(p=>p.slice(4,6).join(','))).size,60);
  assert.equal(sync(60).roster.length,0);
  for(let j=0;j<12;j++) {
    for(let i=0;i<60;i++) {
      const p=sync(i,'move',{dx:i%2?-1:1,dy:Math.sin(i+j),kick:j===3});
      assert.equal(p.count,60);
      assert.ok(p.roster.every(([, , , ,x,y])=>x>=12&&x<=708&&y>=12&&y<=408));
    }
    tick(210);
  }
  const a=sync(0), b=sync(1);
  assert.deepEqual(a,b);
  assert.notDeepEqual(a.roster[0].slice(4,6),field.roster[0].slice(4,6));
  assert.ok(a.ball.every(Number.isFinite));
  const again=sync(0,'move',{dx:9e100,dy:0,kick:true});
  tick(1000);
  const last=sync(0).roster[0];
  assert.equal(last[7],0);
  assert.ok(Math.abs(last[4]-again.roster[0][4])<=102);
});

test('Tiros hacia ambas porterías, saque tras gol, victoria al quinto y revancha',()=>{
  for(const shooter of [0,1]) {
    const {play,tick,sync,at}=school();
    let m=play('football');
    for(let i=1;i<=5;i++) {
      sync(shooter,'move',{dx:shooter ? -1:1,dy:0,kick:true});
      sync(1-shooter,'move',{dx:0,dy:1,kick:false});
      tick(300);
      const moving=sync(shooter);
      assert.ok(moving.ball[2]*(shooter ? -1:1)>0);
      tick(1950);
      m=sync(shooter);
      assert.equal(m.score[shooter],i);
      assert.equal(m.roster[shooter][3],i);
      assert.deepEqual(m.ball,[360,210,0,0]);
    }
    assert.equal(m.phase,'end');
    assert.equal(m.winner,shooter);
    assert.equal(sync(1,'create',{game:'rope'}).phase,'end');
    at(m.endAt);
    assert.equal(sync(1,'create',{game:'rope'}).game,'rope');
  }
});

test('Cuerda acelera y admite más de diez vueltas. Un solo fallo descalifica y no se acumulan reintentos',()=>{
  const {play,at,sync,online}=school(3);
  const {startAt}=play('rope');
  let atHit=startAt;
  for(let n=1;n<=42;n++) {
    atHit+=Math.max(580,1700-45*(n-1));
    const atTap=atHit-180;
    at(atTap+100);
    const jump=()=>sync(0,'jump',{turn:n,at:atTap});
    assert.equal(jump().roster[0][3],n);
    assert.equal(jump().roster[0][3],n);
    assert.equal(sync(1,'jump',{turn:n,at:atTap}).roster[1][3],n);
    if(n===2) assert.equal(sync(0).roster[2][2],0);
    sync(2); // Spectator keeps watching even after missing the first jump.
  }
  at(atHit+90);
  const lost=sync(0,'jump',{turn:43,at:atHit+90});
  assert.equal(lost.phase,'end');
  assert.equal(lost.winner,online[1].playerId);
  assert.deepEqual(lost.roster.map(p=>p[2]),[0,1,0]);
});

test('Cuerda resuelve caída simultánea, retraso límite y desconexión',()=>{
  for(const kind of ['both','late','disconnect']) {
    const {play,sync,tick,online}=school();
    const {startAt}=play('rope');
    tick(2351);
    if(kind==='disconnect') online.pop();
    if(kind==='late') sync(0,'jump',{at:startAt+1700,turn:1});
    const m=sync(0);
    assert.equal(m.phase,'end');
    assert.equal(m.winner,-1);
  }
  const {play,sync,tick,online}=school();
  play('rope');
  tick(1350);
  online.pop();
  assert.equal(sync(0).winner,online[0].playerId);
});

test('Puntaje de equipo acotado, acumulado, reintentos y cierre',()=>{
  for(const game of ['memoangel','memoemilio','criss','cesia','diana','ingles','uniforme','puntualidad','romina','dibujo','theater','trompo','pacman','saltos']) {
    const {play,sync}=school(4);
    play(game);
    const score=(i,points,done=false)=>sync(i,'score',{points,done});
    assert.deepEqual(score(0,200).score,[0,0]);
    assert.deepEqual(score(0,40).score,[40,0]);
    assert.deepEqual(score(0,40).score,[40,0]);
    assert.deepEqual(score(0,-1).score,[40,0]);
    score(0,95,true);
    score(0,100,true);
    score(1,70,true);
    score(2,80,true);
    const m=score(3,100,true);
    assert.equal(m.phase,'end');
    assert.equal(m.winner,0);
    assert.deepEqual(m.score,[175,170]);
  }
});

test('API: clientes anteriores, salas distintas, invitación, premios únicos por par y cero escrituras al jugar',async t=>{
  const env=testEnv(['3A','6B'].map((classId,n)=>({classId,rows:[{id:'ID0000000'+n,displayName:n?'Sol':'Luna'}]})));
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const call=async body=>(await api.fetch(new Request('https://sala.test/api/sala',{
    method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(body)
  }),env)).json();
  const a=await call({action:'join',studentId:'ID00000000'});
  const b=await call({action:'join',studentId:'ID00000001'});
  assert.equal(a.league,1);
  assert.equal((await call({action:'resume',token:b.token})).league,1);
  const sync=(user,match)=>call({action:'sync',token:user.token,x:300,y:300,dir:'down',room:user===a?'outside':'classroom6b',match});
  const old=await sync(a);
  assert.ok(!Object.hasOwn(old,'match'));
  const changes=()=>env.DB.prepare('SELECT total_changes() AS n').first().n;
  const before=changes();
  const {match:{id}}=await sync(a,{v:1,cmd:'create',game:'memoangel'});
  const invite=await sync(b,{v:1});
  assert.equal(invite.players.length,0);
  assert.equal(invite.match.id,id);
  assert.equal(invite.match.count,1);
  assert.equal((await sync(b,{v:1,id,cmd:'join'})).match.count,2);
  assert.equal((await sync(a,{v:1,id,cmd:'start'})).match.phase,'play');
  now+=3000;
  const scored=await sync(a,{v:1,id,cmd:'score',points:87,done:true});
  assert.equal(scored.personalPoints,0);
  assert.deepEqual(scored.match.score,[87,0]);
  assert.deepEqual(scored.totals,old.totals);
  assert.equal(before,changes());
  assert.equal((await call({action:'leave',token:b.token})).ok,true);
  assert.equal((await sync(a,{v:1})).match.winner,0);
  const award=key=>call({action:'score',token:a.token,key,eventId:crypto.randomUUID()});
  for(const id of ['memoangel','memoemilio']){
    for(let i=0;i<6;i++){
      assert.equal((await award('pair:'+id+':'+i)).added,5);
      assert.equal((await award('pair:'+id+':'+i)).added,0);
    }
    assert.equal((await award('pair:'+id+':6')).code,'invalid_request');
    assert.equal((await award('challenge:'+id)).added,80);
    assert.equal((await award('challenge:'+id)).added,0);
  }
  assert.equal((await sync(a)).personalPoints,220);
});

test('Puntuación 2: reintentos seguros y repeticiones con UUID independiente conservan el saldo anterior',async()=>{
  const env=testEnv(['3A','6B'].map((classId,n)=>({classId,rows:[{id:'ID0000000'+n,displayName:n?'Sol':'Luna'}]})));
  const call=async body=>(await api.fetch(new Request('https://sala.test/api/sala',{
    method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(body)
  }),env)).json();
  const {token,scoring}=await call({action:'join',studentId:'ID00000001'});
  assert.equal(scoring,2);
  const earn=(key,eventId=crypto.randomUUID())=>call({action:'score',token,key,eventId,points:999999,group:'3A'});
  let total=(await earn('challenge:ingles')).added;
  assert.equal(total,80);
  assert.equal((await earn('challenge:ingles')).added,0);
  const rules=[
    ['step:ingles',5],['step:dalila',5],['step:romina',5],['step:uniforme',5],
    ['step:memoangel',5],['step:memoemilio',5],['challenge:memoangel',80],['challenge:memoemilio',80],
    ['challenge:ingles',80],['challenge:joaquin',80],['quiz:field:1',10],['quiz:fountain:0',10],
    ['pacman-dots',5],['pacman-sum',10],['theater-notes',5],['theater-50',10],
    ['theater-75',20],['theater-90',30]
  ];
  for(const [name,points] of rules) {
    const key='play:'+name, event=crypto.randomUUID();
    const a=await earn(key,event), b=await earn(key,event), c=await earn(key);
    assert.deepEqual([a.added,b.added,c.added],[points,0,points]);
    total+=2*points;
    assert.deepEqual(c.totals,{'3A':0,'6B':total});
  }
  for(const bad of ['play:step:inventado','play:quiz:field:2','play:theater-100','play:challenge:football'])
    assert.equal((await earn(bad)).code,'invalid_request');
  const resumed=await call({action:'resume',token});
  assert.equal(resumed.scoring,2);
  assert.equal(resumed.personalPoints,total);
  assert.deepEqual((await call({action:'totals'})).totals,{'3A':0,'6B':total});
});
