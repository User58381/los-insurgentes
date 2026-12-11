import { test } from 'node:test';
import assert from 'node:assert/strict';
import api from '../src/sala.mjs';
import { CHALLENGE_IDS } from '../src/progress.mjs';
import { testEnv } from './test-db.mjs';

const students = ['3A','6B'].map((classId,index) => ({
  classId, rows:[{id:'ID0000000' + (index+1), displayName:['Sol','Nube'][index]}]
}));
const move = {action:'sync',room:'outside',x:605,y:285,dir:'right'};
const state = {
  v:1,scene:'classroom6b',x:620,y:688,facing:'down',started:true,
  completed:{fountain:true,classroom:false,field:true},won:false,goals:3,
  day:'auto',cleanup:true,quiz:{station:'classroom',index:1,correct:false,awarded:false},
  challenges:{romina:[true,3,1]},pac:[1000,49],theater:[900,200,'hard',-45]
};
const save = (seq, changes = {}) => ({seq, data:{...state,...changes}});
const empty = {rev:0,seq:0,data:null};
function school() {
  const env = testEnv(students);
  const send = async body => {
    const request = new Request('https://sala.test/api/sala', {
      method:'POST', headers:{Origin:'https://user58381.github.io'}, body:JSON.stringify(body)
    });
    return (await api.fetch(request,env)).json();
  };
  const login = (index = 0) => send({action:'join',studentId:students[index].rows[0].id});
  const resume = token => send({action:'resume', token});
  return {db:env.DB,send,login,resume};
}

test('el guardado completo cabe en una trama compacta y nunca se incluye en la lista, los pares o el marcador', async () => {
  const {send,login,resume} = school();
  const a = await login(), b = await login(1);
  assert.deepEqual(a.cloud,empty);
  const full = save(1,{challenges:Object.fromEntries(CHALLENGE_IDS.map(k=>[k,[true,10000,1000000]]))});
  const frame = {...move,compact:1,token:a.token,save:full,greeting:'hola',ballKick:{revision:0,dir:'right'}};
  assert(Buffer.byteLength(JSON.stringify(frame)) < 2048);
  const result = await send(frame);
  assert.deepEqual(result.saved,{rev:1,seq:1});
  assert.equal(result.personalPoints,0);
  assert.deepEqual((await resume(a.token)).cloud,{rev:1,seq:1,data:full.data});
  assert.deepEqual((await resume(b.token)).cloud,empty);
  const peer = await send({...move,token:b.token});
  assert.equal(peer.players[0].playerId,a.playerId);
  const totals = await send({action:'totals'});
  assert.deepEqual(totals.totals,{'3A':0,'6B':0});
  for (const row of [result.online,peer,totals]) {
    assert.doesNotMatch(JSON.stringify(row),/challenges|completed|theater|profileKey|cloud|saved|payload/);
  }
});

test('reintentos, llegadas fuera de orden y cambio de dispositivo conservan la última partida válida', async () => {
  const {db,send,login,resume} = school();
  const a = await login();
  const store = data => send({action:'save',token:a.token,save:data});
  assert.deepEqual((await store(save(2))).saved,{seq:2,rev:1});
  const changes = () => db.prepare('SELECT total_changes() AS n').first().n;
  const before = changes();
  const sameData = save(2);
  sameData.data = Object.fromEntries(Object.entries(sameData.data).reverse());
  assert.deepEqual((await store(sameData)).saved,{seq:2,rev:1});
  assert.deepEqual((await store(save(1,{x:20}))).saved,{error:'stale',seq:2,rev:1});
  assert.deepEqual((await store(save(2,{goals:99}))).saved,{error:'stale',seq:2,rev:1});
  assert.equal(changes(),before);
  assert.deepEqual((await store(save(3))).saved,{seq:3,rev:1});
  assert.deepEqual((await resume(a.token)).cloud,{rev:1,seq:3,data:state});
  assert.deepEqual((await store(save(4,{day:4}))).saved,{seq:4,rev:2});
  const next = await login();
  assert.deepEqual(next.cloud,{rev:2,seq:0,data:{...state,day:4}});
  for (const action of ['sync','save','leave']) {
    const old = await send({...move,action,token:a.token,save:save(9)});
    assert.equal(old.code,'expired');
    assert(!old.saved && !old.cloud);
  }
  const last = save(1,{day:5,quiz:null});
  assert.deepEqual((await send({action:'leave',token:next.token,save:last})).saved,{seq:1,rev:3});
  assert.equal((await resume(next.token)).code,'expired');
  assert.deepEqual((await login()).cloud,{rev:3,seq:0,data:last.data});
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sala_progress').first().n,1);
});

test('datos ajenos a la aventura se rechazan sin congelar la sala, alterar puntos ni impedir salir', async () => {
  const {send,login,resume} = school();
  const {token} = await login();
  const invalid = [
    null,save(0),save(1.5),{...save(1),owner:'otro'},save(1,{v:2}),save(1,{points:100}),
    save(1,{studentId:'otro'}),save(1,{facing:'diagonal'}),save(1,{scene:'patio'}),
    save(1,{x:1281}),save(1,{y:1.2}),save(1,{started:1}),save(1,{day:7}),save(1,{goals:-1}),
    save(1,{quiz:{...state.quiz,index:2}}),save(1,{quiz:{...state.quiz,text:'extra'}}),
    save(1,{completed:{fountain:true}}),save(1,{challenges:{other:[true,0,1]}}),
    save(1,{challenges:{ingles:[1,0,1]}}),save(1,{pac:[1000,99]}),save(1,{theater:[0,0,'hard',251]})
  ];
  for (const bad of invalid) {
    const result = await send({...move,token,save:bad});
    assert.equal(result.ok,true);
    assert.deepEqual(result.saved,{error:'invalid'});
    assert.equal(result.personalPoints,0);
  }
  assert.deepEqual((await resume(token)).cloud,empty);
  assert.deepEqual((await send({action:'save',token})).saved,{error:'invalid'});
  assert.deepEqual((await send({action:'leave',token,save:save(1,{displayName:'extra'})})).saved,{error:'invalid'});
  assert.equal((await resume(token)).code,'expired');
});

test('guardar y salir se confirma en una sola transacción; no se acepta una sesión vencida', async () => {
  const {db,send,login,resume} = school();
  const {token} = await login();
  db.prepare("CREATE TRIGGER failure BEFORE DELETE ON sala_sessions BEGIN SELECT RAISE(ABORT,'simulated'); END").run();
  assert.equal((await send({action:'leave',token,save:save(1)})).code,'unavailable');
  assert.deepEqual((await resume(token)).cloud,empty);
  db.prepare('UPDATE sala_sessions SET expires_at=0').run();
  assert.equal((await send({action:'save',token,save:save(1)})).code,'expired');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM sala_progress').first().n,0);
});

test('caminar no lee la aventura ni escribe filas y el tablero se actualiza con premios y goles sin esperar un minuto', async t => {
  const {db,send,login} = school();
  let now = Date.now();
  t.mock.method(Date,'now',()=>now);
  const a = await login(), b = await login(1);
  let reads = 0, progress = 0;
  const prepare = db.prepare;
  db.prepare = sql => {
    if (sql.startsWith('SELECT member_hash, group_id, points')) reads++;
    if (sql.includes('sala_progress')) progress++;
    return prepare(sql);
  };
  const sync = (who,extra = {}) => send({...move,token:who.token,...extra});
  const changes = () => prepare('SELECT total_changes() AS n').first().n;
  const before = changes();
  await sync(a);
  for (let i=1;i<60;i++) {
    now+=1000;
    await sync(a,{x:500+i});
  }
  assert.equal(changes(),before);
  assert.equal(progress,0);
  assert.equal(reads,1);
  now+=1000;
  await sync(b);
  assert.equal(reads,2);
  const score = await send({action:'score',token:b.token,key:'trompo-win',eventId:crypto.randomUUID()});
  assert.equal(score.added,20);
  assert.equal((await sync(a)).totals['6B'],20);
  assert.equal(reads,3);
  const kick = await sync(a,{ballKick:{revision:0,dir:'right'}});
  assert(kick.world.ball.goalAt>now);
  now=kick.world.ball.goalAt;
  assert.equal((await sync(b)).totals['3A'],20);
  assert.equal((await sync(a)).personalPoints,20);
  assert.equal(reads,4);
});
