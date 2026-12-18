import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import api from '../src/sala.mjs';
import {SalaEscolar} from '../src/worker.mjs';
import {testEnv} from './test-db.mjs';
import * as M from '../src/copa-motor.mjs';
import {duration} from '../src/copa-partida.mjs';

const student=i=>'ID'+(0xeee00000+i).toString(16).toUpperCase();
const teacher='DOC'+'C'.repeat(24),guest='INV-'+'C'.repeat(8);
const digest=s=>createHash('sha256').update(s).digest('hex');
const origin='https://user58381.github.io';
const move={action:'sync',room:'outside',x:100,y:100,dir:'down',copa:1};
const config={game:'cup',format:'flash',level:'6B',slots:12};
function school(t){
  let clock=Date.now();
  t.mock.method(Date,'now',()=>clock);
  const env=testEnv(['3A','6B'].map((classId,g)=>({classId,
    rows:Array.from({length:8},(_,k)=>({id:student(k*2+g),displayName:'Estrella',avatar:k%2?'boy':'girl'}))
  })),{TEACHER_ACCESS:JSON.stringify({'3A':digest(teacher)}),GUEST_ACCESS:digest(guest)});
  const send=async (input,expect=200,host=origin)=>{
    const resp=await api.fetch(new Request('https://sala.test/api/sala',{method:'POST',
      headers:{Origin:host},body:JSON.stringify(input)}),env);
    const data=await resp.json();
    assert.equal(resp.status,expect,data.code);
    return data;
  };
  async function join(i){
    const {token}=await send({action:'join',studentId:typeof i==='number'?student(i):i,avatar:'girl'});
    const call=body=>send({...body,token});
    const who={token,call,seq:0};
    who.cup=async (op,body={})=>{
      const {cup}=await call({action:'copa',op,id:who.id,seat:who.seat,...body});
      if(cup?.seat){who.id=cup.id;who.seat=cup.seat;}
      return cup;
    };
    who.frame=(body={})=>who.cup('frame',{seq:++who.seq,round:0,...body});
    return who;
  }
  return {env,send,join,tick:ms=>clock+=ms};
}
test('Grado y oro de la sesión, permisos de docente, invitado sin cartera, sin acceso cruzado',async t=>{
  const {send,join}=school(t);
  const a=await join(0),b=await join(1),prof=await join(teacher),g=await join(guest);
  await send({action:'copa',op:'info',token:a.token},403,'https://otro.test');
  await send({action:'copa',op:'info'},401);
  assert.equal((await a.cup('settings',{settings:{range:20}})).issue,'teacher');
  const settings=await prof.cup('settings',{group:'6B',settings:{range:20,divide:true}});
  assert.equal(settings.settings['3A'].range,20);assert.equal(settings.settings['6B'].range,99);
  assert.equal((await prof.cup('info')).wallet.gold,true);
  assert.equal((await g.cup('info')).wallet.saving,false);
  assert.equal((await g.cup('buy',{item:'stars'})).issue,'guest');
  assert.equal((await a.cup('equip',{gear:'',pet:'',gold:true,rev:0})).issue,'locked');
  assert.equal((await a.cup('equip',{gear:'owl',pet:'',gold:false,rev:0})).issue,'locked');
  assert.equal((await a.cup('info')).wallet.canGold,false);
  const r=await a.cup('create',config);
  assert.equal(r.group,'3A');assert.ok(!r.roster[0].gold&&r.roster[0].girl);
  assert.equal((await b.cup('join',{id:r.id,level:'3A'})).group,'6B');
  assert.equal((await g.cup('join',{id:r.id,level:'6B'})).group,'6B');
  assert.ok(!(await g.frame()).roster.some(x=>x.gold));
  const start=await a.cup('start');
  assert.equal(start.roster.length,12);assert.equal(start.roster.filter(x=>x.cpu).length,9);
  assert.ok(!/member_hash|token|Estrella|character_id|"answer"|"seed"/.test(JSON.stringify(start)));
  assert.equal((await (await join(5)).cup('join',{id:start.id})).issue,'late');
});
test('Saldo verificado, dos compras concurrentes, indumentaria compartida, oro y cambio de dispositivo',async t=>{
  const {join,env,send}=school(t),a=await join(0),b=await join(1);
  assert.equal((await a.cup('buy',{item:'stars',cost:-100,points:999})).issue,'balance');
  const d=env.DB;
  d.prepare(`INSERT INTO sala_game_scores(member_hash,group_id,points,updated_at)
    SELECT member_hash,group_id,270,0 FROM sala_sessions WHERE group_id='3A'`).run();
  const before=d.prepare('SELECT SUM(points) AS n FROM sala_game_scores').first().n;
  await a.call({action:'goldClaim',stars:4095});
  let result=await a.cup('info');assert.ok(result.wallet.gold);
  const purchase=()=>a.cup('buy',{item:'owl',cost:1});
  const parallel=await Promise.all([purchase(),purchase()]);
  for(const {wallet} of parallel)assert.equal(wallet.balance,150);
  const more=await Promise.all(['penguin','dragon'].map(item=>a.cup('buy',{item})));
  assert.equal(more.filter(r=>r.issue==='balance').length,1);
  assert.equal((await a.cup('info')).wallet.balance,0);
  const style={gear:'penguin',pet:'owl',gold:false,rev:0};
  const w=await a.cup('equip',style);
  assert.equal(w.wallet.rev,1);assert.equal((await a.cup('equip',style)).issue,'changed');
  const other=await join(0);
  await send({action:'copa',token:a.token,op:'info'},401);
  result=await other.cup('info');
  assert.equal(result.wallet.gold,false);assert.equal(result.wallet.canGold,true);
  assert.equal(result.wallet.gear,'penguin');assert.equal(result.wallet.pet,'owl');
  assert.equal(result.wallet.earned,270);assert.equal(result.wallet.spent,270);
  const lobby=await other.cup('create',config);
  const buddy=await b.cup('join',{id:lobby.id});
  assert.equal(buddy.roster[0].gear,'penguin');assert.equal(buddy.roster[0].pet,'owl');
  assert.equal(d.prepare('SELECT SUM(points) AS n FROM sala_game_scores').first().n,before);
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM copa_compras_v1').first().n,2);
  assert.equal(d.prepare('SELECT COUNT(*) AS n FROM sala_gold_2026').first().n,1);
});

test('Copa exprés y salida voluntaria del anfitrión sin sustituir Partidas',async t=>{
  const {join,tick}=school(t);
  const a=await join(0),b=await join(1),c=await join(2);
  assert.equal(duration('cup','flash'),147500);
  assert.equal((await a.cup('create',{...config,remaining:151000})).issue,'time');
  const lobby=await a.cup('create',{...config,remaining:163000});
  const msg=await b.call(move);assert.equal(msg.invite.id,lobby.id);
  assert.equal((await b.cup('join',{id:lobby.id,remaining:160000})).issue,'time');
  const joined=await b.cup('join',{id:lobby.id,remaining:173000});
  assert.equal(joined.format,'flash');
  const old=await c.call({...move,match:{v:1,cmd:'create',game:'rope'}});
  assert.equal(old.match.game,'rope');
  assert.equal((await c.cup('join',{id:lobby.id})).issue,'busy');
  await a.cup('leave');
  assert.equal((await b.frame()).host,true);
  const s=await b.cup('start');assert.equal(s.roster.filter(r=>r.cpu).length,11);
  assert.equal((await c.call({...move,match:{v:1}})).match.id,old.match.id);
  tick(3230);
  const before=await b.frame({x:0,f:1,win:true,points:999});
  tick(1000);
  const after=await b.frame({f:1});
  assert.ok(after.p.z<before.p.z&&after.p.z>before.p.z-4);
  const former=b.seat;
  const resume=await b.cup('resume');
  assert.notEqual(former,resume.seat);
  assert.equal((await b.frame({seat:former})).issue,'other');
  tick(16500);
  assert.equal((await b.frame()).issue,'closed');
});
test('12 humanos de ambos grupos con estado común y reconexión por el canal rápido',async t=>{
  const {join,tick,env}=school(t);
  const people=[];
  for(let i=0;i<12;i++)people.push(await join(i));
  const info=await people[0].cup('create',{...config,game:'roller',format:'short'});
  for(const p of people.slice(1))await p.cup('join',{id:info.id});
  const start=await people[0].cup('start');
  assert.equal(start.roster.filter(a=>!a.cpu).length,12);
  assert.equal(start.roster.filter(a=>a.group==='3A').length,6);
  const worker=Object.assign(Object.create(SalaEscolar.prototype),{env,connections:new WeakMap()});
  const stats={frames:0,input:0,output:0,ticks:0};
  const sockets=people.map((p,i)=>({send(text){
    this.data=JSON.parse(text).cup;
    stats.output+=Buffer.byteLength(text);
    assert.ok(this.data);
  },close(){throw Error('Cierre imprevisto')},serializeAttachment(a){this.a=a},deserializeAttachment(){return this.a}}));
  const startTime=performance.now(),frames=[];
  for(let n=0;n<200;n++){
    tick(100);stats.ticks++;
    for(const [i,user] of people.entries()){
      if(i===5&&n>22&&n<35)continue;
      const sock=sockets[i],data=sock.data;
      let jump=false;
      if(data?.ring&&data.p.on){
        const rem=(data.p.theta-M.angleAt(data.ring,data.t)+M.TAU*20)%M.TAU;
        jump=rem/M.BASE/M.factorAt(data.ring,data.t)<.49;
      }
      const body=JSON.stringify({action:'copa',op:'frame',id:user.id,seat:user.seat,token:user.token,seq:n+1,
        x:0,f:0,jump,round:0,pick:i%3,choice:data?.index,rev:data?.rev,qv:data?.qv});
      stats.input+=Buffer.byteLength(body);stats.frames++;
      await worker.webSocketMessage(sock,body);
      const v=sock.data;
      assert.equal(v.t,sockets[0].data.t);
      if(v.phase==='play'){
        assert.equal(M.angleAt(v.ring,v.t),M.angleAt(sockets[0].data.ring,v.t));
        assert.equal(v.moves.length,12);assert.equal(v.moves[i],null);
        assert.equal(v.p.out,0);
      }
    }
    if(sockets[0].data.phase==='done')break;
    frames.push(sockets[0].data.t);
  }
  assert.ok(frames.length>=185);
  const elapsed=Math.round(performance.now()-startTime);
  t.diagnostic(JSON.stringify({...stats,elapsed}));
  assert.equal(sockets[0].data.phase,'done');
  assert.equal(sockets[0].data.results.length,12);
  const balance=(await people[0].cup('info')).wallet.balance;
  for(let n=0;n<4;n++)await people[0].frame({points:9000,win:true});
  assert.equal((await people[0].cup('info')).wallet.balance,balance);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM copa_premios_v1').first().n,12);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_game_scores').first().n,0);
  const fresh=await people[0].cup('create',config);
  assert.notEqual(fresh.id,info.id);
});
test('No gana puntos quien deja pasar las pruebas sin jugar',async t=>{
  const {join,tick}=school(t),a=await join(0);
  await a.cup('solo',{...config,game:'floor',format:'short'});
  let r;
  for(let n=0;n<23;n++){tick(1000);r=await a.frame({win:true,points:99});if(r.phase==='done')break;}
  assert.equal(r.phase,'done');assert.equal(r.points,0);assert.equal(r.wallet.balance,0);
  assert.equal(r.report.precision,0);
});


test('La sesión conserva niña y niño, admite el uniforme del día y rechaza colores u oro inventados',async t=>{
  const {join}=school(t);
  const girl=await join(0),boy=await join(3),other=await join(2);
  const room=await girl.cup('create',{...config,uniform:2,girl:false});
  await boy.cup('join',{id:room.id,uniform:4,girl:true,gold:true});
  const last=await other.cup('join',{id:room.id,uniform:99});
  const first=await girl.cup('start');
  const outfits=r=>r.roster.slice(0,3).map(x=>[x.girl,x.uniform,x.gold]);
  assert.deepEqual(outfits(first),[[true,3,false],[false,4,false],[false,null,false]]);
  assert.deepEqual(outfits(last),outfits(first));
  assert.deepEqual(outfits(await boy.frame()),outfits(first));
});


test('Eliminación en rodillo, respuesta privada al cierre y silencio de la tribuna',async t=>{
  const {join,tick}=school(t),a=await join(0),b=await join(3);
  const game=await a.cup('create',{...config,game:'roller',format:'short',slots:2,fill:false});
  await b.cup('join',{id:game.id});
  await a.cup('start');
  let ra,rb,wasOut=false;
  for(let n=0;n<120;n++){
    tick(100);
    ra=await a.frame({pick:0,choice:0});
    const distance=rb?.ring?(rb.p.theta-M.angleAt(rb.ring,rb.t)+M.TAU*10)%M.TAU:0;
    const jump=!!(rb?.p?.on&&distance/M.BASE/M.factorAt(rb.ring,rb.t)<.5);
    rb=await b.frame({jump});
    if(ra.phase==='play'&&ra.t<8000){
      assert.equal(ra.review,undefined);assert.equal(ra.feedback,undefined);
      assert.equal(rb.review,undefined);assert.equal(rb.feedback,undefined);
      if(ra.p.out){wasOut=true;assert.equal(ra.p.correct,0);}
    }
    if(ra.phase==='done')break;
  }
  assert.ok(wasOut);assert.equal(ra.phase,'done');assert.equal(ra.points,0);
  assert.equal(rb.report.win,true);assert.equal(ra.report.correct,0);
  assert.equal(ra.report.opportunities,1);
  assert.equal(ra.report.active,false);
});
test('Si el organizador pierde red, hay relevo y vence su plaza sin detener al invitado',async t=>{
  const {join,tick}=school(t),a=await join(0),b=await join(1);
  const room=await a.cup('create',{...config,game:'race'});
  await b.cup('join',{id:room.id});await a.cup('start');
  let state;
  for(let n=0;n<23;n++){tick(200);state=await b.frame({f:1});}
  assert.ok(state.host&&state.phase==='play');assert.equal(state.roster[0].online,false);
  assert.ok(state.p.z<0);
  assert.equal((await a.frame()).phase,'play');
  for(let n=0;n<68;n++){tick(200);state=await b.frame({f:1});}
  assert.equal(state.phase,'play');assert.equal(state.roster[0].left,true);
  assert.equal((await a.frame()).issue,'closed');
  assert.equal((await b.cup('skip')).phase,'play');
  assert.equal((await b.cup('leave')).left,true);
  assert.equal((await b.frame()).issue,'closed');
});

test('Sala con dos grados. Una puerta se abre al acierto y la vecina frena al que falló',async t=>{
  const {join,tick}=school(t),a=await join(0),b=await join(1);
  const id=(await a.cup('create',{...config,slots:2,game:'race',level:'6B'})).id;
  await b.cup('join',{id,level:'3A'});
  let left=await a.cup('start'),right=await b.frame();
  assert.equal(left.group,'3A');assert.equal(right.group,'6B');
  function safe(s){
    const [one,two]=s.q.text.split(' + ').map(Number);
    assert.ok(one+two<=(s.group==='3A'?10:50));
    return s.q.options.indexOf(String(one+two));
  }
  const correct=safe(left),bad=(correct+1)%3;
  assert.equal(safe(right),correct);
  function input(p,j){
    const s=-p.z,dx=(s<18.82?0:M.center(j))-p.x-p.vx*.145;
    return {x:Math.abs(dx)>.25?Math.sign(dx):0,f:1,jump:s>24&&s<24.37,
      pick:j,correct:99,gate:5,door:{pick:j}};
  }
  let open=false,bounce=false,seen=false;
  for(let n=0;n<320;n++){
    tick(40);
    left=await a.frame(input(left.p,correct));right=await b.frame(input(right.p,bad));
    assert.equal(left.t,right.t);
    if(left.p.door){
      open=true;assert.equal(left.p.door.pick,correct);
      assert.equal(right.moves[0][11],left.p.door.at);
      assert.equal(right.moves[0].length,12);
    }
    if(right.p.fx?.mode==='wrong'){
      bounce=true;
      assert.equal(right.feedback.right,false);
      assert.equal(right.help,correct);
      assert.equal(right.p.gate,0);assert.equal(right.p.correct,0);
      assert.ok(-right.p.z<=M.GATES[0]-M.DOOR_FACE);
    }
    if(left.p.gate===1){seen=true;assert.equal(left.p.route,correct);assert.equal(left.p.correct,1);}
    if(open&&bounce&&seen)break;
  }
  assert.ok(open&&bounce&&seen);assert.equal(right.p.gate,0);
  assert.equal(left.q.index,1);assert.match(left.q.text,/ − /);
  assert.equal(right.q.index,0);assert.equal(left.help,undefined);
});

test('Nochebuena se equipa sin compra, persiste al cambiar de celular y no altera el derecho al oro',async t=>{
  const {join,env}=school(t),a=await join(0),b=await join(1);
  const style={gear:'noel',pet:'',gold:false,rev:0};
  assert.equal((await a.cup('buy',{item:'noel'})).issue,'invalid');
  assert.equal((await a.cup('equip',{...style,gold:true})).issue,'locked');
  assert.equal((await a.cup('equip',{...style,pet:'noel'})).issue,'locked');
  assert.equal((await a.cup('equip',{...style,gear:'traje-inventado'})).issue,'locked');
  const {wallet:w}=await a.cup('equip',style);
  assert.equal(w.gear,'noel');assert.equal(w.balance,0);assert.equal(w.rev,1);
  assert.equal(w.canGold,false);assert.deepEqual(w.items,[]);
  const other=await join(0),info=await other.cup('info');
  assert.equal(info.wallet.gear,'noel');assert.equal(info.wallet.spent,0);
  const lobby=await other.cup('create',config),buddy=await b.cup('join',{id:lobby.id});
  assert.equal(buddy.roster[0].gear,'noel');assert.equal(buddy.roster[1].gear,'');
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM copa_compras_v1').first().n,0);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_gold_2026').first().n,0);
});
test('El oro ganado también se puede llevar y quitar con el regalo de Navidad',async t=>{
  const {join}=school(t),a=await join(1);
  await a.call({action:'goldClaim',stars:4095});
  const style={gear:'noel',pet:'',gold:true,rev:0};
  const result=await a.cup('equip',style);
  assert.equal(result.wallet.gear,'noel');assert.ok(result.wallet.gold);
  const off=await a.cup('equip',{...style,gold:false,rev:result.wallet.rev});
  assert.equal(off.wallet.gold,false);assert.ok(off.wallet.canGold);assert.equal(off.wallet.gear,'noel');
  assert.equal(off.wallet.spent,0);
});

test('El estreno de la Copa se marca por cuenta, no por celular, sin premios ni cambios del otro evento',async t=>{
  const {env,send}=school(t);
  const enter=i=>send({action:'join',studentId:i===8?teacher:student(i)});
  const a=await enter(0);
  assert.equal(a.cupFilmSeen,false);
  const resume=token=>send({action:'resume',token});
  assert.equal((await resume(a.token)).cupFilmSeen,false);
  const mark={action:'cupFilm',token:a.token};
  await send(mark,403,'https://example.net');
  await send({...mark,member_hash:'otra'},400);
  assert.equal((await resume(a.token)).cupFilmSeen,false);
  assert.equal((await send(mark)).cupFilmSeen,true);
  assert.equal((await send(mark)).cupFilmSeen,true);
  const again=await resume(a.token);
  assert.equal(again.cupFilmSeen,true);
  assert.deepEqual(again.holiday,a.holiday);
  assert.deepEqual(again.cloud,a.cloud);
  const other=await enter(1);
  assert.equal(other.cupFilmSeen,false);
  assert.equal((await enter(0)).cupFilmSeen,true);
  await send(mark,401);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_copa_estreno_2026').first().n,1);
  for(const table of ['sala_holiday_2026','sala_gold_2026','sala_awards','copa_compras_v1']){
    assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM '+table).first().n,0,table);
  }
  const prof=await enter(8);
  assert.equal(prof.cupFilmSeen,false);
  await send({action:'cupFilm',token:prof.token});
  assert.equal((await enter(8)).cupFilmSeen,true);
  const pass=await send({action:'join',studentId:guest,avatar:'boy'});
  assert.equal(pass.cupFilmSeen,undefined);
  await send({action:'cupFilm',token:pass.token},403);
});
