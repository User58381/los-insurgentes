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

function visit(tab, {version = 'v19', release, build = release || version, resume = async () => student, blocked = false, playing = () => true, runtime = {}} = {}) {
  const events = {}, requests = [], joined = [];
  function element() {
    return {
      events: {}, value: '', dataset: {}, addEventListener(k, fn) { this.events[k] = fn; },
      append() {}, setAttribute(k,v) { this[k]=String(v); }, focus() {}, replaceChildren() {}, insertAdjacentHTML() {},
      querySelector: element, showModal() { this.open = true; },
      close() { if (this.open) { this.open = false; this.events.close(); } }
    };
  }
  const dialog = element();
  const hudGold = element(), mapGold = element();
  const ui = {};
  dialog.querySelectorAll = () => Object.values(ui);
  for (const key of ['form','join','close','leave','greet','id','status','identity','connected','location','roster','empty','staffGold','goldStatus']) {
    ui[key] = element();
    ui[key].dataset.sala = key;
  }
  ui.form.reportValidity = () => true;
  const window = {
    document: {
      documentElement: {dataset: {version}}, hidden: false, createElement: element,
      getElementById: key => ({'sala-dialog':dialog, 'gold-hud-button':hudGold, 'map-gold':mapGold})[key] || element(),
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
  Object.assign(window, runtime);
  window.window = window;
  vm.runInNewContext(source, window);
  const room = window.SchoolSala;
  room.init({
    position: () => ({room: 'outside'}), isPlaying: playing, onModalChange() {},
    notify() {}, onLeft() {}, onJoined(key, restored, profile) { joined.push({key, restored, profile}); }
  });
  async function signIn(id='prueba') {
    room.open();
    ui.id.value = id;
    await ui.form.events.submit({preventDefault() {}});
  }
  return {room, requests, joined, ui, signIn, hide: events.pagehide, hudGold, mapGold};
}

test('oro en la partida: aparece al ganar, refleja cada elección y desaparece al salir', async () => {
  let earned=false, wearing=false;
  const {room,ui,signIn,hudGold,mapGold}=visit(new Map(),{runtime:{SchoolNavidad:{
    earnedGold:()=>earned, wearing:()=>wearing,
    toggleGold(){
      if(!earned)return false;
      wearing=!wearing;
      room.refreshOutfit();
      return true;
    }
  }}});
  assert.equal(hudGold.hidden,true);
  await signIn();
  assert.equal(hudGold.hidden,true);
  hudGold.events.click();
  assert.equal(room.wearingGold(),false);
  earned=wearing=true;
  room.refreshOutfit();
  assert.equal(hudGold.hidden,false);
  assert.equal(hudGold['aria-pressed'],'true');
  for(const control of [hudGold,mapGold,ui.staffGold,hudGold]){
    const before=wearing;
    control.events.click({currentTarget:control});
    assert.equal(room.wearingGold(),!before);
    assert.equal(hudGold['aria-pressed'],String(!before));
    assert.equal(mapGold.textContent,before?'Activar oro':'Desactivar oro');
    assert.equal(ui.staffGold.textContent,mapGold.textContent);
    assert.equal(earned,true);
  }
  ui.leave.events.click();
  assert.equal(hudGold.hidden,true);
  assert.equal(hudGold['aria-pressed'],'false');
});

test('oro en la partida: la cortesía depende de la sala y queda fuera del premio estudiantil', async () => {
  for(const [role,group,characterId,id] of [
    ['teacher','3A','angel','DOC'+'A'.repeat(24)],
    ['teacher','6B','emilio','DOC'+'B'.repeat(24)],
    ['staff','P','alex','IX'+'C'.repeat(24)],
    ['guest','G',null,'INV-00000000']
  ]){
    const {room,signIn,hudGold}=visit(new Map(),{runtime:{
      async fetch(){return {ok:true,json:async()=>({...student,role,group,characterId,staffGold:1})};},
      SchoolNavidad:{earnedGold:()=>true,toggleGold(){assert.fail('No debe modificar el premio de un alumno');}}
    }});
    if(role==='guest')assert.equal(await room.enterGuest(id,'girl'),'');
    else await signIn(id);
    assert.equal(room.authenticated(),true);
    assert.equal(hudGold.hidden,role==='guest');
    assert.equal(room.wearingGold(),role!=='guest');
    hudGold.events.click();
    assert.equal(room.wearingGold(),false);
    hudGold.events.click();
    assert.equal(room.wearingGold(),role!=='guest');
  }
});

test('sala: un código breve y el QR del alumno abren el mismo perfil y su premio', async () => {
  const holiday={stars:4095,gold:true,rev:0,seq:0};
  for (const id of ['LUNAS','lunas','ID00000001']) {
    const account=visit(new Map(),{runtime:{
      async fetch(url,{body}){
        assert.equal(JSON.parse(body).studentId,id);
        return {ok:true,json:async()=>({...student,goldCloud:1,holiday})};
      }
    }});
    await account.signIn(id);
    assert.ok(account.room.authenticated());
    assert.equal(account.joined[0].key,student.profileKey);
    assert.equal(account.joined[0].profile.holiday,holiday);
    assert.equal(account.room.isTeacher(),false);
    assert.equal(account.joined[0].profile.role,undefined);
  }
});

test('sala: se conserva el acceso de apoyo y un código breve jamás habilita al docente',async()=>{
  for(const [id,group,role,characterId,accepted] of [
    ['LUNAS','P','staff','alex',true],['IX'+'A'.repeat(24),'P','staff','alex',true],
    ['ID00000001','P','staff','alex',false],['IX'+'A'.repeat(24),'3A',undefined,'prueba',false],
    ['LUNAS','3A','teacher','angel',false],['LUNAS','G','guest',null,false]
  ]){
    const account=visit(new Map(),{runtime:{
      async fetch(){return {ok:true,json:async()=>({...student,group,role,characterId})};}
    }});
    await account.signIn(id);
    assert.equal(account.room.authenticated(),accepted);
    if(accepted)assert.equal(account.joined[0].profile.role,'staff');
  }
});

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

test('sala: mientras abre el WebSocket se ve al compañero por HTTPS y después se aplican movimientos compactos', async () => {
  const online = [
    {playerId: 'yo', displayName: 'Nube', characterId: 'prueba', group: '3A', room: 'outside'},
    {playerId: 'otro', displayName: 'Sol', characterId: 's6b-01', group: '6B', room: 'outside'}
  ];
  const timers = new Map(), http = [], frames = [];
  let socket, timerId = 0;
  class DelayedSocket {
    constructor(url) {
      assert.equal(url, 'wss://game.test/fixture');
      assert(!socket);
      socket = this;
      this.readyState = 0;
    }
    open() { this.readyState = 1; this.onopen(); }
    send(message) { frames.push(JSON.parse(message)); }
    reply(data) { this.onmessage({data: JSON.stringify({ok: true, ...data})}); }
    close() { this.readyState = 3; }
  }
  const {room, ui, signIn} = visit(new Map(), {runtime: {
    WebSocket: DelayedSocket,
    setTimeout(fn, delay) { timers.set(++timerId, {fn, delay}); return timerId; },
    clearTimeout(id) { timers.delete(id); },
    async fetch(url, {body}) {
      const {action} = JSON.parse(body);
      http.push(action);
      const result = action === 'join' ? {...student, transport: 'ws', online: online.slice(0,1)}
        : {online, players: [{...online[1], x: 30, y: 100, dir: 'up', avatar: 'boy'}]};
      return {ok: true, json: async () => result};
    }
  }});
  function nextSync() {
    const next = [...timers].find(([,timer]) => timer.delay === 0);
    assert(next, 'se programa la sincronización sin esperar el canal');
    timers.delete(next[0]);
    return next[1].fn();
  }
  function positions() {
    const players = [];
    const ctx = {save(){}, restore(){}, beginPath(){}, ellipse(){}, fill(){}, stroke(){},
      fillText(){}, roundRect(){}, measureText(){return {width: 30};}};
    room.draw(ctx, 'outside', 0, true, (_, actor)=>players.push([actor.x, actor.y, actor.groupCode]));
    return players;
  }
  await signIn();
  await nextSync();
  assert.equal(socket.readyState, 0);
  assert.deepEqual(http, ['join','sync']);
  assert.deepEqual(positions(), [[30,100,'6B']]);
  assert.match(ui.location.textContent, /2 aquí de 2 en línea/);
  socket.open();
  const sync = nextSync();
  assert.equal(frames[0].compact, 1);
  socket.reply({online, moves: [[1,45,110,'right','boy',0]]});
  await sync;
  assert.deepEqual(positions(), [[45,110,'6B']]);
  room.wake();
  const currentRoster = room.activeCharacters();
  const delta = nextSync();
  socket.reply({moves: [[1,60,110,'right','boy',0]]});
  await delta;
  assert.deepEqual(positions(), [[60,110,'6B']]);
  assert.equal(room.activeCharacters(), currentRoster, 'los movimientos reutilizan la lista confirmada');
  assert(room.activeCharacters().has('s6b-01'));
  assert.match(ui.location.textContent, /2 aquí de 2 en línea/);
  ui.leave.events.click();
  assert.equal(socket.readyState, 3);
  assert.equal(timers.size, 0);
  assert.deepEqual(http, ['join','sync','leave']);
  assert.equal(room.activeCharacters().size, 0);
  assert.deepEqual(positions(), []);
});

test('58 en línea: la cadencia usa el total, limita ráfagas y descansa en actividades', async () => {
  let now = 0, nextId = 0, socket, playing = true;
  const timers = new Map(), messages = [];
  const online = [student, ...Array.from({length:57}, (_,n) => ({
    playerId:'p'+n, displayName:'Sol'+n, group:n<26?'3A':'6B', room:n?'classroom6b':'outside'
  }))];
  const players = [{...online[1], x:70, y:10, dir:'up'}];
  class Channel {
    constructor() { socket = this; this.readyState = 0; }
    send() {
      messages.push(now);
      const changed = messages.length === 3;
      this.onmessage({data:JSON.stringify({ok:true,
        ...(messages.length === 1 ? {online} : changed ? {online:online.map(p=>p.playerId==='p1'?{...p,room:'outside'}:p)} : {}),
        moves:[[1,70+messages.length,10,'up','boy',0]]
      })});
    }
    close() { this.readyState = 3; }
  }
  const {room,signIn,ui} = visit(new Map(), {playing:()=>playing, runtime:{
    WebSocket:Channel, performance:{now:()=>now},
    setTimeout(fn, delay) { timers.set(++nextId,{fn,delay});return nextId; },
    clearTimeout(id) { timers.delete(id); },
    async fetch(url, {body}) {
      const value = JSON.parse(body).action === 'join' ? {...student, transport:'ws',online} : {online,players};
      return {ok:true,json:async()=>value};
    }
  }});
  async function advance(ms) {
    const next = [...timers].find(([,t])=>t.fn.name==='sync');
    assert(next);
    assert.equal(next[1].delay,ms);
    timers.delete(next[0]);
    now += ms;
    await next[1].fn();
  }
  await signIn();
  await advance(0);
  // HTTPS remains usable during a blocked handshake. Reopening the dialog
  // cannot turn each tap into another HTTP request.
  room.open(); room.open(); ui.close.events.click();
  await advance(14500);
  socket.readyState = 1;
  socket.onopen();
  await advance(0);
  const roster=room.activeCharacters();
  assert.match(ui.location.textContent,/58 en línea/);
  await advance(800);
  assert.equal(room.activeCharacters(),roster);
  room.wake();
  await advance(0);
  assert.notEqual(room.activeCharacters(),roster);
  assert.match(ui.location.textContent,/3 aquí de 58 en línea/);
  for (let i=0; i<8; i++) room.wake();
  await advance(800);
  playing = false;
  room.refreshSidebar();
  await advance(800);
  await advance(4500);
  playing = true;
  room.refreshSidebar();
  await advance(0);
  assert.equal(messages.length,7);
  assert.equal(58 * 3600000 / 800 / 20, 13050);
  ui.leave.events.click();
  assert.equal(timers.size,0);
});

test('sala: el estreno respeta el dato del servidor y confirma solo una vez por sesión',async()=>{
  for(const cupFilmSeen of [undefined,false,true]){
    const sent=[];
    const account=visit(new Map(),{runtime:{
      async fetch(url,{body,keepalive}){
        const input=JSON.parse(body);
        if(input.action==='join')return {ok:true,json:async()=>({...student,cupFilmSeen})};
        assert.equal(keepalive,true);sent.push(input);
        return {ok:true,json:async()=>({ok:true,cupFilmSeen:true})};
      }
    }});
    await account.signIn('LUNAS');
    assert.equal(account.joined[0].profile.cupFilmSeen,cupFilmSeen);
    await Promise.all([account.room.markCupFilm(),account.room.markCupFilm()]);
    await account.room.markCupFilm();
    assert.deepEqual(sent,cupFilmSeen===false?[{action:'cupFilm',token:student.token}]:[]);
    assert.equal(account.room.personalPoints(),50);
  }
});
