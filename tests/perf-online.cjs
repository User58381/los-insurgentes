'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const World = require('../mundo-online.js');

test('los NPC quietos conservan sus recorridos y reutilizan el punto de giro', () => {
  let now = 0, checks = 0;
  const world = World.create(() => now, () => {}, () => {});
  world.receive({serverTime:0, ball:{revision:1, kickedAt:0, segments:[{t:0,x:605,y:285,vx:0,vy:0}]}});
  const state = {scene:'outside', ball:{}, classmates:Array.from({length:27}, (_,i) => ({homeX:100+i*10,y:200}))};
  const reference = structuredClone(state.classmates);
  const check = (_scene,x,y) => x > 110 && y === 200;
  const count = (...args) => { checks++; return check(...args); };
  for (let frame=0; frame<180; frame++) {
    now = frame * 50;
    if (frame === 20) reference[4].y = state.classmates[4].y = 201;
    World.moveClassmates(reference, now/1000, check);
    world.apply(state, count);
    assert.deepEqual(state.classmates, reference);
  }
  assert(checks < 180*27/2, 'más de la mitad de las colisiones eran repetidas');
});

test('58 jugadores conservan nombres y orden sin rehacer el panel ni medir cada texto en cada cuadro', async () => {
  const source = readFileSync(require.resolve('../sala-online.js'), 'utf8');
  const online = Array.from({length:58}, (_,i) => ({
    playerId:'p'+i, group:i<27?'3A':'6B', displayName:'Jugador '+i, room:'outside'
  }));
  const players = online.slice(1).map((p,i) => ({...p, x:i<20?520:980, y:660, dir:'up'}));
  let writes=0, created=0, sync, playing=true;
  function element() {
    created++;
    const node = {style:{},events:{},dataset:{},append(){},focus(){},insertAdjacentHTML(){},querySelector:element,
      addEventListener(k,fn){this.events[k]=fn;},setAttribute(){writes++;},
      replaceChildren(...children){this.children=children;writes++;}};
    for (const key of ['textContent','hidden','disabled']) {
      let value;
      Object.defineProperty(node,key,{get:()=>value,set:v=>{value=v;writes++;}});
    }
    return node;
  }
  const dialog=element(), ui={}, sidebar=element();
  for (const key of 'form join close leave greet id status identity connected location roster empty'.split(' ')) {
    ui[key]=element(); ui[key].dataset.sala=key;
  }
  dialog.querySelectorAll=()=>Object.values(ui);
  const client = {
    frameElement:{dataset:{maquinita:'escolar'}}, INSURGENTES_SALA_URL:'/fixture',
    performance, AbortController, CustomEvent:class {}, dispatchEvent(){}, addEventListener(){},
    document:{createElement:element,querySelector:element,addEventListener(){},
      getElementById:id=>id==='sala-dialog'?dialog:id==='sala-sidebar'?sidebar:element()},
    setTimeout(fn){if(fn.name==='sync')sync=fn;return 1;},clearTimeout(){},
    async fetch(_url, {body}) {
      const join = JSON.parse(body).action==='join';
      const data = join ? {...online[0],profileKey:'a'.repeat(64),token:'fixture',online} : {online,players};
      return {ok:true, json:async()=>structuredClone(data)};
    }
  };
  client.window=client;
  vm.runInNewContext(source, client);
  const sala = client.SchoolSala;
  const local = {x:520, y:660, room:'outside'};
  sala.init({position:()=>local, isPlaying:()=>playing, onJoined(){}, onLeft(){}});
  assert.equal(await sala.enterCabinet('ID00000001'), '');
  await sync();
  assert.equal(ui.roster.children.length,58);
  const nodes = new Set(ui.roster.children), initial = created;
  writes=0;
  for (let i=0; i<60; i++) sala.refreshSidebar();
  await sync();
  assert.equal(writes,0);
  let measured=0, rendered=0;
  const ctx = {save(){},restore(){},beginPath(){},stroke(){},fill(){},ellipse(){},roundRect(){},
    moveTo(){},lineTo(){},fillText(){},measureText(label){measured++;return {width:label.length*6};}};
  const view = {left:400,right:640,top:460,viewportTop:400,bottom:800};
  const draw = () => sala.draw(ctx,'outside',1,true,()=>rendered++,view);
  const tags = draw();
  assert.equal(tags.length,58);
  assert.equal(tags[0].actorX,local.x);
  assert.equal(rendered,20, 'solo se dibujan los avatares que alcanzan la pantalla');
  assert.equal(measured,58);
  for (let i=0; i<tags.length; i++) {
    const a = tags[i];
    for (const b of tags.slice(0,i)) {
      assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2+2 || Math.abs(a.top-b.top)>=18);
    }
  }
  assert.deepEqual(draw(),tags);
  view.left=480;view.right=560;
  assert.equal(draw()[0].w,72);
  assert.equal(measured,58, 'el ancho en caché admite cambios de orientación');
  online[12].room='classroom';
  await sync();
  assert.match(ui.location.textContent,/57 aquí de 58/);
  assert.equal(created,initial);
  assert(ui.roster.children.every(row=>nodes.has(row)));
  playing=false;sala.refreshSidebar();assert(sidebar.hidden);
  playing=true;sala.refreshSidebar();assert(!sidebar.hidden);
  sala.leaveCabinet();
  assert.equal(ui.roster.children.length,0);
  assert(sidebar.hidden);
});
