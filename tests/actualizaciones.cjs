'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../bootstrap.js'),'utf8');
async function boot({documentVersion='v8-a',manifestVersion='v8-a',htmlVersion=manifestVersion,offline=false,published=null,build=null}={}){
 const listeners={},nodes=new Map(),loads=[],replacements=[],requests=[],intervals=[],store=new Map([['insurgentes-school-settings-v1','escuela-original'],['insurgentes-adventure-v1','partida-original'],['otro-juego','otro']]);
 const state={manifestVersion,htmlVersion,offline,published,htmlPublished:published};
 const node=id=>{if(!nodes.has(id))nodes.set(id,{disabled:false,textContent:'',addEventListener(){}});return nodes.get(id);};
 const document={hidden:false,documentElement:{dataset:{version:documentVersion}},getElementById:node,createElement:()=>({}),head:{append(script){loads.push(script.src);queueMicrotask(()=>script.onload?.());}},addEventListener(name,fn){listeners[name]=fn;}};
 const location={href:'https://u.github.io/los-insurgentes/?opcion=si'+(build?'&_build='+build:''),origin:'https://u.github.io',protocol:'https:',replace(value){replacements.push(value);}};
 const context={document,location,console,URL,AbortController,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)},setTimeout:()=>1,clearTimeout(){},setInterval(fn,time){intervals.push({fn,time});return 1;},addEventListener(name,fn){listeners[name]=fn;},async fetch(value,options){requests.push({url:new URL(value),options});if(state.offline)throw new Error('offline');const path=new URL(value).pathname;return {ok:true,headers:{get:()=>path.endsWith('version.json')?state.published:state.htmlPublished},json:async()=>({version:state.manifestVersion,assets:{'engine.js':'engine-hash','assets/mapa.png':'map-hash'}}),text:async()=>'<html lang="es" data-version="'+state.htmlVersion+'">',status:200};}};
 context.window=context;vm.runInNewContext(source,context,{filename:'bootstrap.js'});await new Promise(setImmediate);return {context,state,nodes,loads,replacements,requests,intervals,store,listeners};
}
function checkModules(loaded){
  assert.equal(loaded.length,53);
  const paths=loaded.map(url=>url.split('?')[0].split('/').at(-1));
  assert.equal(new Set(paths).size,paths.length);
  assert.ok(paths.includes('navidad-voz.js')&&paths.indexOf('navidad-voz.js')<paths.indexOf('recreo.js'));
  assert.ok(paths.includes('musica-mesas.js')&&paths.indexOf('musica-mesas.js')<paths.indexOf('ajedrez.js'));
  assert.deepEqual(paths.slice(-10),['cartas.js','pino-arte.js','pino-cancha.js','recreo-arte.js','recreo-retos.js','recreo-mesas.js','recreo.js','pinata.js','game.js','school-editor.js']);
  assert(!paths.some(p=>p.startsWith('pinata-')),'La piñata carga sus módulos al entrar');
}
test('arranque usa hashes por archivo y conserva claves de v7 y de otros juegos',async()=>{
 const r=await boot();checkModules(r.loads);assert(r.loads.some(s=>s.includes('engine.js?v=engine-hash')));assert.equal(r.store.get('insurgentes-school-settings-v1'),'escuela-original');assert.equal(r.store.get('otro-juego'),'otro');assert(r.requests.every(r=>r.options.cache==='no-store'));assert.equal(r.replacements.length,0);
});
test('una página HTML anterior se actualiza antes de mezclar scripts de versiones distintas',async()=>{
 const r=await boot({manifestVersion:'v8-b'});assert.equal(r.loads.length,0);assert.equal(r.replacements.length,1);const url=new URL(r.replacements[0]);assert.equal(url.pathname,'/los-insurgentes/');assert.equal(url.searchParams.get('_build'),'v8-b');assert.equal(url.searchParams.get('opcion'),'si');assert.equal(r.store.get('insurgentes-adventure-v1'),'partida-original');
});
test('actualización incompleta no provoca un bucle de recarga',async()=>{
 const r=await boot();r.state.manifestVersion='v8-b';r.state.htmlVersion='v8-a';r.context.SchoolUpdater.configure({canReload:()=>true,save:()=>true});await r.context.SchoolUpdater.check();assert.equal(r.replacements.length,0);assert.equal(r.context.SchoolUpdater.isPending(),false);assert.match(r.nodes.get('update-status').textContent,/publicando/);
});
test('actualización espera al terminar el minijuego y guarda antes de recargar',async()=>{
 const r=await boot();r.state.manifestVersion='v8-b';r.state.htmlVersion='v8-b';let ready=false,saves=0;
 r.context.SchoolUpdater.configure({canReload:()=>ready,save:()=>{saves++;assert.equal(r.replacements.length,0);return true;}});await r.context.SchoolUpdater.check();assert.equal(r.replacements.length,0);assert.equal(saves,0);assert(r.context.SchoolUpdater.isPending());ready=true;r.intervals.find(i=>i.time===1200).fn();await new Promise(setImmediate);assert.equal(saves,1);assert.equal(r.replacements.length,1);assert.equal(r.store.get('otro-juego'),'otro');
});
test('si no puede guardar, no recarga; sin conexión permite usar los archivos ya disponibles',async()=>{
 const r=await boot();r.state.manifestVersion='v8-b';r.state.htmlVersion='v8-b';r.context.SchoolUpdater.configure({canReload:()=>true,save:()=>false});await r.context.SchoolUpdater.check();assert.equal(r.replacements.length,0);assert.match(r.nodes.get('update-status').textContent,/copia/);
 const offline=await boot({offline:true});checkModules(offline.loads);assert.equal(offline.replacements.length,0);
});

test('una publicación directa de Pages cambia los recursos aunque no se haya regenerado el manifiesto', async () => {
  const first = 'Fri, 11 Dec 2026 20:00:00 GMT';
  const second = 'Fri, 11 Dec 2026 20:05:00 GMT';
  const r = await boot({published:first});
  const handoffs = [];
  r.context.SchoolSala = {prepareUpdate(release) { handoffs.push(release); return true; }};
  r.context.SchoolUpdater.configure({canReload:()=>true, save:()=>true});
  const poll = r.intervals.find(entry => entry.time === 15000);
  assert(poll);
  r.state.published = second;
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 0);
  r.state.htmlPublished = second;
  poll.fn();
  await new Promise(setImmediate);
  const target = 'v8-a.p' + Date.parse(second);
  assert.deepEqual(handoffs, [target]);
  assert.equal(new URL(r.replacements[0]).searchParams.get('_build'), target);
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 1);
});

test('una pestaña oculta vuelve a comprobar al regresar y descarta una actualización retirada', async () => {
  const r = await boot();
  let ready = false;
  r.context.SchoolUpdater.configure({canReload:()=>ready, save:()=>true});
  r.state.manifestVersion = r.state.htmlVersion = 'v8-b';
  await r.context.SchoolUpdater.check();
  assert(r.context.SchoolUpdater.isPending());
  r.context.document.hidden = true;
  ready = true;
  const requestsBefore = r.requests.length;
  await r.context.SchoolUpdater.check();
  assert.equal(r.requests.length, requestsBefore);
  r.state.manifestVersion = r.state.htmlVersion = 'v8-a';
  r.context.document.hidden = false;
  r.listeners.visibilitychange();
  await new Promise(setImmediate);
  assert.equal(r.context.SchoolUpdater.isPending(), false);
  assert.equal(r.replacements.length, 0);
});

test('aplaza la navegación si falla el traspaso, y evita retroceder ante una réplica antigua', async () => {
  const r = await boot({published:'Fri, 11 Dec 2026 20:10:00 GMT'});
  r.context.SchoolUpdater.configure({canReload:()=>true, save:()=>true});
  r.context.SchoolSala = {prepareUpdate:()=>false};
  r.state.published = r.state.htmlPublished = 'Fri, 11 Dec 2026 20:15:00 GMT';
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 0);
  assert.match(r.context.SchoolUpdater.status(), /sesión/);
  r.context.SchoolSala.prepareUpdate = () => true;
  r.state.published = r.state.htmlPublished = 'Fri, 11 Dec 2026 20:00:00 GMT';
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 0);
  r.state.published = r.state.htmlPublished = 'Fri, 11 Dec 2026 20:15:00 GMT';
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 1);
});

test('las réplicas de Pages con siete segundos de diferencia no repiten la recarga', async () => {
  const r = await boot({published:'Fri, 11 Dec 2026 21:40:28 GMT'});
  r.context.SchoolUpdater.configure({canReload:()=>true, save:()=>true});
  r.state.published = r.state.htmlPublished = 'Fri, 11 Dec 2026 21:40:35 GMT';
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 0);
  r.state.manifestVersion = r.state.htmlVersion = 'v8-b';
  r.state.published = 'Fri, 11 Dec 2026 21:41:28 GMT';
  r.state.htmlPublished = 'Fri, 11 Dec 2026 21:41:35 GMT';
  await r.context.SchoolUpdater.check();
  assert.equal(r.replacements.length, 1);
  const build = new URL(r.replacements[0]).searchParams.get('_build');
  const after = await boot({documentVersion:'v8-b', manifestVersion:'v8-b', published:r.state.htmlPublished, build});
  assert.equal(after.context.SchoolAssets.release, build);
  after.context.SchoolUpdater.configure({canReload:()=>true, save:()=>true});
  await after.context.SchoolUpdater.check();
  assert.equal(after.replacements.length, 0);
});

test('Pages comprueba solo cabeceras si nada cambió y descarga el manifiesto ante cambios o en la revisión manual',async()=>{
  const r=await boot({published:'Fri, 11 Dec 2026 20:00:00 GMT'});
  const {SchoolUpdater}=r.context;
  const methods=()=>r.requests.map(req=>req.options.method);
  await SchoolUpdater.check();
  assert.deepEqual(methods(),['GET','HEAD']);
  await SchoolUpdater.check(true);
  assert.equal(methods().at(-1),'GET');
  r.state.published=r.state.htmlPublished='Fri, 11 Dec 2026 20:03:00 GMT';
  r.state.manifestVersion=r.state.htmlVersion='v8-b';
  await SchoolUpdater.check();
  assert.deepEqual(methods().slice(-3),['HEAD','GET','GET']);
  assert(SchoolUpdater.isPending());
});
test('si un intermediario rechaza HEAD, la misma revisión continúa con GET',async()=>{
  const r=await boot({published:'Fri, 11 Dec 2026 20:00:00 GMT'});
  const original=r.context.fetch;
  let attempts=0;
  r.context.fetch=(url,opts)=>{
    if(opts.method==='HEAD'){attempts++;throw new Error('405');}
    return original(url,opts);
  };
  await r.context.SchoolUpdater.check();
  await r.context.SchoolUpdater.check();
  assert.equal(attempts,1);
  assert.equal(r.requests.length,3);
  assert(!r.replacements.length);
});
