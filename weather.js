(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolWeather=api.createBrowser(root);})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const KEY='insurgentes-weather-v15',SETTINGS='insurgentes-weather-settings-v15',REFRESH=15*60*1000,STALE=45*60*1000;
const URL='https://api.open-meteo.com/v1/forecast?latitude=27.4763&longitude=-99.5164&current=temperature_2m,apparent_temperature,weather_code,precipitation,cloud_cover,is_day&temperature_unit=celsius&timezone=America%2FMatamoros&forecast_days=1';
const DEFAULTS={threshold:18,uniform:'auto',regular3A:false,regular6B:false};
function formatTemperature(value){return Number.isFinite(value)?value.toLocaleString('es-MX',{minimumFractionDigits:1,maximumFractionDigits:1})+' °C':'— °C';}
const CODES=new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99]);
function settings(raw){return {threshold:typeof raw?.threshold==='number'&&Number.isFinite(raw.threshold)?Math.max(0,Math.min(30,raw.threshold)):18,uniform:['auto','winter','daily'].includes(raw?.uniform)?raw.uniform:'auto',regular3A:raw?.regular3A===true,regular6B:raw?.regular6B===true};}
function condition(code,precipitation=0,cloud=0){if([95,96,99].includes(code))return {id:'storm',label:'Tormenta',icon:'⛈'};if([71,73,75,77,85,86].includes(code))return {id:'snow',label:'Nieve',icon:'❄'};if((code>=51&&code<=67)||[80,81,82].includes(code)||precipitation>0)return {id:'rain',label:'Lluvia',icon:'🌧'};if([45,48].includes(code))return {id:'fog',label:'Niebla',icon:'🌫'};if(code===3||cloud>=80)return {id:'cloudy',label:'Nublado',icon:'☁'};if(code===1||code===2||cloud>=25)return {id:'partly',label:'Parcialmente nublado',icon:'⛅'};return {id:'clear',label:'Despejado',icon:'☀'};}
function normalize(data,receivedAt){const c=data?.current;if(!c||!Number.isFinite(c.temperature_2m)||c.temperature_2m< -65||c.temperature_2m>65||!CODES.has(c.weather_code)||!Number.isFinite(receivedAt))throw Error('Datos de clima incompletos');return {temperature:c.temperature_2m,feelsLike:Number.isFinite(c.apparent_temperature)?c.apparent_temperature:null,code:c.weather_code,precipitation:Math.max(0,Number(c.precipitation)||0),cloud:Math.min(100,Math.max(0,Number(c.cloud_cover)||0)),isDay:c.is_day!==0,observation:typeof c.time==='string'?c.time:'',receivedAt};}
function validateCache(c,now){return !!(c&&Number.isFinite(c.temperature)&&c.temperature>=-65&&c.temperature<=65&&CODES.has(c.code)&&Number.isFinite(c.receivedAt)&&c.receivedAt<=now+60000);}
function winter(current,options){if(options.uniform==='winter')return true;if(options.uniform==='daily')return false;return !!current&&current.temperature<=options.threshold;}
function createController({fetch:fetcher,storage,now=()=>Date.now(),timeout=10000,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 let preferences={...DEFAULTS},current=null,demo=null,shared=null,inRoom=false,busy=false,failed=false,listeners=new Set(),lastAttempt=0;
 try{preferences=settings(JSON.parse(storage?.getItem(SETTINGS)||'null'));const cached=JSON.parse(storage?.getItem(KEY)||'null');if(validateCache(cached,now()))current=cached;}catch(_){}
 function observation(){return demo||(inRoom?shared:current);}
 // Every student sprite needs the outfit, but only the weather panel needs
 // the age, condition, settings copy and connection details.
 function isWinter(){return winter(observation(),preferences);}
 function snapshot(){const data=observation(),age=data?Math.max(0,now()-data.receivedAt):null;return {data,inRoom,condition:data?condition(data.code,data.precipitation,data.cloud):null,source:demo?'demo':data?((!inRoom&&failed)||age>STALE?'cached':'live'):'unavailable',age,busy,failed,settings:{...preferences},winter:winter(data,preferences),lastAttempt};}
 function emit(){for(const fn of listeners)fn(snapshot());}
 async function refresh(){if(inRoom||busy||!fetcher)return false;busy=true;lastAttempt=now();emit();const abort=new AbortController(),timer=setTimer(()=>abort.abort(),timeout);try{const response=await fetcher(URL,{signal:abort.signal,cache:'no-store'});if(!response.ok)throw Error('HTTP '+response.status);current=normalize(await response.json(),now());failed=false;try{storage?.setItem(KEY,JSON.stringify(current));}catch(_){}return true;}catch(_){failed=true;return false;}finally{clearTimer(timer);busy=false;emit();}}
 function setSettings(value){preferences=settings({...preferences,...value});try{storage?.setItem(SETTINGS,JSON.stringify(preferences));}catch(_){}emit();}
 function setDemo(id){const codes={clear:[24,0,0,5],cloudy:[16,3,0,100],rain:[14,63,2,100],storm:[13,95,7,100],fog:[10,45,0,100],snow:[0,73,.3,100]};const v=codes[id];demo=v?{temperature:v[0],feelsLike:v[0],code:v[1],precipitation:v[2],cloud:v[3],isDay:true,observation:'',receivedAt:now()}:null;emit();}
 function setShared(data,active){
  const next=active&&validateCache(data,Number.MAX_SAFE_INTEGER)?data:null;
  if(inRoom===active&&shared?.receivedAt===next?.receivedAt)return;
  inRoom=active;shared=next;emit();
 }
 return {snapshot,refresh,setSettings,setDemo,setShared,isWinter,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);},uniformColumn(actor,day,fallback,alternate){
  const offset=actor.style==='girl'?1:0;
  const regular=actor.groupCode==='6B'?preferences.regular6B:preferences.regular3A;
  return regular&&alternate?alternate.column+offset:fallback;
 }};
}
// A single small tile repeats without a seam. Its gradients are never rebuilt per frame.
function mistTile(doc){
 const tile=doc.createElement('canvas');
 tile.width=256;
 tile.height=96;
 const brush=tile.getContext('2d');
 const puffs=[
  [9,54,54,18], [53,40,42,23], [92,51,61,21], [125,36,39,18],
  [157,48,60,26], [187,61,53,18], [219,42,54,19], [251,50,38,22]
 ];
 for(const [x,y,rx,ry] of puffs){
  for(const wrap of [-tile.width,0,tile.width]){
   if(x+wrap+rx<0||x+wrap-rx>tile.width)continue;
   brush.save();
   brush.translate(x+wrap,y);
   brush.scale(rx,ry);
   const fade=brush.createRadialGradient(0,0,0,0,0,1);
   fade.addColorStop(0,'rgba(226,239,242,.77)');
   fade.addColorStop(.52,'rgba(219,233,240,.42)');
   fade.addColorStop(1,'rgba(213,231,237,0)');
   brush.fillStyle=fade;
   brush.fillRect(-1,-1,2,2);
   brush.restore();
  }
 }
 return tile;
}

function drawMist(ctx,tile,width,height,t,opacity){
 const tileWidth=Math.round(Math.min(800,Math.max(340,width*.77)));
 const tileHeight=Math.round(Math.min(260,Math.max(125,height*.35)));
 ctx.save();
 ctx.imageSmoothingEnabled=true;
 for(let bank=0;bank<3;bank++){
  const speed=bank===1?-7:10+bank*3;
  const drift=(tileWidth+(t*speed+bank*tileWidth*.33)%tileWidth)%tileWidth;
  const y=height*(.14+bank*.35)-tileHeight*.5+Math.sin(t*.13+bank)*7;
  ctx.globalAlpha=opacity*(bank===1?.64:1);
  for(let x=Math.floor(drift)-tileWidth;x<width;x+=tileWidth){
   ctx.drawImage(tile,x,y,tileWidth,tileHeight);
  }
 }
 ctx.restore();
}

const MAX_RAIN=168;
// Fixed seeds keep the rain continuous at any refresh rate, including after a resize.
let rainSeed=90317;
function sampleRain(){
 rainSeed=(Math.imul(rainSeed,1664525)+1013904223)>>>0;
 return rainSeed/4294967296;
}
const drops=Array.from({length:MAX_RAIN},()=>({
 x:sampleRain(),y:sampleRain(),phase:sampleRain(),speed:.8+.45*sampleRain(),size:.67+.62*sampleRain()
}));
function rainStrength(data,storm){
 if(storm||[65,67,82].includes(data.code)||data.precipitation>=5)return 1;
 if([55,63,81].includes(data.code)||data.precipitation>=1)return .68;
 return .35;
}

function drawRain(ctx,width,height,t,strength,reducedMotion){
 const density=reducedMotion?.38:1;
 const count=Math.max(14,Math.min(MAX_RAIN,Math.round((25+width*height/4200)*(.6+strength*.4)*density)));
 ctx.lineCap='round';
 for(let layer=0;layer<2;layer++){
  const travel=(layer===0?85:135)+strength*70;
  const slant=.17+strength*.17;
  const tail=(layer===0?6:10)+strength*8;
  ctx.lineWidth=layer===0?1:1.65;
  ctx.strokeStyle=layer===0?'rgba(163,209,232,.55)':'rgba(223,244,255,.83)';
  ctx.beginPath();
  for(let i=layer;i<count;i+=2){
   const drop=drops[i];
   const phase=(t*drop.speed*(1.65+strength*.55)+drop.phase)%1;
   if(phase>=.78)continue;
   const distance=(1-phase/.78)*travel;
   const x=drop.x*(width+20)-10+distance*slant;
   const y=drop.y*(height+travel)-distance;
   ctx.moveTo(x+tail*drop.size*slant,y-tail*drop.size);
   ctx.lineTo(x,y);
  }
  ctx.stroke();
 }
 // The ring opens exactly where its drop landed during the last part of its cycle.
 ctx.lineWidth=1.2;
 ctx.strokeStyle='rgba(201,235,252,.7)';
 ctx.beginPath();
 for(let i=1;i<count;i+=2){
  const drop=drops[i],phase=(t*drop.speed*(1.65+strength*.55)+drop.phase)%1;
  if(phase<.78)continue;
  const spread=(phase-.78)/.22;
  const x=drop.x*(width+20)-10,y=drop.y*(height+135+strength*70);
  const rx=(1.1+spread*5)*drop.size,ry=rx*.34;
  ctx.moveTo(x+rx,y);
  ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  if(spread<.55){
   ctx.moveTo(x-2,y-1);
   ctx.lineTo(x-3.5,y-3);
   ctx.moveTo(x+1,y-1);
   ctx.lineTo(x+2.5,y-4);
  }
 }
 ctx.stroke();
}
// Configure the existing schedule in place before character and mission setup.
// No student roster is required to choose a uniform.
const peDays=[['3A',2,'weather-third','regular3A'],['6B',4,'weather-sixth','regular6B']];
function configureUniforms(game){
 for(const [group,day] of peDays){
  const week=game?.uniformDays?.(group);
  if(!week||week[day].alternate)continue;
  const alternate={...week[day]};
  if(group==='6B'){
   week[1].description='Camisa blanca, corbata roja y pantalón. Blusa blanca de manga larga, chaleco y boina rojos con falda azul marino.';
   alternate.description='Camisa blanca de manga corta y pantalón. Blusa blanca de manga corta con uniforme de cuadros.';
  }
  week[day]={name:alternate.name,column:6,uniform:'Educación Física o blanco y cuadros',alternate,
   description:'Playera escolar, short o bermuda azul marino, calcetas y tenis blancos. También se permite blanco y cuadros. '+alternate.description+' Puedes elegir la vista en Clima y uniforme.'};
 }
}
function createBrowser(root){
 configureUniforms(root.SchoolGame);
 let storage;try{storage=root.localStorage;}catch(_){}const controller=createController({fetch:root.fetch?.bind(root),storage}),doc=root.document;
 let initialized=false,dialog,badge,options={},lastFocus=null,padDirection=0,padTime=0;
 function showGroup(group){
  const third=$('uniform-poster'),sixth=$('uniform-poster-sixth');
  if(!third||!sixth)return;
  third.hidden=group==='6B';
  sixth.hidden=!third.hidden;
  if(!sixth.hidden&&!sixth.src){
   const path='assets/guia-uniformes-6b.webp';
   sixth.src=root.INSURGENTES_ASSETS?.uniformGuide6B||root.SchoolAssets?.url?.(path)||path;
  }
 }
 const $=id=>doc.getElementById(id);
 // All changes of observation emit a snapshot, including demos and room
 // transitions. The canvas only uses these two fields, never the cached age.
 let view=controller.snapshot();
 controller.subscribe(update);
 function update(s=controller.snapshot()){
 view=s;
 if(!initialized)return;
 const d=s.data,source=s.source==='demo'?'DEMOSTRACIÓN':s.source==='cached'?'Último dato':s.source==='live'?(s.inRoom?'Clima de la sala':'Nuevo Laredo'):'Sin conexión';
 badge.innerHTML='';const icon=doc.createElement('span'),body=doc.createElement('span'),strong=doc.createElement('strong'),small=doc.createElement('small');icon.textContent=s.condition?.icon||'🌡';icon.setAttribute('aria-hidden','true');strong.textContent=d?formatTemperature(d.temperature):'— °C';small.textContent=source;body.append(strong,small);badge.append(icon,body);badge.classList.toggle('weather-demo',s.source==='demo');badge.setAttribute('aria-label',(d?d.temperature+' grados Celsius. '+s.condition.label+'. ':'Clima sin datos. ')+source+'. Abrir ajustes de clima y uniforme');
 $('weather-temperature').textContent=d?formatTemperature(d.temperature):'— °C';$('weather-condition').textContent=s.condition?.label||'Clima no disponible';
 $('weather-details').textContent=s.source==='demo'?'Modo de demostración: esta temperatura y estos efectos no son el clima actual.':d?`${s.source==='cached'?'Último dato guardado; no se pudo confirmar el clima actual. ':''}Consulta: ${new Date(d.receivedAt).toLocaleString('es-MX',{timeZone:'America/Matamoros',dateStyle:'short',timeStyle:'short'})}. ${d.feelsLike===null?'':'Sensación: '+formatTemperature(d.feelsLike)+'.'}`:'Conéctate a internet para consultar el clima. No se ha recibido ninguna temperatura; se conserva el uniforme del día.';
 $('weather-uniform-status').textContent=s.winter?'Uniforme de invierno: chamarra y pantalón del conjunto escolar, polo roja y tenis blancos. Niñas: rojo. Niños: azul marino.':'Uniforme del día. Educación Física se configura según el horario del grupo.';
 $('weather-refresh').disabled=s.busy||s.inRoom;$('weather-refresh').textContent=s.inRoom?'Clima compartido · actualización automática':s.busy?'Consultando…':'Actualizar clima real';$('weather-threshold').value=String(s.settings.threshold);$('weather-uniform-mode').value=s.settings.uniform;
 // List the selected outfit first without changing the quiz illustrations.
 for(const [group,day,id,preference] of peDays){
  const regular=s.settings[preference],schedule=root.SchoolGame?.uniformDays?.(group)?.[day];
  $(id).value=regular?'regular':'sport';
  if(schedule?.alternate)schedule.uniform=regular
   ? 'Blanco y cuadros o Educación Física' : 'Educación Física o blanco y cuadros';
 }
 doc.dispatchEvent(new CustomEvent('school-weather-change',{detail:s}));
 }
 function init(config={}){options=config;if(initialized)return;initialized=true;
 root.addEventListener('sala-joined',event=>showGroup(event.detail.group));
 root.addEventListener('sala-left',()=>showGroup('3A'));
 badge=doc.createElement('button');badge.type='button';badge.id='weather-badge';badge.className='weather-badge';badge.addEventListener('click',open);(doc.getElementById('world-ui')||doc.body).append(badge);
 dialog=doc.createElement('dialog');dialog.id='weather-dialog';dialog.setAttribute('aria-labelledby','weather-title');dialog.innerHTML=`<div class="dialog-top"><div><p class="eyebrow">NUEVO LAREDO · TAMAULIPAS</p><h2 id="weather-title">Clima y uniforme</h2></div><button id="weather-close" class="uniform-button" type="button" aria-label="Cerrar clima">✕ Volver</button></div><div class="weather-current"><strong id="weather-temperature">— °C</strong><span id="weather-condition"></span></div><p id="weather-details" role="status"></p><button id="weather-refresh" class="uniform-button" type="button">Actualizar clima real</button><hr><label class="weather-field">Uniforme<select id="weather-uniform-mode"><option value="auto">Automático por temperatura</option><option value="winter">Siempre de invierno</option><option value="daily">Uniforme del día</option></select></label><label class="weather-field">Usar invierno a esta temperatura o menos<div><input id="weather-threshold" type="number" min="0" max="30" step="1" inputmode="numeric" aria-label="Umbral de invierno en grados Celsius"><span> °C</span></div></label><p class="fine-print">18 °C es el umbral inicial del juego. Puedes ajustarlo a tu criterio.</p>
 <label class="weather-field">Martes · 3.º A<select id="weather-third"><option value="sport">Educación Física</option><option value="regular">Blanco y cuadros</option></select></label>
 <label class="weather-field">Jueves · 6.º B<select id="weather-sixth"><option value="sport">Educación Física</option><option value="regular">Blanco y cuadros</option></select></label>
 <p class="fine-print">Estos ajustes solo cambian lo que ves en este dispositivo. El uniforme de invierno se aplica a ambos grupos.</p>
 <p id="weather-uniform-status" class="weather-uniform-status"></p><details><summary>Probar efectos del clima</summary><p class="fine-print">La demostración es temporal y está identificada en pantalla.</p><label class="weather-field">Vista del clima<select id="weather-demo-mode"><option value="live">Clima real</option><option value="clear">Demo · Soleado, 24 °C</option><option value="cloudy">Demo · Nublado, 16 °C</option><option value="rain">Demo · Lluvia, 14 °C</option><option value="storm">Demo · Tormenta, 13 °C</option><option value="fog">Demo · Neblina, 10 °C</option><option value="snow">Demo · Nieve, 0 °C</option></select></label></details><p class="fine-print">Actualización cada 15 minutos. Datos meteorológicos: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Los efectos se muestran en exteriores; el uniforme también se conserva dentro del salón.</p>`;doc.body.append(dialog);
 $('weather-close').addEventListener('click',close);dialog.addEventListener('cancel',e=>{e.preventDefault();close();});$('weather-refresh').addEventListener('click',()=>{controller.setDemo(null);$('weather-demo-mode').value='live';void controller.refresh();});
 $('weather-uniform-mode').addEventListener('change',e=>controller.setSettings({uniform:e.target.value}));$('weather-threshold').addEventListener('change',e=>{if(e.target.value.trim()!==''&&Number.isFinite(e.target.valueAsNumber))controller.setSettings({threshold:e.target.valueAsNumber});else update();});
 for(const [,,id,preference] of peDays)$(id).addEventListener('change',e=>controller.setSettings({[preference]:e.target.value==='regular'}));
 $('weather-demo-mode').addEventListener('change',e=>controller.setDemo(e.target.value));
 update();void controller.refresh();root.setInterval(()=>{if(!doc.hidden)void controller.refresh();},REFRESH);root.addEventListener('online',()=>void controller.refresh());doc.addEventListener('visibilitychange',()=>{if(!doc.hidden&&Date.now()-controller.snapshot().lastAttempt>=REFRESH)void controller.refresh();});
 }
 // When the map is still open, closing the weather sheet must leave gameplay
 // paused. Recompute the controls once the parent dialog also closes.
 function afterMap(){options.onModalChange?.(false);}
 function open(){
  if(!initialized||dialog.open)return;
  lastFocus=doc.activeElement;
  const map=$('map-dialog');
  if(map?.open)map.addEventListener('close',afterMap,{once:true});
  dialog.showModal();options.onModalChange?.(true);$('weather-close').focus();
 }
 function close(){if(!dialog?.open)return;dialog.close();options.onModalChange?.(false);lastFocus?.focus?.({preventScroll:true});}
 function key(event){if(!dialog?.open)return false;const k=event.key?.toLowerCase();if(k==='escape'||((k===' '||k==='e')&&!/INPUT|SELECT/.test(doc.activeElement?.tagName))){if(!event.repeat)close();return true;}return root.SchoolKeyboard?.key(event,dialog,{defaultTarget:$('weather-close')})||false;}
 function pad({x,y,confirm,back,pause,timestamp=0}){if(back||pause){close();return;}const direction=Math.abs(x)>Math.abs(y)?(x<-.5?'ArrowLeft':x>.5?'ArrowRight':''):(y<-.5?'ArrowUp':y>.5?'ArrowDown':'');if(direction&&(direction!==padDirection||timestamp>=padTime)){key({key:direction,preventDefault(){}});padTime=timestamp+(direction===padDirection?160:320);}padDirection=direction;if(confirm)key({key:'Enter',preventDefault(){}});}
 let mistArtwork;
 function draw(ctx,width,height,time,{scene='outside',reducedMotion=false}={}){
  if(scene!=='outside'||!(width>0&&height>0))return;
  const {data,condition:current}=view;
  if(!data||current.id==='clear')return;
  const id=current.id,t=reducedMotion?0:(Number(time)||0);
  const wet=id==='rain'||id==='storm';
  const dim=id==='storm'?.24:id==='partly'?.045:.13;
  ctx.save();
  ctx.fillStyle='rgba(40,57,84,'+dim+')';
  ctx.fillRect(0,0,width,height);
  if(id==='fog'||wet){
   const strength=wet?rainStrength(data,id==='storm'):0;
   ctx.fillStyle=id==='fog'?'rgba(214,232,237,.18)':'rgba(56,103,130,.09)';
   ctx.fillRect(0,0,width,height);
   if(!mistArtwork)mistArtwork=mistTile(doc);
   drawMist(ctx,mistArtwork,width,height,t,id==='fog'?.52:.12+strength*.13);
   if(wet)drawRain(ctx,width,height,t,strength,reducedMotion);
  }else{
   const count=id==='partly'?3:5;
   for(let i=0;i<count;i++){
    const x=((i*width/count+t*8)%(width+300))-150,y=height*(.15+(i%3)*.22);
    ctx.fillStyle='rgba(221,230,240,.075)';
    ctx.beginPath();
    ctx.ellipse(x,y,180,55,0,0,Math.PI*2);
    ctx.fill();
   }
   if(id==='snow'){
    ctx.fillStyle='#ffffffbd';
    for(let i=0;i<(reducedMotion?20:65);i++){
     const x=(i*117+Math.sin(t+i)*12)%(width+20),y=(i*71+t*35)%(height+20);
     ctx.fillRect(x,y,3,3);
    }
   }
  }
  ctx.restore();
 }
 return {...controller,init,open,close,key,pad,isOpen:()=>!!dialog?.open,draw,utils:{condition,normalize,settings,winter,validateCache,formatTemperature}};
}
return {URL,REFRESH,STALE,DEFAULTS,configureUniforms,condition,normalize,settings,winter,validateCache,formatTemperature,createController,createBrowser};
});
