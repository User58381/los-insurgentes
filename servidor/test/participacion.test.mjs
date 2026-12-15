import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash, createHmac} from 'node:crypto';
import api from '../src/sala.mjs';
import worker, {SalaEscolar} from '../src/worker.mjs';
import {testEnv} from './test-db.mjs';

// Artificial school, credentials and clock. All data stay in in-memory SQLite.
const digest = text => createHash('sha256').update(text).digest('hex');
const teacher = letter => 'DOC' + letter.repeat(24);
const pupil = n => 'ID' + n.toString(16).toUpperCase().padStart(8,'0');
const guest = 'INV-' + 'C'.repeat(8);
const key = 'F'.repeat(64);
const member = (n,group='3A') => createHmac('sha256',key).update('member:' + group + ':' + pupil(n)).digest('hex');
const makeRoster = (classId, ns) => ({classId,rows:ns.map(n => ({id:pupil(n),displayName:'Prueba'}))});

function school(t, at='2026-12-15T16:30:00Z', options={}) {
  let now = Date.parse(at);
  t.mock.method(Date, 'now', () => now);
  const env = testEnv([makeRoster('3A',[1,2,3,4,5]),makeRoster('6B',[6])], {
    ROSTER_AS_OF: now, SALA_SECRET:key,
    TEACHER_ACCESS:{'3A':digest(teacher('A')), '6B':digest(teacher('B'))},
    GUEST_ACCESS:digest(guest), ...options
  });
  async function post(body, status=200) {
    const req = new Request('https://sala.test/api/sala', {method:'POST',
      headers:{Origin:'https://user58381.github.io'}, body:JSON.stringify(body)});
    const res = await api.fetch(req,env);
    const data = await res.json();
    assert.equal(res.status,status,data.code);
    assert.equal(res.headers.get('Cache-Control'),'no-store');
    return data;
  }
  const join = async studentId => (await post({action:'join',studentId,avatar:'boy'})).token;
  const report = (token,status,extra) => post({action:'participation',token,...extra},status);
  function award(hash, reward, time=now, group='3A') {
    env.DB.prepare('INSERT INTO sala_awards VALUES (?,?,?,?,0,5,?)')
      .bind(hash,crypto.randomUUID(),group,reward,typeof time==='string'?Date.parse(time):time).run();
  }
  function save(hash) {
    env.DB.prepare("INSERT INTO sala_progress VALUES (?,'dummy',1,1,'{}')").bind(hash).run();
  }
  return {env, post, join, report, award, save, advance:ms=>{now+=ms;}};
}

test('la autorización precede a la caché y se usa solo el grupo del docente vigente',async t=>{
  const {env,join,report,post,advance}=school(t);
  const a = await join(teacher('A')), b = await join(teacher('B'));
  const student = await join(pupil(1)), visitor = await join(guest);
  assert.equal((await report(a)).roster,5);
  assert.equal((await report(b)).roster,1);
  assert.equal((await report(a,403,{group:'6B'})).code,'forbidden');
  assert.equal((await report(student,403,{role:'teacher',group:'3A'})).code,'teacher_only');
  assert.equal((await report(visitor,403)).code,'teacher_only');
  assert.equal((await report(undefined,401)).code,'expired');
  const replacement = await join(teacher('A'));
  assert.equal((await report(a,401)).code,'expired');
  await post({action:'leave',token:replacement});
  assert.equal((await report(replacement,401)).code,'expired');
  const fresh = await join(teacher('A'));
  env.TEACHER_ACCESS['3A']=digest(teacher('C'));
  assert.equal((await report(fresh,401)).code,'expired');
  assert.equal((await report(b)).group,'6B');
  advance(8*3600000);
  assert.equal((await report(b,401)).code,'expired');
});

test('cuentas por periodo, por día y por juego, sin sumar duplicados ni otros tipos de perfil',async t=>{
  const {env,join,report,post,award,save,advance}=school(t);
  const token = await join(teacher('A')), other = await join(teacher('B'));
  const student = await join(pupil(1)), visitor = await join(guest);
  await join(pupil(6));
  const teacherHash = env.DB.prepare("SELECT member_hash FROM sala_sessions WHERE group_id='3A' AND teacher_revision IS NOT NULL").first().member_hash;
  for (const hash of [member(1),member(5),member(6,'6B'),member(99),teacherHash]) save(hash);
  for (const who of [student,visitor]) {
    await post({action:'score',key:'play:step:daniel',eventId:crypto.randomUUID(),token:who});
  }
  for (const name of ['challenge:daniel','play:challenge:daniel','play:step:daniel','play:step:alexis',
    'pair:memoangel:1','pair:memoangel:2','quiz:field:0','play:quiz:classroom:1','play:theater-notes',
    'theater:75','play:pacman-sum','pacman:1','trompo-win','goal','challenge:private-key']) award(member(1),name);
  award(member(2),'play:step:daniel','2026-12-09T06:00:00Z'); // first day in 7
  award(member(2),'trompo-win','2026-12-15T05:59:59.999Z');
  award(member(3),'goal','2026-12-09T05:59:59.999Z');
  award(member(3),'goal','2026-11-16T06:00:00Z'); // first day in 30
  award(member(4),'goal','2026-11-16T05:59:59.999Z'); // earlier
  award(member(1),'play:step:joaquin',Date.now()+60000); // not yet
  award(member(6,'6B'),'goal',Date.now(),'6B');
  award(member(99),'goal'); // departed
  award(teacherHash,'goal'); // even stale non-roster credits must be excluded
  const data=await report(token);
  const {periods:{today,week,month},...summary}=data;
  assert.deepEqual(summary,{ok:true,group:'3A',roster:5,saved:2,rewarded:4,online:1,asOf:Date.now()});
  assert.deepEqual(today,{unique:1,days:[{date:'2026-12-15',unique:1}],
    games:['alexis','daniel','futbol','memoangel','otros','pacman','quiz','theater','trompo'].map(id=>({id,unique:1}))});
  assert.equal(week.unique,2);
  assert.deepEqual(week.days.map(d=>d.unique),[1,0,0,0,0,1,1]);
  assert.deepEqual(week.games.slice(0,2),[{id:'daniel',unique:2},{id:'trompo',unique:2}]);
  assert.equal(month.unique,3);
  assert.equal(month.days.length,30);
  assert.deepEqual(month.days[0],{date:'2026-11-16',unique:1});
  assert.equal(month.games.find(x=>x.id==='futbol').unique,2);
  for (const hidden of [token,student,visitor,pupil(1),member(1),'Prueba','private-key','member_hash','player_id']) {
    assert(!JSON.stringify(data).includes(hidden));
  }
  const otherStats=await report(other);
  assert.equal(otherStats.saved,1);
  assert.equal(otherStats.online,1);
  assert.deepEqual(otherStats.periods.today.games,[{id:'futbol',unique:1}]);
  advance(35000);
  assert.equal((await report(token)).online,0);
});

test('medianoche local invalida la caché incluso en los días de 23 y 25 horas',async t=>{
  for(const [start,end,day] of [
    ['2026-03-08T06:00:00Z','2026-03-09T05:00:00Z','2026-03-08'],
    ['2026-11-01T05:00:00Z','2026-11-02T06:00:00Z','2026-11-01']
  ]) {
    await t.test(day,async sub=>{
      const {join,report,award,advance}=school(sub,new Date(Date.parse(end)-1).toISOString());
      const token = await join(teacher('A'));
      award(member(1),'trompo-win',Date.parse(start)-1);
      award(member(2),'goal',start);
      award(member(3),'goal',Date.parse(end)-1);
      award(member(4),'trompo-win',end);
      const before=(await report(token)).periods;
      assert.deepEqual(before.today.days,[{date:day,unique:2}]);
      assert.equal(before.week.days.at(-2).unique,1);
      advance(1);
      const after=(await report(token)).periods;
      assert.deepEqual(after.today.days,[{date:end.slice(0,10),unique:1}]);
      assert.equal(after.week.days.at(-2).unique,2);
      assert.equal(after.week.unique,4);
    });
  }
});

test('consulta de solo lectura con lista ya guardada, caché de grupo y datos históricos',async t=>{
  const network=t.mock.method(globalThis,'fetch',async()=>{throw Error('no network');});
  const {env,join,report,award,save,advance}=school(t,undefined,{SHEETS_JSON:{'3A':'never-fetch'}});
  const token=await join(teacher('A'));
  env.DB.prepare("INSERT INTO sala_groups VALUES ('3A',0,?,?)")
    .bind(Date.now()-3600000,JSON.stringify([[member(1),'Prueba'],member(2)])).run();
  save(member(1));save(member(3));award(member(2),'goal');award(member(3),'goal');
  const statements=[];
  const prepare=env.DB.prepare.bind(env.DB);
  t.mock.method(env.DB,'prepare',sql=>{statements.push(sql);return prepare(sql);});
  const first=await report(token);
  assert.equal(first.roster,2);
  assert.equal(first.saved,1);
  assert.equal(first.rewarded,1);
  assert.equal(first.periods.today.unique,1);
  assert(statements.every(s=>/^SELECT\b/.test(s)));
  assert.equal(statements.filter(s=>s.includes('FROM sala_awards')).length,1);
  statements.length=0;
  advance(14999);
  assert.deepEqual(await report(token),first);
  assert.equal(statements.length,1);
  assert.match(statements[0],/FROM sala_sessions/);
  advance(1);
  assert.equal((await report(token)).asOf,first.asOf+15000);
  assert.equal(network.mock.callCount(),0);
});

test('la lista de respaldo abreviada filtra por cuenta y una lista ausente no produce ceros engañosos',async t=>{
  const {join,report,award,save}=school(t,undefined,{ROSTER_JSON:[],PROFILES:{'3A':[[member(1).slice(0,32),'Prueba',0,'figura']]}});
  const a=await join(teacher('A')), b=await join(teacher('B'));
  save(member(1));save(member(2));
  award(member(1),'goal');award(member(2),'goal');
  const data=await report(a);
  assert.equal(data.saved,1);assert.equal(data.rewarded,1);
  assert.equal(data.periods.today.unique,1);
  assert.equal((await report(b,503)).code,'unavailable');
});

test('el personal de apoyo y una sesión sin lista válida no obtienen un informe',async t=>{
  const {env,join,report}=school(t);
  const token=await join(teacher('A'));
  const player=await join(pupil(1));
  env.DB.prepare("UPDATE sala_sessions SET group_id='P' WHERE teacher_revision IS NULL").run();
  assert.equal((await report(player,403)).code,'teacher_only');
  // Simulate a cold start after the legacy key was removed. The report
  // must not silently mint a new key or attribute zero activity to the class.
  env.DB={...env.DB};
  delete env.SALA_SECRET;
  assert.equal((await report(token,503)).code,'unavailable');
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_config').first().n,0);
});

test('las consultas no agregan lecturas a los movimientos y los días sin premios incluyen cero',async t=>{
  const {env,join,report,post}=school(t);
  const token=await join(teacher('A'));
  const student=await join(pupil(1));
  const move = {action:'sync',token:student,room:'outside',dir:'right',x:20,y:20};
  await post(move);
  const statements=[];
  const prepare=env.DB.prepare.bind(env.DB);
  t.mock.method(env.DB,'prepare',sql=>{statements.push(sql);return prepare(sql);});
  await post(move);
  const before=statements.splice(0);
  const data=await report(token);
  assert.equal(data.periods.month.days.length,30);
  assert(data.periods.month.days.every(d=>d.unique===0));
  assert.deepEqual(data.periods.month.games,[]);
  statements.length=0;
  await post(move);
  assert.deepEqual(statements,before);
});

test('el Worker entrega el informe al docente por POST y las sesiones del alumnado siguen intactas',async t=>{
  const {env}=school(t);
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,ctx:{}});
  const bindings={SALA:{
    idFromName:name=>name,
    get:id=>{
      assert.equal(id,'los-insurgentes');
      return {fetch:(url,init)=>room.fetch(new Request(url,init))};
    }
  }};
  async function request(body,status=200) {
    const res=await worker.fetch(new Request('https://escuela.test/api/sala',{
      method:'POST',headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(body)
    }),bindings);
    assert.equal(res.status,status);
    return res.json();
  }
  const teacherSession=await request({action:'join',studentId:teacher('A')});
  const student=await request({action:'join',studentId:pupil(1)});
  const movement={action:'sync',token:student.token,room:'outside',dir:'right',x:32,y:48};
  await request(movement);
  const sessions=()=>env.DB.prepare('SELECT * FROM sala_sessions ORDER BY member_hash').all().results;
  const before=sessions();
  const stats=await request({action:'participation',token:teacherSession.token});
  assert.equal(stats.group,'3A');
  assert.equal(stats.online,1);
  const denied=await request({action:'participation',token:student.token,role:'teacher'},403);
  assert.equal(denied.code,'teacher_only');
  assert.deepEqual(sessions(),before);
  const next=await request({...movement,x:45});
  assert.equal(next.onlineCount,2);
  assert(next.online.some(p=>p.playerId===student.playerId));
  assert.equal(next.periods,undefined);
  const prize=await request({action:'score',token:student.token,key:'trompo-win',eventId:crypto.randomUUID()});
  assert.equal(prize.added,20);
});

test('el sondeo renueva presencia y guardados sin recorrer premios si la lista y el marcador se conservan',async t=>{
  const {env,join,report,award,save,advance}=school(t);
  const token=await join(teacher('A'));
  await join(pupil(1));
  award(member(1),'goal');
  let historyReads=0;
  const prepare=env.DB.prepare.bind(env.DB);
  t.mock.method(env.DB,'prepare',sql=>{
    if (/FROM sala_awards/.test(sql)) historyReads++;
    return prepare(sql);
  });
  const first=await report(token);
  assert.equal(first.online,1);
  assert.equal(first.saved,0);
  assert.equal(historyReads,1);
  advance(40000);
  save(member(2));
  const later=await report(token);
  assert.equal(later.online,0);
  assert.equal(later.saved,1);
  assert.deepEqual(later.periods,first.periods);
  assert.equal(historyReads,1);
  // Same account and timestamp; points changed.
  award(member(1),'trompo-win',first.asOf);
  advance(20000);
  assert.equal((await report(token)).periods.today.games.length,2);
  assert.equal(historyReads,2);
  award(member(2),'goal');
  advance(20000);
  assert.equal((await report(token)).periods.today.unique,2);
  assert.equal(historyReads,3);
  env.DB.prepare("INSERT INTO sala_groups VALUES ('3A',0,?,?)")
    .bind(Date.now(),JSON.stringify([member(1),member(3),member(4),member(5),member(9)])).run();
  advance(20000);
  const changed=await report(token);
  assert.equal(changed.roster,5);
  assert.equal(changed.periods.today.unique,1);
  assert.equal(changed.saved,0);
  assert.equal(historyReads,4);
});

test('el visor privado rechaza firmas falsas, vencidas y cambios de acción sin revelar el informe',async t=>{
  const {env,post}=school(t);
  let calls=0;
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,ctx:{}});
  const bindings={SALA:{idFromName:name=>name,get:()=>({fetch:(url,init)=>{
    calls++;
    assert.equal(JSON.parse(init.body).action,'panelReport');
    return room.fetch(new Request(url,init));
  }})}};
  const send=async (fields,headers={})=>{
    const r=await worker.fetch(new Request('https://sala.test/api/participacion',{method:'POST',headers,body:JSON.stringify(fields)}),bindings);
    assert.equal(r.status,403);
    assert.equal(r.headers.get('access-control-allow-origin'),null);
    assert.equal((await r.json()).reports,undefined);
  };
  const at=Date.now(),signature='aa'.repeat(64);
  await send({at,signature},{Origin:'https://user58381.github.io'});
  await send({at:at-31000,signature});
  await send({at,signature:null});
  await send({at,signature:[]});
  assert.equal(calls,0);
  await send({at,signature,action:'join',studentId:pupil(1)});
  assert.equal(calls,1);
  assert.equal((await post({action:'panelReport',at,signature},403)).reports,undefined);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_sessions').first().n,0);
});

test('el dominio del visor solo puede consultar el resumen firmado, nunca entrar al juego',async t=>{
  const {env}=school(t);
  const room=Object.assign(Object.create(SalaEscolar.prototype),{env,ctx:{}});
  const bindings={SALA:{idFromName:name=>name,get:()=>({fetch:(url,init)=>room.fetch(new Request(url,init))})}};
  const origin='https://participacion-insurgentes-3a-6b.angel1232.chatgpt.site';
  for (const path of ['/api/participacion','/api/sala']) {
    const r=await worker.fetch(new Request('https://sala.test'+path,{method:'POST',
      headers:{'Origin':origin,'Content-Type':'text/plain'},body:JSON.stringify({action:'join',studentId:pupil(1),
      at:Date.now(),signature:'ab'.repeat(64)})}),bindings);
    assert.equal(r.status,403);
    assert.equal(r.headers.get('access-control-allow-origin'),path==='/api/sala'?null:origin);
    assert(!(await r.json()).reports);
  }
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM sala_sessions').first().n,0);
});
