const esc=value=>String(value??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[k]);
const groupName=g=>g==='6B'?'6.º B':g==='3A'?'3.º A':g==='P'?'Apoyo':'Invitado';
const guide=g=>g==='6B'?'Emilio':'Ángel';
const candyCount=n=>n+(n===1?' dulce':' dulces');
const set=(el,v)=>{if(el.textContent!==v)el.textContent=v;};
const $=id=>document.getElementById('pn-'+id);
const painting=(id,w,h,label='')=>`<canvas id="pn-${id}" width="${w}" height="${h}" ${label?'aria-label="'+esc(label)+'"':'aria-hidden="true"'}></canvas>`;
const button=(id,txt,style='')=>`<button type="button" class="pn-btn ${style}" data-pn="${id}">${txt}</button>`;
const keys=new Set(['w','a','s','d','arrowdown','arrowup','arrowleft','arrowright']);
const issues={
  closed:'Esa ronda ya terminó. Puedes abrir otra.',full:'Ya se llenó la fila. Prueba con otra piñata.',
  wait:'Espera un momento y vuelve a tocar.',host:'Quien invitó decide cuándo empezar.',
  soon:'Espera unos segundos para enviar otra invitación.',offline:'No respondió la sala. Revisa tu conexión e inténtalo otra vez.',
  reconnecting:'Reconectando con la piñata…',guests:'Elige hasta siete compañeros.'
};

export function create(options){
  const {dialog,hooks,close,art,audio,net,rules:M}=options;
  const backdrop=new Image(),candySheet=new Image();
  const sounds=audio.create(hooks);
  const painter=art.create({...options,sound:sounds,backdrop,candySheet});
  const asset=name=>window.SchoolAssets.url('assets/pinata/'+name);
  backdrop.src=asset('explanada.webp');candySheet.src=asset('dulces.webp');
  dialog.style.setProperty('--plaza','url("'+backdrop.src+'")');
  let page='',group='3A',network,online=false,busy=false,people=[],invites=[],lastPick=-1;
  let s,labels=[],drawAt=0,successUntil=0,retryUntil=0,hintAt=0,notice=0;
  let gamepad=[0,0],stick=null,target=null,observer=null,selected=new Set(),choosing=false;
  const down=new Set();

  function clear(){
    down.clear();gamepad=[0,0];stick=target=null;
    if($('knob'))$('knob').style.transform='';
    network?.move(0,0);
  }
  function notify(message,hold=false){
    if(!dialog.open)return;
    const el=$('notice');
    if(!el)return;
    el.textContent=message||'';el.hidden=!message;
    notice=!message?0:hold?Infinity:performance.now()+3600;
  }
  function issue(code){
    if(!dialog.open)return;
    if(code==='connected'){notify('');return;}
    if(code==='reconnecting'){notify(issues[code],true);return;}
    busy=false;
    if(code==='closed'||code==='full'&&page==='play'){
      void network.leave();home();
    }else if(code==='offline'&&page==='play'){
      notify('Esperando a la sala…',true);return;
    }
    if(page==='quiz')for(const b of dialog.querySelectorAll('[data-answer]'))b.disabled=false;
    lock(false);notify(issues[code]||'No se pudo abrir la ronda. Inténtalo de nuevo.');
  }
  function focus(selector){
    const el=dialog.querySelector(selector);
    if(el)el.focus({preventScroll:true});
  }
  function screen(name,html,first){
    observer?.disconnect();observer=null;
    clear();notify('');page=name;dialog.dataset.page=name;
    const main=$('body');main.innerHTML=html;main.scrollTop=0;
    if(first)focus(first);
  }
  function lock(v){
    busy=v;
    for(const el of dialog.querySelectorAll('[data-pn=solo],[data-pn=create],[data-pn=start],[data-join]'))
      el.disabled=v;
  }
  function loadRoster(next){
    const profile=hooks.profile(),self=hooks.player(),students=window.SchoolGame.STUDENTS;
    const taken=new Set(next.roster.map(a=>a.characterId).filter(Boolean));
    if(profile.characterId)taken.add(profile.characterId);
    const available=students.filter(a=>!taken.has(a.id));
    const names=window.SchoolSala.pinataGuests();
    const old=new Map(people.filter(a=>a.sessionId).map(a=>[a.sessionId,a]));
    people=next.roster.map((p,i)=>{
      if(i===next.slot)return {...self,sessionId:p.id,gold:window.SchoolSala.wearingGold()};
      const other=names.find(a=>a.id===p.id);
      let actor=p.characterId&&hooks.character(p.characterId);
      if(p.cpu&&!actor&&!p.characterId&&available.length){
        const j=available.findIndex(a=>a.style===(p.girl?'girl':'boy'));
        actor=available.splice(Math.max(0,j),1)[0];
      }
      const label=p.cpu?(profile.role==='guest'?'Compa '+(i+1):window.SchoolSala.classmateName(p.characterId)||actor?.name||'Compa '+(i+1)):
        other?.name||old.get(p.id)?.name||'Jugador '+(i+1);
      const base=actor||{kind:'student',style:p.girl?'girl':'boy'};
      return {...base,name:label,groupCode:p.group,sessionId:p.id,gold:p.gold};
    });
    labels=people.map((p,i)=>i===next.slot?'Tú':p.name);
  }
  function roster(list=people.map((_,i)=>i),scores=false){
    return list.map(i=>`<li class="${i===s.slot?'pn-me':''}">
      ${painting('avatar-'+i,110,130)}
      <span>${esc(labels[i])}</span>
      ${scores?`<b>${painting('treat-'+i,44,44)} ${s.moves[i][2]}</b>`:
        `<small>${groupName(s.roster[i].group)}</small>`}
    </li>`).join('');
  }
  function paintRoster(){
    people.forEach((p,i)=>{
      if($('avatar-'+i))painter.portrait($('avatar-'+i),p);
      const treat=$('treat-'+i);
      if(treat)painter.candy(treat.getContext('2d'),i%6,22,22,42);
    });
  }
  function select(next){
    group=next;
    for(const b of dialog.querySelectorAll('[data-group]'))b.setAttribute('aria-pressed',String(b.dataset.group===group));
  }
  function invitations(list){
    invites=list;
    if(page!=='home'||!$('invites')||!online)return;
    const el=$('invites');
    const key=invites.map(v=>v.id+'-'+v.size).join('|');
    if(el.dataset.key===key)return;
    el.dataset.key=key;
    el.innerHTML=invites.map(v=>`<button type="button" data-join="${esc(v.id)}">${esc(window.SchoolSala.tableName(v.host))} · ${groupName(v.group)} <b>Unirme</b></button>`).join('');
    el.hidden=!list.length;
  }
  function home(){
    busy=false;selected.clear();s=null;people=[];labels=[];successUntil=0;
    sounds.stop();
    const prize=online&&hooks.profile().role==='teacher'?'Práctica docente':
      online&&['staff','guest'].includes(hooks.profile().role)?'Resuelve la suma para apoyar a un grupo':
      online?'Resuelve la suma y gana 10 puntos':'Práctica sin puntos · Sala sin piñata';
    screen('home',`<div class="pn-home">
      <h2>¡A romper la <em>piñata!</em></h2>
      <p class="pn-tag">Elige tu piñata</p>
      <div class="pn-pairs">${['3A','6B'].map((g,i)=>`<button type="button" class="pn-card" data-group="${g}" aria-pressed="false">
        <i aria-hidden="true">✓</i>${painting('card-'+i,380,252)}
        <span>${groupName(g)} · ${guide(g)}<small>${i?'Muñeco de nieve':'Estrella de siete picos'}</small></span>
      </button>`).join('')}</div>
      <div class="pn-home-menu">
        <p class="pn-tip">Golpea por turnos y corre por los dulces.</p>
        <div id="pn-invites" hidden></div>
        <div class="pn-actions">${button('solo',online?'¡Jugar!':'Practicar','pn-gold')}${online?button('invite','Invitar','pn-mint'):''}</div>
        <p class="pn-reward"><b aria-hidden="true">★</b> ${prize}</p>
      </div></div>`,'[data-pn=solo]');
    select(group);invitations(invites);cards(performance.now());
  }
  function cards(now){
    for(let i=0;i<2;i++)painter.card($('card-'+i),i,now);
    drawAt=now+50;
  }
  function invite(){
    selected.clear();
    const guests=window.SchoolSala.pinataGuests();
    screen('invite',`<div class="pn-panel">
      <h2>Invita a tus amigos</h2>
      <p>${guests.length?'Elige hasta siete o invita a todos.':'Abre la invitación para quienes lleguen a la escuela.'}</p>
      <div id="pn-guests">${guests.map(g=>`<button type="button" aria-pressed="false" data-guest="${esc(g.id)}">
      ${esc(g.name)} <small>${groupName(g.group)}</small></button>`).join('')}</div>
      <div class="pn-actions">${button('back','Volver')}${button('create',guests.length?'Invitar a todos':'Abrir invitación','pn-gold')}</div>
      </div>`,'[data-pn=create]');
  }
  function lobby(){
    const host=s.slot===0;
    screen('lobby',`<div class="pn-panel">
      <h2>¡Que se haga la fila!</h2>
      <p>${groupName(group)} · Maestro ${guide(group)} · <b id="pn-wait"></b></p>
      <ul class="pn-roster">${roster()}</ul>
      <p>${people.length<M.MIN_PLAYERS?'Más niños se unirán al empezar.':'¡Ya estamos listos!'}</p>
      <div class="pn-actions">${button('back','Salir de la fila')}${host?button('start','Empezar','pn-gold'):''}</div>
      </div>`,host?'[data-pn=start]':'[data-pn=back]');
    paintRoster();
  }
  function local(){
    const profile=hooks.profile();
    const pool=group==='6B'?window.SchoolSala.classmates():window.SchoolGame.STUDENTS;
    const roster=[{group:profile.group,role:profile.role,characterId:profile.characterId}];
    const options=pool.filter(p=>p.id!==profile.characterId);
    while(roster.length<M.MIN_PLAYERS){
      const p=options.splice(Math.floor(Math.random()*options.length),1)[0];
      roster.push({cpu:true,group,characterId:p?.id,girl:p?p.style==='girl':roster.length%2===1});
    }
    network.local(roster,group);
  }
  function send(op,data={}){
    if(busy)return;
    lock(true);
    if(!online&&op==='solo')return local();
    void network.command(op,data);
  }

  function startScene(){
    screen('play',`<div class="pn-stage">
      <header class="pn-hud"><div id="pn-heading"></div>
        <div id="pn-tough" role="meter" aria-label="Resistencia" aria-valuemin="0" aria-valuemax="${s.strength}"><i></i></div>
        <div id="pn-score" aria-live="polite" hidden>${painting('lollipop',64,64)}<b>0</b></div>
        <span id="pn-time"></span>
      </header>
      <div id="pn-floor">${painting('arena',960,540,'Explanada de la escuela')}</div>
      <div class="pn-footer">
        <div id="pn-help"><b id="pn-action" aria-live="polite"></b><small id="pn-hint"></small></div>
        ${button('swing','¡Dale!','pn-gold')}
        <div id="pn-pad" aria-label="Desliza para moverte" hidden><div id="pn-knob"></div></div>
      </div></div>`);
    painter.reset(s);drawAt=0;
    painter.candy($('lollipop').getContext('2d'),0,32,32,58);
    const floor=$('floor'),arena=$('arena'),pad=$('pad');
    function resize(){
      const w=floor.clientWidth,h=floor.clientHeight;
      if(!w||!h)return;
      const depth=Math.round(Math.max(540,Math.min(1700,960*h/w)));
      const span=Math.round(Math.max(960,Math.min(1620,540*w/h)));
      if(arena.height!==depth)arena.height=depth;
      if(arena.width!==span)arena.width=span;
      const ratio=Math.min(w/span,h/depth);
      arena.style.width=Math.floor(span*ratio)+'px';
      arena.style.height=Math.floor(depth*ratio)+'px';
    }
    resize();
    if(window.ResizeObserver){observer=new ResizeObserver(resize);observer.observe(floor);}
    function field(e){
      if(!s||page!=='play')return;
      const r=arena.getBoundingClientRect();
      const x=arena.width*(e.clientX-r.left)/r.width-(arena.width-M.WIDTH)*.5;
      const y=M.HEIGHT*(e.clientY-r.top)/r.height;
      if(s.phase==='hit'){
        if(s.current===s.slot&&e.type==='pointerdown')network.swing();
        else if(s.teacher===s.slot)stick=[Math.max(-1,Math.min(1,(x-480)/160)),Math.max(-1,Math.min(1,(y-192)/88))];
      }else if(s.owners)target=[Math.round(x),Math.round(y+10)];
    }
    function thumb(e){
      const r=pad.getBoundingClientRect(),radius=r.width*.32;
      const x=(e.clientX-r.left-r.width*.5)/radius,y=(e.clientY-r.top-r.height*.5)/radius;
      const length=Math.max(1,Math.hypot(x,y));
      stick=[x/length,y/length];target=null;
      $('knob').style.transform='translate('+stick[0]*radius+'px,'+stick[1]*radius+'px)';
    }
    for(const node of [arena,pad]){
      const point=node===pad?thumb:field;
      node.onpointerdown=e=>{
        if(e.button!==0)return;
        node.setPointerCapture(e.pointerId);point(e);e.preventDefault();
      };
      node.onpointermove=e=>{if(node.hasPointerCapture(e.pointerId))point(e);};
      node.onlostpointercapture=node.onpointercancel=()=>{
        stick=null;if($('knob'))$('knob').style.transform='';
      };
    }
    const hit=dialog.querySelector('[data-pn=swing]');
    hit.onpointerdown=e=>{if(e.button===0){e.preventDefault();network.swing();}};
  }
  function movement(){
    const has=(a,b)=>Number(down.has(a)||down.has(b));
    const x=has('arrowright','d')-has('arrowleft','a'),y=has('arrowdown','s')-has('arrowup','w');
    const [dx,dy]=stick||(x||y?[x,y]:gamepad);
    if(dx||dy)target=null;
    network.move(dx,dy,target?.[0],target?.[1]);
  }
  function play(v,now){
    const hit=v.phase==='hit',mine=v.current===v.slot,rope=hit&&!mine&&v.teacher===v.slot;
    const wait=v.t<v.turnAt;
    const pos=painter.render($('arena'),v,people,now);
    const swing=dialog.querySelector('[data-pn=swing]'),pad=$('pad');
    pad.hidden=hit&&!rope;swing.hidden=!pad.hidden;
    const showing=v.t<M.READY;
    const canHit=mine&&!wait&&v.t>=v.nextHit;
    const total=v.moves[v.slot][2];
    let action,hint;
    if(hit){
      set($('heading'),'Piñata · '+groupName(group));
      const bar=$('tough');
      if(bar.getAttribute('aria-valuenow')!==String(v.hp)){
        bar.setAttribute('aria-valuenow',String(v.hp));
        bar.firstElementChild.style.width=v.hp/v.strength*100+'%';
      }
      const cheer=!mine&&!rope&&!showing&&network.cheered()!==v.turn;
      swing.disabled=!canHit&&!cheer;
      swing.classList.toggle('pn-double',canHit&&pos.low);
      set(swing,showing?'Prepárate':!mine?cheer?'¡Animar!':'¡Bravo!':!canHit?'¡Otra!':pos.low?'¡Doble!':'¡Dale!');
      if(showing){
        action='¡Dale, dale, dale!';hint='El verde vale doble.';
      }else if(mine){
        action='¡Tu turno! · '+(2-v.used)+(v.used?' golpe':' golpes');
        hint=pos.low&&canHit?'¡Ahora! Pega doble.':'Toca el botón o pulsa Espacio.';
      }else if(rope){
        action='¡Mueve la cuerda!';hint='Usa la palanca o las flechas.';
      }else{
        action='Turno de '+labels[v.current];
        const next=(v.slot+people.length-v.current)%people.length;
        hint=next===1?'¡Sigues tú!':'¡Anima a tus compañeros!';
      }
    }else{
      $('tough').hidden=true;$('score').hidden=false;
      const score=$('score').lastElementChild;
      if(score.textContent!==String(total)){
        score.textContent=total;
        if(!hooks.reduced())score.animate?.([{transform:'scale(1.55) rotate(-9deg)'},{transform:'none'}],{duration:260});
      }
      set($('heading'),'¡A juntar!');
      action='¡Corre por los dulces!';
      hint='Toca el suelo, usa la palanca o las flechas.';
    }
    const limit=showing?v.turnAt:v.until;
    const seconds=Math.max(0,Math.ceil((limit-v.t)/1000));
    $('time').classList.toggle('pn-urgent',seconds<=3&&!hit);
    set($('time'),seconds+' s');
    set($('action'),action);set($('hint'),hint);
  }
  function bags(){
    const q=s.question,drops=M.scatter(s.seed,group);
    return [s.slot,q.mate].map(i=>({slot:i,n:s.moves[i][2],name:labels[i],
      types:Array.from(s.owners,(owner,j)=>owner===String(i)?drops[j].type:-1).filter(v=>v>=0)}));
  }
  let pair=[],shown=-1;
  function drawBag(b,reveal){
    const surface=$('sweets-'+b.slot),c=surface.getContext('2d');
    const w=surface.width,h=surface.height;
    c.clearRect(0,0,w,h);c.imageSmoothingEnabled=false;
    const cols=b.n>40?10:b.n>25?8:Math.max(2,Math.min(5,b.n));
    const rows=Math.ceil(b.n/cols);
    const space=Math.min(w/cols,h/Math.max(1.4,rows));
    for(let i=0;i<b.n;i++){
      const row=Math.floor(i/cols),col=i%cols;
      const x=w/2+space*(col+.5-Math.min(cols,b.n-row*cols)/2);
      const y=h/2+space*(row+.5-rows/2);
      c.globalAlpha=i<reveal?1:.25;
      painter.candy(c,b.types[i],x,y,space*(i===reveal-1&&hintAt?1:.85));
    }
    c.globalAlpha=1;
  }
  function displayBags(n){
    if(shown===n)return;shown=n;
    let left=n;
    for(const b of pair){
      drawBag(b,left);left-=b.n;
    }
  }
  function read(){
    if(!hooks.sound())hooks.enable(true);
    void sounds.read(pair[0].n,pair[1].n,dialog.querySelectorAll('.pn-bag'));
  }
  function quiz(){
    pair=bags();const [a,b]=pair;lastPick=-1;retryUntil=hintAt=successUntil=0;shown=-1;
    screen('quiz',`<div class="pn-panel pn-question">
      <h2>¡A contar!</h2>
      <p class="pn-problem">Juntaste <strong>${candyCount(a.n)}</strong> y <b>${esc(b.name)}</b> consiguió <strong>${candyCount(b.n)}</strong>.</p>
      <div class="pn-bags">${pair.map(v=>`<div class="pn-bag"><span>${esc(v.name)}</span>
        <div>${painting('avatar-'+v.slot,110,130)}${painting('sweets-'+v.slot,320,188,candyCount(v.n))}</div>
        <b>${v.n}</b></div>`).join('<i aria-hidden="true">+</i>')}</div>
      <div class="pn-ask"><p>¿Cuántos dulces tienen entre los dos?</p><button type="button" class="pn-btn" data-pn="read" aria-label="Escuchar la suma">▶ <span>Escuchar</span></button></div>
      <div class="pn-choices">${s.question.choices.map((n,i)=>`<button type="button" data-answer="${i}">${n}</button>`).join('')}</div>
      <p id="pn-feedback" aria-live="polite"></p></div>`,'[data-answer="0"]');
    paintRoster();displayBags(Infinity);sounds.finish();
    if(hooks.sound())read();
  }
  function pick(i){
    if(busy||successUntil||performance.now()<retryUntil||!s||page!=='quiz')return;
    const b=dialog.querySelector('[data-answer="'+i+'"]');
    if(!b||b.disabled)return;
    lastPick=i;
    for(const option of dialog.querySelectorAll('[data-answer]'))option.disabled=true;
    send('answer',{choice:i});
  }
  function feedback(){
    const b=dialog.querySelector('[data-answer="'+lastPick+'"]');
    if(!b)return;
    if(s.solved){
      hintAt=0;displayBags(Infinity);
      b.classList.add('pn-right');
      $('feedback').textContent='★  ¡Muy bien!  ★';
      sounds.win();successUntil=performance.now()+1180;
    }else{
      b.classList.add('pn-wrong');
      for(const option of dialog.querySelectorAll('[data-answer]'))option.disabled=option.classList.contains('pn-wrong');
      focus('[data-answer]:enabled');
      const now=performance.now();hintAt=now;retryUntil=now+660;
      sounds.again();$('feedback').textContent='¡Tú puedes! Cuenta los dulces de las dos bolsas.';
    }
  }
  function result(){
    successUntil=0;
    const [a,b]=pair,spin=s.receipt?.spin;
    const points=spin?.points||s.receipt?.added;
    const award=points?'+'+points+' puntos para '+groupName(spin?.group||hooks.profile().group):
      s.receipt?.limited?'Suma resuelta · Límite de puntos alcanzado':
      s.practice||['teacher','staff'].includes(hooks.profile().role)?'Suma resuelta · Práctica':
      'Suma resuelta · Puntos ya registrados';
    const list=people.map((_,i)=>i).sort((a,b)=>s.moves[b][2]-s.moves[a][2]);
    const attempts=s.attempts||0;
    screen('done',`<div class="pn-panel pn-result">
      <h2>¡Lo lograste!</h2>
      <p class="pn-stars" aria-hidden="true">★ ★ ★</p>
      <p class="pn-eq">${a.n} + ${b.n} = ${a.n+b.n} <span>${award}</span></p>
      <p>${attempts?'¡Seguiste intentando y acertaste!':'¡A la primera!'}</p>
      <ul class="pn-roster">${roster(list,true)}</ul>
      <div class="pn-actions">${button('exit','Volver al patio')}${button('back','Volver a jugar','pn-gold')}</div>
      </div>`,'[data-pn=back]');
    paintRoster();hooks.fx('star');
  }

  function receive(next,prev){
    if(!dialog.open)return;
    const changed=prev?.rev!==next.rev||!prev;
    s=next;group=next.group;
    if(changed)loadRoster(next);
    if(page==='quiz'&&next.phase==='quiz'){
      lock(false);feedback();return;
    }
    if(s.phase==='quiz'){lock(false);quiz();return;}
    if(s.phase==='lobby'){
      if(changed||page!=='lobby'){lock(false);lobby();}
    }else if(page!=='play'){lock(false);startScene();}
  }
  async function back(){
    if(choosing)return;
    choosing=true;
    try{
      const before=network;
      if(network.current())await before.leave();
      if(dialog.open&&before===network)home();
    }finally{choosing=false;}
  }
  function action(e){
    const b=e.target.closest('button');
    if(!b||b.disabled||!dialog.open)return;
    const d=b.dataset;
    if(d.pn==='exit'){close();return;}
    if(d.pn==='sound'){hooks.enable(!hooks.sound());return;}
    if(busy||choosing)return;
    if(d.group){select(d.group);hooks.fx('correct');return;}
    if(d.answer!==undefined)return pick(Number(d.answer));
    if(d.join){send('join',{id:d.join});return;}
    if(d.guest){
      if(selected.has(d.guest))selected.delete(d.guest);
      else if(selected.size<M.MAX_PLAYERS-1)selected.add(d.guest);
      else return notify(issues.guests);
      b.setAttribute('aria-pressed',String(selected.has(d.guest)));
      set(dialog.querySelector('[data-pn=create]'),selected.size?'Invitar ('+selected.size+')':'Invitar a todos');return;
    }
    switch(d.pn){
      case 'back':void back();break;
      case 'invite':invite();break;
      case 'solo':send('solo',{group});break;
      case 'create':send('create',{group,...(selected.size?{guests:[...selected]}:{})});break;
      case 'start':send('start');break;
      case 'swing':if(!e.detail)network.swing();break;
      case 'read':read();break;
    }
  }
  function key(e){
    const k=e.key.toLowerCase();
    if(k==='escape'){if(!e.repeat)close();return true;}
    if(page==='play'){
      if(keys.has(k)){down.add(k);target=null;return true;}
      if(k===' '||k==='enter'){
        if(!e.repeat)network.swing();
        return true;
      }
    }else if(k.startsWith('arrow')){
      const list=[...dialog.querySelectorAll('#pn-body button:enabled')];
      const j=list.indexOf(document.activeElement);
      const step=k==='arrowleft'||k==='arrowup'?-1:1;
      if(list.length)list[(j+step+list.length)%list.length].focus();
      return true;
    }else if(page==='quiz'&&['1','2','3'].includes(k)){
      if(!e.repeat)pick(Number(k)-1);
      return true;
    }
    if(k===' '&&dialog.contains(document.activeElement)){
      if(!e.repeat)document.activeElement.click();
      return true;
    }
    if(e.repeat&&k==='enter')return true;
    return false;
  }
  function pad(x,y,ok,cancel,now,menu){
    if(cancel)return close();
    if(page==='play'){
      gamepad=[x,y];if(ok)network.swing();
    }else menu?.(dialog,x,y,ok,now,dialog.querySelector('#pn-body button:enabled'));
  }
  function onSound(on){
    if(!dialog.open||!$('sound'))return;
    const b=$('sound');
    b.textContent=on?'♫':'♪';
    b.setAttribute('aria-label',on?'Silenciar':'Activar sonido');
    b.setAttribute('aria-pressed',String(on));
    if(!on)sounds.stop();
  }
  function tick(now){
    if(!dialog.open||!network)return;
    if(now>notice&&notice)notify('');
    if(page==='home'&&now>=drawAt&&(!hooks.reduced()||!options.atlas.complete))cards(now);
    if(page==='play')movement();
    if(page==='play'||page==='lobby'){
      const v=network.tick(now);
      if(!v)return;
      if(page==='lobby')set($('wait'),Math.ceil(v.wait/1000)+' s');
      else if(page==='play'&&now>=drawAt){play(v,now);drawAt=now+(hooks.reduced()?32:14);}
    }
    if(page==='quiz'){
      if(successUntil&&now>=successUntil)result();
      else if(hintAt){
        const n=pair[0].n+pair[1].n;
        const i=Math.floor((now-hintAt)/Math.min(290,5600/Math.max(1,n)));
        displayBags(Math.min(n,i));
        if(i<=n)set($('feedback'),'Cuenta conmigo… '+i);
        else{hintAt=0;set($('feedback'),'Ahora elige el total de las dos bolsas.');}
      }
    }
  }
  function open(list,invite){
    dialog.innerHTML=`<div class="pn-shell">
      <button type="button" class="pn-circle" id="pn-sound" data-pn="sound" aria-label="Sonido">♫</button>
      <button type="button" class="pn-circle" id="pn-exit" data-pn="exit" aria-label="Salir de la piñata">×</button>
      <div id="pn-body"></div>
      <div id="pn-notice" role="status" hidden></div>
    </div>`;
    const link=window.SchoolSala.pinataLink();
    network=net.create(M,link,receive,issue);online=!!link;
    group=hooks.profile().group==='6B'?'6B':'3A';
    sounds.begin();onSound(hooks.sound());
    invites=list;home();
    if(invite&&online)send('join',{id:invite.id});
  }
  function finish(){
    observer?.disconnect();observer=null;clear();network?.close();network=null;
    sounds.close();s=null;labels=[];people=[];page='';pair=[];selected.clear();
    dialog.replaceChildren();delete dialog.dataset.page;
  }
  dialog.addEventListener('click',action);
  options.atlas.addEventListener('load',()=>{if(dialog.open&&page==='home')cards(performance.now());});
  window.addEventListener('blur',()=>{if(dialog.open){clear();sounds.stop();}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){clear();sounds.stop();}});
  candySheet.onload=()=>{
    if(!dialog.open)return;
    if(page==='play')painter.candy($('lollipop').getContext('2d'),0,32,32,58);
    if(page==='quiz'){shown=-1;displayBags(Infinity);}
    if(page==='done')paintRoster();
  };
  return {open,close:finish,tick,onSound,pad,key,invitations,release:k=>down.delete(k)};
}
