'use strict';
// De dos a seis clientes en la misma sala de prueba, sin conexiones externas.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), vm=require('node:vm');
const {games,ropeTurn,direction,clock}=require('../partidas.js');
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8');
const memoMarkup=read('index.html').match(/<dialog id="memo-dialog"[\s\S]*?<\/dialog>/)[0];
const scripts=['memoramas','memoramas-ui','partidas','pirinola-arte','tomatodo','mesas-red','mesas-aula']
  .map(name=>new vm.Script(read(name+'.js'),{filename:name+'.js'}));

test('El ritmo del cliente coincide con la ventana de salto aun tras muchas vueltas',()=>{
  let hit=0;
  for(let n=1;n<=5000;n++){
    const period=Math.max(580,1700-45*(n-1));
    hit+=period;
    const early=hit-Math.min(360,Math.floor(period*.46));
    assert.equal(ropeTurn(early-1).ready,false);
    assert.equal(ropeTurn(early).ready,true);
    assert.equal(ropeTurn(hit+75).turn,n);
    assert.equal(ropeTurn(hit+76).turn,n+1);
  }
  assert.equal(clock(-500),'0:00');
  assert.equal(clock(179501),'3:00');
  assert.deepEqual(direction(.01,.04),{dx:0,dy:0});
  const {dx,dy}=direction(-.6,.6);
  assert(Math.hypot(dx,dy)<=1&&dx<-.7&&dy>.7);
});

// El DOM mínimo usa el HTML de los diálogos y conserva las fases de captura
// y el orden modal. Los clientes comparten un reloj y ejecutan sus propios módulos.
function dom(){
  const dialogs=[];
  const gradient=()=>({addColorStop(){}});
  const paint={measureText:()=>({width:80}),createLinearGradient:gradient,createRadialGradient:gradient};
  class Element {
    constructor(tag){
      this.tag=tag;this.children=[];this.dataset={};this.events={};this.attrs={};
      this.open=this.hidden=this.disabled=false;this.textContent='';this.className='';
      this.style={setProperty(k,v){this[k]=v;},getPropertyValue(k){return this[k];}};
      const classes=()=>new Set(this.className.split(/\s+/).filter(Boolean));
      const toggle=(key,on)=>{
        const names=classes();
        if(on)names.add(key);else names.delete(key);
        this.className=[...names].join(' ');
      };
      this.classList={contains:key=>classes().has(key),toggle,add:key=>toggle(key,true),remove:key=>toggle(key,false)};
    }
    addEventListener(type,fn,capture){
      const handlers=this.events[type]??=[];
      if(capture===true)handlers.unshift(fn);else handlers.push(fn);
    }
    click(){
      if(this.disabled||this.hidden)return;
      const e={target:this,detail:0,preventDefault(){},stopImmediatePropagation(){this.stopped=true;}};
      for(const fn of this.events.click||[]){fn(e);if(e.stopped)return;}
      this.onclick?.(e);
    }
    focus(){document.activeElement=this;}
    showModal(){assert(!this.open);this.open=true;dialogs.push(this);}
    close(){
      if(!this.open)return;
      this.open=false;dialogs.splice(dialogs.indexOf(this),1);
      for(const fn of this.events.close||[])fn();
    }
    setAttribute(k,v){this.attrs[k]=v;}
    removeAttribute(k){delete this.attrs[k];}
    append(...items){for(const child of items){child.parentElement=this;this.children.push(child);}}
    prepend(item){item.parentElement=this;this.children.unshift(item);}
    before(item){item.parentElement=this.parentElement;const a=item.parentElement.children;a.splice(a.indexOf(this),0,item);}
    remove(){const p=this.parentElement;if(p)p.children.splice(p.children.indexOf(this),1);this.parentElement=null;}
    replaceChildren(){for(const child of [...this.children])child.remove();}
    get firstChild(){return this.children[0];}
    get firstElementChild(){return this.firstChild;}
    get lastElementChild(){return this.children.at(-1);}
    getContext(){return new Proxy({...paint},{get:(o,k)=>o[k]||(()=>{})});}
    getBoundingClientRect(){return {x:0,y:0,width:100,height:60};}
    set innerHTML(html){this.replaceChildren();this.insertAdjacentHTML('beforeend',html);}
    insertAdjacentHTML(where,html){
      assert.equal(where,'beforeend');
      const stack=[this];
      for(const [token,closing,tag,attrs] of html.matchAll(/<(\/?)([\w-]+)([^>]*)>/g)){
        if(closing){stack.pop();continue;}
        const el=new Element(tag);
        for(const [,key,value] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)){
          if(key.startsWith('data-'))el.dataset[key.slice(5)]=value;
          if(key==='id')el.id=value;
          if(key==='class')el.className=value;
          if(key==='hidden')el.hidden=true;
        }
        stack.at(-1).append(el);
        if(!token.endsWith('/>')&&!['br','img','input','hr'].includes(tag))stack.push(el);
      }
    }
    querySelectorAll(selector){
      const data=selector.match(/^\[data-([\w-]+)(?:="([^"]+)")?\]$/);
      const matches=node=>{
        if(data)return Object.hasOwn(node.dataset,data[1])&&(!data[2]||node.dataset[data[1]]===data[2]);
        if(selector==='dialog[open]')return node.tag==='dialog'&&node.open;
        if(selector.startsWith('#'))return node.id===selector.slice(1);
        if(selector.startsWith('.'))return node.classList.contains(selector.slice(1));
        return node.tag===selector;
      };
      const found=[];
      function visit(node){for(const el of node.children){if(matches(el))found.push(el);visit(el);}}
      visit(this);return found;
    }
    querySelector(s){return this.querySelectorAll(s)[0]||null;}
  }
  const document=new Element('document');
  document.createElement=tag=>new Element(tag);
  document.getElementById=id=>document.querySelector('#'+id);
  document.head=new Element('head');document.body=new Element('body');
  document.append(document.head,document.body);
  document.body.innerHTML=memoMarkup+'<main id="game-shell"><div id="world-ui"></div>'+
    '<section><div id="teacher-mission-list"></div></section><button id="anchor"></button></main>';
  return {document,top:()=>dialogs.at(-1)?.id,dialogs:()=>dialogs.map(el=>el.id)};
}

function client(index,room){
  const who='p'+index, calls=[], rewards=[];
  const {document,top,dialogs}=dom(), byId=id=>document.getElementById(id);
  let frame,interval,ready=true,deck,wakes=0;
  const sandbox={document,SchoolGame:{},PatioDetalles:{},SchoolAudio:{Player:class {}},
    SchoolGamePoints:{record:id=>rewards.push(id)},
    performance:{now:()=>room.now},addEventListener(){},matchMedia:()=>({matches:false}),
    requestAnimationFrame(fn){frame=fn;return 1;},cancelAnimationFrame(){frame=null;},
    setInterval(fn){interval=fn;return 1;},clearInterval(){interval=null;},clearTimeout(){}};
  sandbox.window=sandbox;
  const context=vm.createContext(sandbox);
  for(const script of scripts)script.runInContext(context);
  const {SchoolPartidas:api,SchoolMemory:memo,SchoolMemoDeck:cards,TomaTodo:table}=sandbox;
  const create=cards.create;
  cards.create=(...args)=>deck=create(...args);
  function startGame(id){
    calls.push('start:'+id);
    if(room.group&&Object.hasOwn(cards.hosts,id)){
      memo.open({id,group:room.group,host:'Docente',speaking:false,drawHost(){},sound(){},
        onPair(i){api.score(Math.round((i+1)*100/6));},onWin(){calls.push('won:'+id);},
        onClose(){calls.push('closed:'+id);if(api.inTeam()===id)api.score(undefined,true);}});
    }
  }
  function complete(){
    const grid=byId('memo-grid');
    assert.equal(grid.children.length,12);
    for(let i=0;i<6;i++){
      const pair=grid.children.filter((_,n)=>deck.cards[n].index===i);
      assert.equal(pair.length,2);
      for(const card of pair)card.click();
      assert.equal(memo.snapshot().found,i+1);
      assert.equal(Boolean(api.request().done),i===5);
      if(i<5)assert.equal(sync().points,Math.round((i+1)*100/6));
    }
    assert(memo.snapshot().won);
  }
  api.init({menu:document.createElement('dialog'),insertBefore:byId('anchor'),onModalChange(){},
    self:()=>who,person:id=>({label:'Persona '+id}),online:()=>room.online.length,ready:()=>ready,
    canInvite:()=>true,wake(){wakes++;},startGame,
    endGame(id){
      calls.push('end:'+id);
      if(Object.hasOwn(cards.hosts,id))memo.close();
    }
  });
  const dialog=byId('partidas-dialog'),invite=byId('partidas-aviso'),root={btn:byId('partidas-abrir')};
  const ui=Object.fromEntries(dialog.querySelectorAll('[data-p]').map(n=>[n.dataset.p,n]));
  const button=name=>document.querySelector('[data-tt="'+name+'"]');
  const lobby=name=>document.querySelector('[data-mr="'+name+'"]');
  function packet(){
    const sent=room.now,req=api.request(),snapshot=room.sync(room.cache,req,who,room.online,sent);
    return {req,snapshot,deliver(){
      api.receive(snapshot,sent,req);
      interval?.();frame?.(room.now);
    }};
  }
  function sync(){const p=packet();p.deliver();return p.req;}
  return {api,calls,rewards,wakes:()=>wakes,table,memo,complete,ui,sync,invite,root,byId,top,button,lobby,dialogs,packet,
    frame:()=>frame?.(room.now),screen:()=>dialog.dataset.screen,online:b=>{ready=b;}};
}
async function setup(game,{group,count=2}={}){
  const {matchSync}=await import('../servidor/src/partidas.mjs');
  const online=Array.from({length:count},(_,i)=>({playerId:'p'+i}));
  const room={sync:matchSync,now:1900000000000,cache:{},online,group};
  const clients=online.map((_,i)=>client(i,room));
  const [a,b]=clients, table=game==='tomatodo';
  const go=c=>(table?c.lobby('go'):c.ui.go).click();
  for(const c of clients)c.sync();
  assert(!a.root.btn.hidden);
  assert(a.api.open(game));go(a);
  assert.equal(a.sync().cmd,'create');
  if(table)assert.match(a.lobby('lead').textContent,/1 de 6/);
  else assert.equal(a.screen(),'lobby');
  for(const guest of clients.slice(1)){
    guest.sync();assert(!guest.invite.hidden);
    guest.invite.children[1].click();
    if(table)assert.equal(guest.top(),'mesas-red');
    else assert.equal(guest.screen(),'invite');
    go(guest);
    assert.equal(guest.sync().cmd,'join');
  }
  a.sync();
  if(table)assert.equal(a.lobby('lead').textContent,count+' de 6 lugares ocupados');
  go(a);assert.equal(a.sync().cmd,'start');
  for(const c of clients.slice(1))c.sync();
  room.now+=3100;
  for(const c of clients)c.sync();
  return {room,a,b,clients};
}

test('Una invitación opcional, un salto, eliminación y revancha con otra sala',async()=>{
  const {room,a,b}=await setup('rope');
  assert.equal(a.screen(),'arena');assert.equal(b.screen(),'arena');
  room.now+=1350;
  a.api.key({key:'Enter'});
  const jump=a.sync();
  assert.equal(jump.cmd,'jump');assert.equal(jump.turn,1);
  room.now+=950;a.sync();b.sync();
  assert.match(a.ui.sign.textContent,/Ganaste/);assert.match(b.ui.sign.textContent,/Ganó/);
  assert(a.ui.go.disabled);room.now+=10100;a.sync();b.sync();
  a.ui.go.click();assert.equal(a.sync().cmd,'create');b.sync();
  b.invite.children[2].click();b.sync();assert(b.invite.hidden);
  a.api.close();a.sync();assert(!room.cache.match);
  a.api.reset();assert(a.root.btn.hidden);
});

test('Fútbol compartido: mando diagonal, tiro, tecla de salida y abandono',async()=>{
  const {room,a,b}=await setup('football');
  a.api.pad(1,-1,true,false);
  room.now+=210;const input=a.sync();
  assert.equal(input.cmd,'move');assert.equal(input.kick,true);
  assert(input.dx>.7&&input.dy<-.7);
  room.now+=210;a.api.pad(0,0);
  assert.equal(a.sync().kick,false);
  b.api.key({key:'Escape'});assert.equal(b.sync().cmd,'leave');a.sync();
  assert.equal(a.screen(),'result');assert(!b.api.isOpen());
  a.api.reset();b.api.reset();assert(!a.api.isOpen());
});

test('Todos los retos por equipos sincronizan avance, cierran y entregan un resultado',async()=>{
  for (const game of Object.keys(games).filter(g=>!['football','rope','tomatodo'].includes(g))){
    const {room,a,b}=await setup(game);
    assert.deepEqual(a.calls,['start:'+game]);
    assert.equal(a.api.inTeam(),game);
    a.api.add(10);a.api.add(5);a.api.score(undefined,true);a.api.add(10);
    const cmd=a.sync();assert.equal(cmd.points,15);assert(cmd.done);
    assert.equal(a.api.inTeam(),null);assert.equal(a.screen(),'finish');
    b.api.score(980);assert.equal(b.sync().points,100);
    for(let i=0;i<6;i++){room.now+=20000;b.sync();a.sync();}
    if(game.startsWith('memo')){
      assert.equal(a.screen(),'finish');
      assert.doesNotMatch(a.ui.note.textContent,/Quedan|0:00/);
      assert.match(a.ui.rules.textContent,/Sin límite/);
      assert.equal(b.api.inTeam(),game);
      room.now+=10000;b.api.score(undefined,true);b.sync();a.sync();
      assert.deepEqual(b.calls,['start:'+game]);
    }else assert.deepEqual(b.calls,['start:'+game,'end:'+game]);
    assert.deepEqual(a.calls,['start:'+game]);
    assert.equal(a.screen(),'result');assert.equal(b.screen(),'result');
  }
});

// Se pulsa el botón real en cada dispositivo. Las fichas se comparan
// después de terminar la animación, cuando se aplica el último movimiento.
function spinTogether(clients,room,active){
  const player=clients[active];
  for(const c of clients){
    assert.equal(c.button('go').disabled,c!==player);
    if(c!==player){c.button('go').click();assert.equal(c.api.request().cmd,undefined);}
  }
  player.button('go').click();
  const turn=player.api.request();
  assert.equal(turn.cmd,'spin');
  assert(player.button('go').disabled);
  player.button('go').click();
  assert.equal(player.api.request(),turn);
  const first=player.packet();
  first.deliver();
  const state=first.snapshot.toma;
  assert.equal(state.last.turn,turn.turn);
  for(const c of clients)if(c!==player){
    const packet=c.packet();packet.deliver();
    assert.deepEqual(packet.snapshot.toma,state);
  }
  room.now+=200;
  for(const c of clients){c.frame();assert(c.button('go').disabled);}
  room.now+=4400;
  for(const c of clients){
    c.sync();
    const chips=c.button('list').children.map(row=>Number(row.querySelector('b').textContent));
    assert.deepEqual(chips,state.chips);
    assert.equal(Number(c.button('pot').textContent),state.pot);
  }
  return turn.turn;
}

test('La mesa de 2 a 6 sincroniza el mismo giro y no concede dos victorias',async()=>{
  for(const count of [2,3,4,5,6]){
    const {room,a,clients}=await setup('tomatodo',{count});
    assert.equal(a.api.inTeam(),null);
    assert.equal(a.button('list').children[1].querySelector('span').textContent,'Persona p1');
    assert.equal(spinTogether(clients,room,0),1);
    assert.equal(spinTogether(clients,room,1),2);
    for(const c of clients.slice(1)){
      c.button('exit').click();
      assert.equal(c.sync().cmd,'leave');
    }
    a.sync();a.sync();
    assert.deepEqual(room.cache.match.toma.winners,['p0']);
    assert.deepEqual(a.rewards,['play:tomatodo']);
    room.now+=10001;
    a.sync();
    assert.deepEqual(a.rewards,['play:tomatodo']);
    assert.match(a.button('status').textContent,/Ganaste/);
    assert.match(a.button('go').textContent,/Volver al salón/);
    a.button('go').click();
    assert.equal(a.api.isOpen(),false);
    assert(!a.table.active());
    assert.ok(a.api.open('tomatodo'));
    assert.equal(a.top(),'mesas-red');
    assert.equal(a.lobby('go').textContent,'Invitar a jugar');
  }
});

test('Reiniciar la sesión cierra la mesa y desactiva sus acciones',async()=>{
  for(const pending of [false,true]){
    const {a}=await setup('tomatodo');
    const go=a.button('go');
    assert(a.table.active()&&!go.disabled);
    if(pending){go.click();assert.equal(a.api.request().cmd,'spin');}
    const sent=a.wakes();
    a.api.reset();
    assert.equal(a.wakes(),sent);
    assert.equal(a.top(),undefined);
    assert(!a.table.active()&&!a.api.isOpen());
    assert.equal(a.byId('toma-dialog'),null);
    go.click();
    assert.equal(a.sync().cmd,undefined);
    assert(!a.table.active());
    assert.deepEqual(a.rewards,[]);
  }
});

test('Salir al ver el giro final antes del siguiente mensaje conserva la victoria',async()=>{
  const {a,b,room}=await setup('tomatodo');
  a.button('go').click();assert.equal(a.sync().cmd,'spin');b.sync();
  b.button('exit').click();b.sync();a.sync();
  assert.deepEqual(room.cache.match.toma.winners,['p0']);
  room.now+=4600;a.frame();
  assert.match(a.button('status').textContent,/Ganaste/);
  a.table.close();a.table.close();a.sync();
  assert.deepEqual(a.rewards,['play:tomatodo']);

  // El servidor ya confirmó el último giro pero la respuesta todavía viaja.
  // Al salir se respeta la victoria, al cambiar de sesión se descarta.
  for(const reset of [false,true]){
    const {clients,room}=await setup('tomatodo');
    for(let i=1;i<=10;i++){
      const active=clients[room.cache.match.toma.active];
      active.button('go').click();
      const first=active.packet();
      assert.equal(first.req.turn,i);
      const packets=clients.map(c=>c===active?first:c.packet());
      const winners=first.snapshot.toma.winners;
      if(!winners){
        assert(i<10);
        for(const packet of packets)packet.deliver();
        room.now+=4600;
        for(const c of clients)c.sync();
        continue;
      }
      assert(winners.length);
      for(const c of clients){
        c.table.close();
        if(reset)c.api.reset();
      }
      room.now+=400;
      for(const packet of packets){packet.deliver();packet.deliver();}
      clients.forEach((c,index)=>{
        assert.deepEqual(c.rewards,!reset&&winners.includes('p'+index)?['play:tomatodo']:[]);
        assert(!c.table.active()&&!c.api.isOpen());
        if(reset)assert.equal(c.api.request().cmd,undefined);
      });
      break;
    }
  }
});

test('Sin superposición de pantallas al terminar el memorama antes del resto',async()=>{
  for(const [group,game] of [['3A','memoangel'],['6B','memoemilio']])for(const earlyExit of [false,true]){
    const {a,b,room}=await setup(game,{group});
    assert.equal(room.cache.match.endAt,null);
    for(const c of [a,b]){
      const score=c.byId('memo-dialog').querySelector('.pt-live-score');
      assert.match(score.textContent,/Sin límite/);
      assert.doesNotMatch(score.textContent,/0:00/);
    }
    a.complete();
    assert.deepEqual(a.dialogs(),['memo-dialog']);
    assert.equal(a.byId('memo-back').textContent,'Ver marcador');
    assert(a.byId('memo-again').hidden);
    assert.equal(a.sync().done,true);
    assert.equal(a.api.isOpen(),false);
    assert.equal(a.api.inTeam(),game);
    assert.deepEqual(a.dialogs(),['memo-dialog']);
    if(earlyExit){
      a.byId('memo-back').click();
      assert.equal(a.sync().cmd,undefined);
      assert.equal(a.screen(),'finish');
      assert.deepEqual(a.dialogs(),['partidas-dialog']);
      assert.doesNotMatch(a.ui.note.textContent,/Quedan|0:00/);
    }
    b.complete();assert.equal(b.sync().done,true);a.sync();
    assert.deepEqual(room.cache.match.score,[100,100]);
    for(const c of [a,b]){
      assert.deepEqual(c.dialogs(),['partidas-dialog']);
      assert(!c.memo.isOpen());
      assert.equal(c.screen(),'result');
      assert.equal(c.api.request().cmd,undefined);
      const expected=['start:'+game,'won:'+game];
      if(c!==a||!earlyExit)expected.push('end:'+game);
      expected.push('closed:'+game);
      assert.deepEqual(c.calls,expected);
    }
  }
});

test('Sin canal en vivo no se intercepta el juego individual. Jugar solo no se llama dos veces',async()=>{
  const room={sync:()=>null,now:1900000000000,cache:{},online:[{playerId:'p0'},{playerId:'p1'}]};
  const a=client(0,room);
  a.online(false);a.sync();assert(a.root.btn.hidden);assert(!a.api.offer('football',()=>{}));
  a.online(true);a.sync();let calls=0;
  function start(){if(!a.api.offer('football',start))calls++;}
  start();a.ui.solo.click();assert.equal(calls,1);
  assert(!a.api.isOpen());
});
