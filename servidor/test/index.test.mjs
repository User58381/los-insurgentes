import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/sala.mjs';
import { testEnv } from './test-db.mjs';

const origin = 'https://user58381.github.io';
const sample = [
  { classId: '3A', rows: [{ id: 'ID00000001', displayName: 'Nube', avatar: 'girl', characterId:'alumna-1' }, { id: 'ID00000003', displayName: 'Sol' }] },
  { classId: '6B', rows: [{ id: 'ID00000002', displayName: 'Luna', avatar: 'girl' }] }
];
const joinA = { action: 'join', group: '3A', studentId: 'id00000001' };
const joinB = { action: 'join', group: '6B', studentId: 'ID00000002' };
const position = { action: 'sync', x: 120, y: 210, dir: 'down', room: 'outside' };

function post(env, body, headers = {}) {
  return worker.fetch(new Request('https://sala.test/api/sala', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain;charset=UTF-8', ...headers }, body: JSON.stringify(body)
  }), env);
}
async function call(env, input) { return (await post(env, input)).json(); }

test('ID alone selects the unique group; stale, missing or ambiguous membership cannot create a session', async () => {
  const solo = studentId => ({action:'join', studentId});
  const env = testEnv(sample);
  for (const expected of [joinA, joinB]) {
    const byId = await call(env, solo(expected.studentId));
    assert.equal(byId.ok, true); assert.equal(byId.group, expected.group);
    assert.equal((await call(env, expected)).profileKey, byId.profileKey);
  }
  assert.equal((await call(env, solo('ID000000FF'))).code, 'invalid_id');
  assert.equal((await call(env, solo('bad'))).code, 'invalid_id');
  const duplicate = testEnv([{classId:'3A',rows:[{id:'ID00000001'}]}, {classId:'6B',rows:[{id:'ID00000001'}]}]);
  assert.equal((await call(duplicate, solo('ID00000001'))).code, 'invalid_id');
  assert.equal(duplicate.DB.prepare('SELECT COUNT(*) AS n FROM sala_sessions').first().n, 0);
  const incomplete = testEnv([sample[0]]);
  assert.equal((await call(incomplete, solo('ID00000001'))).code, 'unavailable');
  assert.equal((await call(incomplete, joinA)).ok, true);
  const stale = testEnv(sample, {ROSTER_AS_OF:String(Date.now()-73*3600000)});
  assert.equal((await call(stale, solo('ID00000001'))).code, 'unavailable');
  const typed = testEnv(sample); typed.ROSTER_JSON = sample; typed.SHEETS_JSON = {};
  assert.equal((await call(typed, solo('ID00000002'))).ok, true);
});

test('two devices, visible movement and greeting, room boundaries, replacement, stale presence and expiry', async t => {
  const env = testEnv(sample);
  const [a, b] = await Promise.all([call(env, joinA), call(env, joinB)]);
  assert.equal(a.ok, true); assert.equal(b.ok, true);
  assert.deepEqual(a.totals, { '3A': 0, '6B': 0 });
  assert.equal(a.displayName, 'Nube'); assert.equal(b.displayName, 'Luna');
  assert.ok(a.profileKey.length === 64 && a.profileKey !== b.profileKey);
  assert.notEqual(a.alias, b.alias);
  const moveA = { ...position, token: a.token }, moveB = { ...position, token: b.token };
  assert.deepEqual((await call(env, moveA)).players, []);
  assert.equal((await call(env, { ...moveB, greeting: 'hola', avatar: 'girl' })).players[0].alias, a.alias);
  const peer = (await call(env, moveA)).players[0];
  assert.equal(peer.displayName, 'Luna'); assert.ok(peer.joinedAt > 0);
  assert.equal(peer.avatar, 'girl'); assert.equal(peer.playerId, b.playerId); assert.equal(peer.greeting, 'hola');
  assert.ok(peer.greetedAt > Date.now() - 3000);
  assert.deepEqual(Object.keys(peer).sort(), ['characterId','playerId','alias','displayName','group','joinedAt','room','x','y','dir','avatar','greeting','greetedAt'].sort());
  assert.ok(!JSON.stringify(peer).includes(joinB.studentId));
  assert.equal((await call(env, { ...moveB, x: 700, dir: 'left', avatar: 'staff:emilio' })).ok, false);
  assert.equal((await call(env, { ...moveB, x: 700, dir: 'left', avatar: 'boy' })).ok, true);
  assert.equal((await call(env, moveA)).players[0].avatar, 'girl');
  assert.equal((await call(env, moveA)).players[0].x, 700);
  assert.equal((await call(env, { ...moveB, room: 'classroom6b' })).players.length, 0);
  const outdoors = await call(env, moveA);
  assert.equal(outdoors.players.length, 0); assert.equal(outdoors.onlineCount, 2);
  assert.deepEqual(new Set(outdoors.online.map(p => p.displayName)), new Set(['Nube', 'Luna']));
  assert.equal(outdoors.online.find(p => p.playerId === b.playerId).room, 'classroom6b');
  assert.deepEqual(Object.keys(outdoors.online[0]).sort(), ['characterId','playerId','alias','displayName','group','room','joinedAt'].sort());
  const roomA = { ...moveA, room: 'classroom6b' };
  assert.equal((await call(env, roomA)).players[0].group, '6B');
  const later=Date.now()+36000; t.mock.method(Date,'now',()=>later);
  assert.equal((await call(env, roomA)).players.length, 0);
  const replacement = await call(env, joinB);
  assert.equal(replacement.profileKey, b.profileKey); assert.equal(replacement.alias, b.alias);
  assert.equal((await call(env, moveB)).code, 'expired');
  assert.equal((await call(env, { ...moveB, token: replacement.token, room: 'classroom6b' })).players.length, 1);
  await call(env, { action: 'leave', token: b.token });
  assert.equal((await call(env, roomA)).players.length, 1);
  env.DB.prepare('UPDATE sala_sessions SET expires_at = ? WHERE group_id = ?').bind(Date.now() - 1, '6B').run();
  assert.equal((await call(env, { ...moveB, token: replacement.token })).code, 'expired');
  await call(env, { action: 'leave', token: a.token });
  assert.equal((await call(env, roomA)).code, 'expired');
});

test('a game update resumes the same player with the current roster and scores', async () => {
  const env = testEnv(sample);
  const player = await call(env, joinA);
  const other = await call(env, joinB);
  const move = { ...position, token: player.token, room: 'classroom6b', avatar: 'girl' };
  await call(env, move);
  await call(env, { action: 'score', token: player.token, key: 'quiz:classroom:0', eventId: crypto.randomUUID() });
  await call(env, { action: 'score', token: other.token, key: 'challenge:romina', eventId: crypto.randomUUID() });
  env.DB.prepare("UPDATE sala_sessions SET seen_at = 0 WHERE group_id = '3A'").run();

  const resume = { action: 'resume', token: player.token };
  const [result, retry] = await Promise.all([call(env, resume), call(env, resume)]);
  assert.deepEqual(result, retry);
  assert.deepEqual(Object.keys(result).sort(), Object.keys(player).sort());
  for (const key of ['token', 'profileKey', 'playerId', 'alias', 'displayName', 'group', 'expiresAt']) {
    assert.equal(result[key], player[key]);
  }
  assert.equal(result.personalPoints, 10);
  assert.deepEqual(result.totals, {'3A':10, '6B':80});
  assert.equal(result.onlineCount, 2);
  const self = result.online.find(p => p.playerId === player.playerId);
  assert.equal(self.joinedAt, player.online[0].joinedAt);
  assert.equal(self.room, 'classroom6b');
  const observer = await call(env, { ...move, token: other.token, avatar: 'boy' });
  assert.equal(observer.players.length, 1);
  assert.equal(observer.players[0].playerId, player.playerId);
  assert.equal(observer.players[0].avatar, 'girl');
  assert.equal(observer.players[0].x, move.x);
  for (const secret of [player.token, player.profileKey, joinA.studentId.toUpperCase()]) {
    assert.ok(!JSON.stringify(observer).includes(secret));
  }
});

test('resume rejects missing, revoked, replaced and expired tokens without disclosing session data', async () => {
  const env = testEnv(sample);
  const player = await call(env, joinA);
  const replacement = await call(env, joinA);
  await call(env, { action: 'leave', token: replacement.token });
  const expired = await call(env, joinB);
  env.DB.prepare('UPDATE sala_sessions SET expires_at = ?, seen_at = 0').bind(Date.now() - 1).run();
  for (const token of [undefined, 'invalid', '0'.repeat(64), player.token, replacement.token, expired.token]) {
    const response = await post(env, { action: 'resume', token, studentId: joinB.studentId });
    assert.equal(response.status, 401);
    const data = await response.json();
    assert.equal(data.code, 'expired');
    assert.deepEqual(Object.keys(data).sort(), ['code', 'error', 'ok']);
  }
  const rows = env.DB.prepare('SELECT seen_at FROM sala_sessions').all().results;
  assert.equal(rows.length, 1);
  assert.equal(rows[0].seen_at, 0);
});

test('public totals only disclose game points and honor zero, independent of sheets', async () => {
  const env = testEnv([{ classId: '3A', rows: [{ id: 'ID00000001', displayName: 'Sol', points: 9876 }] }]);
  const board = await call(env, { action: 'totals' });
  assert.deepEqual(board, {ok:true, type:'game', totals:{'3A':0,'6B':0}, updatedAt:{'3A':null,'6B':null}});
  assert.equal((await call(env, joinB)).code, 'unavailable');
  assert.equal((await post(env, joinA, { Origin: 'https://otro.example' })).status, 403);
  assert.equal((await post(env, joinA)).headers.get('access-control-allow-origin'), origin);
  const preflight = await worker.fetch(new Request('https://sala.test/api/sala', { method: 'OPTIONS', headers: { Origin: origin } }), env);
  assert.equal(preflight.status, 204); assert.ok(preflight.headers.get('access-control-allow-methods').includes('POST'));
});

test('rejects cross-group IDs, invalid positions, arbitrary chat and repeated invalid logins', async () => {
  const env = testEnv(sample), player = await call(env, joinA);
  assert.equal((await call(env, { ...joinB, studentId: joinA.studentId })).code, 'invalid_id');
  for (const change of [{ x: -1 }, { x: 1216 }, { y: 1300 }, { x: 12.5 }, { dir: 'jump' }, { room: 'random' }, { greeting: 'text' }]) {
    assert.equal((await call(env, { ...position, token: player.token, ...change })).code, 'invalid_request');
  }
  const guess = { action: 'join', group: '3A', studentId: 'ID00000000' };
  for (let i = 0; i < 14; i++) assert.equal((await call(env, guess)).code, 'invalid_id');
  assert.equal((await call(env, guess)).code, 'rate_limited');
  assert.equal((await post(env, joinA, { 'CF-Connecting-IP': '192.0.2.12' })).status, 200);
});

test('validates live memberships, restricts names to one given name, and keeps last good data for at most 72h', async t => {
  const env = testEnv(sample, { SHEETS_JSON: JSON.stringify({ '3A': 'testsheet-a', '6B': 'testsheet-b' }) });
  let unavailable = false, reads = 0;
  t.mock.method(globalThis, 'fetch', async input => {
    reads++;
    const url = new URL(input); assert.equal(url.origin, 'https://docs.google.com');
    const groupA = url.pathname.includes('testsheet-a');
    assert.equal(url.searchParams.get('tq'), groupA ? 'select B' : 'select A,B');
    if (unavailable) return new Response('down', { status: 503 });
    const body = { status:'ok', table: { cols: groupA ? [{}] : [{},{}], rows:[
      {c:groupA ? [{v:'ID000000F1'}] : [{v:'VERDE APELLIDO FICTICIO'}, {v:'ID000000F2'}]}
    ]}};
    return new Response('/*O_o*/\ngoogle.visualization.Query.setResponse(' + JSON.stringify(body) + ');');
  });
  const freshA = {...joinA,studentId:'ID000000F1'}, freshB = {...joinB,studentId:'ID000000F2'};
  const fresh = await call(env, freshB);
  assert.equal(fresh.displayName, 'Verde'); assert.equal(reads, 2);
  assert.equal((await call(env, freshA)).displayName, 'Jugador de 3.º A');
  assert.deepEqual(fresh.totals, { '3A': 0, '6B': 0 });
  assert.equal((await call(env, joinA)).code, 'invalid_id');
  const stored = env.DB.prepare('SELECT member_hashes FROM sala_groups').all();
  assert.ok(!/ID000000F|APELLIDO|FICTICIO/.test(JSON.stringify(stored)));
  unavailable = true;
  env.DB.prepare('UPDATE sala_groups SET checked_at = 0').run();
  const newIsolate = { ...env, DB: { ...env.DB } };
  assert.equal((await call(newIsolate, freshB)).ok, true); assert.equal(reads, 4);
  assert.equal((await call(newIsolate, joinA)).code, 'invalid_id');
  const old = Date.now() - 73 * 3600000;
  env.DB.prepare('UPDATE sala_groups SET good_at = ?, checked_at = 0').bind(old).run();
  const cold = { ...env, DB: { ...env.DB } };
  assert.equal((await call(cold, freshB)).code, 'unavailable');
});

test('does not admit IDs from a snapshot older than 72h', async () => {
  const env = testEnv(sample, { ROSTER_AS_OF: String(Date.now() - 73 * 3600000) });
  assert.equal((await call(env, joinA)).code, 'unavailable');
});

test('credits real game rules per authenticated member; retries, parallel events and rejoining do not double-count', async () => {
  const env = testEnv(sample);
  const [a,b] = await Promise.all([call(env, joinA),call(env, joinB)]);
  const award = (who,key,eventId=crypto.randomUUID(),extra={}) => call(env,{action:'score',token:who.token,key,eventId,...extra});
  const event = crypto.randomUUID();
  const simultaneous = await Promise.all([award(a,'quiz:fountain:0',event), award(a,'quiz:fountain:0',event)]);
  assert.deepEqual(simultaneous.map(x=>x.added).sort((a,b)=>a-b),[0,10]);
  assert.equal((await award(a,'quiz:fountain:0')).added,0);
  assert.equal((await award(a,'challenge:romina',crypto.randomUUID(),{points:9000,group:'6B'})).added,80);
  assert.equal((await award(a,'pacman:3')).added,10);
  assert.equal((await award(a,'theater:75')).added,10);
  assert.equal((await award(a,'goal')).code,'invalid_request');
  assert.equal((await award(a,'made-up')).code,'invalid_request');
  const repeatA = await award(a,'trompo-win');
  assert.equal(repeatA.added,20); assert.equal((await award(a,'trompo-win')).personalPoints,150);
  const creditB = await award(b,'challenge:romina');
  assert.deepEqual(creditB.totals,{'3A':150,'6B':80});
  assert.equal(creditB.personalPoints,80);
  await call(env,{action:'leave',token:a.token});
  assert.equal((await award(a,'trompo-win')).code,'expired');
  const same = await call(env,joinA);
  assert.equal(same.personalPoints,150); assert.equal(same.profileKey,a.profileKey);
  assert.equal((await award(same,'quiz:fountain:0',event)).added,0);
  assert.equal((await award(same,'challenge:romina')).added,0);
  assert.deepEqual((await call(env,{action:'totals'})).totals,{'3A':150,'6B':80});
});

import {prepare} from '../armar-config.mjs';
test('6B distinguishes namesakes by reviewed character keys, independently of row order',async t=>{
  const sources=['3A','6B'].map(classId=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const school=prepare(sources,[sample[0],{classId:'6B',rows:[
    {...sample[1].rows[0],characterId:'s6b-21'},
    {id:'ID00000004',characterId:'s6b-03',displayName:'Luna'},
    {id:'ID00000005',characterId:'s6b-07',displayName:'Sol'}
  ]}]);
  const pairs={'s6b-03':['Luna','Mar'],'s6b-21':['Luna','Azul'],'s6b-07':['Sol','Dorado']};
  const env=testEnv([],{SCHOOL_CONFIG:school,SIXTH_GIVEN_NAMES:JSON.stringify(pairs)});
  t.mock.method(globalThis,'fetch',async()=>new Response('down',{status:503}));
  const a=await call(env,joinA),b=await call(env,joinB);
  const expected=[['s6b-21',1,'Luna','Azul'],['s6b-03',0,'Luna','Mar'],['s6b-07',0,'Sol']];
  for(const result of [a,b,await call(env,{action:'resume',token:b.token})]){
    assert.deepEqual(result.classmates,expected);
  }
  assert.equal((await call(env,{action:'totals'})).classmates,undefined);
  for(const bad of [undefined,'{',null,['Otro','Mar'],['Luna','Azul'],['Luna','Nombre Apellido'],['Luna','ID12345678']]){
    env.SIXTH_GIVEN_NAMES=typeof bad==='string'?bad:JSON.stringify({...pairs,'s6b-03':bad});
    const resumed=await call(env,{action:'resume',token:b.token});
    assert.deepEqual(resumed.classmates,expected.map(row=>row.slice(0,3)));
  }
});

test('6B sends verified first names only at authenticated join and resume, keyed by character', async t=>{
  const sources=['3A','6B'].map(classId=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const data=JSON.parse(prepare(sources,[sample[0],{classId:'6B',rows:[
    {...sample[1].rows[0],characterId:'s6b-22'},
    {id:'ID00000004',characterId:'s6b-06',displayName:'Índigo'},
    {id:'ID00000005',characterId:'s6b-07',displayName:'Sol'}
  ]}]));
  data.profiles['6B'][2][1]='Nombre Apellido';
  const env=testEnv([],{SCHOOL_CONFIG:JSON.stringify(data)});
  t.mock.method(globalThis,'fetch',async()=>new Response('down',{status:503}));
  const joined=await call(env,joinA);
  const expected=[['s6b-22',1,'Luna'],['s6b-06',0,'Índigo'],['s6b-07',0,'']];
  for(const response of [joined,await call(env,{action:'resume',token:joined.token})]){
    assert.deepEqual(response.classmates,expected);
    for(const [ref] of data.profiles['6B'])assert(!JSON.stringify(response).includes(ref));
    assert(!JSON.stringify(response).includes('Apellido'));
  }
  for(const input of [{action:'totals'},{...joinB,studentId:'IDFFFFFFFF'},{action:'resume',token:'bad'},{...position,token:joined.token}]){
    const response=await call(env,input);
    assert.equal(response.classmates,undefined);
    assert(!JSON.stringify(response).includes('Índigo'));
  }
});

test('a signed roster maps the ID, forces its student avatar and never gives a 6B player a 3A avatar', async t=>{
  const sources = ['3A','6B'].map(classId=>({classId,spreadsheetId:'test-'+classId,gid:'0'}));
  const data=prepare(sources,sample);
  assert(!data.includes(joinB.studentId));
  const env=testEnv([],{SCHOOL_CONFIG:data});
  t.mock.method(globalThis,'fetch',async()=>new Response('down',{status:503}));
  const a=await call(env,{action:'join',studentId:joinA.studentId,characterId:'fake'});
  assert.equal(a.characterId,'alumna-1');
  assert.equal(a.avatar,'girl');
  const b=await call(env,{action:'join',studentId:joinB.studentId,characterId:'alumna-1'});
  assert.equal(b.characterId,null); assert.equal(b.group,'6B');
  assert.equal(b.online.find(p=>p.playerId===a.playerId)?.characterId,a.characterId);
  const again=await call(env,{action:'resume',token:a.token});
  assert.equal(again.characterId,a.characterId);
  for (const secret of [JSON.parse(data).key,joinB.studentId,a.token,a.profileKey]) assert(!JSON.stringify(b).includes(secret));
});

test('award retries use indexed lookups and remain safe at the per-minute limit', async () => {
  const env = testEnv(sample);
  const {token} = await call(env, joinA);
  const prepare = env.DB.prepare;
  let searches;
  env.DB.prepare = sql => {
    if (sql.startsWith('SELECT 1 FROM sala_awards') && !searches) {
      searches = prepare('EXPLAIN QUERY PLAN ' + sql).bind(...Array(sql.split('?').length - 1).fill(null))
        .all().results.map(row => row.detail).filter(row => row.includes('sala_awards'));
    }
    return prepare(sql);
  };
  const award = (key, eventId = crypto.randomUUID()) => call(env, {action:'score', token, key, eventId});
  const first = crypto.randomUUID();
  assert.equal((await award('trompo-win', first)).added, 20);
  assert.equal(searches.length, 2);
  for (const search of searches) assert.match(search, /SEARCH sala_awards USING/);
  assert.equal((await award('challenge:romina')).added, 80);
  for (let i = 2; i < 80; i++) assert.equal((await award('trompo-win')).added, 20);
  assert.equal((await award('trompo-win', first)).added, 0);
  assert.equal((await award('challenge:romina')).added, 0);
  assert.equal((await award('trompo-win')).code, 'rate_limited');
});
