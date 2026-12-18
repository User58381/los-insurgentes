const shapes={
  back:'<path d="m14 5-7 7 7 7m-7-7h14"/>',
  go:'<path d="m10 5 7 7-7 7"/>',
  play:'<path fill="currentColor" d="M6 4v16l14-8Z"/>',
  cup:'<path d="M6 3h12v6q0 6-6 6T6 9ZM6 5H2q0 7 6 7m10-7h4q0 7-6 7M12 15v5m-5 1h10"/>',
  group:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2q0-5 7-5t7 5v2M16 5q3 0 3 3t-3 3m1 4q5 0 5 5"/>',
  shirt:'<path d="M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z"/>',
  cloud:'<path d="M6 19h12a4.5 4.5 0 0 0 .5-9A6.8 6.8 0 0 0 5 9.4 4.9 4.9 0 0 0 6 19Zm3-6 2 2 4-4"/>',
  coin:'<path d="M8 2h8l6 6v8l-6 6H8l-6-6V8Zm4 5 1 3 4 1-3 2v4l-2-2-3 2 1-4-3-2 4-1Z"/>',
  music:'<path d="M9 17V6l12-3v12M9 9l12-3"/><ellipse cx="6" cy="18" rx="3" ry="2.6"/><ellipse cx="18" cy="16" rx="3" ry="2.6"/>',
  stop:'<path fill="currentColor" stroke="none" d="M5 5h14v14H5z"/>',
  sound:'<path d="M3 9h4l5-5v16l-5-5H3Zm13-1q4 4 0 8m3-11q7 7 0 14"/>',
  settings:'<path d="M3 6h6m4 0h8M3 12h11m5 0h2M3 18h4m4 0h10"/><circle cx="11" cy="6" r="2"/><circle cx="17" cy="12" r="2"/><circle cx="9" cy="18" r="2"/>',
  bolt:'<path d="M14 2 4 14h7l-1 8 10-13h-7Z"/>',
  flag:'<path d="M4 21V4c7-4 9 5 17 0v10c-8 5-10-4-17 0"/>',
  floor:'<path d="M3 3h18v18H3Zm0 9h18M12 3v18"/><path d="M7 8h1m8 8h1"/>',
  roller:'<path d="m3 21 2-6L17 3q4-1 4 4L9 19ZM5 15l4 4m5-13 4 4"/>',
  check:'<path d="m4 12 6 6L21 6"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
  clock:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  jump:'<path d="m4 12 8-8 8 8M12 5v13M5 21h14"/>',
  spin:'<path d="M20 9a8 8 0 1 0 0 7m0-12v6h-6"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9q0-3 3-3 3 0 3 3 0 2-3 4v1m0 3v.5"/>'
};
const icon=id=>`<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.28" stroke-linecap="round" stroke-linejoin="round">${shapes[id]||''}</svg>`;
const owl=`<svg class="cp-tiza" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
<path fill="#293158" d="M7 6h13v5h24V6h13v16h5v28h-6v7h-9v5H36v-5h-8v5H17v-5H8v-8H2V22h5Z"/>
<path fill="#c06e46" d="M11 10h6v5h30v-5h6v43H11Z"/><path fill="#ffdc9d" d="M17 20h30v29H17z"/>
<path fill="#ffc536" d="M19 55h7v4h-7zm19 0h7v4h-7z"/>
<g stroke="#20284a" stroke-width="4" fill="#fff9e8"><circle cx="21" cy="29" r="10"/><circle cx="43" cy="29" r="10"/></g>
<path fill="#242349" d="M19 26h6v8h-6zm20 0h6v8h-6z"/><path fill="#ff9527" d="M27 36h10l-5 8Z"/>
<path fill="#fff" d="M18 26h3v3h-3zm21 0h3v3h-3z"/></svg>`;
const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const clock=ms=>{const n=Math.max(0,Math.ceil(ms/1000));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
const games=['cup','race','floor','roller'],glyphs=['cup','flag','floor','roller'];
const title=['Copa completa','Carrera de la corona','¡Piso o plop!','El rodillo desatado'];
const summary=['Tres pruebas, una corona','Resuelve, corre y salta los obstáculos','Párate sobre el resultado','Contesta y salta el lápiz'];
const moods=['sun','sky','mint','berry'];
const issues={offline:'Sin conexión. Puedes practicar con CPU.',busy:'Termina tu otra partida antes de entrar.',
  waiting:'Falta un compañero. También puedes completar con CPU.',changed:'Tu vestidor cambió en otro dispositivo.',
  full:'Ya se llenaron las plazas.',late:'Ya salieron. Puedes invitar a la siguiente.',
  time:'Esta prueba ya no cabe en tu turno.',closed:'La sala se cerró. Puedes volver a invitar.',
  other:'Tu juego se abrió en otro dispositivo.',invite:'Hay otra invitación disponible.',
  guest:'El pase de invitado te permite probar los trajes.',balance:'Sigue estudiando en los juegos de la escuela para ganar más puntos.',
  locked:'Todavía no tienes ese artículo.',wait:'Espera unos segundos antes de volver a invitar.',
  teacher:'Solo el maestro puede ajustar este nivel.',invalid:'Revisa tu selección.'};
function action(key,label,style='',more=''){
  return `<button type="button" data-cp="${key}" class="cp-btn ${style}" ${more}>${label}</button>`;
}
function card(key,symbol,label,small,tone='sun',extra=''){
  return action(key,`<span class="cp-stamp">${icon(symbol)}</span><span><b>${label}</b><small>${small}</small></span>${icon('go')}`,'cp-card cp-'+tone,extra);
}
const check=(key,label,on,disabled=false)=>action(key,`<span>${label}</span><i>${on?icon('check'):''}</i>`,
  'cp-check',`aria-pressed="${on}" ${disabled?'disabled':''}`);
const stamp=(key,symbol,label)=>action(key,icon(symbol),'cp-tool',`aria-label="${label}" title="${label}"`);

function shell(){
  const d=document.createElement('dialog');
  d.id='copa';d.className='notranslate';d.translate=false;
  d.setAttribute('aria-label','Copa Insurgente 3D');d.dataset.juego='';
  d.innerHTML=`<div class="cp-layout">
    <div class="cp-stage">
      <canvas class="cp-world" aria-label="Pista 3D de la Copa"></canvas><canvas class="cp-signs" aria-hidden="true"></canvas>
      <div class="cp-brand"><span>★ &nbsp; LOS INSURGENTES &nbsp; ★</span><strong>COPA <em>3D</em></strong><b>¡Sumas y tumbos!</b></div>
      <div class="cp-rotate" hidden>${stamp('left','back','Girar a la izquierda')}${action('tryJump','Probar salto','cp-pill')}${stamp('right','go','Girar a la derecha')}</div>
      <div class="cp-strip" hidden></div>
    </div>
    <section class="cp-page" aria-label="Menú de la Copa"></section>
    <div class="cp-nav">
      ${action('back',icon('back')+'<span>Juegos</span>','cp-back')}
      <div class="cp-tools">${stamp('music','music','Música')}${stamp('fx','sound','Efectos')}${stamp('settings','settings','Ajustes')}</div>
    </div>
    <div class="cp-hud" hidden>
      <header class="cp-score"><b class="cp-time"></b><div class="cp-soundbar"></div><div class="cp-equation" role="status"></div><b class="cp-progress"></b></header>
      <div class="cp-meter"><i></i></div>
      <div class="cp-warning" hidden></div>
      <div class="cp-countdown" hidden></div>
      <div class="cp-prompt" hidden></div>
      <div class="cp-paths" role="group" aria-label="Toca un número para correr hacia él" hidden>
        ${Array.from({length:16},(_,i)=>`<button type="button" data-lane="${i}" aria-pressed="false" aria-label="Carril ${i+1}"></button>`).join('')}
      </div>
      <div class="cp-controls">
        <div class="cp-stick" role="group" aria-label="Palanca para correr"><i></i><span>▲</span><span>▶</span><span>▼</span><span>◀</span></div>
        <button type="button" class="cp-brake" hidden aria-label="Dejar de correr">PARAR</button>
        <div class="cp-options" role="group" aria-label="Elige el resultado" hidden></div>
        <button type="button" class="cp-jump">${icon('jump')}<b>SALTAR</b></button>
        <div class="cp-bench" hidden></div>
      </div>
      <div class="cp-instructions"></div>
      ${action('pause',icon('close'),'cp-pause','aria-label="Salir de la prueba"')}
    </div>
    <div class="cp-flyover" hidden></div>
    <div class="cp-message" role="status" hidden></div>
    <div class="cp-confirm" hidden></div>
  </div>`;
  return d;
}
export function createCup(all,{source,music,link=null,entry={},demo=false,cabinet=false,onClose}){
  const {M,Q,A,S,Input,Net,Sound}=all;
  const root=shell(),events=new AbortController(),{signal}=events,options={signal};
  const el=name=>root.querySelector('.cp-'+name);
  const page=el('page'),nav=el('nav'),hud=el('hud'),optionsBox=el('options'),note=el('message');
  const tool=id=>root.querySelector('[data-cp="'+id+'"]');
  const text=(node,value)=>{if(node.textContent!==String(value))node.textContent=value;};
  const set=(n,v)=>{if(n.hidden===v)n.hidden=!v;};
  const remains=()=>cabinet?Math.max(0,window.schoolTurnLeft?.(window)??0):Infinity;
  const pref={music:true,fx:true,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    vibration:false,contrast:false,light:false};
  for(const key of Object.keys(pref)){
    try{const val=localStorage.getItem('copa-3d-'+key);if(val)pref[key]=val==='1';}catch{}
  }
  document.body.append(root);
  root.showModal();
  let scene;
  try{scene=S.createScene(el('world'),el('signs'),all,source);}
  catch{
    root.close();root.remove();link?.close();throw Error('No se pudo iniciar el motor 3D.');
  }
  let screen='home',previousPage='home',disposed=false,lastSound='',lastState='',lastTick=0;
  let jumpAt=-10000,lastRender=0,drag=null,rotation=Math.PI,mobileTick=-1,entered=false;
  let renderFailures=0,slow=0,adapt=false,missed=false,query=0,loading=!!link;
  let popup='',toastEnd=0,paused=false,away=false,selected='',outfit=null;
  let reviewed='';
  let portrait=false,activeId='',cycle='',rollingPick=-1,lastEffect='',answerAt=0,localPractice='';
  let difficulty=link?.group==='6B'?'6B':'3A',mixed=false,selectedGame='cup',slots=12,fill=true;
  let fast=cabinet,test=demo,avatar=false,invite=entry.invite||null;
  let online=!!link,teacher='',resume=null,settings=A.TEACHING,savedQuery=0,savingGear=false;
  let wallet={balance:0,earned:0,spent:0,items:[],saving:false,canGold:false,gear:'',pet:'',gold:false,rev:0};
  const sound=Sound.createSound(music,pref);
  const format=()=>fast?'flash':'normal';
  const adjustable=()=>demo||link?.role!=='student';
  const isGame=()=>screen==='game';
  const live=()=>isGame()&&!popup&&!away&&play.current()?.phase==='play';
  const play=Net.createPlay(all,link,receive,notice);
  const input=Input.controls(root,{motor:M,tap:()=>{sound.fx('pick');vibrate(9);},send:play.input,state:play.current,live,back,answer,jump,skip:play.skip},signal);
  const me=()=>({alias:'Tú',girl:source.actor?source.actor.style==='girl':avatar,group:link?.group||difficulty,
    role:link?.role||'student',gold:wallet.gold,gear:wallet.gear,pet:wallet.pet});
  function preferences(){
    for(const k of ['fx','music']){
      const btn=tool(k),enabled=pref[k]&&music.enabled;
      btn.setAttribute('aria-pressed',String(enabled));
      const what=k==='music'?'música':'efectos';
      btn.setAttribute('aria-label',(enabled?'Silenciar ':'Activar ')+what);
    }
    root.classList.toggle('cp-contrast',pref.contrast);
    root.classList.toggle('cp-reduce',pref.reduced);
  }
  function toast(s,ms=3000){
    if(!s)return;
    toastEnd=performance.now()+ms;text(note,s);note.hidden=false;
  }
  function changeMusic(key){
    if(key!==lastSound){lastSound=key;sound.music(key);}
  }
  function vibrate(ms){
    if(pref.vibration&&!pref.reduced&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(ms);
  }
  function jump(){
    const me=play.current()?.p;
    if(!me||me.out||me.fx||me.finish)return;
    if(me.on||me.coyote>0){sound.fx('jump');vibrate(14);}
  }
  function answer(i){
    const s=play.current();
    if(!s||s.phase!=='play')return;
    if(s.p.out){
      if(i>=optionsBox.children.length||s.locked)return;
      localPractice=optionsBox.children[i]?.dataset.value||'';
    }else if(s.stage===2&&i<3){
      rollingPick=i;answerAt=performance.now();
    }else return;
    for(const [j,b] of [...optionsBox.children].entries())b.setAttribute('aria-pressed',String(j===i));
    sound.fx('pick');vibrate(9);
  }
  function changeScreen(name,body='',titleText='Juegos'){
    if(screen==='wardrobe'&&name!=='wardrobe')sound.stopNotice();
    screen=name;root.dataset.view=name;
    const bar=el('soundbar');
    if(name==='game')bar.append(tool('music'),tool('fx'));
    else if(bar.childElementCount)el('tools').prepend(tool('music'),tool('fx'));
    set(page,name!=='game');set(nav,name!=='game');set(hud,name==='game');
    set(el('brand'),name==='home');set(el('rotate'),name==='wardrobe'||name==='tutorial');
    set(el('strip'),name==='result'||name==='podium');
    text(tool('back').querySelector('span'),titleText);
    if(name!=='game'){
      const oldFocus=page.contains(document.activeElement)?document.activeElement.dataset.cp:null;
      const offset=page.scrollTop;
      page.innerHTML='<div class="cp-paper">'+body+'</div>';
      page.scrollTop=oldFocus?offset:0;
      const target=oldFocus&&[...page.querySelectorAll('button')].find(b=>b.dataset.cp===oldFocus&&!b.disabled);
      (target||(name==='wardrobe'&&page.querySelector('.cp-equip button:enabled'))||page.querySelector('[data-first]:not(:disabled),button:not(:disabled)'))?.focus({preventScroll:true});
      if(!['result','podium'].includes(name))changeMusic('bonus');
    }else{
      page.replaceChildren();
      root.focus({preventScroll:true});
    }
    lastRender=0;
  }
  function confirm(id,body,yes='Continuar',no='Volver'){
    if(screen==='wardrobe')sound.stopNotice();
    input.clear();play.clear();popup=id;
    paused=play.isLocal();el('page').inert=true;hud.inert=true;nav.inert=true;
    const p=el('confirm');p.hidden=false;
    p.innerHTML=`<section role="alertdialog" aria-modal="true" aria-label="Confirmar">${owl}${body}
      <div class="cp-row">${action('cancel',no,'cp-neutral')}${action('yes',yes,'cp-sun')}</div></section>`;
    tool('cancel').focus({preventScroll:true});
    if(paused)sound.suspend(true);
  }
  function cancel(){
    popup='';paused=false;el('confirm').hidden=true;el('confirm').replaceChildren();
    el('page').inert=false;nav.inert=false;hud.inert=false;
    if(!away)sound.suspend(false);
    if(!isGame())(page.querySelector('button[data-first]')||page.querySelector('button:enabled'))?.focus({preventScroll:true});
  }
  const kicker=s=>`<p class="cp-kicker">${s}</p>`;
  const level=()=>difficulty==='6B'?'6.º B':'3.º A';
  const modeName=(group=difficulty)=>settings[group]?.subtract!==false?'Sumas y restas':'Sumas';
  const normalInfo=()=>modeName()+' hasta '+A.basicLimit(difficulty,settings[difficulty]||A.TEACHING[difficulty]);
  const status=()=>demo?'Práctica · '+level()+' · Sin premios':online?level()+' · '+(mixed?'Mixto':modeName()):'Práctica local · Sin conexión';
  const walletText=()=>wallet.saving?`<span class="cp-amount">${icon('coin')} ${wallet.balance} pts</span>`:'';
  function fits(game,f){
    return !cabinet||Q.canFit(game,f,remains());
  }
  function durationLabel(game,f){
    return 'Hasta '+clock(Q.duration(game,f));
  }
  function trialFormat(game){
    if(!test)return fits(game,format())?format():'short';
    return fits(game,'practice')?'practice':'drill';
  }
  function home(){
    selected='';outfit=null;test=demo||!online;rotation=Math.PI;
    const canCup=fits('cup',test?'practice':format()),ready=!loading;
    const hasInvite=invite&&invite.until>performance.now();
    const primary=resume?card('resume','spin','Retomar partida','Volver a la pista','sun'):
      canCup?card('now','play','Jugar ya',(test?'Ensayo con CPU':fast?'Copa exprés · 11 CPU':'Copa completa · 11 CPU'),
      'sun',ready?'data-first':'disabled'):card('quick','bolt','Prueba corta','Elige una que quepa en tu turno','sun','data-first');
    const invitation=hasInvite?card('invite','group','Ver invitación',title[games.indexOf(invite.game)]+' · '+invite.count+' en sala','mint'):'';
    const friends=demo?card('avatar','group','Cambiar monito',avatar?'Ahora juegas como niña':'Ahora juegas como niño','sky'):
      !online&&ready?card('retry','spin','Reconectar','Volver a buscar la sala','sky'):
      card('friends','group','Con amigos','Invita a 3.º A y 6.º B','sky',online&&ready?'':'disabled');
    const footer=cabinet?'<div class="cp-turn"></div>':`<p class="cp-caption">${status()}</p>`;
    changeScreen('home',`<header class="cp-heading">${kicker('Los Insurgentes')}${walletText()}</header>
      <h1>Copa Insurgente <em>3D</em></h1>
      <div class="cp-stack">${invitation}${primary}${friends}
      ${canCup||resume?card('quick','bolt','Prueba rápida','Elige pista o practica','mint'):''}
      ${card('dress','shirt','Vestidor 3D','Trajes con puntos de la escuela','berry')}</div>
      <div class="cp-foot">${action('tutorial',icon('help')+' Ensayar salto','cp-link')}${footer}</div>`,demo?'Salir':'Juegos');
    turn();
  }
  function turn(){
    if(!cabinet)return;
    const l=remains(),tag=el('turn');
    if(tag)text(tag,'Tu turno · '+clock(l));
    if(!entered||popup)return;
    if(screen==='home'&&tool('now')&&!fits('cup',test?'practice':format()))home();
    if(screen==='quick')for(let i=1;i<4;i++){
      const btn=tool('pick'+i),f=trialFormat(games[i]);
      if(btn){btn.disabled=!fits(games[i],f);text(btn.querySelector('small'),btn.disabled?'Ya no cabe en tu turno':durationLabel(games[i],f));}
    }
    if(screen==='friends')tool('create').disabled=l<Q.duration(selectedGame,format())+5900;
    if(screen==='invitation'&&tool('accept')&&invite){
      tool('accept').disabled=l<Q.duration(invite.game,invite.format)+4500+Math.max(0,invite.until-performance.now());
    }
  }
  function levelControl(){
    return adjustable()?`<div class="cp-segment" aria-label="Nivel de práctica">
      ${action('grade3','3.º A','',`aria-pressed="${difficulty==='3A'}"`)}
      ${action('grade6','6.º B','',`aria-pressed="${difficulty==='6B'}"`)}</div>`:'';
  }
  function quick(){
    const tracks=games.slice(1).map((g,i)=>{
      const f=trialFormat(g),good=fits(g,f);
      return card('pick'+(i+1),glyphs[i+1],title[i+1],good?(cabinet?durationLabel(g,f):summary[i+1]):'Ya no cabe en tu turno',
        moods[i+1],good?'':'disabled');
    }).join('');
    changeScreen('quick',`${kicker(status())}<h2>Prueba rápida</h2>
      ${!demo&&online?`<div class="cp-segment">${action('rated',wallet.saving?'Con puntos':'En línea','',`aria-pressed="${!test}"`)}
      ${action('try','Práctica','',`aria-pressed="${test}"`)}</div>`:''}
      ${levelControl()}${mixed?'':'<p class="cp-caption">'+normalInfo()+'</p>'}
      <div class="cp-stack">${tracks}</div>
      ${check('mixed','Operaciones mixtas',mixed)}
      <p class="cp-caption">${test?'Más tiempo y ayuda. Puedes caer sin quedar fuera.':wallet.saving?'Juega contra CPU. Tu sesión valida los premios.':'Como invitado puedes jugar sin acumular premios.'}</p>
      <div class="cp-turn"></div>`,'Menú');turn();
  }
  function friends(){
    if(!online){toast(issues.offline);return;}
    if(cabinet&&!fits(selectedGame,'flash'))selectedGame=['race','floor','roller'].find(g=>fits(g,'flash'))||'roller';
    changeScreen('friends',`${kicker('Partidas · '+level())}<h2>Con amigos</h2>
      ${levelControl()}
      <div class="cp-grid">${games.map((g,i)=>action('game'+i,icon(glyphs[i])+title[i],
        'cp-choice',`aria-pressed="${selectedGame===g}" ${fits(g,format())?'':'disabled'}`)).join('')}</div>
      <div class="cp-row cp-players"><strong>${slots} plazas</strong>${action('fewer','−','cp-neutral','aria-label="Quitar plaza" '+(slots===2?'disabled':''))}
      ${action('more','+','cp-neutral','aria-label="Agregar plaza" '+(slots===Q.LIMIT?'disabled':''))}</div>
      ${check('fill','Completar con CPU',fill)}
      ${!cabinet?check('fast','Exprés · Para maquinita',fast):''}
      ${check('mixed','Operaciones mixtas',mixed)}
      ${action('create',icon('group')+' Invitar a jugar','cp-sun cp-full','data-first')}
      <p class="cp-caption">${durationLabel(selectedGame,format())} · ${mixed?'Operaciones mixtas':normalInfo()} · Solo entran quienes acepten.</p><div class="cp-turn"></div>`,'Menú');
    turn();
  }
  function invitation(){
    if(!invite||invite.until<=performance.now()){home();toast(issues.late);return;}
    const name=title[games.indexOf(invite.game)];
    changeScreen('invitation',`${kicker('Invitación de Partidas')}<h2>¿Jugamos juntos?</h2>
      <div class="cp-info">${owl}<div><strong>${name}</strong>
      <p>${invite.count} de ${invite.slots} plazas · ${invite.mixed?'Mixto':modeName()}</p>
      <p>${durationLabel(invite.game,invite.format)} ${invite.format==='flash'?'· Exprés':''}</p></div></div>
      ${levelControl()}<p class="cp-starts"></p>
      ${action('accept','Unirme','cp-sun cp-full','data-first')}
      ${action('home','Ahora no','cp-link cp-full')}
      <div class="cp-turn"></div>`,'Menú');turn();
    if(tool('accept').disabled)toast('Esta partida no cabe en tu turno. Elige una prueba corta.');
  }
  function lobby(s){
    const total=s.roster.length,count=s.slots-total;
    const roster=Array.from({length:s.slots},(_,i)=>{
      const r=s.roster[i];
      return `<span class="${r?'cp-human':''}">${r?icon('group'):''}${r?esc(i===s.slot?'Tú':r.alias):s.fill?'CPU':'Libre'}</span>`;
    }).join('');
    changeScreen('lobby',`${kicker(s.format==='flash'?'Copa exprés':'Sala en línea')}
      <h2>${title[games.indexOf(s.game)]}</h2>
      <div class="cp-row cp-counts"><b>${total} en línea</b><span>${s.fill?count+' CPU':count+' libres'}</span></div>
      <div class="cp-roster">${roster}</div>
      <p class="cp-caption">${s.fill?'Quien entre tomará el lugar de una CPU.':'Se necesitan dos personas para salir.'}</p>
      <p class="cp-starts" data-until="${performance.now()+s.starts-s.now}"></p>
      ${s.host?action('start','¡Empezar!','cp-sun cp-full','data-first '+(!s.fill&&total<2?'disabled':'')):''}
      ${action('quit','Salir de la sala','cp-link cp-full')}`,'Menú');
  }
  const selectedItem=()=>Q.CATALOG.find(([id])=>id===selected);
  function chooseGear(id){
    if(!Q.CATALOG.some(([k])=>id===k))return;
    if(wallet.saving&&outfit.pet&&!wallet.items.includes(outfit.pet))outfit.pet=wallet.pet;
    selected=id;outfit={...outfit,gear:id};wardrobe();
  }
  const costs=()=>Q.CATALOG.map((item,i)=>({item,i}))
    .sort((a,b)=>a.item[2]-b.item[2]).map(({item:[id,name,price],i})=>{
    const have=wallet.items.includes(id),worn=wallet.gear===id;
    return action('item'+i,`<b>${name}</b><small>${worn?'Equipado':price===0?'Regalo · Gratis':have?'Tuyo':price+' pts'}</small>`,
      'cp-item'+(price===0?' cp-gift':''),`aria-pressed="${selected===id}"`);
  }).join('');
  let readingNotice=false;
  function updateNotice(){
    const button=tool('readNotice');if(!button)return;
    const label=readingNotice?'Detener el aviso':'Escuchar el aviso de los trajes';
    button.setAttribute('aria-label',label);button.title=label;
    button.dataset.reading=String(readingNotice);
    button.innerHTML=icon(readingNotice?'stop':'sound')+(readingNotice?'Parar':'Oír');
  }
  function readNotice(manual=false){
    if(readingNotice){sound.stopNotice();return;}
    if(!music.enabled||!pref.fx){
      if(manual)toast(music.enabled?'Activa los efectos para escuchar el aviso.':'Activa el sonido en el mapa para escuchar el aviso.');
      return;
    }
    readingNotice=true;updateNotice();
    void sound.speakNotice(failed=>{
      readingNotice=false;
      if(disposed||screen!=='wardrobe')return;
      updateNotice();
      if(failed&&manual)toast('No se pudo escuchar. Vuelve a tocar Oír.');
    });
  }
  function wardrobe(){
    const entering=screen!=='wardrobe'&&screen!=='settings';
    if(!outfit)outfit={gear:wallet.gear,pet:wallet.pet,gold:wallet.gold};
    const item=selectedItem();
    const own=!item||item[2]===0||wallet.items.includes(selected);
    const changed=!matches(outfit,wallet);
    const partner=['owl','penguin'].includes(selected),can=wallet.saving&&online;
    changeScreen('wardrobe',`<header class="cp-heading"><h2>Vestidor 3D</h2>${can?`<span class="cp-cloud" title="Tus puntos y trajes se guardan con tu perfil escolar.">${icon('cloud')} ${savingGear?'Guardando…':'En la nube'}</span>`:''}</header>
      <section class="cp-study" aria-label="Cómo conseguir trajes">
        <div class="cp-study-line">${action('readNotice','','cp-voice')}
          <p><strong>¡Todo es gratis!</strong> No se utiliza dinero real. Consigue tus trajes con puntos que ganas aprendiendo y jugando.</p>
        </div>
        ${can?`<div class="cp-balance"><div>Has ganado<b>${wallet.earned} pts</b></div>
          <div>Te quedan<b>${wallet.balance} pts</b></div></div>`:
          '<p class="cp-sample">En la práctica puedes probar todos los trajes sin usar puntos.</p>'}
      </section>
      <div class="cp-equip">
        ${item?`<strong>${item[1]}${item[2]===0?'<span class="cp-ribbon">Regalo · 0 pts</span>':''}</strong>`:'<strong>Uniforme escolar</strong>'}
        <div class="cp-row">${can?own?action('saveGear',changed?'Equipar':'Equipado','cp-sun',changed&&!savingGear?'':'disabled'):
        action('buy','Canjear · '+item[2]+' pts','cp-sun',!savingGear&&wallet.balance>=item[2]?'':'disabled'):action('tryGear','Probar en pista','cp-sun')}
        ${action('undress','Quitar','cp-neutral')}</div>
        ${item&&!own&&can&&wallet.balance<item[2]?`<small>${item[2]-wallet.balance===1?'Te falta 1 punto':'Te faltan '+(item[2]-wallet.balance)+' puntos'}. ¡Sigue estudiando para ganarlos!</small>`:''}
      </div>
      <div class="cp-items">${costs()}</div>
      ${partner?check('pet',selected==='owl'?'Mini Tiza':'Mini Copito',outfit.pet===selected):''}
      ${wallet.canGold?check('gold','Traje de oro',outfit.gold):'<p class="cp-caption">El oro se gana en la escuela.</p>'}
      ${action('reset','Restaurar uniforme','cp-link cp-full')}
      <p class="cp-caption">${can?'Entra con tu mismo ID en otro celular para encontrar tus trajes y puntos. ':''}Tu traje del patio se queda igual.</p>`,'Menú');
    updateNotice();
    if(entering)readNotice();
  }
  // El navegador solo muestra la última respuesta del perfil. Una lectura al
  // volver evita pisar una compra o una selección de otro dispositivo.
  const matches=(a,b)=>a.gear===b.gear&&a.pet===b.pet&&a.gold===b.gold;
  async function refreshWallet(){
    if(disposed||savingGear||!wallet.saving||!online||loading||popup||!['home','wardrobe'].includes(screen))return;
    const stamp=++savedQuery;
    try{
      const data=await link.call({op:'info'});
      if(disposed||savedQuery!==stamp||popup||!['home','wardrobe'].includes(screen)||!data.wallet)return;
      const w=data.wallet,changed=wallet.rev!==w.rev||!matches(wallet,w);
      const update=changed||w.balance!==wallet.balance||w.canGold!==wallet.canGold||w.items.length!==wallet.items.length;
      if(!update)return;
      const preview=outfit&&!matches(outfit,wallet);
      wallet=w;
      if(screen==='wardrobe'){
        if(!preview){selected=wallet.gear;outfit=null;}
        else if(!w.canGold)outfit.gold=false;
        wardrobe();
      }else home();
      toast('¡Tu perfil se actualizó!',1600);
    }catch{/* La compra siempre se valida de nuevo en el servidor. */}
  }
  async function transact(op){
    if(savingGear||!online||!wallet.saving)return;
    const item=selected,stamp=++savedQuery;
    const cmd=op==='buy'?{op,item}:{op,...outfit,rev:wallet.rev};
    savingGear=true;
    const btn=tool(op==='buy'?'buy':'saveGear');
    if(btn){btn.disabled=true;text(btn,'Guardando…');}
    let response;
    try{
      try{response=await link.call(cmd);}
      catch{
        // Puede haberse perdido el acuse después del cobro. Consulta sin
        // repetir la escritura ni conceder nada en local.
        if(disposed||savedQuery!==stamp)return;
        const {wallet:w}=await link.call({op:'info'});
        const ok=op==='buy'?w.items.includes(item):matches(cmd,w);
        response={wallet:w,issue:ok?'':'unconfirmed'};
      }
      if(disposed||savedQuery!==stamp)return;
      if(response.wallet)wallet=response.wallet;
      if(response.issue){
        if(response.issue==='changed'){selected=wallet.gear;outfit=null;}
        toast(issues[response.issue]||'No se guardó el cambio. Vuelve a intentarlo.');
      }else{
        sound.fx(op==='buy'?'prize':'coin');
        toast(op==='buy'?`¡Ya es tuyo! Te quedan ${wallet.balance} pts. Toca Equipar.`:'¡Listo! Guardamos tu atuendo en la nube.');
      }
    }catch{if(!disposed)toast('Sin confirmación. Abre el vestidor para consultar tu saldo.');}
    finally{savingGear=false;if(!disposed&&screen==='wardrobe')wardrobe();}
  }
  function tutorial(){
    changeScreen('tutorial',`${kicker('Entrenamiento de Tiza')}<h2>¡A saltar!</h2>
      <div class="cp-info">${owl}<p>Espera a que se acerque el lápiz y toca <strong>SALTAR</strong>. En este ensayo te levantas si te caes.</p></div>
      <p>En la carrera, toca el número de tu respuesta. Tu personaje corre hacia él. Toca <b>PARAR</b> o mueve la palanca para cambiar el rumbo.</p>
      <p>En ¡Piso o plop!, toca la casilla a la que quieres ir y quédate encima.</p>
      <p>Con teclado elige con 1, 2 o 3 y salta con espacio. En mando, salta con A.</p>
      ${action('tryJump',icon('jump')+' Ver el salto','cp-sky cp-full')}
      ${action('drill','Ensayar en el rodillo','cp-sun cp-full',fits('roller','drill')?'':'disabled')}
      ${action('home','Ya sé saltar','cp-link cp-full')}`,'Menú');jumpAt=performance.now();
  }
  let plan=null;
  function preferencesPage(){
    const names={carry:'Llevadas y préstamos',subtract:'Restas',product:'Tablas',divide:'División exacta',decimal:'Decimales'};
    let tuning='';
    if(teacher){
      plan??={...settings[teacher]};
      const ranges=teacher==='3A'?[20,50,99]:[99,199,499,999];
      tuning=`<div class="cp-level">${kicker('Solo docente · '+teacher)}
        <strong>Máximo en operaciones mixtas</strong><div class="cp-segment">${ranges.map(n=>action('max'+n,n,'',`aria-pressed="${plan.range===n}"`)).join('')}</div>
        ${Object.keys(names).filter(key=>A.TEACHING[teacher][key]).map(k=>check('cfg-'+k,names[k],plan[k])).join('')}
        ${action('savePlan','Guardar para mi grupo','cp-sun cp-full')}
        <p class="cp-caption">En normal, 3.º juega hasta 20 y 6.º hasta 99. El botón Restas se aplica también al modo normal. Las tablas, divisiones y decimales son del modo mixto.</p></div>`;
    }
    changeScreen('settings',`${kicker('Copa Insurgente 3D')}<h2>Ajustes</h2>
      ${adjustable()?'<b>Mi nivel de juego</b>'+levelControl():''}
      ${check('mixed','Operaciones mixtas',mixed)}
      ${check('reduced','Movimiento reducido',pref.reduced)}
      ${check('light',scene.software?'Modo de software':'Modo ligero',pref.light||scene.software,scene.software)}
      ${check('contrast','Alto contraste',pref.contrast)}
      ${check('vibration','Vibración',pref.vibration,!navigator.vibrate)}
      ${action('tutorial','Cómo jugar','cp-neutral cp-full')}
      ${tuning}${action('home','Listo','cp-sun cp-full')}`,'Menú');
  }
  async function savePlan(){
    if(!teacher||!plan)return;
    try{
      const next=await link.call({op:'settings',settings:plan});
      if(disposed)return;
      if(!next.settings){toast(issues.teacher);return;}
      settings=next.settings;plan=null;
      if(screen==='settings')preferencesPage();
      toast('Nivel guardado para las partidas nuevas.');
    }catch{toast('No pudimos guardar los ajustes.');}
  }
  let podium=[],victors=[];
  function results(s){
    const final=s.phase==='done',cup=final&&s.game==='cup',mine=s.results[s.slot];
    const won=cup?mine?.place===1&&mine.total>0:s.report?.win;
    const rank=cup?mine?.place:mine?.rank;
    const winner=cup?'¡Ganaste la Copa!':'¡Ganaste la prueba!';
    const label=s.practice?'¡Buen ensayo!':won?winner:cup?'Terminó la Copa':'¡Fin de la prueba!';
    const first=s.report?.correct||0,opportunities=s.report?.opportunities||0;
    const badge=rank&&mine?.total?rank+'.º lugar':'Sigue practicando';
    const order=s.results.map((r,i)=>({i,key:r?(cup?r.place:r.rank):0}))
      .filter(r=>r.key>0).sort((a,b)=>a.key-b.key||a.i-b.i);
    const winners=order.filter(r=>r.key===1&&(cup?s.results[r.i].total>0:s.results[r.i].win));
    victors=winners.map(r=>r.i);
    // Si compartes la primera posición, también sales en la foto.
    if(victors.includes(s.slot))order.sort((a,b)=>a.key-b.key||Number(b.i===s.slot)-Number(a.i===s.slot));
    podium=order.slice(0,3).map(r=>r.i);
    if(!podium.length)podium=[s.slot];
    const names=podium.filter(i=>victors.includes(i)).map(i=>s.slot===i?'Tú':s.roster[i].alias+(s.roster[i].cpu?' CPU':''));
    const caption=victors.length>3?'Empate · '+victors.length+' en primer lugar':
      (victors.length>1?'Empate · ':'★ ')+names.join('  ·  ');
    text(el('strip'),victors.length?caption:'¡A seguir jugando!');
    changeScreen(final?'podium':'result',`${kicker(cup?'Podio de la Copa':Q.TITLES[s.stage])}
      <h2>${label}</h2><p class="cp-result-place">${esc(badge)}${cup?' · '+(mine?.total||0)+' / 300':''}</p>
      <div class="cp-report">
        <p><span>Primeros aciertos</span><b>${first} de ${opportunities}</b></p>
        <p><span>Precisión</span><b>${s.report?.precision||0} / 60</b></p>
        <p><span>Desempeño</span><b>${s.report?.performance||0} / 40</b></p>
        ${s.practice?'<p>Práctica sin premios</p>':wallet.saving?`<p><span>${final?'Puntos para trajes':'Puntos de esta prueba'}</span><b>+${final?s.points:s.report?.points||0}</b></p>`:''}
      </div>
      ${s.mastered?`<p class="cp-master">Ya te salió &nbsp; <b>${esc(s.mastered)}</b></p>`:''}
      ${s.feedback&&!s.feedback.right?`<p class="cp-master">Recuerda &nbsp; <b>${esc(s.feedback.solution)}</b></p>`:''}
      ${final?`<div class="cp-stack">
       ${action('again',icon('spin')+(s.friends?' Invitar a revancha':' Volver a jugar'),'cp-sun cp-full','data-first')}
       ${action('picture','Guardar foto del podio','cp-neutral cp-full')}
       ${action('home','Menú de la Copa','cp-link cp-full')}</div>`:
       `<div class="cp-info">${owl}<b>Sigue ${Q.TITLES[s.stage+1]}</b></div>`}`,'Menú');
    sound.fx(won?'life':'bell');changeMusic(final?'victoria':'meta');
  }
  async function picture(){
    const shot=document.createElement('canvas');shot.width=1080;shot.height=810;
    const c=shot.getContext('2d');
    c.fillStyle='#102c54';c.fillRect(0,0,1080,810);
    const img=el('world'),signs=el('signs'),now=performance.now();
    render(now,true,play.current(),true);
    const ratio=Math.min(1080/img.width,652/img.height),w=img.width*ratio,h=img.height*ratio;
    c.drawImage(img,(1080-w)/2,93+(640-h)/2,w,h);
    c.drawImage(signs,(1080-w)/2,93+(640-h)/2,w,h);
    render(now,true);
    c.fillStyle='#ffcf43';c.fillRect(0,83,1080,6);c.fillRect(0,737,1080,6);
    c.fillStyle='#ffd54c';c.font='1000 44px system-ui';c.textAlign='center';
    c.fillText('★  COPA INSURGENTE 3D  ★',540,63);c.fillStyle='#fff9eb';c.font='900 32px system-ui';
    c.fillText('Los Insurgentes   ·   ¡Sumas y tumbos!',540,780);
    shot.toBlob(blob=>{
      if(!blob||disposed)return;
      const a=document.createElement('a');a.download='Copa-Insurgente-3D.png';a.href=URL.createObjectURL(blob);
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    });
  }
  function receive(s){
    if(disposed)return;
    missed=false;
    if(s.wallet)wallet=s.wallet;
    const tag=[s.id||'test',s.round,s.phase,s.phase==='lobby'?s.rev:''].join('-');
    if(tag===lastState)return;
    lastState=tag;
    if(popup&&['done','result'].includes(s.phase))cancel();
    if(s.phase==='lobby'){lobby(s);return;}
    if(s.phase==='done'||s.phase==='result'){
      if(s.phase==='done'){resume=null;link?.cut();}
      results(s);return;
    }
    if(s.phase==='intro'||!isGame()){
      activeId='';cycle='';lastEffect='';input.clear();
      changeScreen('game');
      root.dataset.stage=s.stage;
      el('bench').hidden=el('warning').hidden=el('prompt').hidden=true;
      el('options').replaceChildren();el('instructions').textContent='';
      el('flyover').hidden=true;
      changeMusic(['pradera','cancha','jefe'][s.stage]);
    }
    if(s.phase==='play'){sound.fx('start');vibrate(19);}
    lastRender=0;
  }
  let effectTimer=0,lastCount=0,beat='',studentHint='',warningKey='',speech=0;
  function mark(s,now){
    const p=s.p,e=p.event;
    const k=e&&s.round+'-'+e.at+'-'+e.type;
    if(!k||k===lastEffect)return;
    lastEffect=k;
    const type=e.type;
    if(type==='right'||type==='help'){
      sound.fx(type==='help'?'checkpoint':p.correct>1?'combo':'coin');vibrate(10);
    }else if(type==='wrong'){
      sound.fx(e.gate===1?'bridge':e.gate===0||e.gate===4?'bump':'wrong');
      if(s.stage===0)sound.fx(e.gate===1?'spring':'wing');
      vibrate(34);
    }else if(type==='finish'){sound.fx('bell');changeMusic('meta');}
    else if(type==='pad'){sound.fx('spring');vibrate(15);}
    else if(type==='return'){sound.fx('puff');sound.fx('warp');}
    else if(type==='plop')sound.fx('plop');
    else if(type==='tumble'){sound.fx('bump');sound.fx('wing');}
    else if(type==='checkpoint')sound.fx('checkpoint');
    else if(type==='bump'||type==='void'){sound.fx('bump');vibrate(19);}
    if(['plop','wrong','tumble','finish','bump','void'].includes(type)){
      const msg=type==='plop'?'¡PLOP!':type==='tumble'?'¡A las nubes!':type==='finish'?'¡Llegaste!':
        type==='void'?'¡Fuuu!':s.stage===2?'¡Casi!':e.gate===1?'¡BOING!':e.gate===2?'¡Burbujas!':'¡PUM!';
      const pop=el('flyover');pop.hidden=false;pop.textContent=msg;effectTimer=now+580;
    }
  }
  const paths=el('paths'),lanes=[...paths.children];
  // El área táctil usa los mismos centros que proyectó la cámara en este cuadro.
  function placeLane(i,x,y,w,h,value){
    const b=lanes[i],width=Math.round(w*1.026),height=Math.max(48,Math.round(h*1.25));
    const label='Correr hacia '+value;
    if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
    const stamp=Math.round(x)+'/'+Math.round(y)+'/'+width+'/'+height;
    if(stamp===b._stamp)return;
    b._stamp=stamp;
    b.style.width=width+'px';b.style.height=height+'px';
    b.style.translate=Math.round(x-width/2)+'px '+Math.round(y-height/2)+'px';
  }
  let arenaKey='',playArea=null,placeTiles=false;
  function placeTile(i,value,points){
    const b=lanes[i],xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x=Math.min(...xs),y=Math.min(...ys);
    b.setAttribute('aria-label','Ir a '+value+', fila '+(1+(i>>2))+', columna '+(1+i%4));
    b.style.width=(Math.max(...xs)-x)+'px';b.style.height=(Math.max(...ys)-y)+'px';
    b.style.translate=x+'px '+y+'px';
    b.style.clipPath='polygon('+points.map(p=>(p[0]-x)+'px '+(p[1]-y)+'px').join(',')+')';
    if(i===15)placeTiles=false;
  }
  function projectControls(s,on){
    const p=s.p,floor=s.stage===1;
    if(s.stage>0){
      const w=innerWidth,h=innerHeight,key=w+'/'+h+'/'+s.stage+'/'+!!p.out;
      if(key!==arenaKey){
        // Solo medimos al cambiar el tamaño o la prueba. El margen de la
        // cámara deja ver tanto la operación como la última fila del tablero.
        const bottom=el('controls').getBoundingClientRect().top;
        const top=el('meter').getBoundingClientRect().bottom;
        const wide=w/h>1.51;
        const reserve=h<450?8:Math.max(43,Math.min(92,w*.108));
        const last=wide&&floor?h-Math.max(33,h*.103):bottom-reserve;
        playArea={top:Math.min(.32,(top+5)/h),bottom:Math.max(.57,Math.min(.89,last/h))};
        arenaKey=key;placeTiles=floor;
      }
    }else{arenaKey='';playArea=null;}
    const ready=on&&s.stage<2&&!p.door&&!p.out&&!p.finish&&!p.fx&&!s.locked;
    set(paths,ready);
    if(!ready)return;
    const gate=floor?s.index:p.gate;
    if(paths.dataset.round!==String(s.round)||paths.dataset.gate!==String(gate)||paths.dataset.stage!==String(s.stage)){
      paths.dataset.round=s.round;paths.dataset.gate=gate;paths.dataset.stage=s.stage;
      paths.setAttribute('aria-label',floor?'Toca una casilla para ir hacia ella':gate===5?'Corre a la corona':'Toca un número para correr hacia él');
      placeTiles=floor;
      for(const [i,b] of lanes.entries()){
        set(b,floor||i<3&&(gate<5||i===1));
        b._stamp='';
        if(!floor)b.style.clipPath='';
      }
    }
  }
  function hudFrame(s,now){
    const {phase,stage,p,q,t,index}=s;
    const on=phase==='play',floor=stage===1,roller=stage===2,bench=!!p.out||!!p.finish;
    const remaining=Math.max(0,s.limit-t),windowMs=Math.max(0,s.end-t);
    const span=stage===0?s.limit:s.locked?1500:Q.cycleAt(stage,s.format,index).length;
    const count=Math.max(1,Math.ceil((Q.INTRO-t)/1000)),time=el('time');
    el('equation').classList.toggle('cp-long',q.text.length>=12);
    text(time,stage===0?clock(remaining):s.locked?'¡Plop!':(windowMs/1000).toFixed(1)+' s');
    time.classList.toggle('cp-hurry',stage!==0&&!s.locked&&windowMs<=1300);
    const showEq=stage!==0||p.gate<5;
    text(el('equation'),showEq?q.text:'¡Toca la corona!');
    text(el('progress'),stage===0?'★ '+p.gate+'/5':floor?(p.hits&&!s.practice?'0 ◯':'1 ◯'):
      M.factorAt(s.ring,t).toFixed(2)+'×');
    if(floor)el('progress').setAttribute('aria-label',p.hits&&!s.practice?'Sin burbuja':'Una burbuja');
    else el('progress').removeAttribute('aria-label');
    const meter=el('meter');
    meter.firstElementChild.style.transform='scaleX('+M.clamp(stage===0?p.maxS/M.FINISH:windowMs/span,0,1)+')';
    meter.classList.toggle('cp-urgent',windowMs<1700&&!s.locked);
    const countEl=el('countdown');
    set(countEl,!on);
    if(!on){
      if(lastCount!==count||!countEl.childElementCount){
        lastCount=count;sound.fx('pick');
        countEl.innerHTML=`<div>${owl}<div>${kicker('Tiza · '+(s.practice?'Práctica':s.friends?'En línea':'Con CPU'))}
          <strong>${Q.TITLES[stage]}</strong><p>${stage===0?'Toca el número para correr. ¡Salta los obstáculos!':floor?'Toca una casilla para ir a la respuesta. ¡Quédate encima!':Q.HINTS[stage]}</p></div></div><b>${count}</b>`;
      }
    }else mark(s,now);
    const warning=el('warning'),warn=on&&!s.locked&&stage>0&&windowMs<=1140&&!bench;
    const pulse=roller&&s.pulse&&t-s.pulse<1250;
    set(warning,!!(warn||pulse));
    if(warn||pulse){
      text(warning,warn?roller?'¡Atención al rodillo!':'¡Quédate en tu casilla!':
        s.note===1?'¡Agarró vuelo!':s.note===-1?'¡Lo frenamos!':'¡Seguimos!');
      const id=s.round+'-'+index+'-'+(windowMs<495?2:1);
      if(warn&&warningKey!==id){warningKey=id;sound.fx(roller?'warning':'pulse');vibrate(16);}
    }
    const ahead=roller?((p.theta-M.angleAt(s.ring,t))%M.TAU+M.TAU)%M.TAU/M.BASE/M.factorAt(s.ring,t):Infinity;
    const trail=on&&stage===0?M.raceCue(p):null;
    const jumpCue=!!trail?.jump||s.practice&&on&&roller&&p.on&&ahead>.19&&ahead<.637;
    el('jump').classList.toggle('cp-jump-now',jumpCue);
    text(el('jump').lastElementChild,jumpCue?'¡AHORA!':'SALTAR');
    set(el('stick'),!roller&&!bench);set(el('jump'),!bench);
    set(el('bench'),bench);
    projectControls(s,on);
    if(bench){
      const id=stage+'-'+p.out+'-'+p.finish;
      if(id!==activeId){
        activeId=id;
        el('bench').innerHTML=`<strong>${p.finish?'¡Ya cruzaste!':'Tribuna · Practica'}</strong>
          ${(p.out||p.finish)&&!s.friends?action('skip','Ver resultado','cp-sun'):''}`;
      }
    }
    const key=s.round+'-'+(stage===0?p.gate:index)+'-'+bench;
    const showChoices=roller||floor&&!!p.out;
    set(optionsBox,showChoices);
    if(cycle!==key){
      cycle=key;
      reviewed=roller&&localPractice&&s.review?.index===index-1?
        (localPractice===s.review.value?'¡Acertaste!':'¡Sigue practicando!'):'';
      rollingPick=-1;localPractice='';
      if(on)sound.fx('question');
      if(showChoices){
        const opts=floor?[...new Set(q.options)].sort((a,b)=>Number(a)-Number(b)):q.options;
        optionsBox.innerHTML=opts.map((n,i)=>`<button type="button" data-pick="${i}" data-value="${esc(n)}" ${String(n).length>3?'data-long':''} aria-pressed="false"><small>${i+1}</small><b>${esc(n)}</b></button>`).join('');
      }
      if(stage===0&&s.practice)studentHint=q.hint||'Elige el número correcto';
    }
    if(showChoices&&s.locked)for(const b of optionsBox.children)b.disabled=true;
    if(roller&&p.pick>=0&&now-answerAt>280&&rollingPick!==p.pick){
      rollingPick=p.pick;
      for(const [i,b] of [...optionsBox.children].entries())b.setAttribute('aria-pressed',String(p.pick===i));
    }
    const hint=el('prompt'),cue=el('instructions');
    let msg='',small='';
    const fb=s.feedback;
    if(on){
      if(floor&&s.locked){
        msg=q.text+' = '+s.safe;
        if(q.text.includes('?'))msg=q.text.replace('?',String(s.safe));
        small=p.out?'Desde la tribuna puedes practicar.':p.fall?'¡Tiza te rescata!':'¡Bien hecho!';
        if(p.out&&localPractice)small=Number(localPractice)===s.safe?'¡Te salió!':'La respuesta era '+s.safe;
      }else if(roller&&p.out&&s.review&&t-s.review.time<1600){
        msg=s.review.solution;small=reviewed||'Práctica desde la tribuna';
      }else if(stage===0&&p.fx?.mode==='void'&&p.gate){
        msg='¡Regresas al último punto!';small='Tu respuesta sigue guardada.';
      }else if(trail&&p.on){
        msg=jumpCue?'¡Salta ahora!':{
          gear:'Salta sobre los engranes',bridge:'Salta el hueco del puente',
          pad:M.padLane(p.x)<0?'Busca una estrella':'Pisa una estrella para volar',
          mill:'Salta las aspas',fence:'Salta la valla',crown:Math.abs(p.x)>1.9?'¡Corre al centro!':'¡Salta a la corona!'
        }[trail.kind];
        if(fb?.right&&t-fb.time<1120&&!jumpCue)small=fb.solution;
      }else if(fb&&t-fb.time<1350&&!p.out){
        msg=fb.solution;small=fb.right?'¡Bien hecho!':fb.hint?'Pista · '+fb.hint:'¡Sigue intentando!';
      }else if(stage===0&&M.atPost(p)){msg='¡Busca el centro de la puerta!';small='Muévete un poco a un lado.';}
      else if(stage===0&&p.mistakes&&!p.door){msg='Busca el '+q.options[s.help];small=p.assist?'Corre al frente. Tiza te ayuda a cruzar.':'Puedes volver a intentar.';}
      else if(stage===0&&!p.fx&&!p.door&&!bench&&input.route()<0&&p.walk<.14){
        msg=p.gate===5?'Toca el letrero para ir a la corona':'Toca un número para correr';
        if(!p.gate&&p.maxS<2&&innerHeight>580)small='También puedes usar la palanca.';
      }
      else if(stage===0&&p.gate<5&&s.practice&&!p.door){msg=studentHint;}
      else if(stage===0&&p.finish){msg='Esperamos a los demás…';}
      else if(missed)msg='Reconectando…';
      if(!msg&&floor&&!warn&&!bench&&input.route()<0&&p.walk<.14&&(s.practice||index===0))msg='Toca la casilla del resultado.';
      if(s.practice&&!msg&&roller&&!warn&&!pulse)msg=jumpCue?'¡Salta!':'Salta al acercarse el lápiz.';
    }
    set(hint,!!msg);
    if(msg){
      const key=msg+small;
      if(hint.dataset.last!==key){hint.dataset.last=key;hint.innerHTML=`<b>${esc(msg)}</b>${small?'<small>'+esc(small)+'</small>':''}`;}
    }
    text(cue,bench?(p.out?'Elige con 1, 2, 3 o 4 · ':'')+(s.friends?'':'Espacio o A para ver el resultado'):roller?'1 · 2 · 3 o palanca + X para responder   /   Espacio o A para saltar':
      stage===0?'1, 2 o 3 para elegir · Flechas para moverte · Espacio o A para saltar':'WASD o flechas para correr   /   Espacio o A para saltar');
    if(p.out)root.classList.add('cp-observe');else root.classList.remove('cp-observe');
    input.refresh(s);
  }
  function render(now,force=false,view=play.current(),postcard=false){
    if(disposed||away&&!force)return;
    const type=isGame()?'play':['result','podium'].includes(screen)?'photo':'dress';
    const low=adapt||pref.light||scene.software;
    if(!force&&now-lastRender<(isGame()?low?30:0:pref.reduced&&now-jumpAt>1260?225:31))return;
    lastRender=now;
    let visual;
    if(type==='play'){
      if(!view?.actors)return;
      visual={...view,playArea:view.stage?playArea:null,onLane:view.stage===0?placeLane:null,
        onTile:view.stage===1&&placeTiles&&!paths.hidden?placeTile:null,actors:view.actors.map(a=>({...a}))};
    }else if(type==='photo'){
      if(!view?.roster)return;
      visual={slot:view.slot,actors:view.roster.map(r=>({...r})),podium:podium.length?podium:[view.slot],victors,postcard};
    }else{
      const time=(now-jumpAt)*.001;
      const height=time>=0&&time<.85?Math.max(0,9.35*time-11*time*time):0;
      const actor=screen==='wardrobe'?{...me(),...outfit}:me();
      visual={actors:[actor],slot:0,rotation,jumpHeight:height*.53,squash:time>=.85&&time<1.04?(1.04-time)*5:0,
        home:screen==='home'||screen==='tutorial'};
    }
    try{
      scene.render({...visual,type,light:low,reduce:pref.reduced},now);
    }catch{
      if(++renderFailures===1)recover();
      else if(renderFailures>2)exit(false);
    }
  }
  function recover(){
    if(disposed)return;
    const canvas=el('world'),fallback=document.createElement('canvas');
    fallback.className=canvas.className;fallback.setAttribute('aria-label','Copa en modo de software');
    canvas.replaceWith(fallback);
    try{
      scene.dispose();scene=S.createScene(fallback,el('signs'),all,source,true);
      toast('Cambiamos a modo ligero.');
    }catch{exit(false);}
  }
  function tick(){
    if(disposed||away)return;
    const now=performance.now();
    if(isGame()&&lastTick&&!pref.light&&!adapt){
      const dt=now-lastTick;
      if(dt>28&&dt<170)slow+=1;else slow=Math.max(0,slow-.35);
      if(slow>=24)adapt=true;
    }
    lastTick=now;
    if(!note.hidden&&now>=toastEnd)note.hidden=true;
    if(!el('flyover').hidden&&now>=effectTimer)el('flyover').hidden=true;
    if(portrait!==(innerHeight>innerWidth)){portrait=!portrait;input.clear();play.clear();}
    const v=paused?play.current():play.tick(now);
    if(v&&isGame()&&v.actors){hudFrame(v,now);}
    if(screen==='lobby'||screen==='invitation'){
      const label=el('starts'),left=Number(label?.dataset.until||invite?.until)-now;
      if(label)text(label,'Salida en '+Math.max(0,Math.ceil(left/1000))+' s');
      if(screen==='invitation'&&left<0){home();toast(issues.late);}
    }
    if(mobileTick!==Math.floor(now/350)){
      mobileTick=Math.floor(now/350);turn();sound.sync();
    }
    if(cabinet&&remains()<=0){exit(false);return;}
    render(now,false,v);
  }
  function notice(key,data={}){
    if(disposed)return;
    if(key==='interrupted'){missed=true;toast('Reconectando…');return;}
    if(key==='connected'){missed=false;toast('¡Ya volvimos!',1200);return;}
    if(key==='waiting'){toast(issues.waiting);return;}
    if(data.invite){
      invite={...data.invite,until:performance.now()+data.invite.starts-data.invite.now};invitation();return;
    }
    if(data.resume)resume=data.resume;
    if(key==='offline'){online=false;resume=null;}
    if(['closed','other'].includes(key))resume=null;
    if(key==='time'&&!isGame()){quick();toast(issues.time);return;}
    if(isGame()||screen==='lobby')play.leave();
    home();toast(issues[key]||'No se pudo entrar a la partida. Inténtalo de nuevo.');
  }
  function begin(game,how,f,extra={}){
    if(disposed||popup)return;
    if(savingGear){toast('Un momento, estamos guardando tu vestidor.');return;}
    const local=how==='practice';
    const duration=f||format();
    if(!fits(game,duration)&&how!=='resume'){quick();toast(issues.time);return;}
    if(!local&&!online){notice('offline');return;}
    input.clear();lastState=activeId=cycle=warningKey='';lastEffect='';lastCount=0;
    note.hidden=true;el('flyover').hidden=true;rotation=Math.PI;
    const request={game,format:duration,level:difficulty,slots:how==='solo'||local?12:slots,
      mixed,fill,settings,...extra,...(cabinet?{remaining:remains()}:{})};
    if(local){
      play.startLocal(request,outfit&&(!wallet.saving||!online)?{...me(),gear:outfit.gear,pet:outfit.pet}:me());
      return;
    }
    delete request.settings;
    if(source.actor?.kind==='student'){
      const column=source.characters.frame(source.game,source.actor,source.day,'down').column;
      if(Number.isInteger(column))request.uniform=column-(column%2);
    }
    play.leave();
    changeScreen('waiting',`${owl}<h2>Entrando a la Copa…</h2><p>Buscando la pista y a tus compañeros.</p>`,'Cancelar');
    void play.command(how,request);
  }
  function rerun(){
    const s=play.current();
    if(!s)return;
    const f=s.format,game=s.game,how=s.practice?'practice':s.friends?'create':'solo';
    stop();
    if(!fits(game,f)){home();toast(issues.time);return;}
    begin(game,how,f);
  }
  function stop(){
    query++;input.clear();play.leave();lastState='';missed=false;
    el('flyover').hidden=el('prompt').hidden=true;resume=null;
    popup='';paused=false;
  }
  function back(){
    if(popup){cancel();return;}
    if(savingGear&&screen==='wardrobe'){toast('Guardando en tu perfil…',1200);return;}
    if(isGame()||screen==='result'||screen==='lobby'){
      confirm('quit',`<h2>¿Salir de la partida?</h2>
        <p>${play.isLocal()?'Podrás volver a practicar.':'La partida sigue para tus compañeros. Si sales ahora no recibirás premios.'}</p>`,'Salir','Seguir');
      return;
    }
    if(screen==='home'){exit(!demo);return;}
    if(screen==='settings'&&previousPage==='wardrobe'){wardrobe();return;}
    if(screen==='podium'||screen==='waiting')stop();
    home();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;query++;input.clear();play.leave();link?.close();
    sound.close();events.abort();scene.dispose();
    root.close();root.remove();
  }
  function exit(toGames){dispose();onClose(toGames);}
  function suspend(){
    if(disposed)return;
    away=true;lastTick=0;input.clear();play.clear();sound.suspend(true);
  }
  function wake(){
    if(document.hidden||disposed)return;
    if(away){away=false;void refreshWallet();lastTick=0;input.clear();play.clear();if(!paused)sound.suspend(false);}
  }
  function changeView(){
    switch(screen){
      case 'friends':friends();break;
      case 'quick':quick();break;
      case 'settings':preferencesPage();break;
      case 'invitation':invitation();break;
      default:home();
    }
  }
  async function loadInfo(){
    const id=++query;
    try{
      if(!link)throw Error('Práctica');
      const data=await link.call({op:'info'});
      if(id!==query||disposed)return;
      wallet=data.wallet;resume=data.resume;online=true;settings=data.settings||A.TEACHING;teacher=data.teacher;
      if(data.invite)invite={...data.invite,until:performance.now()+Math.max(0,data.invite.starts-data.invite.now)};
    }catch{online=false;}
    if(id!==query||disposed)return;
    loading=false;entered=true;
    if(entry.invite&&online&&invite)invitation();
    else if(entry.friends&&online)friends();
    else if(entry.gift&&id===1&&screen==='home'){
      selected='noel';outfit={gear:selected,pet:wallet.pet,gold:wallet.gold};wardrobe();
    }
    else if(screen==='home')home();
    else if(screen==='wardrobe'){outfit=null;wardrobe();}
    if(!demo&&!online)toast(issues.offline);
  }
  function act(k){
    if(disposed)return;
    if(popup){
      if(k==='cancel'){cancel();return;}
      if(k!=='yes')return;
      const answer=popup;cancel();
      if(answer==='buy')void transact('buy');
      if(answer==='quit'){stop();home();}
      return;
    }
    if(k==='back'||k==='pause'||k==='quit'){back();return;}
    if(k==='readNotice'&&screen==='wardrobe'){readNotice(true);return;}
    if(savingGear&&screen==='wardrobe'&&!['music','fx','left','right','tryJump'].includes(k))return;
    if(k==='home'){if(play.current())stop();home();return;}
    if(k==='avatar'){avatar=!avatar;home();return;}
    if(k==='retry'&&!loading){loading=true;home();void loadInfo();return;}
    if(k==='skip'){play.skip();return;}
    if(k==='picture'){void picture();return;}
    if(k==='again'){rerun();return;}
    if(k==='settings'){previousPage=screen;preferencesPage();return;}
    if(k==='tutorial'){tutorial();return;}
    if(k==='savePlan'){void savePlan();return;}
    if(k.startsWith('cfg-')&&plan){const field=k.slice(4);plan[field]=!plan[field];preferencesPage();return;}
    if(k.startsWith('max')&&plan){plan.range=Number(k.slice(3));preferencesPage();return;}
    if(k==='dress'){selected=wallet.gear;outfit=null;rotation=Math.PI;wardrobe();void refreshWallet();return;}
    if(k==='left'||k==='right'){rotation+=k==='left'?-.66:.66;return;}
    if(k==='tryJump'){jumpAt=performance.now();sound.fx('jump');return;}
    if(k.startsWith('item')){chooseGear(Q.CATALOG[Number(k.slice(4))][0]);return;}
    if(k==='tryGear'&&(!wallet.saving||!online)){
      // Solo para el ensayo local. No se envía este atuendo a la sala.
      if(demo){wallet.gear=outfit.gear;wallet.pet=outfit.pet;}
      test=true;quick();return;
    }
    if(k==='saveGear'){void transact('equip');return;}
    if(k==='buy'){
      const item=selectedItem();if(!item||item[2]===0||wallet.items.includes(selected)||wallet.balance<item[2])return;
      confirm('buy',`<h2>¿Quieres ${item[1]}?</h2><p>Usarás <b>${item[2]} puntos</b> de los que ganaste estudiando en los juegos de la escuela.</p>
        <p class="cp-change">${wallet.balance} − ${item[2]} = ${wallet.balance-item[2]} pts</p>
        <p>Te quedar${wallet.balance-item[2]===1?'á <b>1 punto':'án <b>'+(wallet.balance-item[2])+' puntos'}</b> para otros trajes. Tu grupo conserva sus puntos.</p>`,'Canjear','Ahora no');return;
    }
    if(['pet','gold','undress','reset'].includes(k)){
      if(k==='pet')outfit.pet=outfit.pet===selected?'':selected;
      if(k==='gold'&&wallet.canGold)outfit.gold=!outfit.gold;
      if(k==='undress'){
        selected=outfit.gear='';
        if(wallet.saving&&!wallet.items.includes(outfit.pet))outfit.pet=wallet.pet;
      }
      if(k==='reset'){selected='';outfit={gear:'',pet:'',gold:false};}
      wardrobe();return;
    }
    if(Object.hasOwn(pref,k)){
      pref[k]=!pref[k];
      try{localStorage.setItem('copa-3d-'+k,pref[k]?'1':'0');}catch{}
      if(k==='light'){adapt=false;slow=0;}
      preferences();sound.sync();vibrate(15);
      if(screen==='settings')preferencesPage();
      if((k==='fx'||k==='music')&&!music.enabled)toast('El sonido general está apagado en el mapa.');
      return;
    }
    if(k==='grade3'||k==='grade6'){if(adjustable())difficulty=k==='grade6'?'6B':'3A';changeView();return;}
    if(k==='mixed'){mixed=!mixed;changeView();return;}
    if(k==='friends'){selectedGame='cup';friends();return;}
    if(k==='more'||k==='fewer'){slots=M.clamp(slots+(k==='more'?1:-1),2,Q.LIMIT);friends();return;}
    if(k==='fill'){fill=!fill;friends();return;}
    if(k==='fast'){fast=!fast;friends();return;}
    if(k.startsWith('game')){selectedGame=games[+k.slice(4)];friends();return;}
    if(k==='create'){begin(selectedGame,'create');return;}
    if(k==='start'){void play.command('start');return;}
    if(k==='invite'){invitation();return;}
    if(k==='accept'&&invite){begin(invite.game,'join',invite.format,{id:invite.id});return;}
    if(k==='resume'&&resume){begin(resume.game,'resume',resume.format,{id:resume.id});return;}
    if(k==='quick'){test=demo||!online;quick();return;}
    if(k==='try'||k==='rated'){test=k==='try'||demo||!online;quick();return;}
    if(k==='drill'){begin('roller','practice','drill');return;}
    if(k==='now'){begin('cup',test?'practice':'solo',test?'practice':format());return;}
    if(k.startsWith('pick')){
      const game=games[+k.slice(4)];
      begin(game,test?'practice':'solo',trialFormat(game));
    }
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button[data-cp]');if(!b||b.disabled)return;
    if(!['music','fx','tryJump','readNotice'].includes(b.dataset.cp))sound.fx('pick');
    act(b.dataset.cp);
  },options);
  const stage=el('stage');
  stage.addEventListener('pointerdown',e=>{
    if(screen!=='wardrobe'||e.target.closest('button'))return;
    stage.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,angle:rotation};
  },options);
  stage.addEventListener('pointermove',e=>{
    if(drag?.id===e.pointerId)rotation=drag.angle-(e.clientX-drag.x)*.018;
  },options);
  stage.addEventListener('lostpointercapture',()=>drag=null,options);
  root.addEventListener('cancel',e=>{e.preventDefault();back();},options);
  el('world').addEventListener('webglcontextlost',e=>{e.preventDefault();recover();},options);
  root.addEventListener('pointerdown',()=>{wake();void sound.unlock();},{signal,capture:true});
  window.addEventListener('blur',suspend,options);
  window.addEventListener('focus',wake,options);
  window.addEventListener('pagehide',dispose,options);
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():wake(),options);
  preferences();home();void loadInfo();void sound.unlock();
  return {tick,back,suspend,dispose,key:input.key,release:input.release,pad:input.pad};
}
