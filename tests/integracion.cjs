'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const ROOT=path.resolve(__dirname,'..');
class Emitter{
 constructor(){this.listeners={};}
 addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
 removeEventListener(type,fn){this.listeners[type]=(this.listeners[type]||[]).filter(item=>item!==fn);}
 dispatchEvent(event){event.target??=this;event.preventDefault??=function(){this.defaultPrevented=true;};event.stopPropagation??=function(){this.propagationStopped=true;};event.stopImmediatePropagation??=function(){this.immediatePropagationStopped=true;};for(const fn of this.listeners[event.type]||[]){if(event.immediatePropagationStopped)break;fn(event);}return !event.defaultPrevented;}
}
function dom(){
 let document;
 const context2d=()=>new Proxy({measureText:text=>({width:String(text).length*7}),drawImage(image,...args){assert(image,'drawImage sin recurso');assert(args.every(Number.isFinite),'drawImage con coordenadas no válidas');},createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 class Element extends Emitter{
  constructor(tag='div',attrs={}){super();this.tagName=tag.toUpperCase();this.attrs={...attrs};this.children=[];this.parentElement=null;this.style={setProperty(name,value){this[name]=value;}};this.scrollTop=0;this.scrollLeft=0;this.width=720;this.height=420;this.clientWidth=1100;this.clientHeight=800;this._text='';this._value='';this.open='open'in attrs;this.disabled='disabled'in attrs;this.hidden='hidden'in attrs;this.inert=false;this.selectedIndex=0;this.dataset=new Proxy({}, {get:(_,k)=>this.attrs['data-'+k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())],set:(_,k,v)=>(this.attrs['data-'+k.replace(/[A-Z]/g,m=>'-'+m.toLowerCase())]=String(v),true)});
   this.classList={add:(...n)=>{this.className=[...new Set([...this.className.split(/\s+/),...n])].filter(Boolean).join(' ');},remove:(...n)=>{this.className=this.className.split(/\s+/).filter(x=>!n.includes(x)).join(' ');},contains:n=>this.className.split(/\s+/).includes(n),toggle:(n,force)=>{const on=force??!this.classList.contains(n);this.classList[on?'add':'remove'](n);return on;}};
  }
  get id(){return this.attrs.id||'';} set id(v){this.attrs.id=v;}
  get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
  get options(){return this.querySelectorAll('option');}
  get valueAsNumber(){return this.value===''?NaN:Number(this.value);}
  get value(){return this.tagName==='SELECT'?(this.options[this.selectedIndex]?.attrs.value??''):this._value;}
  set value(v){if(this.tagName==='SELECT'){const i=this.options.findIndex(o=>o.attrs.value===String(v));this.selectedIndex=i<0?0:i;}else this._value=String(v);}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join('');}set textContent(v){this._text=String(v);this.children=[];}
  set innerHTML(v){this.replaceChildren();parseMarkup(String(v),this);}
  get firstChild(){return this.children[0]||null;}
  get lastElementChild(){return this.children.at(-1)||null;}
  before(node){const list=this.parentElement.children;list.splice(list.indexOf(this),0,node);node.parentElement=this.parentElement;}
  get firstElementChild(){return this.children[0]||null;}
  get parentNode(){return this.parentElement;}
  get childElementCount(){return this.children.length;}
  appendChild(node){this.append(node);return node;}
  prepend(...nodes){for(const node of nodes.reverse()){node.remove?.();node.parentElement=this;this.children.unshift(node);}}
  closest(selector){for(let node=this;node;node=node.parentElement)if(node.matches(selector))return node;return null;}
  insertAdjacentHTML(position,html){if(position==='beforeend')parseMarkup(html,this);else throw new Error('Unsupported test DOM position: '+position);}
  append(...nodes){for(const n of nodes){if(typeof n==='string'){this._text+=n;continue;}n.parentElement=this;this.children.push(n);}}
  replaceChildren(...nodes){for(const c of this.children)c.parentElement=null;this.children=[];this._text='';this.append(...nodes);}
  after(node){const list=this.parentElement.children,index=list.indexOf(this);list.splice(index+1,0,node);node.parentElement=this.parentElement;}
  remove(){if(this.parentElement){this.parentElement.children=this.parentElement.children.filter(c=>c!==this);this.parentElement=null;}}
  contains(node){for(let n=node;n;n=n.parentElement)if(n===this)return true;return false;}
  setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}removeAttribute(k){delete this.attrs[k];}hasAttribute(k){return k in this.attrs;}
  matches(selector){return selector.split(',').some(selector=>{
   selector=selector.trim();if(!selector)return false;
   const nots=[...selector.matchAll(/:not\(([^)]+)\)/g)].map(m=>m[1]);if(nots.some(n=>this.matches(n)))return false;selector=selector.replace(/:not\([^)]+\)/g,'');
   if(selector.includes(':disabled')){if(!this.disabled)return false;selector=selector.replace(':disabled','');}
   const tag=/^[a-zA-Z][\w-]*/.exec(selector)?.[0];if(tag&&this.tagName!==tag.toUpperCase())return false;
   for(const match of selector.matchAll(/#([\w-]+)/g))if(this.id!==match[1])return false;
   for(const match of selector.matchAll(/\.([\w-]+)/g))if(!this.classList.contains(match[1]))return false;
   for(const match of selector.matchAll(/\[([\w-]+)(?:=["']?([^\]"']+)["']?)?\]/g)){const value=match[1]==='type'?this.type||this.attrs.type:this.attrs[match[1]];if(value===undefined||match[2]!==undefined&&value!==match[2])return false;}
   return true;
  });}
  querySelectorAll(selector){const found=[];const visit=n=>{for(const c of n.children){if(c.matches(selector))found.push(c);visit(c);}};visit(this);return found;}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  focus(){document.activeElement=this;this.dispatchEvent({type:'focus',target:this});for(let n=this;n;n=n.parentElement)n.dispatchEvent({type:'focusin',target:this});}
  click(){if(!this.disabled)this.dispatchEvent({type:'click',target:this});}
  showModal(){this.open=true;this.attrs.open='';}close(){if(!this.open)return;this.open=false;delete this.attrs.open;this.dispatchEvent({type:'close'});}
  getContext(){return this.ctx??=context2d();}scrollIntoView(){}setPointerCapture(){}getBoundingClientRect(){return {left:0,top:0,right:this.width,bottom:this.height,width:this.width,height:this.height};}
 }
 function parseMarkup(html,parent){
 const stack=[parent],voids=new Set(['meta','link','img','input','br','hr','source','wbr']);
 for(const token of html.match(/<!--[\s\S]*?-->|<[^>]+>|[^<]+/g)||[]){
  if(token.startsWith('<!--')||token.startsWith('<!'))continue;
  if(token.startsWith('</')){const tag=token.slice(2).split(/[ >]/)[0];while(stack.length>1){const e=stack.pop();if(e.tagName.toLowerCase()===tag)break;}continue;}
  if(token.startsWith('<')){const tag=/^<([\w-]+)/.exec(token)?.[1];if(!tag)continue;const attrs={};for(const m of token.slice(tag.length+1,-1).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))attrs[m[1]]=m[2]??m[3]??m[4]??'';const e=new Element(tag,attrs);if(attrs.type)e.type=attrs.type;stack.at(-1).append(e);if(!voids.has(tag)&&!token.endsWith('/>'))stack.push(e);}
  else stack.at(-1)._text+=token;
 }
 }
 const root=new Element('root');parseMarkup(fs.readFileSync(path.join(ROOT,'index.html'),'utf8'),root);
 document=new Emitter();Object.assign(document,{documentElement:root.querySelector('html'),head:root.querySelector('head'),body:root.querySelector('body'),hidden:false,activeElement:null,createElement:tag=>new Element(tag),getElementById:id=>root.querySelector('#'+id),querySelector:s=>root.querySelector(s),querySelectorAll:s=>root.querySelectorAll(s),hasFocus:()=>true});
 return {document,Element};
}
async function runtime(seed=[],options={}){
 const {document}=dom(),storage=new Map(seed),window=new Emitter(),tools=new Map();let pads=[];
 class Image {constructor(){this.complete=true;this.naturalWidth=1400;this.naturalHeight=1300;this.width=1400;this.height=1300;}set src(value){this._src=value;queueMicrotask(()=>this.onload?.());}get src(){return this._src;}}
 class Audio extends Emitter {constructor(){super();this.paused=true;this.currentTime=0;this.duration=156;this.readyState=4;}play(){if(this.rejectNextPlay){const error=this.rejectNextPlay;this.rejectNextPlay=null;this.paused=true;return Promise.reject(error);}this.paused=false;return Promise.resolve();}pause(){this.paused=true;}load(){}removeAttribute(){}}
 class Music{constructor(){this.ready=true;this.effects=[];window.__music=this;}setEnabled(v){this.enabled=v;}setPaused(v){this.paused=v;}setMusicPaused(v){this.musicOnlyPaused=v;}setScene(v){this.scene=v;}update(){}effect(kind){this.effects.push(kind);}stopVoices(){}destroy(){}activate(){return Promise.resolve(true);}}
 Object.assign(window,{document,console,Image,Audio,innerWidth:1100,innerHeight:800,devicePixelRatio:1,matchMedia:()=>({matches:false}),performance:{now:()=>1000},navigator:{getGamepads:()=>pads},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},requestAnimationFrame:()=>1,cancelAnimationFrame(){},getComputedStyle:n=>({display:n.hidden?'none':'block',visibility:'visible',gridTemplateColumns:'1fr 1fr 1fr 1fr 1fr'}),CustomEvent:class{constructor(type,options){this.type=type;this.detail=options?.detail;}},Event:class{constructor(type,options){this.type=type;Object.assign(this,options);}},KeyboardEvent:class{constructor(type,options){this.type=type;Object.assign(this,options);}},fetch:async()=>{throw new Error('offline test');},AbortController,URL,Blob,SchoolAudio:{Player:Music,AUDIO_PATHS:{}},SchoolAssets:{url:p=>p},SchoolUpdater:{configure(value){this.hooks=value;},check:async()=>false,status:()=>'',isPending:()=>false}});
 window.window=window;window.atob=atob;document.defaultView=window;
 if(options.voice){
  const spoken=window.spoken=[];
  window.SpeechSynthesisUtterance=class {constructor(text){this.text=text;}};
  window.speechSynthesis={cancel(){},speak(utterance){spoken.push(utterance);},
   getVoices:()=>[{lang:'en-US'},{lang:'es-ES'},{lang:'es-MX',localService:true}]};
 }
 document.modelContext={registerTool(item){tools.set(item.name,item);}};
 const ctx=vm.createContext(window);
 window.SchoolAssets.load=async file=>vm.runInContext(fs.readFileSync(path.join(ROOT,file),'utf8'),ctx,{filename:file});
 for(const file of ['direccion.js','engine.js','visita.js','weather.js','characters.js','adventure-save.js','school-settings.js','keyboard.js','controls-ui.js','character-ui.js','playground-engine.js','playground-ui.js','missions-engine.js','missions-ui.js','pacman-engine.js','pacman-ui.js','saltos-ui.js','theater-song.js','theater-engine.js','theater-ui.js','hide-seek-engine.js','hide-seek-ui.js',...(options.room ? ['sala-online.js'] : []),...(options.teams ? ['juego-puntos.js'] : []),'patio-detalles.js','honor.js','memoramas.js','memoramas-ui.js','partidas.js','pirinola-arte.js','tomatodo.js','ajedrez.js','mesas-red.js','mesas-aula.js','game.js','school-editor.js']){
  if(file==='mesas-aula.js'&&options.realAudio)vm.runInContext(fs.readFileSync(path.join(ROOT,'audio.js'),'utf8'),ctx,{filename:'audio.js'});
  let source=fs.readFileSync(path.join(ROOT,file),'utf8');if(file==='game.js')source=source.replace(/\}\)\(\);\s*$/,"window.__test={getState:()=>state,startTeamGame,endTeamGame,settingsVisibility,openMemory,getMusic:()=>music,startGame,finishWelcome,openMap,closeMap,openPlayground,openCharacters,interact,controllerInput,frame,saveProgress,loadStudentProfile,closeStudentProfile,openPacman,openTheater,closeTrompo,openMission};})();");
  if(file==='missions-ui.js')source=source.replace(/\}\)\(\);\s*$/,'window.__missionTest={getState:()=>state};})();');
  if(file==='playground-ui.js')source=source.replace(/\}\)\(\);\s*$/,'window.__playgroundTest={getState:()=>state};})();');
  vm.runInContext(source,ctx,{filename:file});
 }
 await new Promise(setImmediate);
 // The existing adventure tests begin after a successful ID check. Room tests use the full login module.
 if(!options.room)window.SchoolSala={authenticated:()=>true,isTeacher:()=>false};
 return {window,document,storage,tools,setPads(value){pads=value;}};
}
function talkToCriss(r,accept=true){
 const w=r.window,T=w.__test,criss=w.SchoolGame.TEACHERS.find(a=>a.id==='criss').positions.outside;
 Object.assign(T.getState().player,{x:criss.x,y:criss.y});T.interact();assert(r.document.getElementById('criss-dialog').open);assert.equal(w.SchoolUpdater.hooks.canReload(),false);
 if(accept)r.document.getElementById('criss-accept').click();
}
test('integración: selección de director, bienvenida, mapa, cinco retos y regreso',async()=>{
 const r=await runtime(),{window:w,document:d}=r,T=w.__test;
 assert.equal(d.getElementById('start-button').disabled,false);T.startGame();assert(w.CharacterSelect.isOpen());
 d.querySelector('[data-character-filter="staff"]').click();const director=d.querySelector('[data-character="guadalupe"]');director.focus();d.getElementById('character-confirm').click();assert.equal(T.getState().player.id,'guadalupe');assert.equal(T.getState().phase,'welcome');T.finishWelcome();assert.equal(T.getState().phase,'play');
 T.openMap();assert.equal(d.getElementById('challenge-list').children.length,6);T.closeMap();
 for(const id of Object.keys(w.SchoolPlayground.TASKS)){if(id==='criss')talkToCriss(r);else T.openPlayground(id);assert(w.PlaygroundGames.isOpen());assert.equal(w.PlaygroundGames.snapshot().id,id);w.PlaygroundGames.key({key:'Enter'});w.PlaygroundGames.tick(.02);T.frame(10000);assert.equal(w.SchoolUpdater.hooks.canReload(),false);w.PlaygroundGames.close();assert.equal(T.getState().phase,'play');}
 const saved=JSON.parse(r.storage.get(w.SchoolAdventureSave.KEY));assert.equal(saved.playerId,'guadalupe');assert.equal(saved.started,true);
 assert.equal(r.tools.get('read_school_adventure').execute({}).player.id,'guadalupe');
});
test('integración: teclas y cruceta de mando funcionan en el selector y los nuevos juegos',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;T.startGame();
 d.querySelector('[data-character="daniel"]').focus();assert(w.CharacterSelect.key({key:'ArrowRight'}));assert.notEqual(d.activeElement.dataset.character,'daniel');
 d.getElementById('character-confirm').click();T.finishWelcome();talkToCriss(r);w.PlaygroundGames.key({key:'ArrowLeft'});w.PlaygroundGames.tick(.05);
 assert.equal(w.PlaygroundGames.snapshot().phase,'playing');w.PlaygroundGames.suspend();assert.equal(w.PlaygroundGames.snapshot().phase,'paused');w.PlaygroundGames.close();
 const button=n=>({pressed:!!n,value:n?1:0});let keys=Array(17).fill(0);
 function pad(){r.setPads([{index:0,id:'Xbox One',mapping:'standard',connected:true,axes:[0,0],buttons:keys.map(button)}]);T.controllerInput(10000);}
 keys[9]=1;pad();assert(d.getElementById('map-dialog').open);keys[9]=0;pad();
 d.getElementById('map-character').focus();keys[0]=1;pad();assert(w.CharacterSelect.isOpen());keys[0]=0;pad();keys[1]=1;pad();assert.equal(w.CharacterSelect.isOpen(),false);
});
test('integración: editor mantiene sus ajustes y los minijuegos anteriores abren',async()=>{
 const {window:w,document:d}=await runtime(),T=w.__test;
 w.SchoolSala.isTeacher=()=>true;w.SchoolSala.verifyEditor=async()=>true;
 T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();
 await w.SchoolEditor.open();assert.equal(w.SchoolUpdater.hooks.canReload(),false);w.InsurgentesSchool.setLabel('edificio-01','6.º C');w.SchoolEditor.close();assert.equal(w.SchoolGame.MAP_LABELS[0].text,'6.º C');
 T.openPacman();assert(w.PacmanArcade.isOpen());w.PacmanArcade.close();assert.equal(T.getState().phase,'play');
 T.openTheater();assert(w.TheaterRehearsal.isOpen());w.TheaterRehearsal.close();assert.equal(T.getState().phase,'play');
 const oliver=T.getState().classmates.find(a=>a.id==='oliver');Object.assign(T.getState().player,{x:oliver.x,y:oliver.y});T.interact();assert(d.getElementById('trompo-dialog').open);T.closeTrompo();assert.equal(T.getState().phase,'play');
 T.frame(20000);
});
test('integración: continuar una pregunta guardada devuelve los controles al patio',async()=>{
 const first=await runtime(),T=first.window.__test,w=first.window;
 T.startGame();first.document.getElementById('character-confirm').click();T.finishWelcome();
 const s=T.getState();s.quiz={station:'fountain',index:1,correct:true,awarded:false,feedback:'Correcto'};T.saveProgress();
 const next=await runtime([...first.storage]),T2=next.window.__test,d=next.document;
 T2.startGame();assert(d.getElementById('quiz-dialog').open);d.getElementById('next-question').click();assert(T2.getState().completed.fountain);assert.equal(d.getElementById('touch-controls').inert,false);assert.equal(T2.getState().quiz,null);
});
test('integración: Criss exige hablar, permite posponer y desbloquea de forma persistente',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();
 T.openPlayground('criss');assert.equal(w.PlaygroundGames.isOpen(),false);assert.equal(d.getElementById('criss-dialog').open,false);assert.equal(T.getState().unlocks.cleanup,false);
 talkToCriss(r,false);assert.match(d.getElementById('criss-message').textContent,/90 segundos/);d.getElementById('criss-later').click();assert.equal(T.getState().unlocks.cleanup,false);assert.equal(T.getState().phase,'play');
 talkToCriss(r);assert(w.PlaygroundGames.isOpen());assert.equal(w.PlaygroundGames.snapshot().phase,'playing');assert.equal(d.getElementById('cleanup-time').textContent,'1:30');assert(T.getState().unlocks.cleanup);assert.equal(w.__music.scene,'cleanup');
 for(let i=0;i<20;i++)w.PlaygroundGames.tick(.05);assert.equal(d.getElementById('cleanup-time').textContent,'1:29');assert(w.__music.effects.includes('cleanup-tick'));
 w.PlaygroundGames.suspend();T.frame(30000);assert(w.__music.paused);const remaining=w.PlaygroundGames.snapshot().remaining;w.PlaygroundGames.tick(.05);assert.equal(w.PlaygroundGames.snapshot().remaining,remaining);
 w.PlaygroundGames.close();assert.equal(w.__music.scene,'outside');assert.equal(w.__music.musicOnlyPaused,false);
 const next=await runtime([...r.storage]);next.window.__test.startGame();assert(next.window.__test.getState().unlocks.cleanup);next.window.__test.openPlayground('criss');assert(next.window.PlaygroundGames.isOpen());
});
test('integración: el botón de sonido del reto respeta la preferencia global',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();talkToCriss(r);d.getElementById('playground-sound').click();assert.equal(r.storage.get('insurgentes-sound'),'no');assert.equal(d.getElementById('playground-sound').getAttribute('aria-pressed'),'false');d.getElementById('playground-sound').click();assert.equal(r.storage.get('insurgentes-sound'),'yes');
});
test('integración: teclado y mando pueden rechazar, aceptar y pausar la misión de Criss',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();talkToCriss(r,false);
 w.dispatchEvent({type:'keydown',key:'Escape',repeat:false});assert.equal(d.getElementById('criss-dialog').open,false);assert.equal(T.getState().unlocks.cleanup,false);
 talkToCriss(r,false);let buttons=Array(17).fill(0);const pad=()=>{r.setPads([{index:0,id:'Xbox One',mapping:'standard',connected:true,axes:[0,0],buttons:buttons.map(v=>({pressed:!!v,value:v}))}]);T.controllerInput(10000);};
 buttons[0]=1;pad();assert.equal(w.PlaygroundGames.snapshot().phase,'playing');assert(T.getState().unlocks.cleanup);buttons[0]=0;pad();buttons[9]=1;pad();T.frame(20000);assert.equal(w.PlaygroundGames.snapshot().phase,'paused');assert(w.__music.paused);buttons[9]=0;pad();buttons[1]=1;pad();assert.equal(T.getState().phase,'play');assert.equal(w.__music.scene,'outside');
});
test('integración con Player real: salir del teatro, Pac-Man y los retos restaura la música',async()=>{
 const r=await runtime([],{realAudio:true}),w=r.window,d=r.document,T=w.__test;T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();await new Promise(setImmediate);const music=T.getMusic();
 for(const kind of ['theater','pacman','football','rope']){
  if(kind==='theater'){T.openTheater();w.TheaterRehearsal.begin();assert(music.musicOnlyPaused);w.TheaterRehearsal.close();}
  else if(kind==='pacman'){T.openPacman();assert(music.musicOnlyPaused);w.PacmanArcade.close();}
  else{T.openPlayground(kind==='football'?'daniel':'dalila');w.PlaygroundGames.key({key:'Enter'});T.frame(2000);assert.equal(music.scene,kind);w.PlaygroundGames.close();}
  await new Promise(setImmediate);assert.equal(music.enabled,true);assert.equal(music.musicOnlyPaused,false);assert.equal(music.paused,false);assert.equal(music.music.paused,false);assert.equal(music.scene,'outside');assert.notEqual(r.storage.get('insurgentes-sound'),'no');
 }
 d.getElementById('sound-button').click();assert.equal(music.enabled,false);T.openTheater();w.TheaterRehearsal.close();await new Promise(setImmediate);assert.equal(music.enabled,false);assert.equal(r.storage.get('insurgentes-sound'),'no');
});
test('integración con Player real: fallo al reanudar el patio se corrige automáticamente',async()=>{
 const r=await runtime([],{realAudio:true}),w=r.window,d=r.document,T=w.__test;let now=1000;w.performance.now=()=>now;
 T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();await new Promise(setImmediate);T.openTheater();const music=T.getMusic();music.music.rejectNextPlay={name:'AbortError'};w.TheaterRehearsal.close();await new Promise(setImmediate);assert(music.blocked);assert(music.enabled);
 now=3000;T.frame(now);await new Promise(setImmediate);assert.equal(music.blocked,false);assert.equal(music.music.paused,false);assert.equal(music.enabled,true);
});
test('integración: los nueve depósitos usan START; recoger o equivocarse no lo dispara',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();await new Promise(setImmediate);talkToCriss(r);await new Promise(setImmediate);
 const game=w.__playgroundTest.getState(),effects=w.__music.effects,initial=effects.filter(e=>e==='start').length;
 for(const item of game.litter){
  Object.assign(game.player,{x:item.x,y:item.y});const count=effects.filter(e=>e==='start').length;w.PlaygroundGames.key({key:'Enter'});assert.equal(effects.filter(e=>e==='start').length,count);
  const bin=w.SchoolPlayground.BINS.find(b=>b.type===item.type),wrong=w.SchoolPlayground.BINS.find(b=>b.type!==item.type);
  Object.assign(game.player,{x:wrong.x,y:wrong.y+35});w.PlaygroundGames.key({key:'Enter'});assert.equal(effects.filter(e=>e==='start').length,count);assert(game.carrying);
  Object.assign(game.player,{x:bin.x,y:bin.y+35});w.PlaygroundGames.key({key:'Enter'});assert.equal(effects.filter(e=>e==='start').length,count+1);assert.equal(game.carrying,null);for(let i=0;i<14;i++)w.PlaygroundGames.tick(.05);
 }
 assert.equal(effects.filter(e=>e==='start').length,initial+9);assert.equal(game.won,true);assert.equal(T.getState().points,80);assert.equal(T.getState().challenges.criss.won,true);
});
function keydown(r,key,extra={}){const event={type:'keydown',key,repeat:false,...extra};r.window.dispatchEvent(event);return event;}
function keyup(r,key){r.window.dispatchEvent({type:'keyup',key});}
function tap(r,key){const event=keydown(r,key);keyup(r,key);return event;}
function beginAdventure(r){r.window.__test.startGame();r.document.getElementById('character-confirm').click();r.window.__test.finishWelcome();}
test('teclado: Enter es A inmediato; mantenerlo no confirma otro diálogo; espacio es B',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;
 tap(r,'Enter');assert(w.CharacterSelect.isOpen());tap(r,' ');assert.equal(w.CharacterSelect.isOpen(),false);assert.equal(T.getState().phase,'title');
 beginAdventure(r);const criss=w.SchoolGame.TEACHERS.find(t=>t.id==='criss').positions.outside;Object.assign(T.getState().player,{x:criss.x,y:criss.y});
 keydown(r,'Enter');assert(d.getElementById('criss-dialog').open);keydown(r,'Enter',{repeat:true});assert.equal(T.getState().unlocks.cleanup,false);keyup(r,'Enter');assert(d.getElementById('criss-dialog').open);
 tap(r,' ');assert.equal(d.getElementById('criss-dialog').open,false);assert.equal(T.getState().unlocks.cleanup,false);assert.equal(T.getState().phase,'play');
});
test('teclado: flechas mueven, espacio acelera y E pausa sin movimiento residual',async()=>{
 const r=await runtime(),T=r.window.__test,d=r.document;beginAdventure(r);const s=T.getState();T.frame(1000);
 keydown(r,'ArrowLeft');T.frame(1050);keyup(r,'ArrowLeft');const walked=1034-s.player.x;assert(walked>0);
 s.player.x=1034;keydown(r,' ');keydown(r,'ArrowLeft');T.frame(1100);keyup(r,' ');keyup(r,'ArrowLeft');assert(1034-s.player.x>walked*1.3);assert.equal(s.phase,'play');
 keydown(r,'ArrowLeft');tap(r,'E');assert(d.getElementById('map-dialog').open);const stopped=JSON.stringify({player:s.player,ball:s.ball,classmates:s.classmates});
 T.frame(1150);T.frame(1200);assert.equal(JSON.stringify({player:s.player,ball:s.ball,classmates:s.classmates}),stopped);
 keydown(r,'e',{repeat:true});assert(d.getElementById('map-dialog').open);tap(r,'e');assert.equal(d.getElementById('map-dialog').open,false);const x=s.player.x;T.frame(1250);assert.equal(s.player.x,x);
 tap(r,'e');tap(r,' ');assert.equal(d.getElementById('map-dialog').open,false);
});
test('teclado: espacio y E permiten escribir en la búsqueda y en el editor',async()=>{
 const r=await runtime(),w=r.window,d=r.document;w.__test.startGame();d.getElementById('character-search').focus();
 w.SchoolSala.isTeacher=()=>true;w.SchoolSala.verifyEditor=async()=>true;
 assert.equal(tap(r,' ').defaultPrevented,undefined);assert(w.CharacterSelect.isOpen());assert.equal(tap(r,'e').defaultPrevented,undefined);assert(w.CharacterSelect.isOpen());
 d.getElementById('character-confirm').focus();tap(r,' ');assert.equal(w.CharacterSelect.isOpen(),false);
 await w.SchoolEditor.open();const field=d.getElementById('school-label-rows').querySelector('input');field.focus();
 assert.equal(tap(r,' ').defaultPrevented,undefined);assert.equal(tap(r,'E').defaultPrevented,undefined);assert(d.getElementById('school-editor').open);
 d.getElementById('school-editor-close').focus();tap(r,' ');assert.equal(d.getElementById('school-editor').open,false);
});
test('teclado: los cinco retos usan Enter/A, E/START y espacio/B sin disparar acciones cruzadas',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);
 for(const id of Object.keys(w.SchoolPlayground.TASKS)){
  if(id==='criss')talkToCriss(r);else{T.openPlayground(id);tap(r,'Enter');}
  assert.equal(w.PlaygroundGames.snapshot().phase,'playing',id);tap(r,'E');assert.equal(w.PlaygroundGames.snapshot().phase,'paused',id);
  const paused=JSON.stringify(w.PlaygroundGames.snapshot());w.PlaygroundGames.tick(.05);assert.equal(JSON.stringify(w.PlaygroundGames.snapshot()),paused,id);
  keydown(r,'e',{repeat:true});assert.equal(w.PlaygroundGames.snapshot().phase,'paused',id);tap(r,'e');assert.equal(w.PlaygroundGames.snapshot().phase,'playing',id);
  tap(r,' ');assert.equal(w.PlaygroundGames.isOpen(),false,id);assert.equal(T.getState().phase,'play');assert.equal(w.__music.scene,'outside');
 }
});
test('teclado: E pausa Pac-Man y teatro; espacio sale y recupera la música',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);
 T.openPacman();tap(r,'Enter');assert.notEqual(w.PacmanArcade.snapshot().phase,'intro');tap(r,'E');assert.equal(w.PacmanArcade.snapshot().phase,'paused');tap(r,'e');assert.notEqual(w.PacmanArcade.snapshot().phase,'paused');tap(r,' ');assert.equal(w.PacmanArcade.isOpen(),false);
 T.openTheater();tap(r,'Enter');assert.equal(w.TheaterRehearsal.snapshot().phase,'playing');tap(r,'E');assert.equal(w.TheaterRehearsal.snapshot().phase,'paused');tap(r,'e');assert.equal(w.TheaterRehearsal.snapshot().phase,'playing');tap(r,' ');assert.equal(w.TheaterRehearsal.isOpen(),false);assert.equal(w.__music.scene,'outside');assert.equal(w.__music.musicOnlyPaused,false);
});
test('teclado y Xbox: E y START detienen el trompo; Enter continúa y espacio vuelve',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);const s=T.getState(),oliver=s.classmates.find(t=>t.id==='oliver');Object.assign(s.player,{x:oliver.x,y:oliver.y});tap(r,'Enter');assert(d.getElementById('trompo-dialog').open);
 tap(r,'e');const before=JSON.stringify(s.trompo);T.frame(1000);T.frame(1050);assert.equal(JSON.stringify(s.trompo),before);assert.match(d.getElementById('trompo-message').textContent,/Pausa/);
 tap(r,'Enter');T.frame(1100);assert.notEqual(JSON.stringify(s.trompo),before);
 d.getElementById('trompo-action').focus();tap(r,'Enter');assert.equal(s.trompo.stage,'spin');tap(r,'E');const spin=JSON.stringify(s.trompo);T.frame(1150);assert.equal(JSON.stringify(s.trompo),spin);tap(r,'Enter');assert.equal(s.trompo.stage,'spin');T.frame(1200);assert.notEqual(JSON.stringify(s.trompo),spin);
 const buttons=Array(17).fill(0),pad=()=>{r.setPads([{index:0,id:'Xbox One',mapping:'standard',connected:true,axes:[0,0],buttons:buttons.map(v=>({pressed:!!v,value:v}))}]);T.controllerInput(10000);};buttons[9]=1;pad();assert.match(d.getElementById('trompo-message').textContent,/Pausa/);buttons[9]=0;pad();buttons[9]=1;pad();assert.doesNotMatch(d.getElementById('trompo-message').textContent,/Pausa/);
 tap(r,' ');assert.equal(d.getElementById('trompo-dialog').open,false);assert.equal(s.phase,'play');assert.equal(w.__music.paused,false);
});
test('editor: usar los salones nuevos conserva las asignaciones y las estrellas',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);T.getState().points=160;T.getState().completed.fountain=true;
 w.SchoolSala.isTeacher=()=>true;w.SchoolSala.verifyEditor=async()=>true;
 w.InsurgentesSchool.setLabel('edificio-01','Biblioteca');w.InsurgentesSchool.setTeacher('raul','Inglés');await w.SchoolEditor.open();d.getElementById('school-apply-layout').click();
 assert.equal(w.SchoolGame.MAP_LABELS[0].text,'4.º A');assert.equal(w.SchoolGame.TEACHERS.find(t=>t.id==='raul').group,'Inglés');assert.equal(T.getState().points,160);assert(T.getState().completed.fountain);
});
test('selector: el velador no aparece en Todos, Personal ni en la búsqueda',async()=>{
 const r=await runtime(),w=r.window,d=r.document;w.__test.startGame();
 assert.equal(d.getElementById('character-count').textContent,'27 de 45');d.querySelector('[data-character-filter="all"]').click();assert.equal(d.getElementById('character-count').textContent,'45 de 45');assert.equal(d.querySelector('[data-character="maria_alejandra"]'),null);
 d.querySelector('[data-character-filter="staff"]').click();assert.equal(d.getElementById('character-count').textContent,'18 de 45');assert.equal(d.querySelector('[data-character="maria_alejandra"]'),null);
 const search=d.getElementById('character-search');search.value='María Alejandra';search.dispatchEvent({type:'input'});assert.equal(d.getElementById('character-grid').children.length,0);assert(d.getElementById('character-empty').hidden===false);
});
test('selector: una partida anterior del velador abre una selección válida y conserva el avance',async()=>{
 const initial=await runtime(),w=initial.window;beginAdventure(initial);w.SchoolCharacters.select(w.SchoolGame,w.__test.getState(),'maria_alejandra');w.__test.getState().points=240;w.__test.saveProgress();
 const r=await runtime([...initial.storage]),T=r.window.__test;T.startGame();assert.equal(T.getState().player.id,'maria_alejandra');T.openCharacters();
 assert.equal(r.document.querySelector('[data-character="maria_alejandra"]'),null);assert.doesNotMatch(r.document.getElementById('character-confirm').textContent,/María Alejandra/);r.document.getElementById('character-confirm').click();assert.notEqual(T.getState().player.id,'maria_alejandra');assert.equal(T.getState().points,240);
});
test('Criss enseña orgánica e inorgánica, mantiene nueve aciertos y conserva el logro al recargar',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);talkToCriss(r,false);
 assert.match(d.getElementById('criss-message').textContent,/cáscaras.*orgánicas/);assert.match(d.getElementById('criss-message').textContent,/botellas.*inorgánicas/);d.getElementById('criss-accept').click();
 const s=w.__playgroundTest.getState();for(const item of s.litter){Object.assign(s.player,{x:item.x,y:item.y});tap(r,'Enter');assert(s.message.includes(w.SchoolPlayground.WASTE[item.type].lesson));const bin=w.SchoolPlayground.BINS.find(b=>b.type===item.type);Object.assign(s.player,{x:bin.x,y:bin.y+33});tap(r,'Enter');for(let i=0;i<14;i++)w.PlaygroundGames.tick(.05);}
 assert.equal(s.collected,9);assert(s.won);assert.equal(T.getState().points,80);tap(r,' ');const next=await runtime([...r.storage]);next.window.__test.startGame();assert.equal(next.window.__test.getState().challenges.criss.won,true);assert.equal(next.window.__test.getState().points,80);assert(next.window.__test.getState().unlocks.cleanup);
});
function visitTeacher(r,id){const w=r.window,s=w.__test.getState(),spec=w.SchoolGame.TEACHER_MISSIONS[id];s.scene=spec.scene||'outside';s.phase='play';const teacher=w.SchoolGame.TEACHERS.find(t=>t.id===id).positions[s.scene];Object.assign(s.player,{x:teacher.x,y:teacher.y});tap(r,'Enter');}
function fillDrawing(r){const w=r.window,s=w.__missionTest.getState();for(const region of s.regions){w.SchoolMissions.color(s,region.key-1);w.SchoolMissions.setCursor(s,...region.label);tap(r,'Enter');}}
function solveMissionQuiz(r){const w=r.window;while(w.__missionTest.getState().phase==='playing'){const s=w.__missionTest.getState(),answer=s.cards[s.index].answer;r.document.getElementById('missions-answers').children[answer].click();tap(r,'Enter');}}
test('misiones: los siete maestros ofrecen su comisión y se conserva el regreso a la escuela',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);
 for(const [hostId,spec] of Object.entries(w.SchoolGame.TEACHER_MISSIONS)){
  visitTeacher(r,hostId);assert.equal(w.SchoolUpdater.hooks.canReload(),false,hostId);
  if(w.SchoolPlayground.TASKS[spec.id]){assert(w.PlaygroundGames.isOpen());assert.equal(w.PlaygroundGames.snapshot().id,spec.id);assert.match(d.getElementById('playground-message').textContent,/recreo/);w.PlaygroundGames.close();}
  else{assert(w.MissionActivities.isOpen(),hostId);assert.equal(w.MissionActivities.snapshot().id,spec.id);assert.equal(w.MissionActivities.snapshot().hostId,hostId);w.MissionActivities.close();}
  assert.equal(T.getState().phase,'play');
 }
 T.openMap();assert.equal(d.getElementById('challenge-list').children.length,6);assert.equal(d.getElementById('teacher-mission-list').children.length,8);
});
test('dibujo: solo se abre en el salón, mueve la cubeta y pausa el contador con E',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);assert.equal(T.openMission('dibujo'),false);assert.equal(w.MissionActivities.isOpen(),false);
 visitTeacher(r,'angel');tap(r,'Enter');assert.equal(w.MissionActivities.snapshot().phase,'playing');assert.equal(d.getElementById('missions-time').textContent,'3:30');
 const x=w.MissionActivities.snapshot().cursor.x;keydown(r,'ArrowRight');T.frame(1000);T.frame(1050);keyup(r,'ArrowRight');assert(w.MissionActivities.snapshot().cursor.x>x);
 for(let i=1;i<=22;i++)T.frame(1050+i*50);assert.equal(d.getElementById('missions-time').textContent,'3:29');assert.equal(w.__music.scene,'cleanup');assert(w.__music.effects.includes('cleanup-tick'));
 tap(r,'E');const remaining=w.MissionActivities.snapshot().remaining;T.frame(3000);assert.equal(w.MissionActivities.snapshot().remaining,remaining);assert.equal(w.__music.paused,true);tap(r,'e');T.frame(3050);assert(w.MissionActivities.snapshot().remaining<remaining);
 tap(r,' ');assert.equal(w.MissionActivities.isOpen(),false);assert.equal(T.getState().scene,'classroom');assert.equal(w.__music.scene,'classroom');
});
test('dibujo: Xbox mueve la cubeta, LB/RB eligen color, A rellena y B vuelve',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);visitTeacher(r,'angel');tap(r,'Enter');const buttons=Array(17).fill(0);let axes=[0,0];
 const pad=()=>{r.setPads([{index:0,id:'Xbox One',mapping:'standard',connected:true,axes,buttons:buttons.map(v=>({pressed:!!v,value:v}))}]);T.controllerInput(10000);};
 const initial=w.MissionActivities.snapshot().cursor.x;axes=[1,0];pad();T.frame(1000);T.frame(1050);assert(w.MissionActivities.snapshot().cursor.x>initial);axes=[0,0];pad();
 buttons[5]=1;pad();assert.equal(w.MissionActivities.snapshot().selectedColor,2);buttons[5]=0;pad();buttons[4]=1;pad();assert.equal(w.MissionActivities.snapshot().selectedColor,1);buttons[4]=0;pad();
 const s=w.__missionTest.getState();w.SchoolMissions.setCursor(s,360,121);buttons[0]=1;pad();assert.equal(w.MissionActivities.snapshot().score,1);buttons[0]=0;pad();buttons[9]=1;pad();assert.equal(w.MissionActivities.snapshot().phase,'paused');buttons[9]=0;pad();buttons[1]=1;pad();assert.equal(w.MissionActivities.isOpen(),false);assert.equal(T.getState().phase,'play');
});
test('dibujo: tocar la paleta y una figura usa la cubeta; perder foco pausa el tiempo',async()=>{
 const r=await runtime(),w=r.window,d=r.document;beginAdventure(r);visitTeacher(r,'angel');tap(r,'Enter');d.getElementById('missions-palette').children[1].click();assert.equal(w.MissionActivities.snapshot().selectedColor,2);
 d.getElementById('missions-canvas').dispatchEvent({type:'pointerdown',clientX:360,clientY:185});assert.equal(w.MissionActivities.snapshot().score,1);
 const before=w.MissionActivities.snapshot().remaining;w.dispatchEvent({type:'blur'});assert.equal(w.MissionActivities.snapshot().phase,'paused');w.MissionActivities.tick(.05);assert.equal(w.MissionActivities.snapshot().remaining,before);tap(r,'e');assert.equal(w.MissionActivities.snapshot().phase,'playing');
});
test('dibujo: completar guarda el logro, da 80 puntos una vez y conserva las estrellas',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);T.getState().completed.fountain=true;visitTeacher(r,'angel');tap(r,'Enter');fillDrawing(r);
 assert.equal(w.MissionActivities.snapshot().won,true);assert.equal(T.getState().points,80);assert(T.getState().completed.fountain);assert.equal(w.SchoolUpdater.hooks.canReload(),false);tap(r,' ');assert.equal(w.SchoolUpdater.hooks.canReload(),true);
 const next=await runtime([...r.storage]);next.window.__test.startGame();assert(next.window.__test.getState().challenges.dibujo.won);assert.equal(next.window.__test.getState().points,80);
 visitTeacher(next,'angel');tap(next,'Enter');fillDrawing(next);assert.equal(next.window.__test.getState().points,80);assert.equal(next.window.__test.getState().challenges.dibujo.wins,2);
});
test('misiones de preguntas: inglés, uniforme y puntualidad permiten corregir y guardan sus logros',async()=>{
 const r=await runtime(),w=r.window,d=r.document,T=w.__test;beginAdventure(r);
 for(const id of ['ingles','uniforme','puntualidad']){
  T.openMission(id,id==='puntualidad'?'norma':undefined);tap(r,'Enter');assert.equal(w.MissionActivities.snapshot().phase,'playing');const state=w.__missionTest.getState(),card=state.cards[0];
  d.getElementById('missions-answers').children[(card.answer+1)%card.options.length].click();assert.equal(state.score,0);assert.equal(state.index,0);assert.match(d.getElementById('missions-message').textContent,/Inténtalo/);
  solveMissionQuiz(r);assert(w.MissionActivities.snapshot().won);tap(r,' ');assert(T.getState().challenges[id].won,id);
 }
 assert.equal(T.getState().points,240);const next=await runtime([...r.storage]);next.window.__test.startGame();for(const id of ['ingles','uniforme','puntualidad'])assert(next.window.__test.getState().challenges[id].won,id);
});
test('limpieza de salón: Cesia y Diana enseñan el hábito después del recreo y conservan los premios',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);
 for(const id of ['cesia','diana']){
  visitTeacher(r,id);tap(r,'Enter');const game=w.__playgroundTest.getState();assert.equal(game.remaining,90);assert.equal(T.getState().unlocks.cleanup,false);
  for(const item of game.litter){Object.assign(game.player,{x:item.x,y:item.y});tap(r,'Enter');const bin=w.SchoolPlayground.BINS.find(b=>b.type===item.type);Object.assign(game.player,{x:bin.x,y:bin.y+33});tap(r,'Enter');for(let i=0;i<14;i++)w.PlaygroundGames.tick(.05);}
  assert(game.won);assert.match(game.message,/Salón limpio después de comer/);tap(r,' ');assert(T.getState().challenges[id].won);
 }
 assert.equal(T.getState().points,160);const next=await runtime([...r.storage]);next.window.__test.startGame();assert(next.window.__test.getState().challenges.cesia.won);assert(next.window.__test.getState().challenges.diana.won);assert.equal(next.window.__test.getState().points,160);
});
test('dibujo con audio real: usa la canción de Criss, pausa y recupera la música del salón',async()=>{
 const r=await runtime([],{realAudio:true}),w=r.window,T=w.__test;beginAdventure(r);visitTeacher(r,'angel');tap(r,'Enter');T.frame(1000);await new Promise(setImmediate);const music=T.getMusic();
 assert.equal(music.scene,'cleanup');assert.equal(music.music.src,'assets/audio/limpieza-criss.mp3');assert.equal(music.music.paused,false);tap(r,'e');T.frame(1050);assert(music.music.paused);tap(r,'e');T.frame(1100);await new Promise(setImmediate);assert.equal(music.music.paused,false);
 tap(r,' ');await new Promise(setImmediate);assert.equal(music.scene,'classroom');assert.equal(music.music.paused,false);assert.equal(music.enabled,true);assert.notEqual(r.storage.get('insurgentes-sound'),'no');
});

function visitRomina(r){
 const T=r.window.__test,actor=T.getState().classmates.find(a=>a.id==='romina');
 Object.assign(T.getState().player,{x:actor.x,y:actor.y});T.interact();
 assert.equal(r.window.RominaHideSeek.snapshot()?.phase,'ready');
}
function beginHiding(r){
 r.document.getElementById('hide-seek-dialog').querySelector('.primary-button').click();
 for(let i=0;i<101;i++)r.window.RominaHideSeek.tick(.05,{});
 assert.equal(r.window.RominaHideSeek.snapshot().phase,'playing');
}
function findAllHiding(r){
 for(const spot of r.window.SchoolHideSeek.SPOTS){
  if(r.window.RominaHideSeek.snapshot().phase!=='playing')break;
  Object.assign(r.window.__test.getState().player,{x:spot.x,y:spot.y});tap(r,'Enter');
 }
 assert.equal(r.window.RominaHideSeek.snapshot().won,true);
}
test('Romina: hablar, posponer, buscar, pausar y conservar un único premio al recargar',async()=>{
 const r=await runtime(),w=r.window,T=w.__test,d=r.document;beginAdventure(r);
 T.openMap();d.getElementById('challenge-list').children[5].click();assert.equal(w.RominaHideSeek.isOpen(),false);
 visitRomina(r);assert.equal(w.SchoolUpdater.hooks.canReload(),false);tap(r,' ');assert.equal(w.RominaHideSeek.isOpen(),false);assert.equal(T.getState().phase,'play');
 visitRomina(r);beginHiding(r);const initial=T.getState().player.x;keydown(r,'ArrowRight');T.frame(1000);T.frame(1050);keyup(r,'ArrowRight');assert(T.getState().player.x>initial);
 tap(r,'e');const remaining=w.RominaHideSeek.snapshot().remaining;T.frame(1100);assert.equal(w.RominaHideSeek.snapshot().remaining,remaining);assert.equal(w.RominaHideSeek.snapshot().phase,'paused');tap(r,'e');
 findAllHiding(r);assert.equal(T.getState().points,80);assert.equal(T.getState().challenges.romina.wins,1);tap(r,' ');assert.equal(T.getState().phase,'play');assert.equal(w.SchoolUpdater.hooks.canReload(),true);
 const next=await runtime([...r.storage]);next.window.__test.startGame();assert.equal(next.window.__test.getState().points,80);assert(next.window.__test.getState().challenges.romina.won);
 visitRomina(next);beginHiding(next);findAllHiding(next);assert.equal(next.window.__test.getState().points,80);assert.equal(next.window.__test.getState().challenges.romina.wins,2);
});
test('Romina con audio real: comparte la canción del dibujo, pausa y vuelve al patio',async()=>{
 const r=await runtime([],{realAudio:true}),w=r.window,T=w.__test;beginAdventure(r);visitRomina(r);beginHiding(r);T.frame(1000);await new Promise(setImmediate);
 const music=T.getMusic();assert.equal(music.scene,'cleanup');assert.equal(music.music.src,'assets/audio/limpieza-criss.mp3');assert.equal(music.music.paused,false);
 w.dispatchEvent({type:'blur'});assert.equal(w.RominaHideSeek.snapshot().phase,'paused');assert(music.music.paused);tap(r,'e');T.frame(1050);await new Promise(setImmediate);assert.equal(music.music.paused,false);
 w.RominaHideSeek.close();await new Promise(setImmediate);assert.equal(T.getState().phase,'play');assert.equal(music.scene,'outside');assert.equal(music.music.paused,false);
});
test('controles: preset J/K/P funciona en patio y dibujo y no altera los campos de texto',async()=>{
 const r=await runtime(),w=r.window,T=w.__test,d=r.document;beginAdventure(r);w.SchoolControls.open();
 d.querySelector('[data-control-preset="compact"]').click();d.getElementById('controls-done').click();
 tap(r,'p');assert(d.getElementById('map-dialog').open);tap(r,'k');assert.equal(d.getElementById('map-dialog').open,false);
 visitTeacher(r,'angel');tap(r,'j');assert.equal(w.MissionActivities.snapshot().phase,'playing');tap(r,'p');assert.equal(w.MissionActivities.snapshot().phase,'paused');tap(r,'k');assert.equal(w.MissionActivities.isOpen(),false);
 T.openCharacters(false);d.getElementById('character-search').focus();const event=keydown(r,'p');assert.equal(event.defaultPrevented,undefined);assert(w.CharacterSelect.isOpen());assert.equal(d.getElementById('map-dialog').open,false);
});

test('ajustes: clima y controles detienen el movimiento y evitan recargar hasta cerrarse',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);Object.assign(T.getState().player,{x:600,y:800});
 for(const panel of [w.SchoolWeather,w.SchoolControls]){
  keydown(r,'ArrowRight');T.frame(1000);panel.open();const before={x:T.getState().player.x,y:T.getState().player.y};
  assert.equal(w.SchoolUpdater.hooks.canReload(),false);keydown(r,'ArrowRight');T.frame(1050);T.frame(1100);keyup(r,'ArrowRight');
  assert.deepEqual({x:T.getState().player.x,y:T.getState().player.y},before);assert.equal(w.__music.paused,true);
  panel.close();assert.equal(w.SchoolUpdater.hooks.canReload(),true);assert.equal(r.document.getElementById('touch-controls').inert,false);
 }
});
test('uniformes: las tarjetas de Angélica muestran el día evaluado aunque haga frío',async()=>{
 const r=await runtime(),w=r.window,T=w.__test;beginAdventure(r);w.SchoolWeather.setSettings({uniform:'winter'});
 assert(w.SchoolWeather.isWinter());const actor={kind:'student',style:'girl'};
 assert.equal(w.SchoolCharacters.frame(w.SchoolGame,actor,2).winter,true);
 assert.equal(w.SchoolCharacters.frame(w.SchoolGame,actor,2,'down',{ignoreWeather:true}).winter,false);
 const calls=[],draw=w.SchoolCharacters.draw;w.SchoolCharacters.draw=(...args)=>{calls.push(args);return draw(...args);};
 T.openMission('uniforme','angelica');tap(r,'Enter');
 const cards=calls.filter(args=>args[3].kind==='student'&&!args[3].id);assert(cards.length>=2);
 assert(cards.every(args=>args[9]?.ignoreWeather===true));
});
test('marcador de juego: acceso por ID, cero real, acumulados y desconexión',async()=>{
 const {window:w,document:d}=await runtime(),T=w.__test;
 T.startGame();d.getElementById('character-confirm').click();T.finishWelcome();
 const s=T.getState(),G=w.SchoolGame;
 Object.assign(s.player,{x:G.SCOREBOARD.x,y:G.SCOREBOARD.y+8});
 let totals={'3A':null,'6B':null},identity='';
 w.SchoolSala={totals:()=>totals,identity:()=>identity};
 T.interact();assert.match(d.getElementById('toast').textContent,/Ángel: Entra con ID.*Emilio: Entra con ID/);
 identity='Participante';totals={'3A':0,'6B':0};
 T.interact();assert.match(d.getElementById('toast').textContent,/Puntos ganados en el juego.*Ángel: 0.*Emilio: 0/);
 Object.assign(s.player,G.EMILIO_DOOR);T.interact();T.frame(11000);assert.equal(s.scene,'classroom6b');
 assert.match(d.getElementById('location-tag').textContent,/6.º B/);
 totals={'3A':135,'6B':58};T.openMap();
 assert.match(d.getElementById('map-group-scores').textContent,/Ángel: 135.*Emilio: 58/);
 assert.equal(parseFloat(d.getElementById('map-player').style.left),G.EMILIO_DOOR.x/G.WORLD.outside.width*100);
 w.navigator.onLine=false;w.dispatchEvent({type:'offline'});
 assert.match(d.getElementById('map-group-scores').textContent,/Ángel: Sin conexión.*Emilio: Sin conexión/);
 w.navigator.onLine=true;totals={'3A':0,'6B':null};w.dispatchEvent({type:'sala-totals'});
 assert.match(d.getElementById('map-group-scores').textContent,/Ángel: 0.*Emilio: Sin conexión/);
});


test('sala: un alumno remoto se dibuja con el contexto del juego y solo en su ubicación',async()=>{
 const {window:w,document:d}=await runtime([],{room:true}),T=w.__test;
 Object.assign(w.SchoolGame.uniformDays('6B')[1],{uniform:'Educación Física',column:6,description:'Prueba del lunes de sexto.'});
 w.INSURGENTES_SALA_URL='/sala-fixture';
 let sync;
 w.setTimeout=(fn,delay)=>{if(fn.name==='sync'&&delay===0)sync=fn;return 1;};
 const self={playerId:'self',group:'6B',displayName:'Camila',room:'outside',avatar:'girl'};
 const peer={playerId:'peer',group:'3A',displayName:'Marcos',room:'outside',x:900,y:748,dir:'up',avatar:'girl'};
 w.fetch=async(url,options)=>{
   const body=JSON.parse(options.body);
   const data=body.action==='join'
     ? {...self,profileKey:'a'.repeat(64),token:'fixture',online:[self],type:'game',personalPoints:0}
     : {players:[peer],online:[self,peer],type:'game',personalPoints:0};
   return {ok:true,json:async()=>data};
 };
 T.startGame();
 assert.equal(T.getState().phase,'title');assert(d.getElementById('sala-dialog').open);assert(!w.CharacterSelect.isOpen());
 const form=d.querySelector('[data-sala="form"]');form.reportValidity=()=>true;
 const fields=Array.from(form.querySelectorAll('input'),input=>[input.dataset.sala,input.getAttribute('type')]);
 assert.deepEqual(fields,[['id','password'],['remember','checkbox']]);
 assert(!form.querySelector('[data-sala="remember"]').hasAttribute('checked'));
 assert.equal(form.querySelector('select'),null);
 d.querySelector('[data-sala="id"]').value='fixture';
 form.dispatchEvent({type:'submit'});
 await new Promise(setImmediate);await sync();
 assert(!w.CharacterSelect.isOpen());
 assert.equal(T.getState().phase,'welcome');
 assert.equal(T.getState().player.name,'Camila');
 assert.equal(T.getState().player.style,'girl');
 assert.equal(T.getState().player.groupCode,'6B');
 assert(!w.SchoolGame.STUDENTS.some(actor=>actor.id===T.getState().player.id));
 T.finishWelcome();
 w.SchoolGame.setSchoolDay(T.getState(),1);
 w.SchoolWeather.setSettings({uniform:'daily'});
 assert.equal(d.getElementById('player-name').textContent,'Camila · 6.º B');
 assert.equal(d.getElementById('uniform-title').textContent,'Uniforme de 6.º B');
 assert.match(d.getElementById('uniform-daily-details').textContent,/Prueba del lunes de sexto/);
 assert.match(d.getElementById('sala-sidebar').textContent,/Marcos · 3.º A/);
 const tags=[];
 d.getElementById('world').getContext('2d').fillText=text=>tags.push(text);
 const calls=[],draw=w.SchoolCharacters.draw;
 w.SchoolCharacters.draw=(...args)=>{if(args[3].x===900&&args[3].y===748)calls.push(args);return draw(...args);};
 T.frame(10950);assert.equal(calls.length,0,'un compañero fuera de la cámara no consume dibujo');
 assert(d.getElementById('sala-sidebar').textContent.includes('Marcos'));
 Object.assign(T.getState().player,{x:904,y:787});
 w.dispatchEvent({type:'resize'});tags.length=0;
 T.frame(11000);assert.equal(calls.length,1);
 assert(tags.includes('Tú · Camila · 6.º B ●'));
 assert(tags.includes('Marcos · 3.º A ◆'));
 assert.equal(calls[0][0],d.getElementById('world').getContext('2d'));assert.equal(calls[0][3].style,'girl');
 assert.equal(calls[0][3].groupCode,'3A');
 assert.equal(w.SchoolCharacters.frame(w.SchoolGame,calls[0][3],1).column,1);
 assert.equal(w.SchoolCharacters.frame(w.SchoolGame,T.getState().player,1).column,7);
 assert.match(d.getElementById('uniform-summary').textContent,/Prueba del lunes de sexto/);
 T.openMission('uniforme','angelica');
 assert.match(w.__missionTest.getState().cards[0].explanation,/Prueba del lunes de sexto/);
 w.MissionActivities.close();
 assert.equal(d.getElementById('sala-hud-button').textContent,'Sala · 2');
 T.getState().scene='classroom';T.frame(11040);assert.equal(calls.length,1);
 T.openPacman();assert.equal(d.getElementById('pacman-player').textContent,'Camila · 6.º B');w.PacmanArcade.close();
 T.openTheater();assert.equal(d.getElementById('theater-player').textContent,'Camila · 6.º B');w.TheaterRehearsal.close();
 d.getElementById('restart-button').click();
 assert.equal(T.getState().player.name,'Camila');
 assert.equal(T.getState().player.style,'girl');
 assert(!w.CharacterSelect.isOpen());
});

test('sala: el ID asigna personaje aunque el guardado anterior, la copia o el mapa pidan otro',async()=>{
 const G=require('../engine.js'),Save=require('../adventure-save.js');
 const old=G.createState(),profileKey='a'.repeat(64),key='insurgentes-profile:'+profileKey+':'+Save.KEY;
 old.started=true;old.points=40;old.completed.field=true;
 Object.assign(old.player,{id:G.TEACHERS[0].id,x:900,y:810,facing:'left'});
 const seed=JSON.stringify(Save.capture(old));
 const r=await runtime([[key,seed]],{room:true}),w=r.window,T=w.__test,d=r.document;
 const assigned=G.STUDENTS.find(actor=>actor.style==='girl');
 w.INSURGENTES_SALA_URL='/sala-de-prueba';
 w.fetch=async(_url,req)=>{
   const body=JSON.parse(req.body);
   assert.deepEqual(body,{action:'join',studentId:'fixture'});
   return {ok:true,json:async()=>({playerId:'yo',token:'fixture',group:'3A',profileKey,
     displayName:'Nube',characterId:assigned.id,avatar:assigned.style,type:'game',personalPoints:40})};
 };
 T.startGame();
 const form=d.querySelector('[data-sala="form"]');form.reportValidity=()=>true;
 d.querySelector('[data-sala="id"]').value='fixture';form.dispatchEvent({type:'submit'});
 await new Promise(setImmediate);
 function check(points){
   const s=T.getState();
   assert.equal(s.phase,'play');assert.equal(s.player.kind,'student');
   assert.equal(s.player.id,assigned.id);assert.equal(s.player.name,'Nube');
   assert.equal(s.player.style,assigned.style);assert.equal(s.points,points);
   assert.equal(s.classmates.length,G.STUDENTS.length);
   assert.equal(JSON.parse(r.storage.get(key)).playerId,assigned.id);
   assert(!r.storage.get(key).includes('Nube'));
   assert(!w.CharacterSelect.isOpen());
 }
 check(40);
 assert(T.getState().completed.field);
 assert.equal(T.getState().player.x,900);assert.equal(T.getState().player.facing,'left');
 T.openMap();
 assert(d.getElementById('map-character').hidden&&d.getElementById('map-character').disabled);
 T.openCharacters(false);assert(!w.CharacterSelect.isOpen());
 const payload={format:'los-insurgentes-copia-completa',version:2,profileKey,records:{},progress:{...JSON.parse(seed),points:80}};
 const input=d.getElementById('adventure-import-file');
 input.files=[{size:512,text:async()=>JSON.stringify(payload)}];input.dispatchEvent({type:'change'});
 await new Promise(setImmediate);
 check(80);
 d.getElementById('restart-button').click();
 check(0);
});

test('mismo dispositivo: al cambiar de alumno se separan estrellas, retos, Pac-Man y teatro',async()=>{
 const G=require('../engine.js'),Save=require('../adventure-save.js');
 const legacy=G.createState();legacy.points=500;legacy.started=true;
 const keyA='a'.repeat(64),keyB='b'.repeat(64),pacKey='insurgentes-pacman-record-v1',theaterKey='insurgentes-theater-record-v1';
 const prefixA='insurgentes-profile:'+keyA+':';
 const seed=[
   [Save.KEY,JSON.stringify(Save.capture(legacy))],[pacKey,JSON.stringify({highScore:8800})],
   [prefixA+pacKey,JSON.stringify({highScore:1000,maxAddend:49})],
   [prefixA+theaterKey,JSON.stringify({easy:450,hard:0,mode:'easy',offsetMs:-15})]
 ];
 const r=await runtime(seed,{room:true}),w=r.window,T=w.__test;
 w.INSURGENTES_SALA_URL='/sala-de-prueba';
 w.fetch=async(_url,request)=>{
   const q=JSON.parse(request.body);
   if(q.action==='join')assert.deepEqual(Object.keys(q).sort(),['action','studentId']);
   const body=q.action==='join'?{token:'sesion-local',playerId:'yo',group:q.studentId==='primero'?'3A':'6B',
     profileKey:q.studentId==='primero'?keyA:keyB,displayName:'Estudiante',type:'game',personalPoints:0}:{ok:true};
   return {ok:true,json:async()=>body};
 };
 const form=r.document.querySelector('[data-sala="form"]');
 form.reportValidity=()=>true;
 async function enter(id){
   w.SchoolSala.open();
   r.document.querySelector('[data-sala="id"]').value=id;
   form.dispatchEvent({type:'submit'});
   await new Promise(setImmediate);
   assert(w.SchoolSala.authenticated());
   if(T.getState().phase==='welcome')T.finishWelcome();
 }
 function leave(){
   w.SchoolSala.open();r.document.querySelector('[data-sala="leave"]').click();
   assert.equal(w.SchoolSala.authenticated(),false);
 }
 assert.equal(T.getState().points,0);
 await enter('primero');
 T.getState().started=true;T.getState().points=80;
 T.getState().challenges.dalila={wins:1,won:true,best:99};
 T.openPacman();assert.equal(w.PacmanArcade.snapshot().highScore,1000);w.PacmanArcade.close();
 T.openTheater();assert.equal(w.TheaterRehearsal.snapshot().highScore,450);w.TheaterRehearsal.close();
 leave();assert.equal(T.getState().points,0);
 await enter('segundo');
 assert.equal(T.getState().challenges.dalila,undefined);
 T.openPacman();assert.equal(w.PacmanArcade.snapshot().highScore,0);w.PacmanArcade.close();
 T.openTheater();assert.equal(w.TheaterRehearsal.snapshot().highScore,0);w.TheaterRehearsal.close();
 T.getState().started=true;T.getState().points=20;
 leave();await enter('primero');
 assert.equal(T.getState().points,80);assert(T.getState().challenges.dalila.won);
 assert.equal(JSON.parse(r.storage.get(Save.KEY)).points,500);
 assert.equal(JSON.parse(r.storage.get(pacKey)).highScore,8800);
});

test('archivo pendiente de lectura al cambiar alumno nunca modifica la partida nueva',async()=>{
 const r=await runtime([],{room:true}),w=r.window,T=w.__test;
 const keyA='e'.repeat(64),keyB='f'.repeat(64);
 T.loadStudentProfile(keyA);const state=T.getState();state.started=true;state.points=120;
 const payload=JSON.stringify({format:'los-insurgentes-copia-completa',version:2,profileKey:keyA,records:{},progress:w.SchoolAdventureSave.capture(state)});
 const input=r.document.getElementById('adventure-import-file');
 let release;
 input.files=[{size:payload.length,text:()=>new Promise(resolve=>{release=resolve;})}];
 input.dispatchEvent({type:'change'});
 T.closeStudentProfile();T.loadStudentProfile(keyB);T.getState().started=true;T.getState().points=15;
 release(payload);await new Promise(setImmediate);
 assert.equal(T.getState().points,15);
});

test('sala: los NPC aparecen tras el acceso y se reemplazan por los jugadores conectados',async()=>{
  const r=await runtime([],{room:true}),w=r.window,T=w.__test,d=r.document;
  const active=new Set(['oliver','romina','s6b-01','s6b-14']);
  const sixth=Array.from({length:31},(_,i)=>['s6b-'+String(i+1).padStart(2,'0'),i%2]);
  const rendered=new Set(),texts=[],draw=w.SchoolCharacters.draw;
  w.SchoolCharacters.draw=(...args)=>{
    const actor=args[3];if(args[7]===36)rendered.add(actor.id);return draw(...args);
  };
  d.getElementById('world').getContext('2d').fillText=text=>texts.push(text);
  let sync;
  w.setTimeout=(fn,delay)=>{if(fn.name==='sync'&&delay===0)sync=fn;return 1;};
  w.INSURGENTES_SALA_URL='/sala-prueba';
  w.fetch=async()=>({ok:true,json:async()=>({playerId:'yo',group:'6B',displayName:'Nube',characterId:'s6b-01',
    classmates:sixth,players:[],online:[...active].map(characterId=>({characterId,group:characterId.startsWith('s6b-')?'6B':'3A',
      playerId:characterId==='s6b-01'?'yo':'fixture-'+characterId,displayName:'Prueba privada'})),
    avatar:'boy',token:'fixture',profileKey:'c'.repeat(64),personalPoints:0,type:'game'})});
  T.frame(1000);assert(!rendered.has('s6b-01'));
  const form=d.querySelector('[data-sala="form"]');form.reportValidity=()=>true;
  async function logIn(){
    T.startGame();d.querySelector('[data-sala="id"]').value='fixture';
    form.dispatchEvent({type:'submit'});await new Promise(setImmediate);
  }
  await logIn();
  assert.equal(T.getState().phase,'welcome');
  w.SchoolSala.open();d.querySelector('[data-sala="leave"]').click();
  await logIn();
  assert.equal(T.getState().phase,'play');
  const s=T.getState();
  function aim(x,y){
    Object.assign(T.getState().player,{x,y});
    w.dispatchEvent({type:'resize'});
  }
  function drawAt(t){rendered.clear();texts.length=0;T.frame(t);}
  drawAt(1150);assert(!rendered.has('s6b-02'),'la cancha está fuera de cuadro desde el portón');
  aim(425,270);drawAt(1200);
  assert(rendered.has('s6b-02'));assert(!rendered.has('s6b-01'));
  aim(475,820);drawAt(1250);
  assert(!rendered.has('oliver'));assert(!rendered.has('romina'));
  assert(texts.includes('🌀'));assert(texts.includes('🔎'));
  active.delete('oliver');await sync();drawAt(1300);assert(rendered.has('oliver'));
  s.scene='classroom6b';aim(638,376);
  drawAt(1350);assert.equal(texts.filter(text=>text==='6.º B').length,1);
  // Collect all visible pupils while panning across the room, including
  // both outer aisles. It no longer draws every desk in a single frame.
  function scanRoom(t){
    rendered.clear();
    for(const x of [260,638,1040])for(const y of [380,625]){aim(x,y);T.frame(t++);}
  }
  scanRoom(1400);assert.equal(rendered.size,17);assert(!rendered.has('s6b-14'));
  active.delete('s6b-14');await sync();scanRoom(1500);assert.equal(rendered.size,18);assert(rendered.has('s6b-14'));
  w.SchoolSala.open();d.querySelector('[data-sala="leave"]').click();
  // With a newer room server, the same slots carry reviewed names in any order.
  for(const entry of sixth)entry.push('Luz');
  sixth[0][2]='Nube';sixth[1][2]='Nombre Apellido';sixth[2][2]='ID12345678';
  sixth[0].push('Mar');sixth[5][2]='Nube';sixth[5].push('Azul');
  sixth[14][2]='Índigo';sixth.reverse();
  await logIn();
  assert.equal(w.SchoolSala.classmateName('s6b-02'),'');
  assert.equal(w.SchoolSala.classmateName('s6b-03'),'');
  assert.equal(w.SchoolSala.classmateName('s6b-04'),'Luz 1');
  assert.equal(w.SchoolSala.classmateName('s6b-05'),'Luz 2');
  assert.equal(w.SchoolSala.classmateName('s6b-15'),'Índigo');
  assert.equal(w.SchoolSala.classmateName('s6b-06'),'Nube Azul');
  assert.equal(w.SchoolSala.identity(),'Nube Mar · 6.º B');
  const next=T.getState();next.scene='classroom6b';aim(638,376);
  drawAt(1600);assert(texts.includes('Índigo · 6.º B'));assert(!texts.includes('6.º B'));
  assert(texts.includes('Tú · Nube Mar · 6.º B ●'));
  next.scene='outside';
  const actor=next.classmates.find(a=>a.id==='oliver');
  aim(actor.x,actor.y+50);
  drawAt(1700);assert(texts.includes('Oliver · 3.º A'));
  w.SchoolSala.open();d.querySelector('[data-sala="leave"]').click();
  assert.equal(w.SchoolSala.classmateName('s6b-15'),'');
  assert.equal(w.SchoolSala.classmates().length,0);
});

test('editor reservado a docentes con sesión verificada, incluso al cambiar de usuario durante la comprobación',async()=>{
 const r=await runtime(), w=r.window, store=w.InsurgentesSchool;
 assert.equal(await w.SchoolEditor.open(),false);
 assert.throws(()=>store.setLabel('edificio-01','Cambio sin permiso'),/docente/);
 assert.throws(()=>store.applyDefaultLayout(),/docente/);
 w.SchoolSala.isTeacher=()=>true;
 w.SchoolSala.verifyEditor=async()=>false;
 assert.equal(await w.SchoolEditor.open(),false);
 let resolve;
 w.SchoolSala.verifyEditor=()=>new Promise(done=>{resolve=done;});
 const opening=w.SchoolEditor.open();
 w.dispatchEvent({type:'sala-left'});
 w.SchoolSala.isTeacher=()=>false;
 resolve(true);
 assert.equal(await opening,false);
 assert(!w.SchoolEditor.isOpen());
});
test('el avatar docente requiere rol, grupo y personaje concordantes',()=>{
 const game=require('../engine.js'),players=require('../characters.js');
 for(const [group,characterId] of [['3A','angel'],['6B','emilio']]){
   const state=game.createState();
   const profile={group,characterId,avatar:'boy',displayName:'Docente'};
   players.selectStudent(game,state,profile);
   assert.equal(state.player.kind,'student');
   players.selectStudent(game,state,{...profile,role:'teacher'});
   assert.equal(state.player.kind,'staff');
   assert.equal(state.player.id,characterId);
 }
});


test('rendimiento: la cámara descansa con una ventana abierta y vuelve a dibujar al salir o girar',async()=>{
 const r=await runtime(),w=r.window,T=w.__test,d=r.document;
 const ctx=d.getElementById('world').getContext('2d');
 let draws=0;
 ctx.drawImage=()=>draws++;
 T.frame(10);T.frame(30);assert.equal(draws,0,'no hay patio animado tras el inicio');
 beginAdventure(r);
 T.frame(150);assert(draws>0);
 for(const open of [()=>T.openMap(),()=>T.openPacman()]){
   open();T.frame(200);draws=0;
   T.frame(220);T.frame(240);assert.equal(draws,0);
   w.dispatchEvent({type:'resize'});T.frame(260);assert(draws>0);
   draws=0;T.frame(280);assert.equal(draws,0);
   if(w.PacmanArcade.isOpen())w.PacmanArcade.close();else T.closeMap();
   T.frame(300);assert(draws>0);
 }
});

test('táctil: adapta los blancos al ancho de escritorio del celular y al giro',async()=>{
 const {window:w,document:d}=await runtime(),html=d.documentElement;
 assert(!html.classList.contains('tactil'));
 w.innerWidth=980;w.innerHeight=1650;
 w.dispatchEvent({type:'pointerdown',pointerType:'touch'});
 assert(html.classList.contains('tactil'));
 const scale=()=>Number(html.style['--touch-scale']);
 assert(scale()>2&&scale()<2.6);
 w.innerHeight=460;w.dispatchEvent({type:'resize'});
 assert(scale()>1&&scale()<1.3);
 w.innerWidth=320;w.innerHeight=480;w.dispatchEvent({type:'resize'});
 assert.equal(scale(),1);
});

test('táctil: protege avisos y mandos sin bloquear selección y menús del formulario',async()=>{
 const {document:d}=await runtime();
 const caption=d.getElementById('playground-message');
 caption.textContent='Recogiste una botella.';
 const card=d.createElement('span');
 d.getElementById('map-arcade').append(card);
 const input=d.createElement('input');
 d.getElementById('world-ui').append(input);
 for(const type of ['selectstart','contextmenu','dragstart']){
  for(const target of [caption,card,d.querySelector('[data-direction]'),d.getElementById('theater-now'),d.getElementById('missions-message'),input,d.body]){
   const e={type,target,cancelable:true};
   d.dispatchEvent(e);
   assert.equal(!!e.defaultPrevented,target!==input&&target!==d.body,type+' '+target.id);
  }
 }
 const end={type:'touchend',cancelable:true,touches:[]};
 caption.dispatchEvent(end);assert(end.defaultPrevented);
 const pinch={type:'touchend',cancelable:true,touches:[{}]};
 caption.dispatchEvent(pinch);assert(!pinch.defaultPrevented);
});

test('táctil: un paso breve, dos dedos, cambio de dirección y cancelación en el patio',async()=>{
 const r=await runtime(),T=r.window.__test,d=r.document;
 beginAdventure(r);
 const left=d.querySelector('[data-direction="left"]'),right=d.querySelector('[data-direction="right"]');
 const fire=(type,id)=>left.dispatchEvent({type,pointerId:id,button:0,pointerType:'touch'});
 let now=1000;r.window.performance.now=()=>now;
 const step=()=>T.frame(now+=35);
 const player=T.getState().player;
 T.frame(now);const initial=player.x;
 fire('pointerdown',1);fire('pointerup',1);fire('lostpointercapture',1);step();
 assert(player.x<initial);
 const afterTap=player.x;step();assert.equal(player.x,afterTap);
 fire('pointerdown',2);fire('pointerdown',3);fire('pointercancel',2);
 assert(left.classList.contains('pressed'));step();assert(player.x<afterTap);
 d.elementFromPoint=()=>right;
 fire('pointermove',3);assert(right.classList.contains('pressed'));
 const beforeTurn=player.x;step();assert(player.x>beforeTurn);
 fire('pointercancel',3);assert(!right.classList.contains('pressed'));
 const stopped=player.x;step();assert.equal(player.x,stopped);
 fire('pointerdown',4);T.openMap();T.closeMap();step();
 assert(!left.classList.contains('pressed'));assert.equal(player.x,stopped);
});

test('táctil: Pac-Man permite reanudar sin esperar un clic y evita una segunda pausa',async()=>{
 const r=await runtime(),{window:w,document:d}=r;beginAdventure(r);
 w.__test.openPacman();
 const pause=d.getElementById('pacman-pause'),start=d.getElementById('pacman-start');
 const stage=()=>w.PacmanArcade.snapshot().phase;
 function release(button){
  d.elementFromPoint=()=>button;
  for(const type of ['pointerdown','pointerup'])button.dispatchEvent({type,pointerType:'touch',pointerId:1,button:0});
 }
 release(start);assert.notEqual(stage(),'intro');
 release(pause);assert.equal(stage(),'paused');
 pause.dispatchEvent({type:'click',detail:1});assert.equal(stage(),'paused');
 release(start);assert.notEqual(stage(),'paused');
 pause.click();assert.equal(stage(),'paused');
});

async function patio(group='3A',options={}){
 const r=await runtime([],options),{window:w,document:d}=r,T=w.__test;
 if(options.teams){
  const trigger=d.createElement('button');d.body.append(trigger);
  w.SchoolPartidas.init({insertBefore:trigger,menu:d.createElement('dialog'),onModalChange:T.settingsVisibility,
   ready:()=>true,online:()=>2,person:()=>({label:'Estudiante'}),self:()=>'a',wake(){},canInvite:()=>true,
   startGame:T.startTeamGame,endGame:T.endTeamGame});
  w.SchoolSala.repeatScores=()=>true;w.SchoolSala.league=()=>true;
 }
 T.loadStudentProfile('f'.repeat(64),{avatar:'boy',displayName:'Estudiante',group,
  groupLabel:group==='6B'?'6.º B':'3.º A',characterId:group==='6B'?'s6b-01':'demo'});
 T.startGame();T.finishWelcome();
 assert.equal(T.getState().phase,'play');
 return r;
}

function abrirPartida(r,game){
 const {window:w,document:d}=r,p=w.SchoolPartidas;
 assert(p.open(game));
 d.querySelector('[data-p="go"]').click();
 const request=p.request();
 assert.equal(request.cmd,'create');
 assert.equal(request.game,game);
 const match={id:'partida-'+game,game,phase:'lobby',host:'a',now:1000,startAt:1000,endAt:121000,
  score:[0,0],count:2,roster:[['a',0,1,0,0,0,0,0,0],['b',1,1,0,0,0,0,0,0]]};
 p.receive(match,1000,request);
 p.receive({...match,phase:'play'},1000,p.request());
 assert.equal(p.inTeam(),game);
 return match;
}
test('partidas: los 14 retos por equipos abren desde el salón y al terminar conservan la ubicación',async()=>{
 const r=await patio('6B',{teams:true}),{window:w,document:d}=r,s=w.__test.getState(),p=w.SchoolPartidas;
 const games={
  romina:'hide-seek',ingles:'missions',uniforme:'missions',puntualidad:'missions',dibujo:'missions',
  criss:'playground',cesia:'playground',diana:'playground',theater:'theater',trompo:'trompo',
  pacman:'pacman',saltos:'saltos',memoangel:'memo',memoemilio:'memo'
 };
 const dialogs=()=>Array.from(d.querySelectorAll('dialog[open]'),item=>item.id);
 for(const [game,dialog] of Object.entries(games)){
  s.scene='classroom6b';Object.assign(s.player,{x:600,y:700});
  const match=abrirPartida(r,game);
  await new Promise(setImmediate);
  assert.notEqual(s.phase,'play',game);
  assert.equal(w.SchoolUpdater.hooks.canReload(),false,game);
  assert.deepEqual(dialogs(),[dialog+'-dialog'],game);
  if(dialog!=='memo'){
   const event={trompo:'trompo-win',pacman:'play:pacman-dots',saltos:'play:pacman-sum',theater:'play:theater-notes'};
   await w.SchoolGamePoints.record('play:step:memoangel');
   assert.equal(p.request().cmd,undefined,game);
   await w.SchoolGamePoints.record(event[game]||'play:step:'+game);
   assert.equal(p.request().cmd,'score',game);
   assert(p.request().points>0&&p.request().points<100,game);
  }
  p.receive({...match,phase:'end',winner:0},1000,p.request());
  assert.equal(p.inTeam(),null,game);
  assert.deepEqual(dialogs(),['partidas-dialog'],game);
  p.reset();
  assert.deepEqual([s.phase,s.scene,s.player.x,s.player.y,dialogs(),d.getElementById('hud').inert],
   ['play','classroom6b',600,700,[],false],game);
 }
});
test('partidas: cancelar o elegir jugar solo en la explanada devuelve el control al jugador',async()=>{
 const r=await patio('3A',{teams:true}),{window:w,document:d}=r,T=w.__test,s=T.getState(),G=w.SchoolGame;
 s.scene='outside';
 for(const id of ['daniel','joaquin','dalila','oliver','romina','theater','ingles','cesia','angel','emilio']){
  const host=id==='theater'?G.THEATER:id==='ingles'||id==='cesia'?G.TEACHERS.find(v=>v.id===(id==='ingles'?'raul':id)).positions.outside:
   G.PATIO_MEMOS[id]||G.classmateAnchor(s,id);
  Object.assign(s.player,{x:host.x,y:host.y});
  T.interact();
  assert.equal(s.phase,'play',id);
  assert(w.SchoolPartidas.isOpen()&&d.getElementById('hud').inert,id);
  tap(r,'Escape');
  assert(!w.SchoolPartidas.isOpen()&&!d.getElementById('hud').inert,id);
  T.interact();d.querySelector('[data-p="solo"]').click();
  assert(!w.SchoolPartidas.isOpen()&&s.phase!=='play',id);
  for(const game of [w.RominaHideSeek,w.TheaterRehearsal,w.MissionActivities,w.PlaygroundGames,w.SchoolMemory])if(game.isOpen())game.close();
  if(s.phase==='trompo')T.closeTrompo();
  assert.equal(s.phase,'play',id);
 }
});

for(const group of ['3A','6B'])test('memorama '+group+': ambos maestros adaptan el tema, leen en español y admiten teclado y cierre',async()=>{
 const r=await patio(group,{voice:true}),{window:w,document:d}=r,T=w.__test,s=T.getState();
 const grid=d.getElementById('memo-grid'),voice=d.getElementById('memo-speak');
 for(const spot of Object.values(w.SchoolGame.PATIO_MEMOS)){
  Object.assign(s.player,{x:spot.x,y:spot.y});
  T.interact();
  const expected=w.SchoolMemoDeck.title(spot.id,group);
  assert.equal(s.phase,'memory');
  assert.equal(w.SchoolMemory.snapshot().id,spot.id);
  assert.equal(d.getElementById('memo-title').textContent,expected.name);
  assert.equal(grid.children.length,12);
  assert.equal(w.spoken.at(-1).text,expected.instruction);
  assert.equal(w.spoken.at(-1).voice.lang,'es-MX');
  assert.equal(w.spoken.at(-1).voice.localService,true);
  assert.equal(d.activeElement,grid.children[0]);
  tap(r,'ArrowRight');tap(r,'Enter');
  assert.equal(grid.children[1].getAttribute('aria-pressed'),'true');
  const read=w.spoken.at(-1).text;
  assert.equal(read,grid.children[1].getAttribute('aria-label'));
  const count=w.spoken.length;
  tap(r,'r');
  assert.equal(w.spoken.length,count+1);
  assert.equal(w.spoken.at(-1).text,read);
  voice.click();
  assert.equal(voice.getAttribute('aria-pressed'),'false');
  tap(r,'ArrowLeft');tap(r,'Enter');
  assert.equal(w.spoken.length,count+1);
  tap(r,'Escape');
  assert.equal(grid.children.length,0);
  assert.equal(w.SchoolMemory.isOpen(),false);
  assert.equal(s.phase,'play');
  assert(!d.getElementById('hud').inert);
 }
});
for(const group of ['3A','6B'])test('memorama '+group+': todas las parejas muestran el mismo dibujo en ambas cartas y distinguen acierto, error y victoria',async()=>{
 const r=await patio(group,{voice:true}),{window:w,document:d}=r,T=w.__test;
 const grid=d.getElementById('memo-grid'),create=w.SchoolMemoDeck.create;
 const effects=w.__music.effects;
 let deck;
 w.SchoolMemoDeck.create=(...args)=>deck=create(...args);
 for(const id of Object.keys(w.SchoolMemoDeck.hosts)){
  T.openMemory(id);
  assert.match(d.getElementById('memo-dialog').style['--memo-sheet'],/assets\/memo-parejas\.webp/);
  assert(fs.existsSync(path.join(ROOT,'assets/memo-parejas.webp')));
  assert.equal(grid.querySelectorAll('.memo-art').length,0);
  assert.equal(grid.querySelectorAll('.memo-number').length,12);
  assert.equal(new Set(Array.from(grid.children,c=>c.className)).size,1);
  const positions=new Set();
  for(let pair=0;pair<6;pair++){
   const [a,b]=Array.from(grid.children).filter((_,i)=>deck.cards[i].index===pair);
   const item=deck.cards.find(c=>c.index===pair);
   a.click();
   assert.equal(a.getAttribute('aria-label'),item.speech);
   const before=effects.length;
   b.click();
   assert.deepEqual(effects.slice(before),[pair===5?'victory':'start']);
   assert.equal(a.className,b.className);
   assert.equal(a.getAttribute('aria-label'),b.getAttribute('aria-label'));
   assert.equal(a.querySelector('.memo-word').textContent,item.label);
   assert.equal(b.querySelector('.memo-word').textContent,item.label);
   const art=a.querySelector('.memo-art').style.backgroundPosition;
   assert(art);
   assert.equal(art,b.querySelector('.memo-art').style.backgroundPosition);
   const [x,y]=art.split(/\s+/).map(parseFloat);
   assert.equal(Math.round(x*3/100),item.icon%4);
   assert.equal(Math.round(y*3/100),Math.floor(item.icon/4));
   positions.add(art);
   assert(d.getElementById('memo-feedback').textContent.includes(item.note),item.note);
  }
  assert.equal(positions.size,6);
  assert.equal(grid.querySelectorAll('.found').length,12);
  assert.equal(grid.querySelectorAll('.memo-art').length,12);
  assert.equal(w.SchoolMemory.snapshot().won,true);
  d.getElementById('memo-again').click();
  assert.equal(grid.querySelectorAll('.memo-art').length,0);
  const different=deck.cards.findIndex(c=>c.icon!==deck.cards[0].icon);
  grid.children[0].click();
  const before=effects.length;
  grid.children[different].click();
  assert.deepEqual(effects.slice(before),['try']);
  assert.equal(grid.querySelectorAll('.miss').length,2);
  assert.equal(w.SchoolMemory.snapshot().found,0);
  w.SchoolMemory.close();
 }
});
test('partidas: la última pareja entrega el total y salir no duplica el cierre',async()=>{
 const r=await patio('6B',{teams:true,voice:true}),{window:w,document:d}=r,p=w.SchoolPartidas;
 const grid=d.getElementById('memo-grid'),create=w.SchoolMemoDeck.create;
 let deck;
 w.SchoolMemoDeck.create=(...args)=>deck=create(...args);
 const match=abrirPartida(r,'memoemilio');
 for(let pair=0;pair<6;pair++){
  const cards=Array.from(grid.children).filter((_,i)=>deck.cards[i].index===pair);
  assert.equal(cards.length,2);
  cards[0].click();
  assert.equal(p.request().cmd,undefined);
  cards[1].click();
  const request=p.request();
  assert.equal(request.cmd,'score');
  assert.equal(request.points,Math.round((pair+1)*100/6));
  assert.equal(request.done,pair===5);
  p.receive({...match,phase:'play',score:[request.points,0]},1000,request);
 }
 assert(w.SchoolMemory.snapshot().won);
 assert.equal(w.__test.getState().challenges.memoemilio.wins,1);
 assert.equal(d.getElementById('memo-again').hidden,true);
 assert.equal(d.getElementById('memo-end').hidden,false);
 assert.match(w.spoken.at(-1).text,/Misión cumplida/);
 tap(r,'Escape');
 const done=p.request();
 assert.equal(done.cmd,undefined);
 assert(!w.SchoolMemory.isOpen()&&p.isOpen());
 p.receive({...match,phase:'end',winner:0,score:[100,0]},1000,done);
 assert.equal(p.request().cmd,undefined);
 assert.equal(w.__test.getState().challenges.memoemilio.wins,1);
 tap(r,'Escape');
 assert(!p.isOpen()&&!d.getElementById('hud').inert);
});

for(const group of ['3A','6B'])test('memorama '+group+': canción de Criss, música independiente de la voz y dos tachas por fallo',async()=>{
 const r=await patio(group,{voice:true,realAudio:true}),{window:w,document:d}=r,T=w.__test;
 const player=T.getMusic(),track=player.music,volume=track.volume,create=w.SchoolMemoDeck.create;
 let deck;
 w.SchoolMemoDeck.create=(...args)=>deck=create(...args);
 const grid=d.getElementById('memo-grid'),music=d.getElementById('memo-music');
 for(const id of Object.keys(w.SchoolMemoDeck.hosts)){
  T.openMemory(id);
  await new Promise(setImmediate);
  assert.equal(track.src,'assets/audio/limpieza-criss.mp3');
  assert(track.loop&&!track.paused&&!music.hidden);
  assert(track.volume<volume);
  const intro=w.spoken.at(-1);
  const different=deck.cards.findIndex(c=>c.index!==deck.cards[0].index);
  grid.children[0].click();intro.onend();
  assert(track.volume<volume,'Una lectura anterior no debe subir el volumen de la actual');
  grid.children[different].click();
  assert.equal(grid.querySelectorAll('.miss').length,2);
  assert.match(d.getElementById('memo-feedback').textContent,/No forman pareja/);
  w.spoken.at(-1).onend();
  assert.equal(track.volume,volume);
  music.click();T.frame(500000);
  assert(w.SchoolMemory.isOpen()&&track.paused&&player.enabled);
  assert.equal(d.getElementById('memo-speak').getAttribute('aria-pressed'),'true');
  tap(r,'m');
  await new Promise(setImmediate);
  assert(!track.paused);
  tap(r,'r');assert(track.volume<volume);
  music.click();tap(r,'Escape');
  await new Promise(setImmediate);
  assert.equal(player.scene,'outside');
  assert.equal(track.volume,volume);
  assert(!track.paused);
 }
});
// Use the real music and game callbacks. Only Web Audio and the network are simulated.
function installMemoTrack(w,{offline=false}={}){
 const player=w.__test.getMusic(),played=[],requests=[];
 const file='assets/audio/voz-memorama.mp3';
 const clip=fs.readFileSync(path.join(ROOT,file));
 const buffer={duration:38.052};
 w.fetch=async path=>{
  requests.push(path);
  if(offline)throw new Error('Sin conexión');
  return {ok:true,arrayBuffer:async()=>clip.buffer.slice(clip.byteOffset,clip.byteOffset+clip.byteLength)};
 };
 player.effect=()=>{};
 player.context={
  state:'running',currentTime:1.125,destination:{},async resume(){},
  async decodeAudioData(data){assert.equal(data.byteLength,clip.byteLength);return buffer;},
  createBufferSource(){return {
   connect(){},disconnect(){},stop(){this.stopped=true;},
   start(when,offset,duration){
    assert.equal(this.buffer,buffer);
    assert(when>=0 && offset>=0 && duration>0 && offset+duration<=buffer.duration);
    played.push(Object.assign(this,{when,offset,duration}));
   }
  };}
 };
 return {played,requests,file,player};
}
function checkSpokenWord(source,icon){
 // Each entry is a point inside one of the 16 words in voz-memorama.mp3.
 const centers=[4.3,5.8,7.2,8.5,9.9,11.3,12.7,14.1,15.4,16.7,17.9,19.1,20.2,21.4,22.7,24];
 const heard=centers.filter(t=>t>source.offset && t<source.offset+source.duration);
 assert.deepEqual(heard,[centers[icon]]);
}
test('memorama: voz grabada, una sola descarga, turnos de voz limpios y volumen restaurado',async()=>{
 const r=await patio('3A',{voice:true,realAudio:true}),{window:w,document:d}=r,T=w.__test;
 const {played,requests,file,player}=installMemoTrack(w);
 const track=player.music,volume=track.volume,grid=d.getElementById('memo-grid'),voice=d.getElementById('memo-speak');
 const create=w.SchoolMemoDeck.create;
 let deck;
 w.SchoolMemoDeck.create=(...args)=>deck=create(...args);
 const tick=()=>new Promise(setImmediate);
 T.openMemory('memoangel');await tick();
 assert.deepEqual(requests,[file]);
 const intro=played.at(-1);
 assert(intro && intro.offset<3.65);
 assert(track.volume<volume);
 const oldEnd=intro.onended;
 grid.children[0].click();await tick();
 const first=played.at(-1);
 checkSpokenWord(first,deck.cards[0].icon);
 assert(intro.stopped);
 oldEnd?.();
 assert(track.volume<volume);
 tap(r,'r');await tick();
 assert(first.stopped);
 assert.equal(played.at(-1).offset,first.offset);
 const different=deck.cards.findIndex(c=>c.icon!==deck.cards[0].icon);
 const before=played.length;
 grid.children[different].click();await tick();
 const wrong=played.slice(before);
 assert.equal(wrong.length,2);
 checkSpokenWord(wrong[0],deck.cards[different].icon);
 assert.notEqual(wrong[0].offset,first.offset);
 assert(wrong[1].offset>=30.6 && wrong[1].offset<34.5);
 assert(wrong[1].when>=wrong[0].when+wrong[0].duration-.01);
 voice.click();
 assert(wrong.every(src=>src.stopped));
 assert.equal(track.volume,volume);
 assert.equal(track.paused,false);
 w.SchoolMemory.close();T.openMemory('memoemilio');await tick();
 assert.deepEqual(requests,[file]);
 for(let pair=0;pair<6;pair++){
  const [a,b]=Array.from(grid.children).filter((_,i)=>deck.cards[i].index===pair);
  a.click();await tick();
  const word=played.at(-1);
  checkSpokenWord(word,deck.cards.find(c=>c.index===pair).icon);
  b.click();await tick();
  const praise=played.at(-1);
  assert(pair===5?praise.offset>=34.5:praise.offset>=24.7&&praise.offset<30.6);
  assert(track.volume<volume);
  if(pair<5){
   praise.onended();
   assert.equal(track.volume,volume);
  }
 }
 const victory=played.at(-1);
 w.SchoolMemory.close();await tick();
 assert(victory.stopped);
 assert.equal(track.volume,volume);
 assert.equal(w.spoken.length,0);
});
test('memorama: cerrar antes de recibir el audio evita que la voz arranque en el patio',async()=>{
 const r=await patio('3A',{voice:true,realAudio:true}),{window:w,document:d}=r,T=w.__test;
 const {played,requests,file,player}=installMemoTrack(w);
 const volume=player.music.volume,load=w.fetch;
 let release;
 w.fetch=path=>new Promise(resolve=>{release=()=>resolve(load(path));});
 T.openMemory('memoangel');
 d.getElementById('memo-grid').children[0].click();
 w.SchoolMemory.close();
 release();await new Promise(setImmediate);
 assert.deepEqual(requests,[file]);
 assert.equal(played.length,0);
 assert.equal(w.spoken.length,0);
 assert.equal(player.music.volume,volume);
 assert.equal(player.scene,'outside');
});
test('memorama: se puede escuchar la grabación aunque el dispositivo carezca de sintetizador',async()=>{
 const r=await patio('6B',{realAudio:true}),{window:w,document:d}=r,T=w.__test;
 const {played,requests,file,player}=installMemoTrack(w);
 const volume=player.music.volume;
 T.openMemory('memoangel');await new Promise(setImmediate);
 assert.deepEqual(requests,[file]);
 assert(played.length>0);
 assert.equal(d.getElementById('memo-speak').disabled,false);
 assert(player.music.volume<volume);
 d.hidden=true;d.dispatchEvent({type:'visibilitychange'});
 assert(played.at(-1).stopped);
 assert.equal(player.music.volume,volume);
 d.hidden=false;d.dispatchEvent({type:'visibilitychange'});
 w.SchoolMemory.close();
});
test('memorama: si falta la pista se usa la voz local y se restaura el volumen al salir',async()=>{
 const r=await patio('3A',{voice:true,realAudio:true}),{window:w,document:d}=r,T=w.__test;
 const {played,requests,file,player}=installMemoTrack(w,{offline:true});
 const volume=player.music.volume;
 T.openMemory('memoangel');await new Promise(setImmediate);
 assert.deepEqual(requests,[file]);
 assert.equal(played.length,0);
 assert.equal(w.spoken.at(-1).voice.lang,'es-MX');
 assert(player.music.volume<volume);
 w.SchoolMemory.close();
 assert.equal(player.music.volume,volume);
});
test('memorama: respeta el silencio de la escuela al iniciar y al salir',async()=>{
 const r=await runtime([['insurgentes-sound','no']],{voice:true,realAudio:true}),w=r.window,T=w.__test;
 beginAdventure(r);
 const {played,requests}=installMemoTrack(w);
 T.openMemory('memoangel');
 await new Promise(setImmediate);
 assert.equal(requests.length,0);
 assert.equal(played.length,0);
 assert.equal(w.spoken.length,0);
 assert(T.getMusic().music.paused);
 tap(r,'Escape');assert(T.getMusic().music.paused);
});

test('Mesas de ambos salones, atajos, ayuda, rivales y turnos locales sin contaminar puntos',async()=>{
 const r=await patio('6B',{realAudio:true}),{window:w,document:d}=r,T=w.__test,s=T.getState(),G=w.SchoolGame,points=[];
 w.SchoolSala.mesas=()=>true;w.SchoolGamePoints={record:key=>points.push(key),hasPending:()=>false};
 w.SchoolSala.classmates=()=>[{id:'s6b-01'},{id:'s6b-02'}];
 w.SchoolSala.classmateName=id=>id==='s6b-01'?'Yo':'Virtual';
 for(const scene of ['classroom','classroom6b']){
   s.scene=scene;Object.assign(s.player,{x:640,y:705});assert.equal(G.nearby(s).id,'exit');
   assert(G.canStand(scene,640,635));s.player.y=635;
   T.frame(1500);assert.equal(d.getElementById('interaction-label').textContent,scene==='classroom6b'?'Jugar al ajedrez':'Jugar al tomatodo');
   assert.equal(T.interact(),scene==='classroom6b'?'ajedrez':'tomatodo');assert(!w.SchoolUpdater.hooks.canReload());
   if(scene==='classroom6b'){
     assert(w.Ajedrez.active());assert.equal(d.querySelectorAll('.aj-cell').length,64);
     assert.equal(d.querySelector('.aj-rival').querySelector('strong').textContent,'Virtual');
     assert.equal(d.querySelectorAll('.aj-green').length,17);
     d.querySelectorAll('.aj-cell')[52].click();
     assert.equal(d.querySelectorAll('.aj-possible').length,2);
     w.Ajedrez.key({key:'Escape'});
   }else{
     assert(w.TomaTodo.active());
     const tt=n=>d.querySelector('[data-tt="'+n+'"]');
     tt('local').onclick();tt('plus').onclick();tt('plus').onclick();
     assert.equal(tt('count').textContent,'6');tt('go').onclick();
     assert.equal(d.querySelectorAll('.tt-seat').length,6);
     tt('go').onclick();assert.equal(tt('status').textContent,'¡Girando!');
     assert(tt('go').disabled);
     tt('exit').onclick();assert(!w.TomaTodo.active());
   }
   assert.equal(s.phase,'play');assert.equal(s.scene,scene);assert.equal(s.player.y,635);assert.equal(points.length,0);
 }
 T.openMap();d.getElementById('mesa-3a').click();assert(w.TomaTodo.active());w.TomaTodo.close();
 T.openMap();d.getElementById('mesa-6b').click();assert(w.Ajedrez.active());w.Ajedrez.close();
 assert.equal(d.querySelectorAll('dialog[open]').length,0);
});

// These accounts, response and clock are simulated. No real server is contacted.
async function participationRoom(role='teacher'){
  const r=await runtime([],{room:true}), {document:d,window:w}=r;
  const requests=[], form=d.querySelector('[data-sala="form"]');
  const entry=d.getElementById('teacher-participation');
  assert(entry.disabled);
  w.INSURGENTES_SALA_URL='/local-fixture';
  const player={role,characterId:role==='teacher'?'angel':'fixture',group:'3A',displayName:'Prueba',
    playerId:'test',room:'outside',avatar:'boy'};
  const period={unique:1,days:[{date:'2026-01-01',unique:1}],games:[{id:'quiz',unique:1}]};
  const report={ok:true,group:'3A',roster:10,online:1,rewarded:1,saved:3,asOf:Date.UTC(2026,0,1,15),
    periods:{today:{unique:0,days:[{date:'2026-01-01',unique:0}],games:[]},week:period,month:period}};
  r.reply=async()=>report;
  w.fetch=async(url,options)=>{
    const body=JSON.parse(options.body);
    if(body.action==='participation'){
      assert.equal(options.cache,'no-store');
      assert.deepEqual(body,{action:'participation',token:'session-test'});
      requests.push(body.action);
      const result=await r.reply();
      return {ok:true,json:async()=>result};
    }
    return {ok:true,json:async()=>({...player,profileKey:'f'.repeat(64),type:'game',
      online:[player],personalPoints:0,token:'session-test'})};
  };
  const tick=()=>new Promise(setImmediate);
  w.__test.startGame();
  form.reportValidity=()=>true;
  d.querySelector('[data-sala="id"]').value=role==='teacher'?'DOC-local':'student-fixture';
  form.dispatchEvent({type:'submit'});
  await tick();
  assert(w.SchoolSala.authenticated());
  assert.equal(w.SchoolSala.isTeacher(),role==='teacher');
  w.__test.getState().phase='play';
  w.__test.openMap();
  assert(d.getElementById('map-dialog').open);
  const open=async()=>{
    entry.click();
    const link=d.head.querySelectorAll('link').find(e=>e.href==='participacion.css');
    if(link?.onload){ link.onload(); link.onload=null; }
    await tick();
  };
  return Object.assign(r,{requests,entry,report,open,tick});
}

test('participación: no se carga ni consulta para estudiantes, incluso al intentar abrir el botón',async()=>{
  const r=await participationRoom('student');
  assert(r.document.getElementById('teacher-tools').hidden);
  assert(r.entry.disabled);
  r.entry.disabled=false;
  await r.open();
  assert.equal(r.window.SchoolParticipation,undefined);
  assert.equal(r.requests.length,0);
});

test('participación: carga diferida, filtros locales, actualización manual y cierre con control',async()=>{
  const r=await participationRoom(), {window:w,document:d}=r;
  assert.equal(w.SchoolParticipation,undefined);
  assert.equal(r.requests.length,0);
  assert(!r.entry.disabled);
  await r.open();
  const dialog=d.querySelector('.pp-panel');
  assert(dialog?.open && w.SchoolSala.isOpen());
  assert.match(dialog.textContent,/3.º A/);
  assert.doesNotMatch(dialog.textContent,/6.º B|session-test/);
  assert.match(dialog.querySelector('.pp-number').textContent,/1 de 10/);
  assert.match(dialog.querySelector('.pp-live').textContent,/En línea ahora/);
  dialog.querySelectorAll('.pp-switch')[0].children[0].click();
  assert.match(dialog.querySelector('.pp-empty').textContent,/explorar/);
  assert.equal(r.requests.length,1);
  dialog.querySelector('.pp-refresh').click();
  await r.tick();
  assert.equal(r.requests.length,2);
  w.SchoolSala.pad(0,0,false,true,0,()=>assert.fail());
  assert.equal(d.querySelector('.pp-panel'),null);
  assert.equal(dialog.textContent,'');
  assert(d.getElementById('map-dialog').open);
  assert(!w.SchoolSala.isOpen());
});

test('participación: descarta respuestas ajenas y tardías y limpia el panel al salir',async()=>{
  const r=await participationRoom(), d=r.document;
  r.reply=async()=>({...r.report,group:'6B'});
  await r.open();
  assert.match(d.querySelector('.pp-status').textContent,/No se pudo/);
  assert(!d.querySelector('.pp-number'));
  let resolve;
  r.reply=()=>new Promise(done=>{resolve=done;});
  d.querySelector('.pp-refresh').click();
  await r.tick();
  d.querySelector('[data-sala="leave"]').click();
  resolve(r.report);
  await r.tick();
  assert(r.entry.disabled && d.getElementById('teacher-tools').hidden);
  assert(!d.querySelector('.pp-panel'));
  assert(!r.window.SchoolSala.authenticated());
});
