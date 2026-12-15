// Pirinola del salón. El servidor resuelve cada giro en las partidas de la sala.
(function(){
'use strict';
// BEGIN TOMATODO
// Seats never move, even on disconnect. An absent player's chips go to
// the pot. All quantities are integers, never money or persistent points.
function tomaNew(ids, now) {
  if (ids.length < 2 || ids.length > 6 || new Set(ids).size !== ids.length)
    throw new RangeError('Se necesitan de 2 a 6 jugadores distintos.');
  return {
    ids:[...ids], chips:ids.map(() => 9), pot:ids.length,
    active:0, turn:1, max:ids.length * 5, readyAt:now, auto:true, last:null, winners:null
  };
}
function tomaNext(s, contenders) {
  const alive = s.chips.filter(n => n > 0).length;
  if (alive < 2 || s.turn > s.max) {
    const best = Math.max(...s.chips);
    // If everyone put in their very last chip together, those players tie.
    s.winners = contenders.filter(id => s.chips[s.ids.indexOf(id)] === best);
    return;
  }
  do { s.active = (s.active + 1) % s.ids.length; } while (!s.chips[s.active]);
}
function tomaSpin(s, id, turn, face, now) {
  if (s.winners || s.readyAt > now || turn !== s.turn || id !== s.ids[s.active] ||
      !Number.isInteger(face) || face < 0 || face > 5) return false;
  const seat = s.active;
  const contenders = s.ids.filter((_, i) => s.chips[i] > 0);
  s.last = {id, face, turn, at:now, chips:[...s.chips], pot:s.pot};
  const give = (i, n) => {
    const amount = Math.min(n, s.chips[i]);
    s.chips[i] -= amount;
    s.pot += amount;
  };
  if (face <= 2) {
    const amount = face === 2 ? s.pot : Math.min(s.pot, face + 1);
    s.chips[seat] += amount;
    s.pot -= amount;
  } else if (face < 5) give(seat, face - 2);
  if (face === 5 || !s.pot) s.chips.forEach((_, i) => give(i, 1));
  s.turn++;
  s.readyAt = now + 4600;
  tomaNext(s, contenders);
  return true;
}
function tomaAdvance(s, now, onlineIds = s.ids) {
  if (s.winners) return;
  const online = new Set(onlineIds);
  for (let i = 0; i < s.ids.length; i++) {
    if (online.has(s.ids[i])) continue;
    s.pot += s.chips[i];
    s.chips[i] = 0;
  }
  const alive = s.ids.filter((_, i) => s.chips[i] > 0);
  if (!s.chips[s.active] || alive.length < 2) {
    if (!s.chips[s.active]) s.readyAt = Math.max(s.readyAt, now);
    tomaNext(s, alive);
  }
  if (!s.winners && s.auto && now >= s.readyAt + 20000)
    tomaSpin(s, s.ids[s.active], s.turn, Math.floor(Math.random() * 6), now);
}
// END TOMATODO
if(typeof module==='object'&&module.exports){module.exports={tomaNew,tomaAdvance,tomaSpin};return;}
const faces=['Toma 1','Toma 2','¡Toma todo!','Pon 1','Pon 2','Todos ponen'];
const colors=['#ffc74b','#62e1db','#ff8476','#bbacff','#92e583','#ff9dd5'];
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
let game=null;
function active(){return !!game;}
function close(){
  if(!game)return;
  const g=game;game=null;
  cancelAnimationFrame(g.frame);
  g.dialog.close();g.dialog.remove();g.opts.onClose?.();
}
function update(state){
  if(!game?.opts.online)return;
  game.state=state;
  game.received=performance.now();
  if(game.pending!==state.turn||game.received-game.sent>2200)game.pending=null;
}
function say(el,t){if(el.textContent!==t)el.textContent=t;}
function create(g){
  const dlg=g.dialog=document.createElement('dialog');
  dlg.id='toma-dialog';dlg.setAttribute('aria-label','Tomatodo del salón de tercero');
  dlg.innerHTML=`<div class="tt-room">
    <header><div><small>LOS INSURGENTES  /  3.º A</small><strong>Tomatodo</strong></div>
    <div class="tt-nav"><button data-tt="help" aria-label="Cómo jugar" aria-expanded="false">?</button>
      <button data-tt="exit" aria-label="Salir de Tomatodo">×</button></div></header>
    <section class="tt-field">
      <div class="tt-round"><span data-tt="round">Pirinola de madera</span><span class="tt-pool"><i></i> Centro <b data-tt="pot">0</b></span></div>
      <div class="tt-stage"><canvas aria-hidden="true"></canvas></div>
      <div class="tt-message" role="status"><strong data-tt="status">Elige tu mesa</strong><span data-tt="tip"></span></div>
    </section>
    <section class="tt-side">
      <div class="tt-setup" data-tt="setup">
        <div class="tt-modes"><button data-tt="bots" aria-pressed="true">Con 3.º A</button><button data-tt="local" aria-pressed="false">Por turnos</button></div>
        <div class="tt-amount"><strong>Jugadores</strong><button data-tt="minus" aria-label="Un jugador menos">−</button><b data-tt="count">4</b><button data-tt="plus" aria-label="Un jugador más">+</button></div>
      </div>
      <div data-tt="list" class="tt-seats"></div>
      <button class="tt-play" data-tt="go">Repartir fichas</button>
    </section>
    <article data-tt="rules" hidden><h2>Cómo jugar</h2>
      <p>Cada quien recibe 10 fichas y deja una en el centro. Cuando te toque, pulsa <b>Girar</b> o desliza sobre la pirinola.</p>
      <ul><li><b>Toma 1, 2 o todo.</b> Recoge esas fichas del centro, hasta donde alcance.</li>
      <li><b>Pon 1 o 2.</b> Pasa tus fichas al centro.</li><li><b>Todos ponen.</b> Cada jugador con fichas deja una.</li></ul>
      <p>Si el centro queda vacío, todos vuelven a poner una. Si te quedas sin fichas, pasas a mirar. Gana quien tenga más fichas al terminar los giros o quien quede con fichas. Puede haber empate.</p>
      <p data-tt="extra"></p><button data-tt="ok">¡A jugar!</button>
    </article></div>`;
  (document.fullscreenElement||document.getElementById('game-shell')||document.body).append(dlg);
  for(const el of dlg.querySelectorAll('[data-tt]'))g[el.dataset.tt]=el;
  g.canvas=dlg.querySelector('canvas');g.ctx=g.canvas.getContext('2d');
  g.extra.textContent=g.opts.online?'En línea, la pirinola gira sola si pasan 20 segundos sin jugar.':'Con 3.º A juegas contra compañeros simulados. En «Por turnos» pasen el dispositivo de mano en mano.';
  dlg.addEventListener('close',()=>{if(game===g)close();});
  g.exit.onclick=close;
  function help(show){
    g.rules.hidden=!show;
    g.help.setAttribute('aria-expanded',String(show));
    (show?g.ok:g.help).focus({preventScroll:true});
  }
  g.help.onclick=()=>help(g.rules.hidden);g.ok.onclick=()=>help(false);
  dlg.addEventListener('cancel',e=>{e.preventDefault();if(!g.rules.hidden)help(false);else close();});
  g.local.onclick=()=>configure(g,true,g.size);g.bots.onclick=()=>configure(g,false,g.size);
  g.minus.onclick=()=>configure(g,g.pass,g.size-1);g.plus.onclick=()=>configure(g,g.pass,g.size+1);
  g.go.onclick=()=>action(g);
  let hit;
  g.canvas.onpointerdown=e=>{if(e.isPrimary)hit=[e.clientX,e.clientY];};
  g.canvas.onpointerup=e=>{if(hit&&e.isPrimary&&Math.hypot(e.clientX-hit[0],e.clientY-hit[1])>18&&g.canSpin)action(g);hit=null;};
  g.canvas.onpointercancel=()=>{hit=null;};
  dlg.addEventListener('keydown',e=>{
    if(!g.rules.hidden)return;
    if(e.key.toLowerCase()==='a'){e.preventDefault();if(!e.repeat)action(g);}
  });
}
function configure(g,pass,n){
  g.pass=pass;g.size=Math.min(6,Math.max(2,n));
  g.local.setAttribute('aria-pressed',String(pass));g.bots.setAttribute('aria-pressed',String(!pass));
  g.count.textContent=g.size;g.minus.disabled=g.size===2;g.plus.disabled=g.size===6;
  g.pot.textContent=g.size;
  g.tip.textContent=pass?'Pásense el dispositivo en cada turno.':'Tú y '+(g.size-1)+(g.size===2?' compañero virtual de 3.º A':' compañeros virtuales de 3.º A');
}
function seats(g){
  g.list.replaceChildren();
  g.rows=g.state.ids.map((id,i)=>{
    const seat=document.createElement('div');seat.className='tt-seat';
    seat.style.setProperty('--chip',colors[i]);
    const icon=document.createElement('i'),name=document.createElement('span'),num=document.createElement('b');
    name.textContent=g.name(id);seat.append(icon,name,num);g.list.append(seat);
    return {seat,num};
  });
  g.setup.hidden=true;g.list.hidden=false;g.rewarded=false;
  g.lastSpin=0;g.lastMove=0;g.finished=false;g.pending=null;
}
function action(g){
  if(game!==g||g.go.disabled||!g.rules.hidden)return;
  if(!g.state){
    const ids=Array.from({length:g.size},(_,i)=>String(i));
    const roster=g.opts.roster?.()||[];
    g.name=id=>g.pass?'Jugador '+(Number(id)+1):id==='0'?'Tú':roster[Number(id)-1]||'Rival '+id;
    g.state=tomaNew(ids,g.now());g.state.auto=false;
    seats(g);g.opts.sound?.('correct');render(g);return;
  }
  if(g.finished){
    if(g.opts.online)return close();
    g.state=null;g.list.hidden=true;g.setup.hidden=false;
    g.finished=false;g.go.textContent='Repartir fichas';g.status.textContent='Elige tu mesa';g.round.textContent='Pirinola de madera';
    configure(g,g.pass,g.size);return;
  }
  if(!g.canSpin)return;
  if(g.opts.online){
    if(g.opts.spin()){
      g.pending=g.state.turn;g.sent=performance.now();
    }
  }else spin(g);
  render(g);
}
function spin(g){
  const s=g.state;
  tomaSpin(s,s.ids[s.active],s.turn,Math.floor(Math.random()*6),g.now());
}
function fly(g,old){
  if(reduced.matches)return;
  const pot=g.pot.getBoundingClientRect(),base=g.dialog.getBoundingClientRect();
  g.rows.forEach(({num,seat},i)=>{
    const diff=g.state.chips[i]-old.chips[i];
    if(!diff)return;
    const dst=num.getBoundingClientRect();
    const [a,b]=diff>0?[pot,dst]:[dst,pot];
    for(let j=0;j<Math.min(9,Math.abs(diff));j++){
      const chip=document.createElement('i');chip.className='tt-fly';
      chip.style.setProperty('--chip',seat.style.getPropertyValue('--chip'));
      const x=r=>r.x+r.width/2-base.x-10,y=r=>r.y+r.height/2-base.y-10;
      const step=(x,y,angle)=>({transform:'translate('+x+'px,'+y+'px) rotateY('+angle+'deg)'});
      g.dialog.append(chip);
      const a1=chip.animate?.([step(x(a),y(a),0),step((x(a)+x(b))/2+Math.sin(i+j)*24,(y(a)+y(b))/2-46,195),step(x(b),y(b),360)],{delay:j*48,duration:500,easing:'ease-in-out'});
      if(a1)a1.onfinish=()=>chip.remove();else chip.remove();
    }
  });
}
function render(g){
  const s=g.state;if(!s)return;
  const t=g.now(),l=s.last,ago=l?t-l.at:Infinity;
  const moving=ago<3600,waiting=t<s.readyAt;
  const prev=moving?l:s;
  const who=moving||waiting&&l?l.id:s.ids[s.active];
  const mine=g.pass||s.ids[s.active]===g.self;
  const offline=g.opts.online&&performance.now()-g.received>5500;
  const turn=moving?l.turn:Math.min(s.turn,s.max);
  say(g.round,(g.opts.online?'En línea · ':'')+'Giro '+turn+' de '+s.max);
  say(g.pot,String(prev.pot));
  g.rows.forEach(({seat,num},i)=>{
    seat.classList.toggle('tt-current',s.ids[i]===who&&!(s.winners&&!waiting));
    seat.classList.toggle('tt-out',!prev.chips[i]);
    seat.classList.toggle('tt-winner',!!(!waiting&&s.winners?.includes(s.ids[i])));
    say(num,String(prev.chips[i]));
  });
  if(moving&&g.lastSpin!==l.turn){
    g.lastSpin=l.turn;g.opts.sound?.('throw');
  }
  if(l&&!moving&&g.lastMove!==l.turn){
    g.lastMove=l.turn;
    if(ago<4900){fly(g,l);g.opts.sound?.(l.face===2?'star':'kick');}
  }
  g.finished=!!s.winners&&!waiting;
  g.canSpin=!g.finished&&!waiting&&mine&&!offline&&!g.pending;
  g.go.disabled=!(g.canSpin||g.finished);
  if(g.finished){
    const won=s.winners.includes(g.self);
    say(g.status,s.winners.length!==1?'¡Empate!':won&&!g.pass?'¡Ganaste!':'Ganó '+g.name(s.winners[0]));
    say(g.tip,s.winners.length>1?s.winners.map(g.name).join(' · '):'Fin de la partida · '+Math.max(...s.chips)+' fichas');
    say(g.go,g.opts.online?'Volver al salón':'Jugar otra vez');
    if(!g.rewarded){g.rewarded=true;g.opts.sound?.(won?'victory':'star');if(won&&!g.pass&&!g.opts.online)g.opts.onWin?.();}
    return;
  }
  const countdown=Math.max(0,Math.ceil((s.readyAt+20000-t)/1000));
  say(g.status,moving?'¡Girando!':!l?'¡Listos para jugar!':faces[l.face]);
  const name=g.name(who);
  say(g.tip,offline?'Reconectando con la sala…':moving?name+' · Espera a que caiga':waiting&&l?g.name(l.id)+' · '+s.chips[s.ids.indexOf(l.id)]+' fichas':
    !g.pass&&mine?'Tu turno · Pulsa o desliza para girar':'Turno de '+name);
  say(g.go,g.pending?'Enviando…':moving?'Girando…':waiting?(l?'Repartiendo…':'Preparados…'):(mine?'¡Girar!':'Espera tu turno')+(g.opts.online?' · '+countdown+' s':''));
  if(!g.opts.online&&!g.pass&&!mine&&!s.winners&&t>=s.readyAt+900&&g.rules.hidden)spin(g);
}
function loop(g,stamp){
  if(game!==g)return;
  const l=g.state?.last;
  const p=l?Math.max(0,Math.min(1,(g.now()-l.at)/3600)):-1;
  const motion=p>=0&&p<1;
  const cadence=motion?30:80;
  if(stamp-g.tick>=cadence){
    g.tick=stamp;render(g);
    const c=g.canvas,w=c.clientWidth,h=c.clientHeight;
    const density=Math.min(window.devicePixelRatio||1,2,1100/Math.max(w,h,1));
    const k=[w,h,l?.face,p,!!g.state].join('-');
    if(w&&h&&(g.lastDraw!==k||(!reduced.matches&&p<0))){
      g.lastDraw=k;
      if(c.width!==Math.round(w*density)||c.height!==Math.round(h*density)){
        c.width=Math.round(w*density);c.height=Math.round(h*density);
      }
      const ctx=g.ctx;
      ctx.setTransform(density,0,0,density,0,0);ctx.clearRect(0,0,w,h);
      const prog=reduced.matches&&motion?-1:p;
      window.PirinolaArte.draw(ctx,w,h,l?.face??2,prog,reduced.matches?0:stamp);
    }
  }
  g.frame=requestAnimationFrame(t=>loop(g,t));
}
function open(opts={}){
  if(game)return;
  const g=game={opts,self:opts.self||'0',name:opts.label,state:opts.state||null,now:opts.now||(()=>performance.now()),received:performance.now(),tick:-100};
  create(g);
  if(g.state){seats(g);render(g);}else{g.list.hidden=true;configure(g,false,4);}
  g.dialog.showModal();g.go.focus({preventScroll:true});
  loop(g,performance.now());
}
window.TomaTodo={open,close,update,active,isOpen:active};
})();
