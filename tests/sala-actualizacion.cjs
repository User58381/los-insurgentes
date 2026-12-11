'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = readFileSync(path.join(__dirname, '../sala-online.js'), 'utf8');
const student = {
  token: 'f'.repeat(64), playerId: 'yo', displayName: 'Nube', group: '3A',
  profileKey: 'a'.repeat(64), personalPoints: 50, type: 'game', totals: {'3A': 70, '6B': 10},
  characterId: 'prueba', avatar: 'girl'
};
const settle = () => new Promise(setImmediate);

function visit(tab, {version = 'v19', release, build = release || version, resume = async () => student, blocked = false} = {}) {
  const events = {}, requests = [], joined = [];
  function element() {
    return {
      events: {}, value: '', dataset: {}, addEventListener(k, fn) { this.events[k] = fn; },
      append() {}, setAttribute() {}, focus() {}, replaceChildren() {}, insertAdjacentHTML() {},
      querySelector: element, showModal() { this.open = true; },
      close() { if (this.open) { this.open = false; this.events.close(); } }
    };
  }
  const dialog = element();
  const ui = {};
  dialog.querySelectorAll = () => Object.values(ui);
  for (const key of ['form','join','close','leave','greet','id','status','identity','connected','location','roster','empty']) {
    ui[key] = element();
    ui[key].dataset.sala = key;
  }
  ui.form.reportValidity = () => true;
  const window = {
    document: {
      documentElement: {dataset: {version}}, hidden: false, createElement: element,
      getElementById: key => key === 'sala-dialog' ? dialog : element(),
      addEventListener() {}, querySelector: element
    },
    sessionStorage: {
      setItem(key, value) { if (blocked) throw Error('storage denied'); tab.set(key, value); },
      getItem: key => tab.get(key), removeItem: key => tab.delete(key)
    },
    addEventListener(name, listener) { events[name] = listener; }, dispatchEvent() {},
    SchoolAssets: {release}, CustomEvent: class {}, AbortController, performance, URL,
    INSURGENTES_SALA_URL: '/fixture', setTimeout() { return 1; }, clearTimeout() {},
    location: {href: 'https://game.test/escuela/?_build=' + build},
    async fetch(url, {body}) {
      const request = JSON.parse(body);
      requests.push(request);
      const data = request.action === 'resume' ? await resume() : student;
      return {ok: !data.code, status: data.code ? 401 : 200, json: async () => data};
    }
  };
  window.window = window;
  vm.runInNewContext(source, window);
  const room = window.SchoolSala;
  room.init({
    position: () => ({room: 'outside'}), isPlaying: () => true, onModalChange() {},
    notify() {}, onLeft() {}, onJoined(key, restored, profile) { joined.push({key, restored, profile}); }
  });
  async function signIn() {
    room.open();
    ui.id.value = 'prueba';
    await ui.form.events.submit({preventDefault() {}});
  }
  return {room, requests, joined, ui, signIn, hide: events.pagehide};
}

test('sala: el cambio de versión recupera una sola vez al mismo alumno sin reenviar el ID', async () => {
  const tab = new Map(), before = visit(tab);
  await before.signIn();
  assert.equal(before.room.prepareUpdate('v20'), true);
  assert.deepEqual(Object.keys(JSON.parse([...tab.values()][0])).sort(), ['token','until','version']);
  before.hide();
  assert.deepEqual(before.requests.map(req => req.action), ['join']);
  const after = visit(tab, {version: 'v20'});
  assert.equal(tab.size, 0);
  assert(after.room.isResuming());
  assert(!after.room.prepareUpdate('v21'));
  await after.signIn();
  await settle();
  assert.deepEqual(after.requests, [{action: 'resume', token: student.token}]);
  assert.deepEqual(JSON.parse(JSON.stringify(after.joined)), [{key: student.profileKey, restored: true, profile: {
    displayName: 'Nube', group: '3A', groupLabel: '3.º A', characterId: 'prueba', avatar: 'girl'
  }}]);
  assert.equal(after.room.personalPoints(), 50);
  assert.equal(after.room.identity(), 'Nube · 3.º A');
  after.hide();
  assert.equal(after.requests.at(-1).action, 'leave');
  const manual = visit(tab, {version: 'v20'});
  assert(!manual.room.authenticated());
  assert.equal(manual.requests.length, 0);
});

test('sala: una publicación directa con el mismo HTML conserva la sesión', async () => {
  const tab = new Map(), before = visit(tab, {release: 'v19.p123'});
  await before.signIn();
  assert(!before.room.prepareUpdate('v19.p123'));
  assert(before.room.prepareUpdate('v19.p456'));
  before.hide();
  const after = visit(tab, {release: 'v19.p456'});
  await settle();
  assert(after.room.authenticated());
});

test('sala: una versión diferente o transferencia vencida exige el ID de nuevo', async () => {
  for (const mismatch of ['build', 'html', 'expired']) {
    const tab = new Map(), before = visit(tab);
    await before.signIn();
    assert(before.room.prepareUpdate('v20'));
    before.hide();
    if (mismatch === 'expired') {
      const [key, value] = [...tab.entries()][0];
      tab.set(key, JSON.stringify({...JSON.parse(value), until: Date.now() - 1}));
    }
    const after = visit(tab, {version: mismatch === 'html' ? 'v21' : 'v20', build: mismatch === 'build' ? 'v21' : 'v20'});
    assert.equal(tab.size, 0);
    assert.equal(after.requests.length, 0);
    assert.equal(after.room.authenticated(), false);
  }
});

test('sala: un error de red o sesión vencida permite volver a entrar con ID', async () => {
  for (const resume of [async () => ({code: 'expired'}), async () => { throw Error('offline'); }]) {
    const tab = new Map(), before = visit(tab);
    await before.signIn();
    before.room.prepareUpdate('v20');
    before.hide();
    const after = visit(tab, {version: 'v20', resume});
    await settle();
    assert(!after.room.authenticated());
    assert(!after.room.isResuming());
    assert(after.room.isOpen());
    assert.match(after.ui.status.textContent, /ID/);
    await after.signIn();
    assert(after.room.authenticated());
  }
});

test('sala: al cancelar, salir o bloquear el almacenamiento no queda un token reutilizable', async () => {
  const tab = new Map(), restricted = visit(tab, {blocked: true});
  assert(restricted.room.prepareUpdate('v20'));
  await restricted.signIn();
  assert.equal(restricted.room.prepareUpdate('v20'), false);
  restricted.hide();
  assert.equal(restricted.requests.at(-1).action, 'leave');
  const normal = visit(tab);
  await normal.signIn();
  assert(normal.room.prepareUpdate('v20'));
  normal.room.cancelUpdate();
  assert.equal(tab.size, 0);
  assert(normal.room.prepareUpdate('v20'));
  normal.ui.leave.events.click();
  assert.equal(tab.size, 0);
  assert(!normal.room.authenticated());
});
