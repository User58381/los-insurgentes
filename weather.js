(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.SchoolWeather=api.createBrowser(root);})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const KEY='insurgentes-weather-v15',SETTINGS='insurgentes-weather-settings-v15',REFRESH=15*60*1000,STALE=45*60*1000;
const URL='https://api.open-meteo.com/v1/forecast?latitude=27.4763&longitude=-99.5164&current=temperature_2m,apparent_temperature,weather_code,precipitation,cloud_cover,is_day&temperature_unit=celsius&timezone=America%2FMatamoros&forecast_days=1';
const DEFAULTS={threshold:18,uniform:'auto',regular3A:false,regular6B:false};
function formatTemperature(value){return Number.isFinite(value)?value.toLocaleString('es-MX',{minimumFractionDigits:1,maximumFractionDigits:1})+' °C':'— °C';}
const CODES=new Set([0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99]);
function settings(raw){return {threshold:typeof raw?.threshold==='number'&&Number.isFinite(raw.threshold)?Math.max(0,Math.min(30,raw.threshold)):18,uniform:['auto','winter','daily'].includes(raw?.uniform)?raw.uniform:'auto',regular3A:raw?.regular3A===true,regular6B:raw?.regular6B===true};}
function condition(code,precipitation=0,cloud=0){if([95,96,99].includes(code))return {id:'storm',label:'Tormenta',icon:'⛈'};if([71,73,75,77,85,86].includes(code))return {id:'snow',label:'Nieve',icon:'❄'};if((code>=51&&code<=67)||[80,81,82].includes(code)||precipitation>0){
 const amount=rainStrength({code,precipitation},false);
 return {id:'rain',label:amount===1?'Lluvia intensa':amount===.35&&code>=51&&code<=57?'Llovizna':'Lluvia',icon:'🌧'};
}if([45,48].includes(code))return {id:'fog',label:'Niebla',icon:'🌫'};if(code===3||cloud>=80)return {id:'cloudy',label:'Nublado',icon:'☁'};if(code===1||code===2||cloud>=25)return {id:'partly',label:'Parcialmente nublado',icon:'⛅'};return {id:'clear',label:'Despejado',icon:'☀'};}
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
 function setDemo(id){const codes={clear:[24,0,0,5],partly:[21,2,0,45],cloudy:[16,3,0,100],drizzle:[17,51,.2,100],rain:[14,63,2,100],heavy:[12,65,6,100],storm:[13,95,7,100],fog:[10,45,0,100],snow:[0,73,.3,100]};const v=codes[id];demo=v?{temperature:v[0],feelsLike:v[0],code:v[1],precipitation:v[2],cloud:v[3],isDay:true,observation:'',receivedAt:now()}:null;emit();}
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
// One small texture for all skies. Gradients are built once, at 256×96 per row.
// The bright centre of the scene stays readable beneath the moving cloud banks.
function weatherAtlas(doc){
 const tile=doc.createElement('canvas');
 tile.width=256;tile.height=384;
 const brush=tile.getContext('2d');
 const puffs=[
  [9,54,54,18],[53,40,42,23],[92,51,61,21],[125,36,39,18],
  [157,48,60,26],[187,61,53,18],[219,42,54,19],[251,50,38,22]
 ];
 function gradient(x,y,rx,ry,inner,mid,outer){
  brush.save();brush.translate(x,y);brush.scale(rx,ry);
  const fill=brush.createRadialGradient(0,0,0,0,0,1);
  fill.addColorStop(0,inner);fill.addColorStop(.55,mid);fill.addColorStop(1,outer);
  brush.fillStyle=fill;brush.fillRect(-1,-1,2,2);brush.restore();
 }
 for(const [x,y,rx,ry] of puffs){
  for(const wrap of [-tile.width,0,tile.width]){
   if(x+wrap+rx<0||x+wrap-rx>tile.width)continue;
   gradient(x+wrap,y,rx,ry,'#edfbffe0','#bed7ed74','#cbdfee00');
  }
 }
 function edges(y,inner,mid,outer){
  brush.save();brush.beginPath();brush.rect(0,y,256,96);brush.clip();
  gradient(128,y+51,166,66,inner,mid,outer);brush.restore();
 }
 edges(96,'#173b5b54','#132e58a1','#0b1735ef');
 edges(192,'#cde5ee1a','#cde3f263','#e0f6fff0');
 gradient(128,336,126,46,'#fafaffea','#a8c9ff66','#728fff00');
 return tile;
}
function drawMist(ctx,tile,width,height,t,opacity,wind,full){
 const w=Math.round(Math.min(960,Math.max(370,width*.87)));
 const h=Math.round(Math.min(390,Math.max(136,height*(full?.47:.37))));
 const banks=full?4:2;
 for(let bank=0;bank<banks;bank++){
  const speed=(bank%2?-9:12+bank*3)*wind;
  const drift=(w+(t*speed+bank*w*.33)%w)%w;
  const y=height*(full?.075+bank*.29:.13+bank*.73)-h*.5+Math.sin(t*.23+bank)*10;
  ctx.globalAlpha=opacity*(full&&(bank===1||bank===2)?.63:1);
  for(let x=Math.floor(drift)-w;x<width;x+=w)ctx.drawImage(tile,0,0,256,95,x,y,w,h);
 }
 ctx.globalAlpha=1;
}

// Seeded positions make the same shower continuous across frames. Particle
// budgets depend on CSS area, never on the phone's hardware pixel ratio.
const MAX_RAIN=336;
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
const rainColors=['#a6dafa94','#cdf1ffcf','#f1fbffeb'];
function drawRain(ctx,width,height,t,strength,reducedMotion,storm){
 const density=(reducedMotion?.4:1)*(storm?1.16:1)*(.19+strength*.81);
 const count=Math.min(MAX_RAIN,Math.round((58+width*height/2060)*density));
 const slant=.09+strength*.28+(storm?.14:0)+Math.sin(t*1.7)*.073;
 ctx.lineCap='round';
 // Three fall speeds, with all strokes at one depth batched into a single path.
 for(let layer=0;layer<3;layer++){
  const travel=100+layer*47+strength*78;
  const tail=(6+layer*8)*(.53+strength*.82);
  const tempo=t*(1.25+strength*.54+layer*.15);
  ctx.lineWidth=.78+layer*.48;ctx.strokeStyle=rainColors[layer];ctx.beginPath();
  for(let i=layer;i<count;i+=3){
   const drop=drops[i],phase=(tempo*drop.speed+drop.phase)%1;
   if(phase>=.79)continue;
   const distance=(1-phase/.79)*travel;
   const x=drop.x*(width+travel*slant)-travel*slant+distance*slant;
   const y=drop.y*(height+travel)-distance;
   ctx.moveTo(x+tail*drop.size*slant,y-tail*drop.size);ctx.lineTo(x,y);
  }
  ctx.stroke();
 }
 // A drop and its expanding ripple share their landing point and phase.
 ctx.lineWidth=1.35;ctx.strokeStyle='#c6efffe8';ctx.beginPath();
 for(let i=1;i<count;i++){
  const layer=i%3;
  if(!layer)continue;
  const drop=drops[i],phase=(t*(1.25+strength*.54+layer*.15)*drop.speed+drop.phase)%1;
  if(phase<.79)continue;
  const travel=100+layer*47+strength*78;
  const x=drop.x*(width+travel*slant)-travel*slant,y=drop.y*(height+travel);
  if(y>height+6||x< -10)continue;
  const spread=(phase-.79)/.21,rx=(1.5+spread*7)*drop.size;
  ctx.moveTo(x+rx,y);ctx.ellipse(x,y,rx,rx*.31,0,0,Math.PI*2);
  if(spread<.6){
   const v=2+spread*5;
   ctx.moveTo(x-2,y-1);ctx.lineTo(x-v,y-v);
   ctx.moveTo(x+2,y-1);ctx.lineTo(x+v,y-v-1);
  }
 }
 ctx.stroke();
}
// A single local glow fades in and out, with no full-screen flashes.
function drawLightning(ctx,tile,w,h,t){
 const phase=t%8;
 if(phase>=1.4)return;
 const opacity=Math.sin(phase*Math.PI/1.4);
 const left=Math.floor(t/8)%2===0;
 const size=Math.min(w*.48,h*.37,330);
 ctx.save();ctx.translate(w*(left?.28:.72),0);ctx.scale(left?1:-1,1);
 ctx.globalAlpha=opacity*.68;
 ctx.drawImage(tile,0,288,256,96,-size*.93,-size*.8,size*1.75,size*1.76);
 ctx.scale(size/200,size/200);
 ctx.beginPath();ctx.moveTo(7,0);ctx.lineTo(-18,45);ctx.lineTo(-11,43);
 ctx.lineTo(-44,94);ctx.lineTo(-26,86);ctx.lineTo(-53,131);
 ctx.lineTo(-46,128);ctx.lineTo(-83,199);
 ctx.moveTo(-39,91);ctx.lineTo(-63,107);ctx.lineTo(-68,123);ctx.lineTo(-100,143);
 ctx.moveTo(-15,50);ctx.lineTo(6,74);ctx.lineTo(6,85);ctx.lineTo(33,107);
 ctx.lineJoin='round';ctx.strokeStyle='#9dbbff70';ctx.lineWidth=9;ctx.stroke();
 ctx.globalAlpha=opacity*.95;ctx.strokeStyle='#f6fbff';ctx.lineWidth=2.45;ctx.stroke();
 ctx.restore();
}
function drawSnow(ctx,width,height,t,reduced){
 const count=Math.min(208,Math.round((55+width*height/4400)*(reduced?.38:1)));
 const drift=t*9;
 for(let layer=0;layer<2;layer++){
  ctx.fillStyle=layer?'#ffffffef':'#e7f8ffad';ctx.beginPath();
  for(let i=layer;i<count;i+=2){
   const d=drops[i],r=(layer?2.6:1.4)*d.size;
   const x=(d.x*(width+46)+drift+Math.sin(t*d.speed+i)*17)%(width+46)-17;
   const y=(d.y*(height+14)+t*d.speed*(layer?63:36))%(height+14)-7;
   ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2);
   if(layer&&i%6===1){
    ctx.rect(x-r*2,y-.75,r*4,1.5);ctx.rect(x-.75,y-r*2,1.5,r*4);
   }
  }
  ctx.fill();
 }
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
 root.addEventListener('sala-left',()=>{
  showGroup('3A');
  // The next player at the cabinet should see the actual shared weather.
  $('weather-demo-mode').value='live';
  if(view.source==='demo')controller.setDemo(null);
 });
 badge=doc.createElement('button');badge.type='button';badge.id='weather-badge';badge.className='weather-badge';badge.addEventListener('click',open);(doc.getElementById('world-ui')||doc.body).append(badge);
 dialog=doc.createElement('dialog');dialog.id='weather-dialog';dialog.setAttribute('aria-labelledby','weather-title');dialog.innerHTML=`<div class="dialog-top"><div><p class="eyebrow">NUEVO LAREDO · TAMAULIPAS</p><h2 id="weather-title">Clima y uniforme</h2></div><button id="weather-close" class="uniform-button" type="button" aria-label="Cerrar clima">✕ Volver</button></div><div class="weather-current"><strong id="weather-temperature">— °C</strong><span id="weather-condition"></span></div><p id="weather-details" role="status"></p><button id="weather-refresh" class="uniform-button" type="button">Actualizar clima real</button><hr><label class="weather-field">Uniforme<select id="weather-uniform-mode"><option value="auto">Automático por temperatura</option><option value="winter">Siempre de invierno</option><option value="daily">Uniforme del día</option></select></label><label class="weather-field">Usar invierno a esta temperatura o menos<div><input id="weather-threshold" type="number" min="0" max="30" step="1" inputmode="numeric" aria-label="Umbral de invierno en grados Celsius"><span> °C</span></div></label><p class="fine-print">18 °C es el umbral inicial del juego. Puedes ajustarlo a tu criterio.</p>
 <label class="weather-field">Martes · 3.º A<select id="weather-third"><option value="sport">Educación Física</option><option value="regular">Blanco y cuadros</option></select></label>
 <label class="weather-field">Jueves · 6.º B<select id="weather-sixth"><option value="sport">Educación Física</option><option value="regular">Blanco y cuadros</option></select></label>
 <p class="fine-print">Estos ajustes solo cambian lo que ves en este dispositivo. El uniforme de invierno se aplica a ambos grupos.</p>
 <p id="weather-uniform-status" class="weather-uniform-status"></p><details><summary>Probar efectos del clima</summary><p class="fine-print">La demostración es temporal y está identificada en pantalla.</p><label class="weather-field">Vista del clima<select id="weather-demo-mode"><option value="live">Clima real</option><option value="clear">Demo · Soleado, 24 °C</option><option value="partly">Demo · Sol y nubes, 21 °C</option><option value="cloudy">Demo · Nublado, 16 °C</option><option value="drizzle">Demo · Llovizna, 17 °C</option><option value="rain">Demo · Lluvia, 14 °C</option><option value="heavy">Demo · Lluvia intensa, 12 °C</option><option value="storm">Demo · Tormenta, 13 °C</option><option value="fog">Demo · Neblina, 10 °C</option><option value="snow">Demo · Nieve, 0 °C</option></select></label></details><p class="fine-print">Actualización cada 15 minutos. Datos meteorológicos: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Los efectos se muestran en exteriores; el uniforme también se conserva dentro del salón.</p>`;doc.body.append(dialog);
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
 let atlas,sky,brush,lastSky=null;
 // Only the slow, soft lighting and cloud banks use this small surface.
 // Flakes, drops, ripples and the rest of the game keep their native timing.
 function backdrop(ctx,width,height,t,id,strength){
  const storm=id==='storm',fog=id==='fog',snow=id==='snow',partly=id==='partly';
  const tick=Math.floor(t*12);
  if(!atlas){
   atlas=weatherAtlas(doc);
   sky=doc.createElement('canvas');brush=sky.getContext('2d');
  }
  if(!lastSky||lastSky.tick!==tick||lastSky.width!==width||lastSky.height!==height||
     lastSky.id!==id||lastSky.strength!==strength){
   const ratio=Math.min(.5,460/Math.max(width,height));
   const w=Math.ceil(width*ratio),h=Math.ceil(height*ratio);
   if(sky.width!==w)sky.width=w;
   if(sky.height!==h)sky.height=h;
   brush.setTransform(w/width,0,0,h/height,0,0);
   brush.clearRect(0,0,width,height);
   brush.globalAlpha=storm?.93:strength?.38+strength*.39:fog?.81:snow?.56:partly?.15:.46;
   brush.drawImage(atlas,0,fog||snow?193:97,256,94,0,0,width,height);
   brush.globalAlpha=1;
   const opacity=fog?.82:strength?.13+strength*.16:snow?.38:partly?.27:.46;
   drawMist(brush,atlas,width,height,tick/12,opacity,storm?3:strength?2:1,fog||id==='cloudy');
   lastSky={tick,width,height,id,strength};
  }
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(sky,0,0,width,height);
 }
 function draw(ctx,width,height,time,{scene='outside',reducedMotion=false}={}){
  if(scene!=='outside'||!(width>0&&height>0))return;
  const {data,condition:current}=view;
  if(!data||current.id==='clear')return;
  const id=current.id,t=reducedMotion?0:(Number(time)||0);
  const storm=id==='storm',wet=storm||id==='rain';
  const strength=wet?rainStrength(data,storm):0;
  ctx.save();
  backdrop(ctx,width,height,t,id,strength);
  if(storm&&!reducedMotion)drawLightning(ctx,atlas,width,height,t);
  if(wet)drawRain(ctx,width,height,t,strength,reducedMotion,storm);
  if(id==='snow')drawSnow(ctx,width,height,t,reducedMotion);
  ctx.restore();
 }
 return {...controller,init,open,close,key,pad,isOpen:()=>!!dialog?.open,draw,utils:{condition,normalize,settings,winter,validateCache,formatTemperature}};
}
return {URL,REFRESH,STALE,DEFAULTS,configureUniforms,condition,normalize,settings,winter,validateCache,formatTemperature,createController,createBrowser};
});
