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
