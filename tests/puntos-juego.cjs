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
  let nextTimer = 0, owner = null, loseNextResponse = false;
  const browser = {
    crypto: require('node:crypto').webcrypto,
    addEventListener: (event, callback) => listeners.set(event, callback),
    setTimeout(callback) { timers.set(++nextTimer, callback); return nextTimer; },
    clearTimeout(id) { timers.delete(id); },
    SchoolSala: {
      async submitScore(key, eventId) {
        calls.push({owner, key, eventId});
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
    async flush() {
      const callback = Array.from(timers.values()).pop();
      timers.clear();
      if (callback) await callback();
    }
  };
}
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
