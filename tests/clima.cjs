'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const W=require('../weather.js'),G=require('../engine.js'),C=require('../characters.js');
W.configureUniforms(G);
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};};
const data=(temperature=15,code=63)=>({current:{temperature_2m:temperature,apparent_temperature:temperature-2,weather_code:code,precipitation:code===63?2:0,cloud_cover:code===0?0:90,is_day:1,time:'2026-11-10T12:00'}});
test('WMO: lluvia, llovizna helada, nieve, tormenta, nubes y niebla',()=>{for(const c of [51,55,56,57,61,63,65,66,67,80,81,82])assert.equal(W.condition(c).id,'rain');for(const c of [71,73,75,77,85,86])assert.equal(W.condition(c).id,'snow');for(const c of [95,96,99])assert.equal(W.condition(c).id,'storm');assert.equal(W.condition(45).id,'fog');assert.equal(W.condition(0,0,95).id,'cloudy');assert.equal(W.condition(2).id,'partly');assert.equal(W.condition(0).id,'clear');});
test('uniforme invernal a 18 °C inclusive; ajustes y ausencia de temperatura',()=>{const options=W.settings(null);assert.equal(options.threshold,18);assert(W.winter({temperature:18},options));assert(!W.winter({temperature:18.1},options));assert(!W.winter(null,options));assert(W.winter(null,{...options,uniform:'winter'}));assert(!W.winter({temperature:0},{...options,uniform:'daily'}));assert.equal(W.settings({threshold:null}).threshold,18);assert.equal(W.settings({threshold:Infinity}).threshold,18);assert.equal(W.settings({threshold:-15}).threshold,0);assert.equal(W.settings({threshold:50}).threshold,30);});
test('validación no inventa temperatura ni acepta códigos desconocidos',()=>{assert.throws(()=>W.normalize({},100));assert.throws(()=>W.normalize(data(null),100));assert.throws(()=>W.normalize(data('15'),100));assert.throws(()=>W.normalize(data(99),100));assert.throws(()=>W.normalize(data(15,1234),100));assert.equal(W.normalize(data(0),100).temperature,0);assert(!W.validateCache({temperature:15,code:0,receivedAt:500000},100));});
test('falla inicial sin red queda sin datos y mantiene uniforme del día',async()=>{const c=W.createController({storage:memory(),fetch:async()=>{throw Error('offline')},now:()=>1000});assert.equal(await c.refresh(),false);assert.equal(c.snapshot().source,'unavailable');assert.equal(c.snapshot().data,null);assert(!c.isWinter());assert(!c.snapshot().busy);});
test('consulta correcta, caída de red, caché y recuperación conservan etiquetas correctas',async()=>{const store=memory();let online=true,clock=100000;const c=W.createController({storage:store,fetch:async()=>{if(!online)throw Error('offline');return{ok:true,json:async()=>data(12)}} ,now:()=>clock});assert(await c.refresh());assert.equal(c.snapshot().source,'live');assert(c.isWinter());clock+=W.STALE+1;assert.equal(c.snapshot().source,'cached');online=false;assert.equal(await c.refresh(),false);assert.equal(c.snapshot().source,'cached');assert.equal(c.snapshot().data.temperature,12);const restored=W.createController({storage:store,now:()=>clock});assert.equal(restored.snapshot().source,'cached');assert.equal(restored.snapshot().data.temperature,12);online=true;assert(await c.refresh());assert.equal(c.snapshot().source,'live');});
test('respuesta HTTP inválida no elimina último dato válido',async()=>{const store=memory();let valid=true;const c=W.createController({storage:store,fetch:async()=>({ok:valid,status:500,json:async()=>data(10)}),now:()=>10000});await c.refresh();valid=false;await c.refresh();assert.equal(c.snapshot().data.temperature,10);assert.equal(c.snapshot().source,'cached');});
test('timeout aborta y permite reintentar sin consulta duplicada',async()=>{let release;const c=W.createController({fetch:(_u,{signal})=>new Promise((resolve,reject)=>{release=resolve;signal.addEventListener('abort',()=>reject(Error('timeout')));}),timeout:5});const first=c.refresh();assert.equal(await c.refresh(),false);assert.equal(await first,false);assert(!c.snapshot().busy);assert(c.snapshot().failed);});
test('demostración no contamina caché real y se puede volver a la consulta real',async()=>{const store=memory(),c=W.createController({storage:store,fetch:async()=>({ok:true,json:async()=>data(25,0)}),now:()=>1000});await c.refresh();c.setDemo('snow');assert.equal(c.snapshot().source,'demo');assert.equal(c.snapshot().data.temperature,0);assert(c.isWinter());c.setDemo(null);assert.equal(c.snapshot().data.temperature,25);assert(!c.isWinter());const restored=W.createController({storage:store,now:()=>1000});assert.equal(restored.snapshot().data.temperature,25);});
test('el martes de 3.º A y el jueves de 6.º B tienen opciones independientes y conservan los ajustes previos del clima',()=>{
 const store=memory();
 store.setItem('insurgentes-weather-settings-v15',JSON.stringify({peDay:4,regular6B:true,threshold:16}));
 const c=W.createController({storage:store});
 assert.deepEqual(c.snapshot().settings,{regular3A:false,regular6B:true,threshold:16,uniform:'auto'});
 const previous=global.SchoolWeather;
 try{
  global.SchoolWeather=c;
  const columns=(groupCode,day)=>['boy','girl'].map(style=>C.frame(G,{kind:'student',groupCode,style},day).column);
  assert.deepEqual(columns('3A',2),[6,7]);
  assert.deepEqual(columns('3A',4),[2,3]);
  assert.deepEqual(columns('6B',4),[2,3]);
  c.setSettings({regular3A:true,regular6B:false});
  assert.deepEqual(columns('3A',2),[2,3]);
  assert.deepEqual(columns('6B',2),[2,3]);
  assert.deepEqual(columns('6B',4),[6,7]);
  const restored=W.createController({storage:store});
  assert.deepEqual(restored.snapshot().settings,c.snapshot().settings);
  assert.equal(C.frame(G,{kind:'student',groupCode:'3A',style:'girl'},2,'down',{ignoreWeather:true}).column,7);
  c.setShared(W.normalize(data(16,45),1000),true);
  assert.deepEqual(columns('3A',2),[4,5]);
  assert.deepEqual(columns('6B',4),[4,5]);
 }finally{global.SchoolWeather=previous;}
});
test('todas las direcciones de alumnos admiten invierno, profesores conservan su atlas; guía ignora el clima',()=>{const old=global.SchoolWeather;try{global.SchoolWeather={isWinter:()=>true,uniformColumn:(a,d,c)=>c};for(const actor of C.selectable(G))for(const direction of ['down','left','right','up']){const f=C.frame(G,actor,1,direction);assert(f.rect.every(Number.isFinite));if(actor.kind==='student'){assert(f.winter);assert.equal(f.column,actor.style==='girl'?5:4);assert(!C.frame(G,actor,1,direction,{ignoreWeather:true}).winter);}else assert(!f.winter);}}finally{global.SchoolWeather=old;}});

test('la temperatura visible conserva el decimal para entender el umbral de invierno',()=>{assert.equal(W.formatTemperature(18.1),'18.1 °C');assert.equal(W.formatTemperature(18),'18.0 °C');assert.equal(W.formatTemperature(null),'— °C');assert(!W.winter({temperature:18.1},W.DEFAULTS));});

test('neblina y lluvia sólo en exteriores, intensidad y movimiento reducido',()=>{
 const calls=[];
 const ctx=new Proxy({}, {get:(_obj,method)=> (...args)=>calls.push([method,...args])});
 // The mist tile is pre-rendered once. The main canvas then only blits it.
 const tileBrush=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{
  get:(obj,method)=>obj[method]||(()=>{})
 });
 let tiles=0;
 const document={createElement:()=>{tiles++;return {getContext:()=>tileBrush};}};
 const weather=W.createBrowser({document});
 function frame(mode,scene='outside',time=2,reducedMotion=false){
  weather.setDemo(mode);
  calls.length=0;
  weather.draw(ctx,390,844,time,{scene,reducedMotion});
  return calls.slice();
 }
 const fog=frame('fog');
 assert(fog.some(([op])=>op==='drawImage'));
 assert(!fog.some(([op])=>op==='lineTo'));
 assert.deepEqual(frame('fog','classroom'),[]);
 assert.deepEqual(frame('rain','emilio'),[]);
 assert.deepEqual(frame('clear'),[]);
 const rain=frame('rain');
 assert(rain.some(([op])=>op==='ellipse'),'salpicaduras al caer');
 const streaks=trace=>trace.filter(([op])=>op==='lineTo').length;
 assert(streaks(frame('storm'))>streaks(rain));
 assert.notDeepEqual(frame('rain','outside',4),rain);
 assert.deepEqual(frame('rain','outside',4,true),frame('rain','outside',17,true));
 assert.equal(tiles,2,'la textura y su capa de luz se reutilizan');
});

test('horarios independientes para el alumno, los jugadores en línea y los NPC con prioridad de invierno',()=>{
 const old=global.SchoolWeather,week=G.uniformDays('6B'),monday=week[1];
 try{
   assert.deepEqual(Object.values(week).map(day=>day.column),[0,2,4,6,4]);
   assert.deepEqual(Object.values(G.uniformDays('3A')).map(day=>day.column),[0,6,4,2,4]);
   assert.notEqual(week[1],G.uniformDays('3A')[1]);
   week[1]={...monday,uniform:'Educación Física',column:6};
   const state=G.createState(),weather=W.createController({storage:memory()});
   global.SchoolWeather=weather;
   C.selectStudent(G,state,{group:'6B',avatar:'girl',displayName:'Nube'});
   const students=G.classmatesInScene(state,[{id:'s6b-01',style:'boy'}],5);
   const local=state.player,peer={groupCode:'3A',kind:'student',style:'girl'};
   const third=students.find(a=>a.groupCode==='3A'&&a.style==='boy'),sixth=students.find(a=>a.groupCode==='6B');
   const columns=()=>[local,peer,third,sixth].map(actor=>C.frame(G,actor,1).column);
   assert.deepEqual(columns(),[7,1,0,6]);
   G.setSchoolDay(state,1);assert.equal(G.snapshot(state).uniform,'Educación Física');
   weather.setSettings({uniform:'winter'});
   assert.deepEqual(columns(),[5,5,4,4]);
   weather.setSettings({uniform:'daily'});
   assert.deepEqual(columns(),[7,1,0,6]);
 }finally{week[1]=monday;global.SchoolWeather=old;}
});

test('6.º B sigue su horario de lunes a viernes, con dos opciones de jueves y el mismo frío que 3.º A',()=>{
 const old=global.SchoolWeather,store=memory();
 try{
   const weather=global.SchoolWeather=W.createController({storage:store});
   const state=G.createState();
   C.selectStudent(G,state,{group:'6B',avatar:'girl',displayName:'Nube'});
   const peer={kind:'student',style:'boy',groupCode:'6B'};
   const npcs=G.classmatesInScene(state,[{id:'s6b-01',style:'girl'}],5);
   const sixth=npcs.find(a=>a.groupCode==='6B'),third=npcs.find(a=>a.groupCode==='3A'&&a.style==='boy');
   const actors=[state.player,peer,sixth,third];
   const columns=day=>actors.map(actor=>C.frame(G,actor,day).column);
   const week=()=>[1,2,3,4,5].map(columns);
   const regular=[[1,0,1,0],[3,2,3,6],[5,4,5,4],[7,6,7,2],[5,4,5,4]];
   weather.setShared(W.normalize(data(22,0),1000),true);
   assert.deepEqual(week(),regular);
   weather.setSettings({regular3A:true});
   assert.deepEqual(columns(2),[3,2,3,2]);
   assert.deepEqual(columns(4),[7,6,7,2]);
   weather.setSettings({regular6B:true});
   assert.deepEqual(columns(4),[3,2,3,2]);
   assert.equal(C.frame(G,peer,4,'down',{ignoreWeather:true}).column,6);
   assert.equal(W.createController({storage:store}).snapshot().settings.regular6B,true);
   for(const [temperature,code] of [[18,63],[10,45]]){
     weather.setShared(W.normalize(data(temperature,code),2000+code),true);
     for(const actor of actors)for(const facing of ['down','left','right','up'])for(let day=1;day<=5;day++){
       const frame=C.frame(G,actor,day,facing);
       assert(frame.winter);assert.equal(frame.column,actor.style==='girl'?5:4);
     }
   }
   weather.setShared(W.normalize(data(19,0),3000),true);
   assert.deepEqual(columns(4),[3,2,3,2]);
   weather.setSettings({regular6B:false,regular3A:false});
   assert.deepEqual(week(),regular);
 }finally{global.SchoolWeather=old;}
});

test('el visor permite nueve climas, líneas por intensidad y relámpagos sin destellos de pantalla completa',()=>{
 const brush=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(a,k)=>a[k]||(()=>{})});
 let strokes=0,lines=0,skyRefresh=0,maxSize=0;
 brush.clearRect=()=>skyRefresh++;
 const document={createElement:()=>({getContext:()=>brush})};
 const weather=W.createBrowser({document});
 const ctx=new Proxy({
  stroke(){strokes++;},lineTo(){lines++;},
  drawImage(canvas){maxSize=Math.max(maxSize,canvas.width,canvas.height);},
  fillRect(){assert.fail('el rayo no debe iluminar toda la pantalla');}
 },{get:(a,k)=>a[k]||(()=>{})});
 function sample(mode,time=.7,reducedMotion=false){
  weather.setDemo(mode);
  lines=strokes=0;
  weather.draw(ctx,390,844,time,{reducedMotion});
  assert.equal(weather.snapshot().source,'demo');
  return {lines,strokes};
 }
 for(const id of ['clear','partly','cloudy','fog','snow'])assert.equal(sample(id).lines,0);
 const drizzle=sample('drizzle'),normal=sample('rain'),heavy=sample('heavy');
 assert(drizzle.lines<normal.lines&&normal.lines<heavy.lines);
 assert(heavy.lines<sample('storm').lines);
 assert(sample('storm').strokes>sample('storm',3).strokes);
 assert.equal(sample('storm',.7,true).strokes,normal.strokes);
 const start=skyRefresh;
 sample('rain',10);sample('rain',10.02);sample('rain',10.04);
 assert.equal(skyRefresh-start,1);
 weather.draw(ctx,3840,2160,10.04);
 assert(maxSize<=460);
 assert(lines<500);
});
