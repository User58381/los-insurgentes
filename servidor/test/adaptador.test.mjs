import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import worker, { SalaEscolar } from '../src/worker.mjs';
import { openDatabase } from '../src/sqlite.mjs';

const origin = 'https://user58381.github.io';
const endpoint = 'https://sala.test/api/sala';
const headers = { Origin: origin };
const move = { action: 'sync', x: 17, y: 70, dir: 'right', room: 'outside' };

function storageFor(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  return {
    sql: { exec(query, ...params) {
      const rows = db.prepare(query).all(...params);
      return { toArray: () => rows };
    } },
    transactionSync(callback) {
      db.exec('BEGIN');
      try { const result = callback(); db.exec('COMMIT'); return result; }
      catch (error) { db.exec('ROLLBACK'); throw error; }
    }
  };
}

function school(t) {
  const storage = storageFor(t);
  const config = {ROSTER_AS_OF: Date.now(), ROSTER_JSON: [
    {classId: '3A', rows: [{id: 'ID00000001', displayName: 'Sol', characterId: 'sol', avatar: 'girl'}]},
    {classId: '6B', rows: [{id: 'ID00000002', displayName: 'Luna'}]}
  ]};
  const wake = () => new SalaEscolar({storage}, config);
  const room = wake();
  const env = {SALA: {idFromName: name => name, get: () => ({
    fetch(url, init) { return room.fetch(new Request(url, init)); }
  })}};
  async function http(body, extraHeaders) {
    const response = await worker.fetch(new Request(endpoint, {
      method: 'POST', body: JSON.stringify(body), headers: {...headers, ...extraHeaders}
    }), env);
    return response.json();
  }
  return {room, wake, http};
}

function fakeSocket() {
  return {
    messages: [], close(code) { this.closed = code; },
    send(text) { this.messages.push(JSON.parse(text)); },
    serializeAttachment(value) { this.attachment = structuredClone(value); },
    deserializeAttachment() { return structuredClone(this.attachment); }
  };
}

// Datos sintéticos y una base SQLite nueva por prueba. Nunca se abre una hoja real.
const gallery = 'https://insurgentes-galeria-de-oro.angel1232.chatgpt.site';
const teacherId = letter => 'DOC' + letter.repeat(24);
const digestGold = value => createHash('sha256').update(value).digest('hex');
function goldSchool(t) {
  const storage = storageFor(t);
  const config = {
    ROSTER_AS_OF:Date.now(),
    ROSTER_JSON:[
      {classId:'3A', rows:[{id:'ID00000001',displayName:'Sol',avatar:'girl'}, {id:'ID00000003',displayName:'Luz'}]},
      {classId:'6B', rows:[{id:'ID00000002',displayName:'Río',avatar:'boy'}]}
    ],
    TEACHER_ACCESS:{'3A':digestGold(teacherId('A')), '6B':digestGold(teacherId('B'))},
    GUEST_ACCESS:digestGold('INV-00000000')
  };
  let room;
  const wake = () => { room = new SalaEscolar({storage}, config); };
  wake();
  const env = {SALA:{idFromName:name=>name, get:()=>({
    fetch:(url,opts)=>room.fetch(new Request(url,opts))
  })}};
  const request = (path, from, body, method = 'POST', extra = {}) => worker.fetch(new Request('https://sala.test'+path,{
    method, headers:{...(from ? {Origin:from} : {}), ...extra}, body:body && JSON.stringify(body)
  }),env);
  async function send(path,from,body,status) {
    const res = await request(path,from,body);
    assert.equal(res.status,status);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'),from);
    assert.equal(res.headers.get('Cache-Control'),'no-store');
    const data = await res.json();
    assert.equal(data.ok,status===200);
    return data;
  }
  const play = (body,status=200) => send('/api/sala',origin,body,status);
  const login = studentId => play({action:'join',studentId,avatar:'girl'});
  const claim = (token,status=200) => play({action:'goldClaim',token,stars:4095},status);
  const report = (id=teacherId('A'),status=200) => send('/api/oro',gallery,{action:'goldReport',teacherId:id},status);
  return {request,play,login,claim,report,wake,config,db:()=>room.env.DB,room:()=>room};
}

// Simula un pase de apoyo ya validado sin usar la credencial del juego.
async function staffSession({db,play}, characterId) {
  const token='a'.repeat(64), now=Date.now();
  db().prepare(`INSERT INTO sala_sessions
    (member_hash, token_hash, player_id, alias, display_name, group_id, expires_at,
     joined_at, seen_at, character_id, base_avatar) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind('staff-fixture',digestGold(token),'p-fixture','Apoyo','Alex','P',now+60000,now,now,characterId,'boy').run();
  return play({action:'resume',token});
}

test('oro · la cortesía de ambos docentes y del pase de apoyo anterior es solo visual',async t=>{
  const school=goldSchool(t);
  const {login,play,claim,report}=school;
  const staff=await staffSession(school,null);
  assert.equal(staff.role,'staff');
  assert.equal(staff.characterId,'alex');
  assert.equal((await play({action:'editor',token:staff.token},403)).code,'teacher_only');
  for (const actor of [staff,await login(teacherId('A')),await login(teacherId('B'))]) {
    assert.equal(actor.staffGold,1);
    await play({...move,token:actor.token});
    await claim(actor.token,403);
    const result=await play({action:'score',key:'trompo-win',eventId:crypto.randomUUID(),token:actor.token});
    assert.equal(result.added,0);
    assert.equal(result.personalPoints,0);
    assert.deepEqual(result.totals,{'3A':0,'6B':0});
  }
  const guest=await login('INV-00000000');
  const anonymous=await play({...move,token:guest.token,gold:true,role:'teacher',characterId:'angel'});
  assert.equal(anonymous.players.length,3);
  assert(anonymous.players.every(p=>p.gold && !p.role && p.characterId===null && p.displayName.startsWith('Jugador ')));
  const watcher=await login('ID00000001');
  const first=await play({...move,token:watcher.token});
  assert.deepEqual(first.players.filter(p=>p.gold).map(p=>p.characterId).sort(),['alex','angel','emilio']);
  assert.equal(first.players.find(p=>p.role==='guest').gold,undefined);
  assert.deepEqual((await report()).rows,[]);
});

test('oro · WebSocket compacto y HTTP coinciden al cambiar de traje sin cambiar de sesión',async t=>{
  const school=goldSchool(t);
  const {login,play,room}=school;
  const actors=[await staffSession(school,'alex'),await login(teacherId('A')),await login(teacherId('B'))];
  const watcher=await login('ID00000001');
  async function frame(actor,patch={}) {
    actor.socket??=fakeSocket();
    await room().webSocketMessage(actor.socket,JSON.stringify({...move,token:actor.token,compact:1,...patch}));
    return actor.socket.messages.at(-1);
  }
  for (const patch of [{},{gold:false},{gold:true}]) {
    for (const actor of actors) await frame(actor,patch);
    const {moves,online}=await frame(watcher);
    assert.equal(moves.length,3);
    if (patch.gold===undefined) {
      assert.deepEqual(moves.map(m=>online[m[0]].characterId).sort(),['alex','angel','emilio']);
    } else assert.equal(online,undefined);
    const expected=patch.gold!==false;
    assert(moves.every(m=>expected ? m[6]===1 : m.length===6));
    const {players}=await play({...move,token:watcher.token});
    assert.equal(players.length,3);
    assert(players.every(p=>p.gold===(expected ? true : undefined)));
  }
});

test('oro · el primer registro no cambia al reintentar, ponerse el uniforme, salir o reiniciar la sala',async t=>{
  const {play,login,claim,report,wake,db,config}=goldSchool(t);
  const a=await login('ID00000001'), b=await login('ID00000002');
  await login('ID00000003');
  const teacher=await login(teacherId('A'));
  // Una sala anterior ya tiene sesiones y puntos, pero carece de la tabla del evento.
  db().prepare('DROP TABLE sala_gold_2026').run();
  wake();
  const before=db().prepare('SELECT * FROM sala_sessions ORDER BY member_hash').all().results;
  assert.deepEqual((await report()).rows,[]);
  const receipt={ok:true,registered:true};
  const [c1,c2]=await Promise.all([claim(a.token),claim(a.token)]);
  assert.deepEqual(c1,receipt);
  assert.deepEqual(c2,receipt);
  assert.deepEqual(db().prepare('SELECT * FROM sala_sessions ORDER BY member_hash').all().results,before);
  const stored=db().prepare('SELECT * FROM sala_gold_2026').all().results;
  assert.equal(stored.length,1);
  assert.deepEqual(Object.keys(stored[0]).sort(),['avatar','group_id','member_hash','reported_at']);
  assert.match(stored[0].member_hash,/^[a-f0-9]{64}$/);
  const first=stored[0].reported_at;
  await play({...move,token:a.token,gold:true});
  await play({...move,token:b.token,gold:true,room:'classroom6b'});
  const current=await report();
  assert.deepEqual(Object.keys(current).sort(),['asOf','ok','rows','scope']);
  assert.ok(first<=current.asOf);
  assert.deepEqual(current.scope,['3A','6B']);
  const third={name:'Sol',group:'3A',avatar:'girl',reportedAt:first,wearing:true,online:true};
  const sixth={name:'Río',group:'6B',avatar:'boy',reportedAt:null,wearing:true,online:true};
  assert.deepEqual(current.rows,[third,sixth]);
  const restricted=await report(teacherId('B'));
  assert.deepEqual(restricted.scope,['6B']);
  assert.deepEqual(restricted.rows,[sixth]);
  assert.equal(JSON.stringify(restricted).includes('Sol'),false);
  assert.ok(!/Luz|token|hash|alias|studentId|member|playerId|profileKey|[a-f0-9]{12}/.test(JSON.stringify(current.rows).replace(/\d{13}/g,'')));
  assert.deepEqual((await play({action:'editor',token:teacher.token})).group,'3A');
  await play({...move,token:a.token});
  await play({...move,token:b.token});
  assert.deepEqual((await report()).rows,[{...third,wearing:false}]);
  await claim(a.token);
  await play({action:'leave',token:a.token});
  await claim(a.token,401);
  wake();
  assert.deepEqual((await report()).rows,[{...third,online:false,wearing:false}]);
  assert.deepEqual((await report(teacherId('B'))).rows,[]);
  assert.deepEqual((await play({action:'totals'})).totals,{'3A':0,'6B':0});
  assert.equal(db().prepare('SELECT * FROM sala_awards').first(),null);
  config.ROSTER_JSON=[];
  wake();
  assert.equal((await report()).rows[0].name,a.alias);
});

test('oro · solo se aceptan las doce estrellas de una sesión de alumno vigente',async t=>{
  const {play,login,claim,report,db}=goldSchool(t);
  const teacher=await login(teacherId('A')), guest=await login('INV-00000000');
  for (const person of [teacher,guest]) {
    await claim(person.token,403);
    await play({...move,token:person.token,gold:true});
  }
  const old=await login('ID00000002'), student=await login('ID00000002');
  await claim(old.token,401);
  for(const stars of [0,12,4094,'4095',4096,null]) {
    await play({action:'goldClaim',token:student.token,stars},400);
  }
  await play({action:'goldClaim',token:student.token,stars:4095,group:'3A'},400);
  assert.deepEqual((await report()).rows,[]);
  await claim(student.token);
  assert.equal((await report(teacherId('B'))).rows[0].name,'Río');
  const tomorrow=Date.now()+24*3600000;
  t.mock.method(Date,'now',()=>tomorrow);
  await claim(student.token,401);
  assert.equal((await report()).rows[0].online,false);
});

test('oro en nube · un registro anterior basta para recuperar 12 estrellas sin abrir el celular de origen',async t=>{
  const {db,play,login,claim,wake,report,request}=goldSchool(t);
  assert.equal((await (await request('/',null,null,'GET')).json()).goldCloud,1);
  const a=await login('ID00000001');
  assert.equal(a.goldCloud,1);
  assert.deepEqual(a.holiday,{stars:0,gold:false,rev:0,seq:0});
  await claim(a.token);
  const registered=(await report()).rows[0].reportedAt;
  await play({action:'leave',token:a.token});
  db().prepare('DROP TABLE sala_holiday_2026').run();
  wake();
  const b=await login('ID00000001');
  assert.deepEqual(b.holiday,{stars:4095,gold:true,rev:0,seq:0});
  assert.deepEqual((await play({action:'resume',token:b.token})).holiday,b.holiday);
  assert.deepEqual((await play({action:'save',token:b.token,holiday:{stars:1}})).holiday,b.holiday);
  assert.equal((await report()).rows[0].reportedAt,registered);
  assert.equal(db().prepare('SELECT COUNT(*) AS n FROM sala_holiday_2026').first().n,0);
  assert.equal((await login('ID00000003')).holiday.stars,0);
  assert.equal((await login('ID00000002')).holiday.stars,0);
});

test('oro en nube · se suman estrellas distintas entre dispositivos y la maquinita puede guardar al salir',async t=>{
  const {db,play,login,report,wake}=goldSchool(t);
  const a=await login('ID00000002');
  const first=await play({action:'save',token:a.token,holiday:{stars:1365}});
  assert.deepEqual(first.holiday,{stars:1365,gold:false,rev:0,seq:0});
  assert.equal(first.saved,undefined);
  assert.deepEqual((await report()).rows,[]);
  const b=await login('ID00000002');
  assert.deepEqual(b.holiday,first.holiday);
  await play({action:'save',token:a.token,holiday:{stars:4095}},401);
  const finish=await play({action:'leave',token:b.token,holiday:{stars:2730}});
  assert.deepEqual(finish.holiday,{stars:4095,gold:true,rev:0,seq:0});
  wake();
  const c=await login('ID00000002');
  assert.deepEqual(c.holiday,finish.holiday);
  assert.equal(c.personalPoints,0);
  assert.equal((await report()).rows.length,1);
  assert.equal(db().prepare('SELECT COUNT(*) AS n FROM sala_awards').first().n,0);
  assert.equal(db().prepare('SELECT COUNT(*) AS n FROM sala_progress').first().n,0);
  const before=db().prepare('SELECT total_changes() AS n').first().n;
  for (const stars of [1,2,1365,2730,4095,4095]){
    assert.deepEqual((await play({action:'save',token:c.token,holiday:{stars}})).holiday,finish.holiday);
  }
  assert.equal(db().prepare('SELECT total_changes() AS n').first().n,before);
});

test('oro en nube · las partidas y las estrellas tienen secuencias independientes al guardar y salir',async t=>{
  const {play,login,wake,report}=goldSchool(t);
  const {token}=await login('ID00000002');
  const data={
    v:1,scene:'outside',x:985,y:1080,facing:'left',started:true,
    completed:{fountain:true,classroom:false,field:false},won:false,goals:1,
    day:'auto',cleanup:true,quiz:null,challenges:{criss:[true,8,1]},
    pac:[1000,9],theater:[0,0,'easy',0]
  };
  const first=await play({action:'save',token,save:{seq:4,data},holiday:{stars:2047}});
  assert.deepEqual(first.saved,{seq:4,rev:1});
  assert.equal(first.holiday.stars,2047);
  const repeated=await play({action:'save',token,save:{seq:3,data},holiday:{stars:2048}});
  assert.equal(repeated.saved.error,'stale');
  assert.equal(repeated.holiday.gold,true);
  const date=(await report()).rows[0].reportedAt;
  const finalData={...data,x:902,pac:[1200,49]};
  const last=await play({action:'leave',token,save:{seq:5,data:finalData},holiday:{stars:4095,gold:false,seq:1}});
  assert.deepEqual(last.saved,{seq:5,rev:2});
  assert.deepEqual(last.holiday,{stars:4095,gold:false,rev:1,seq:1});
  wake();
  const again=await login('ID00000002');
  assert.deepEqual(again.cloud,{rev:2,seq:0,data:finalData});
  assert.deepEqual(again.holiday,{...last.holiday,seq:0});
  assert.equal(again.personalPoints,0);
  assert.equal((await report()).rows[0].reportedAt,date);
});

test('oro en nube · el premio de un cliente antiguo completa un mapa previamente parcial',async t=>{
  const {play,login,claim,wake,report}=goldSchool(t);
  const a=await login('ID00000002');
  await play({action:'save',token:a.token,holiday:{stars:31}});
  const old=await login('ID00000002');
  await claim(old.token);
  const date=(await report()).rows[0].reportedAt;
  wake();
  const b=await login('ID00000002');
  assert.deepEqual(b.holiday,{stars:4095,gold:true,rev:0,seq:0});
  await play({action:'save',token:a.token,holiday:{stars:63}},401);
  await play({action:'save',token:b.token,holiday:{stars:4095,gold:false,seq:1}});
  await claim(b.token);
  assert.deepEqual((await login('ID00000002')).holiday,{stars:4095,gold:false,rev:1,seq:0});
  assert.equal((await report()).rows[0].reportedAt,date);
});

test('oro en nube · la elección más reciente manda, incluso con reintentos tardíos, uniforme y otro celular',async t=>{
  const {play,login,report,wake,claim}=goldSchool(t);
  const a=await login('ID00000001');
  const pick=(token,seq,gold)=>play({action:'save',token,holiday:{stars:4095,seq,gold}});
  const first=(await pick(a.token,2,false)).holiday;
  assert.deepEqual(first,{stars:4095,gold:false,seq:2,rev:1});
  const date=(await report()).rows[0].reportedAt;
  for (const seq of [1,2]) assert.deepEqual((await pick(a.token,seq,true)).holiday,first);
  await claim(a.token);
  await play({...move,token:a.token,gold:true});
  wake();
  assert.deepEqual((await play({action:'resume',token:a.token})).holiday,first);
  const b=await login('ID00000001');
  assert.deepEqual(b.holiday,{...first,seq:0});
  assert.deepEqual((await pick(b.token,1,true)).holiday,{stars:4095,gold:true,seq:1,rev:2});
  await play({action:'leave',token:b.token,holiday:{stars:256}});
  assert.equal((await login('ID00000001')).holiday.gold,true);
  assert.equal((await report()).rows[0].reportedAt,date);
  assert.deepEqual((await play({action:'totals'})).totals,{'3A':0,'6B':0});
});

test('oro en nube · solo recibe y modifica su copia el alumno autenticado, nunca el visor ni sus compañeros',async t=>{
  const school=goldSchool(t);
  const {login,db,play,report}=school;
  const a=await login('ID00000001'), b=await login('ID00000002');
  for (const profile of [await login(teacherId('A')),await login(teacherId('B')),await login('INV-00000000'),await staffSession(school,null)]) {
    assert.equal(profile.holiday,undefined);
    await play({action:'save',token:profile.token,holiday:{stars:4095}},403);
  }
  for(const holiday of [0,{},null,[],{stars:'4095'},{stars:0},{stars:1.5},{stars:-1},{stars:4096},
    {stars:2047,gold:true,seq:1},{stars:4095,gold:1,seq:1},{stars:4095,seq:1},{stars:4095,gold:true},
    {stars:4095,gold:true,seq:0},{stars:4095,gold:false,seq:1.5},{stars:4095,member_hash:'otro'}]){
    await play({action:'save',token:a.token,holiday},400);
  }
  await play({action:'save',token:a.token,holiday:{stars:7}});
  await play({...move,token:a.token,gold:true});
  const view=await play({...move,token:b.token});
  assert.doesNotMatch(JSON.stringify(view),/holiday|member_hash|profileKey|"stars"/);
  assert.equal((await report()).rows[0].reportedAt,null);
  assert.equal((await play({action:'resume',token:a.token})).holiday.stars,7);
  assert.equal((await play({action:'resume',token:b.token})).holiday.stars,0);
  assert.equal(db().prepare('SELECT COUNT(*) AS n FROM sala_gold_2026').first().n,0);
});

test('oro en nube · una sesión abierta recibe su copia al activarse la sala sin reenviar las credenciales',async t=>{
  const school=goldSchool(t);
  const {login,play,room,claim}=school;
  const a=await login('ID00000002'),b=await login('ID00000003');
  await claim(a.token);
  const ordinary=await play({...move,token:a.token});
  assert.equal(ordinary.holiday,undefined);
  const ask={...move,wantHoliday:1};
  const first=await play({...ask,token:a.token});
  assert.equal(first.goldCloud,1);
  assert.deepEqual(first.holiday,{stars:4095,gold:true,rev:0,seq:0});
  const second=await play({...ask,token:b.token});
  assert.deepEqual(second.holiday,{stars:0,gold:false,rev:0,seq:0});
  assert.doesNotMatch(JSON.stringify([second.online,second.players]),/holiday|member_hash|profileKey|"stars"/);
  const socket=fakeSocket();
  await room().webSocketMessage(socket,JSON.stringify({...ask,token:a.token,compact:1}));
  assert.deepEqual(socket.messages[0].holiday,first.holiday);
  for(const p of [await login(teacherId('A')),await login('INV-00000000'),await staffSession(school,null)]){
    assert.equal((await play({...ask,token:p.token})).holiday,undefined);
  }
  await login('ID00000002');
  await play({...ask,token:a.token},401);
});

test('oro en nube · si se interrumpe el cierre no se pierde la sesión ni queda un registro a medias',async t=>{
  const {db,play,login,report}=goldSchool(t);
  const a=await login('ID00000001');
  await play({action:'save',token:a.token,holiday:{stars:2047}});
  db().prepare("CREATE TRIGGER fail_close BEFORE DELETE ON sala_sessions BEGIN SELECT RAISE(ABORT,'simulated'); END").run();
  await play({action:'leave',token:a.token,holiday:{stars:4095}},503);
  assert.equal((await play({action:'resume',token:a.token})).holiday.stars,2047);
  assert.deepEqual((await report()).rows,[]);
  db().prepare('DROP TRIGGER fail_close').run();
  await play({action:'leave',token:a.token,holiday:{stars:4095}});
  assert.equal((await login('ID00000001')).holiday.gold,true);
});

test('oro · distingue nombres repetidos solo dentro del grupo y conserva alias si no hay listas',async t=>{
  const {login,claim,report,config,wake}=goldSchool(t);
  const watch=t.mock.method(globalThis,'fetch',async()=>{throw Error('offline');});
  config.ROSTER_JSON[0].rows[1].displayName='Sol';
  config.ROSTER_JSON[1].rows[0].displayName='Sol';
  const a=await login('ID00000001'), b=await login('ID00000003'), c=await login('ID00000002');
  for(const person of [a,b,c]) await claim(person.token);
  const result=await report();
  assert.deepEqual(result.rows.filter(x=>x.group==='3A').map(x=>x.name).sort(),
    [a,b].map(p=>'Sol · '+p.alias).sort());
  assert.equal(result.rows.find(x=>x.group==='6B').name,'Sol');
  config.ROSTER_JSON='no disponible';
  config.SHEETS_JSON={'3A':'offline','6B':'offline'};
  wake();
  assert.deepEqual((await report()).rows.map(x=>x.name).sort(), [a,b,c].map(p=>p.alias).sort());
  assert.equal(watch.mock.callCount(),0);
});

test('oro · la consulta exige autorización docente cada vez, respeta la rotación y limita errores sin bloquear el juego',async t=>{
  const {config,report,login}=goldSchool(t);
  const watch = t.mock.method(globalThis,'fetch',async()=>{throw Error('offline');});
  const now=Date.now();
  t.mock.method(Date,'now',()=>now);
  for (const key of ['ID00000001','INV-00000000',teacherId('C')]) {
    assert.equal((await report(key,401)).code,'invalid_id');
  }
  config.TEACHER_ACCESS['3A']=digestGold(teacherId('D'));
  await report(teacherId('A'),401);
  await report(teacherId('D'));
  for(let i=4;i<15;i++)await report(teacherId('F'),401);
  assert.equal((await report(teacherId('D'),429)).code,'rate_limited');
  assert.equal((await login('ID00000001')).ok,true);
  assert.equal(watch.mock.callCount(),0);
});

test('oro · origen exclusivo, preflight, rutas separadas y sin WebSocket ni credenciales en la URL',async t=>{
  const {request}=goldSchool(t);
  const body={action:'goldReport',teacherId:teacherId('A')};
  const get=await request('/',null,null,'GET');
  const capabilities=await get.json();
  assert.equal(capabilities.goldRegistry,1);
  assert.equal(capabilities.staffGold,1);
  const opts=await request('/api/oro',gallery,null,'OPTIONS');
  assert.equal(opts.status,204);
  assert.equal(opts.headers.get('Access-Control-Allow-Origin'),gallery);
  assert.equal(opts.headers.get('Access-Control-Allow-Headers'),'Content-Type');
  assert.equal(opts.headers.get('Access-Control-Allow-Methods'),'POST, OPTIONS');
  for(const from of [null,origin,'https://example.test',gallery+'.example.test']) {
    for(const method of ['OPTIONS','POST']) {
      const denied=await request('/api/oro',from,method==='POST'?body:null,method);
      assert.equal(denied.status,403);
      assert.equal(denied.headers.has('Access-Control-Allow-Origin'),false);
    }
  }
  assert.equal((await request('/api/oro',gallery,null,'GET',{Upgrade:'websocket'})).status,405);
  assert.equal((await request('/api/oro',gallery,null,'GET')).status,405);
  assert.equal((await request('/api/oro?key=unused',gallery,body)).status,400);
  assert.equal((await request('/api/oro',gallery,{action:'join',studentId:teacherId('A')})).status,400);
  assert.equal((await request('/api/oro',gallery,{...body,scope:['3A']})).status,400);
  assert.equal((await request('/api/sala',gallery,body)).status,403);
  assert.equal((await request('/api/sala',origin,body)).status,400);
});

test('el esquema se puede reabrir y cada lote confirma o deshace juntos el premio y su saldo', t => {
  const storage = storageFor(t);
  const db = openDatabase(storage);
  const award = db.prepare('INSERT INTO sala_awards VALUES (?, ?, ?, ?, ?, ?, ?)').bind('a','ev','3A','quiz',1,10,1);
  assert.throws(() => db.batch([award, award]));
  assert.equal(db.prepare('SELECT * FROM sala_game_scores').first(), null);
  db.batch([award]);
  const reopened = openDatabase(storage);
  assert.equal(reopened.prepare('SELECT points FROM sala_game_scores').first().points, 10);
});

test('actualizar desde v24 conserva la sesión y los puntos del alumno junto al nuevo docente en el canal compacto', async t => {
  const {room, wake, http} = school(t);
  const student = await http({action:'join',studentId:'ID00000001'});
  await http({action:'score',token:student.token,key:'trompo-win',eventId:crypto.randomUUID()});
  // Restore the previous schema with an existing session and balance.
  room.env.DB.prepare('ALTER TABLE sala_sessions DROP COLUMN teacher_revision').run();
  const fresh = wake();
  const teacherId = 'DOC' + 'A'.repeat(24);
  fresh.env.TEACHER_ACCESS = JSON.stringify({'3A':createHash('sha256').update(teacherId).digest('hex')});
  const post = async body => (await fresh.fetch(new Request(endpoint,{
    method:'POST',headers,body:JSON.stringify(body)
  }))).json();
  const resumed = await post({action:'resume',token:student.token});
  assert.equal(resumed.profileKey, student.profileKey);
  assert.equal(resumed.personalPoints, 20);
  assert.equal((await post({action:'editor',token:student.token})).code,'teacher_only');
  const teacher = await post({action:'join',studentId:teacherId});
  await post({...move,token:teacher.token});
  const socket = fakeSocket();
  const frame = JSON.stringify({...move,compact:1,token:student.token});
  await fresh.webSocketMessage(socket,frame);
  const data = socket.messages[0];
  assert.equal(data.online[data.moves[0][0]].role,'teacher');
  assert.equal(data.online[data.moves[0][0]].characterId,'angel');
  await post({...move,token:teacher.token,x:80});
  await fresh.webSocketMessage(socket,frame);
  assert.equal(socket.messages[1].online,undefined);
  assert.equal(socket.messages[1].moves[0][1],80);
});

test('la puerta de entrada valida origen, tamaño, métodos y rechaza parámetros antes de llamar a SQLite', async () => {
  const request = (url, init) => worker.fetch(new Request(url, init), {});
  assert.equal((await request('https://sala.test/')).status, 200);
  assert.equal((await request(endpoint, {method: 'OPTIONS', headers})).headers.get('Access-Control-Allow-Origin'), origin);
  assert.equal((await request(endpoint, {method: 'POST'})).status, 403);
  assert.equal((await request(endpoint, {headers: {Origin: 'https://example.org', Upgrade: 'websocket'}})).status, 403);
  assert.equal((await request(endpoint + '?prueba=1', {headers})).status, 400);
  assert.equal((await request(endpoint, {headers})).status, 405);
  assert.equal((await request(endpoint, {method: 'POST', headers, body: 'x'.repeat(2049)})).status, 400);
});

test('solo se acepta la IP proporcionada por Cloudflare para limitar fallos por origen', async t => {
  const {http} = school(t);
  for (let i = 0; i < 15; i++) {
    const failure = await http({action:'join', studentId:'invalid'}, {'CF-Connecting-IP': '192.0.2.1', 'X-Sala-IP': String(i)});
    assert.equal(failure.code, 'invalid_id');
  }
  const login = {action:'join', studentId:'ID00000001'};
  assert.equal((await http(login, {'CF-Connecting-IP':'192.0.2.1'})).code, 'rate_limited');
  assert.equal((await http(login, {'CF-Connecting-IP':'192.0.2.2'})).ok, true);
});

test('al despertar el objeto se valida de nuevo la sesión, sin guardar el token en el socket', async t => {
  const {room, wake, http} = school(t);
  const a = await http({action: 'join', studentId: 'ID00000001'});
  const b = await http({action: 'join', studentId: 'ID00000002'});
  const first = fakeSocket(), second = fakeSocket();
  const frame = token => JSON.stringify({...move, token});
  await room.webSocketMessage(first, frame(a.token));
  await room.webSocketMessage(second, frame(b.token));
  assert.equal(second.messages[0].players[0].playerId, a.playerId);
  assert.equal(JSON.stringify(first.attachment).includes(a.token), false);
  const restored = wake();
  await restored.webSocketMessage(first, frame(b.token));
  assert.equal(first.messages.at(-1).code, 'expired');
  assert.equal(first.closed, 1008);
  await restored.webSocketMessage(second, frame(b.token));
  assert.equal(second.messages.at(-1).ok, true);
  await http({action:'leave', token:b.token});
  await restored.webSocketMessage(second, frame(b.token));
  assert.equal(second.messages.at(-1).code, 'expired');
  assert.equal(second.closed, 1008);
});

test('el canal de movimiento limita ráfagas y no acepta altas, premios ni tramas inválidas', async t => {
  const {room, http} = school(t);
  for (const frame of ['{', 'x'.repeat(2049), '{"action":"join"}', '{"action":"score"}', new ArrayBuffer(16)]) {
    const ws = fakeSocket();
    await room.webSocketMessage(ws, frame);
    assert.equal(ws.closed, 1008);
    assert.deepEqual(ws.messages, [{ok: false, code: 'invalid_request'}]);
  }
  const {token} = await http({action: 'join', studentId: 'ID00000002'});
  const ws = fakeSocket();
  for (let i = 0; i < 12 && !ws.closed; i++) await room.webSocketMessage(ws, JSON.stringify({...move, token}));
  assert.equal(ws.messages.at(-1).code, 'rate_limited');
  assert.equal(ws.closed, 1008);
});

test('paquetes móviles conservan el avatar y solo envían la lista cuando cambia', async t=>{
  const {room,http}=school(t);
  const [a,b]=await Promise.all(['ID00000001','ID00000002'].map(studentId=>http({action:'join',studentId})));
  const ws=fakeSocket();
  const frame=async()=>{
    await room.webSocketMessage(ws,JSON.stringify({...move,token:b.token,compact:1}));
    return ws.messages.at(-1);
  };
  await http({...move,token:a.token});
  const first=await frame();
  const [i,x,y,,style]=first.moves[0];
  assert.equal(first.online[i].characterId,'sol');
  assert.equal(style,'girl'); assert.equal(x,17); assert.equal(y,70);
  await http({...move,token:a.token,x:81});
  const second=await frame();
  assert(!second.online); assert.equal(second.moves[0][1],81);
  await http({action:'leave',token:a.token});
  const third=await frame();
  assert.equal(third.online.length,1); assert.equal(third.moves.length,0);
});

test('el oro se ve entre grupos en HTTP y WebSocket sin cambiar el avatar, la lista ni los puntos',async t=>{
  const {room,http}=school(t);
  const [a,b]=await Promise.all(['ID00000001','ID00000002'].map(studentId=>http({action:'join',studentId})));
  const ws=fakeSocket();
  const frame=async()=>{
    await room.webSocketMessage(ws,JSON.stringify({...move,token:b.token,compact:1}));
    return ws.messages.at(-1);
  };
  assert.equal(a.goldOutfit,1);
  await http({...move,token:a.token,gold:true});
  const first=await frame();
  assert.equal(first.moves[0][6],1);
  assert.equal(first.moves[0][4],'girl');
  assert.ok(first.online.every(row=>!('gold' in row)));
  const httpPeer=await http({...move,token:b.token});
  assert.equal(httpPeer.players[0].gold,true);
  assert.deepEqual(httpPeer.totals,{'3A':0,'6B':0});
  assert.equal((await http({...move,room:'classroom6b',token:b.token})).players.length,0);
  await http({...move,token:a.token,gold:false});
  const normal=await frame();
  assert.equal(normal.moves[0].length,6);
  assert.equal(normal.online,undefined);
  await http({...move,token:a.token,gold:'true'});
  assert.equal((await frame()).moves[0].length,6);
  await http({...move,token:a.token,gold:true});
  await http({...move,token:a.token});
  assert.ok(!('gold' in (await http({...move,token:b.token})).players[0]));
  await http({...move,token:a.token,gold:true});
  await http({action:'leave',token:a.token});
  assert.equal((await frame()).moves.length,0);
});

test('el canal compacto confirma el avance y el mismo perfil lo recupera después de hibernar', async t => {
  const {room,wake,http}=school(t);
  const a = await http({action:'join',studentId:'ID00000001'});
  const ws=fakeSocket(), data={
    v:1,scene:'outside',x:985,y:1080,facing:'left',started:true,
    completed:{fountain:true,classroom:false,field:false},won:false,goals:1,
    day:'auto',cleanup:true,quiz:null,challenges:{criss:[true,8,1]},
    pac:[1000,9],theater:[0,0,'easy',0]
  };
  const message=JSON.stringify({...move,compact:1,token:a.token,save:{seq:1,data}});
  await room.webSocketMessage(ws,message);
  assert.deepEqual(ws.messages.at(-1).saved,{seq:1,rev:1});
  assert.doesNotMatch(JSON.stringify(ws.attachment),/challenges|completed|theater/);
  const fresh=wake();
  await fresh.webSocketMessage(ws,message);
  assert.deepEqual(ws.messages.at(-1).saved,{seq:1,rev:1});
  const response=await fresh.fetch(new Request(endpoint,{
    method:'POST',headers,body:JSON.stringify({action:'resume',token:a.token})
  }));
  assert.deepEqual((await response.json()).cloud,{seq:1,rev:1,data});
});
