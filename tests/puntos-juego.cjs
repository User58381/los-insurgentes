'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const game = require('../engine.js');
const saves = require('../adventure-save.js');
const characters = require('../characters.js');
const source = readFileSync(path.join(__dirname, '../juego-puntos.js'), 'utf8');

// This tests the memory fallback when a browser denies IndexedDB.
function fixture() {
  const listeners = new Map(), timers = new Map(), calls = [], credited = new Set();
  let nextTimer = 0, owner = null, loseNextResponse = false, invalid = false;
  const browser = {
    crypto: require('node:crypto').webcrypto,
    addEventListener: (event, callback) => listeners.set(event, callback),
    setTimeout(callback) { timers.set(++nextTimer, callback); return nextTimer; },
    clearTimeout(id) { timers.delete(id); },
    SchoolSala: {
      async submitScore(key, eventId) {
        calls.push({owner, key, eventId});
        if (invalid) {
          invalid = false;
          throw Object.assign(new Error('invalid'), {code:'invalid_request'});
        }
        credited.add(owner + eventId);
        if (loseNextResponse) { loseNextResponse = false; throw Error('offline'); }
      }
    }
  };
  browser.window = browser;
  vm.runInNewContext(source, browser);
  return {
    calls, credited, record: browser.SchoolGamePoints.record,
    join(who) { owner = who; return listeners.get('sala-joined')({detail: {profileKey: who}}); },
    leave() { owner = null; listeners.get('sala-left')(); },
    loseResponse() { loseNextResponse = true; },
    rejectNext() { invalid = true; },
    hasPending: browser.SchoolGamePoints.hasPending,
    async flush() {
      const callback = Array.from(timers.values()).pop();
      timers.clear();
      if (callback) await callback();
    }
  };
}
test('un hito repetido se confirma por perfil y conserva el UUID cuando se pierde una respuesta', async () => {
  const visit = fixture(), key = 'pacman:3';
  await visit.join('perfil-A');
  await Promise.all([visit.record(key), visit.record(key)]);
  visit.loseResponse();
  await visit.flush();
  assert.equal(visit.hasPending(), true);
  await visit.record(key);
  await visit.flush();
  assert.equal(visit.hasPending(), false);
  assert.equal(visit.calls.length, 2);
  assert.equal(visit.calls[0].eventId, visit.calls[1].eventId);
  visit.leave();
  await visit.join('perfil-B');
  await visit.record(key);
  await visit.flush();
  assert.equal(visit.calls[2].owner, 'perfil-B');
  visit.leave();
  await visit.join('perfil-A');
  await visit.record(key);
  await visit.flush();
  assert.equal(visit.calls.length, 3);
  assert.equal(visit.credited.size, 2);
  // A new page consults the server again, even for the same profile.
  const fresh = fixture();
  await fresh.join('perfil-A');
  await fresh.record(key);
  await fresh.flush();
  assert.equal(fresh.calls.length, 1);
});
test('un rechazo del servidor nunca confirma el hito y el trompo conserva todas las victorias', async () => {
  const visit = fixture();
  await visit.join('perfil-A');
  visit.rejectNext();
  await visit.record('theater:75');
  await visit.flush();
  for (let i = 0; i < 3; i++) {
    await visit.record('theater:75');
    await visit.record('trompo-win');
    await visit.flush();
  }
  assert.equal(visit.calls.filter(c => c.key === 'theater:75').length, 2);
  assert.equal(visit.calls.filter(c => c.key === 'trompo-win').length, 3);
  assert.equal(visit.credited.size, 4);
});
test('58 perfiles y diez repeticiones de maquinita y teatro generan 406 envíos por 4060 hitos', async () => {
  const visit = fixture();
  const keys = ['pacman:1','pacman:3','pacman:5','pacman:10','theater:50','theater:75','theater:90'];
  let hits = 0;
  for (let n = 0; n < 58; n++) {
    await visit.join('perfil-' + n);
    for (let round = 0; round < 10; round++) {
      for (const key of keys) {
        hits++;
        await visit.record(key);
      }
      await visit.flush();
    }
    visit.leave();
  }
  assert.equal(hits, 4060);
  assert.equal(visit.calls.length, 406);
  assert.equal(new Set(visit.calls.map(c => c.owner + '/' + c.key)).size, 406);
});
test('un premio sobrevive al cambio de cuenta en el mismo equipo y reintenta con su UUID original', async () => {
  const visit = fixture();
  await visit.record('challenge:romina');
  await visit.join('perfil-A');
  await visit.record('quiz:fountain:0');
  visit.loseResponse();
  await visit.flush();
  visit.leave();
  await visit.join('perfil-B');
  await visit.flush();
  assert.equal(visit.calls.length, 1);
  await visit.record('trompo-win');
  await visit.flush();
  await visit.join('perfil-A');
  await visit.flush();
  assert.deepEqual(visit.calls.map(row => [row.owner, row.key]), [
    ['perfil-A', 'quiz:fountain:0'], ['perfil-B', 'trompo-win'], ['perfil-A', 'quiz:fountain:0']
  ]);
  assert.equal(visit.calls[0].eventId, visit.calls[2].eventId);
  assert.equal(visit.credited.size, 2);
  await visit.record('trompo-win'); await visit.record('trompo-win');
  await visit.flush(); assert.equal(visit.credited.size, 4);
});
test('el evento de reactivo identifica el acierto real y restaurar una copia no lo reproduce', () => {
  const state = game.createState();
  game.start(state);
  game.finishWelcome(state);
  Object.assign(state.player, {x: 998, y: 1038});
  assert.equal(game.interact(state), 'fountain');
  game.answer(state, 0);
  assert.equal(state.events.some(e => e.type === 'correct'), false);
  game.answer(state, game.QUESTIONS.fountain[0].answer);
  const event = state.events.find(e => e.type === 'correct');
  assert.deepEqual(event, {type: 'correct', station: 'fountain', questionIndex: 0});
  const saved = saves.capture(state);
  saved.points = 9000;
  const restored = game.createState();
  saves.restore(game, characters, restored, saved);
  assert.equal(restored.events.some(e => e.type === 'correct'), false);
  assert.equal(game.answer(restored, game.QUESTIONS.fountain[0].answer), false);
});

test('otro dispositivo recupera el puntaje del servidor y puede importar la aventura del mismo alumno', async () => {
  const {testEnv} = await import('../servidor/test/test-db.mjs');
  const {default:api} = await import('../servidor/src/sala.mjs');
  const env = testEnv([
    {classId:'3A',rows:[{id:'ID00000001',displayName:'Nube'}]},
    {classId:'6B',rows:[{id:'ID00000002',displayName:'Sol'}]}
  ]);
  async function call(data) {
    const request = new Request('https://sala.test/api/sala', {method:'POST',
      headers:{Origin:'https://user58381.github.io'},body:JSON.stringify(data)});
    const result = await api.fetch(request,env);
    assert.equal(result.status,200);
    return result.json();
  }
  function device() {
    const records = new Map();
    const storage = {getItem:k=>records.get(k)??null, setItem:(k,v)=>records.set(k,v), removeItem:k=>records.delete(k)};
    return key => saves.createStore(game,characters,storage,key);
  }
  const first = device(), second = device();
  const login = {action:'join',studentId:'ID00000002'};
  const a = await call(login);
  const state = game.createState();
  characters.selectStudent(game,state,a);
  state.started = true;
  state.completed.fountain = true;
  state.challenges.romina = {won:true,best:5,wins:1};
  const original = first(a.profileKey);
  assert(original.save(state));
  const award = token => call({action:'score',token,key:'challenge:romina',eventId:crypto.randomUUID()});
  assert.equal((await award(a.token)).added,80);
  const copy = original.bundle(state);
  await call({action:'leave',token:a.token});
  const other = await call({action:'join',studentId:'ID00000001'});
  assert.equal(first(other.profileKey).load(),null);
  assert.throws(()=>first(other.profileKey).parseBundle(copy),/no pertenece/);
  const b = await call(login);
  assert.equal(b.personalPoints,80);
  assert.equal(b.totals['6B'],80);
  assert.equal(b.profileKey,a.profileKey);
  const target = second(b.profileKey);
  assert.equal(target.load(),null);
  const imported = target.parseBundle(copy), restored = game.createState();
  saves.restore(game,characters,restored,imported.progress);
  target.importProgress(restored,imported.records);
  assert(target.load().completed.fountain);
  assert(target.load().challenges.romina.won);
  assert.equal((await award(b.token)).added,0);
});
