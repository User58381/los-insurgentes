/* La partida viaja por el canal de la escuela. No hay otra conexión
   ni se guardan los nombres o las fichas en el navegador. */
(function () {
  'use strict';
  const api = window.SchoolPartidas;
  if (!api || window.MesasRed) return;
  const base = {...api};
  const game = 'tomatodo';
  let hooks, box, ui, invite, launch, menu;
  let room = null, busy = false, pending = null, canceled = false, finished = false;
  let hidden = '', awarded = '', playing = '', solo = null, pulse = 0;
  let offset = 0, last = 0, warning = '';
  const active = () => Boolean(playing || box?.open);
  const self = () => hooks.self();
  const seated = () => room?.roster.some(([id]) => id === self());
  const label = id => id === self() ? 'Tú' : hooks.person(id)?.label || 'Compañero';
  const now = () => performance.now() + offset;
  const ready = () => Boolean(hooks?.ready());
  function write(node, text) {
    if (node && node.textContent !== text) node.textContent = text;
  }
  // A lobby is sent repeatedly. Announce its first visible appearance only.
  // Keep a bounded history in memory for this session, including reconnects.
  let incoming='', showing='', liveNotice;
  const announced=new Set();
  function stopNotice(){
    if(!showing)return;
    showing='';
    hooks.stopInvitation?.();
    liveNotice.textContent='';
  }
  function showNotice(){
    if(!invite)return;
    if(!incoming||invite.hidden||document.hidden){stopNotice();return;}
    if(showing===incoming)return;
    stopNotice();
    showing=incoming;
    if(announced.has(incoming))return;
    if(announced.size>=32)announced.delete(announced.values().next().value);
    announced.add(incoming);
    liveNotice.textContent='Invitación en línea. '+invite.children[0].textContent;
    hooks.onInvitation?.();
  }
  function setupNotice(){
    const world=document.getElementById('world-ui');
    // This overlay uses the same viewport, safe areas and zoom as the controls.
    if(world&&invite.parentElement!==world){
      invite.remove();
      world.append(invite);
    }
    invite.setAttribute('aria-label','Invitación para jugar en línea');
    const [message,view,later]=invite.children;
    message.removeAttribute('role');
    message.id='pt-invitacion-texto';
    view.textContent='Ver invitación';
    view.setAttribute('aria-describedby',message.id);
    later.textContent='Ahora no';
    later.setAttribute('aria-label','Ahora no');
    const heading=document.createElement('div');
    heading.className='pt-inv-heading';
    heading.setAttribute('aria-hidden','true');
    heading.innerHTML='<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">'+
      '<path d="M8 15c0-5 2-8 6-9V5a2 2 0 0 1 4 0v1c4 1 6 4 6 9 0 4 1 5 3 7a1.6 1.6 0 0 1-1.4 2.5H6.4A1.6 1.6 0 0 1 5 22c2-2 3-3 3-7Z" fill="#ffd069"/>'+
      '<path d="M12.5 26a3.6 3.6 0 0 0 7 0" fill="#fff2b5"/>'+
      '<path d="M6 6q-3 2-3 7m23-7q3 2 3 7M12 14q0-3 3-4" stroke="#fff5c0" stroke-width="2.2" stroke-linecap="round"/></svg>'+
      '<b>Invitación en línea</b>';
    invite.append(heading);
    invite.classList.add('pt-inv');
    liveNotice=document.createElement('div');
    liveNotice.className='pt-reader';
    liveNotice.setAttribute('role','status');
    liveNotice.setAttribute('aria-live','polite');
    liveNotice.setAttribute('aria-atomic','true');
    (world||document.body).append(liveNotice);
    invite.addEventListener('click',e=>{
      if(e.target===view||e.target===later)stopNotice();
    },true);
    // Native keyboard activation must not interact with the map behind it.
    invite.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();later.click();document.getElementById('world')?.focus({preventScroll:true});}
      if(e.key==='Enter'||e.key===' '||e.key==='Escape')e.stopPropagation();
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden)stopNotice();});
    window.addEventListener('pagehide',stopNotice);
  }
  function changed() {
    if (window.MesasAula?.sync) window.MesasAula.sync();
    else hooks.onModalChange();
  }
  function send(cmd) {
    if (!ready() && cmd !== 'leave') return false;
    pending = cmd === 'create' ? {v:1, cmd, game} : {v:1, cmd, id:room.id};
    if (cmd === 'spin') pending.turn = room.toma.turn;
    hooks.wake();
    return true;
  }
  function dropLobby() {
    clearInterval(pulse);
    if (box.open) box.close();
    write(ui.seats, '');
    write(ui.lead, '');
    solo = null;
  }
  function close() {
    if (!active()) return;
    const table = playing;
    playing = '';
    if (room && (!table || table === room.id)) hidden = room.id;
    if (pending?.cmd === 'create' || pending?.cmd === 'join') canceled = true;
    else if (seated() && room.phase !== 'end' && (!table || table === room.id)) send('leave');
    dropLobby();
    finished = false;
    if (table) window.TomaTodo.close();
    changed();
  }
  function reset() {
    stopNotice(); incoming=''; announced.clear();
    room = pending = null;
    hidden = awarded = warning = '';
    busy = canceled = false;
    close();
    base.reset();
  }
  function spin() {
    const s = room?.toma;
    if (pending || room?.phase !== 'play' || room.id !== playing || !s ||
        s.winners || now() < s.readyAt || s.ids[s.active] !== self()) return false;
    return send('spin');
  }
  function table() {
    const s = room.toma;
    if (!playing) {
      if (window.TomaTodo.active()) return;
      playing = room.id;
      dropLobby();
      window.TomaTodo.open({online:true, self:self(), state:s, now, label, spin, sound:hooks.sound, onClose:close});
      changed();
    } else window.TomaTodo.update(s);
    finished = !!s.winners;
    if (s.winners?.includes(self()) && awarded !== room.id) {
      awarded = room.id;
      window.SchoolGamePoints?.record('play:tomatodo');
    }
  }
  function invitations(visible = true) {
    if (!room) return;
    const waiting = room.phase === 'lobby';
    const join = waiting && !seated() && room.roster.length < 6;
    write(launch, waiting ? 'Ver mesa · Tomatodo' : 'Tomatodo en curso');
    const hideInvite = !(visible && join && !active() && ready() && hooks.canInvite() &&
      room.id !== hidden && now() < room.endAt);
    if(invite.hidden!==hideInvite)invite.hidden=hideInvite;
    if (!invite.hidden) write(invite.children[0], label(room.host) + ' te invita a jugar Tomatodo');
  }
  function command() {
    if (busy || !ready() || pending) return '';
    if (!room) return hooks.online() > 1 ? 'create' : '';
    if (room.phase !== 'lobby' || now() >= room.endAt) return '';
    if (!seated()) return room.roster.length < 6 ? 'join' : '';
    return room.host === self() && room.roster.length >= 2 ? 'start' : '';
  }
  function refresh() {
    if (!box.open) return;
    const waiting = room?.phase === 'lobby';
    const cmd = command();
    const count = room?.roster.length || 0;
    const seconds = waiting ? Math.max(0, Math.ceil((room.endAt - now()) / 1000)) : 0;
    let lead = 'De 2 a 6 jugadores';
    let note = 'Invita a quienes estén en línea. Cada quien juega en su dispositivo.';
    if (busy || room && !waiting) {
      lead = 'Sala ocupada';
      note = 'Cuando termine la partida podrás abrir otra mesa.';
    } else if (waiting) {
      lead = seated() ? count + ' de 6 lugares ocupados' : label(room.host) + ' te invita';
      note = !seated() && count >= 6 ? 'La mesa está llena.' :
        (count < 2 ? 'Esperando compañía · ' : 'Inicio automático en ') + seconds + ' s';
    } else if (hooks.online() < 2) note = 'Esperando a que se conecte otra persona…';
    if (!ready() || room && performance.now() - last > 5500) note = 'Reconectando con la sala…';
    else if (pending) note = 'Conectando…';
    else if (warning) note = warning;
    write(ui.lead, lead);
    write(ui.note, note);
    ui.seats.hidden = !waiting;
    write(ui.seats, waiting ? room.roster.map(([id]) => label(id)).join('   ·   ') : '');
    ui.local.hidden = !solo || seated() || !!pending;
    ui.go.hidden = !cmd;
    write(ui.go, ({create:'Invitar a jugar', start:'Comenzar ahora', join:'Unirme a la mesa'})[cmd] || '');
    write(ui.exit, seated() ? 'Salir de la mesa' : 'Volver');
  }
  function offer(callback) {
    if (!ready() || !window.TomaTodo || active() || pending || base.inTeam() ||
        window.TomaTodo.active() || (callback && (hooks.online() < 2 || busy))) return false;
    if (base.isOpen()) base.close();
    if (hooks.menu.open) hooks.menu.close();
    invite.hidden = true;
    solo = callback;
    warning = '';
    box.showModal();
    refresh();
    pulse = setInterval(refresh, 300);
    (ui.go.hidden ? ui.local.hidden ? ui.exit : ui.local : ui.go).focus({preventScroll:true});
    changed();
    return true;
  }

  // Older clients display 0:00 for an untimed round. Keep scoring and
  // the preparation countdown, and only replace the elapsed-time copy.
  function memoryLabels() {
    const id = base.inTeam();
    if (id?.startsWith('memo')) {
      const score = document.querySelector('.pt-live-score');
      if (score) write(score, score.textContent.replace(/\d+:\d\d/, 'Sin límite'));
    }
    if (!menu?.open) return;
    const title = menu.querySelector('[data-p="title"]')?.textContent || '';
    if (!/^Memorama/i.test(title)) return;
    write(menu.querySelector('[data-p="rules"]'),
      'Juega a tu ritmo, sin límite de tiempo. Cada pareja suma al equipo. La partida termina cuando todos acaban.');
    if (menu.dataset.screen === 'finish') {
      const note = menu.querySelector('[data-p="note"]');
      if (note) write(note, note.textContent.replace(/Quedan .+$/, 'Esperando al resto del grupo.'));
    }
  }
  function receive(next, sent, req) {
    incoming=next?.phase==='lobby'&&next.host!==self()&&Array.isArray(next.roster)&&
      !next.roster.some(row=>row[0]===self())?next.id:'';
    const ours = !!pending && req === pending;
    if (ours) pending = null;
    const prior = room;
    room = next?.game === game && Array.isArray(next.roster) ? next : null;
    busy = !!next && !room;
    base.receive(room ? null : next, sent, ours ? null : req);
    memoryLabels();
    if (room) {
      last = performance.now();
      const sample = room.now + Math.min(350, Math.max(0, (last - sent) / 2 || 0)) - last;
      offset = prior?.id === room.id && Math.abs(sample - offset) < 800 ? offset + (sample - offset) / 5 : sample;
      invitations();
    } else if (prior && !next) write(invite.children[0], '');
    showNotice();
    if (ours && canceled) {
      canceled = false;
      if (seated() && room.phase !== 'end') send('leave');
      return;
    }
    if (!active()) return;
    if (playing && (playing !== room?.id || !seated() || !room.toma)) {
      if (!finished) { close(); hooks.notify?.('Terminó la partida de Tomatodo.'); }
      return;
    }
    if (seated() && room.toma) { table(); return; }
    if (seated()) warning = '';
    else if (ours && req.cmd === 'create' && !next) warning = 'Espera unos segundos y vuelve a invitar.';
    else if (prior && !room && !busy) warning = 'La invitación terminó. Puedes abrir otra mesa.';
    refresh();
  }
  function init(options) {
    hooks = options;
    base.init(options);
    menu = document.getElementById('partidas-dialog');
    launch = document.getElementById('partidas-abrir');
    invite = document.getElementById('partidas-aviso');
    setupNotice();
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.game = game;
    button.innerHTML = 'Tomatodo<small>De 2 a 6 en línea</small>';
    button.addEventListener('click', () => offer());
    menu.querySelector('[data-p="list"]').prepend(button);
    for (const node of [launch, invite.children[1]]) {
      node.addEventListener('click', e => {
        if (room && offer()) { e.preventDefault(); e.stopImmediatePropagation(); }
      }, true);
    }
    invite.children[2].addEventListener('click', () => { if (room) hidden = room.id; });
    menu.addEventListener('click', memoryLabels);
    if (window.MutationObserver) {
      const observer = new MutationObserver(memoryLabels);
      observer.observe(menu, {childList:true, subtree:true});
      const memory = document.getElementById('memo-dialog');
      if (memory) observer.observe(memory, {childList:true, subtree:true});
    }
    box = document.createElement('dialog');
    box.id = 'mesas-red';
    box.setAttribute('aria-labelledby', 'mr-title');
    box.innerHTML = `<header><canvas width="164" height="184" aria-hidden="true"></canvas>
      <div><small>MESA EN LÍNEA</small><h2 id="mr-title">Tomatodo</h2></div></header>
      <strong data-mr="lead"></strong>
      <p>Giren por turnos para tomar o poner fichas. Al final de cinco vueltas gana quien tenga más.</p>
      <p data-mr="seats" hidden></p><p role="status" data-mr="note"></p>
      <footer><button type="button" data-mr="go"></button>
      <button type="button" data-mr="local">Solo o por turnos</button>
      <button type="button" data-mr="exit">Volver</button></footer>`;
    const style = document.createElement('style');
    style.textContent = `
      #mesas-red{width:min(460px,92vw);max-height:92dvh;box-sizing:border-box;overflow:auto;padding:20px;
        border:3px solid #ffcc67;border-radius:20px;background:#123d3b;color:#fffae8;
        font:16px/1.42 "Trebuchet MS",sans-serif;text-align:left;overscroll-behavior:contain}
      #mesas-red::backdrop{background:#021d25b8}
      #mesas-red header,#mesas-red footer{display:flex;align-items:center;gap:10px}
      #mesas-red header{margin-bottom:12px;border-bottom:1px solid #ffffff33}
      #mesas-red canvas{width:82px;height:92px}
      #mesas-red h2{font-size:31px;line-height:1.2;margin:0}
      #mesas-red small{font-weight:bold;color:#96efcc;letter-spacing:2px}
      #mesas-red strong{font-size:21px;color:#ffd67e;overflow-wrap:anywhere}
      #mesas-red p{margin:10px 0 13px}
      #mesas-red [data-mr=seats]{background:#092b29;padding:12px;border-radius:12px;overflow-wrap:anywhere}
      #mesas-red [role=status]{color:#a9eacb;font-weight:bold}
      #mesas-red footer{flex-wrap:wrap}
      #mesas-red button{flex:auto;border:2px solid #75b7a6;padding:10px;border-radius:12px;min-height:46px;
        font:inherit;font-weight:bold;color:#fff8e8;background:#215250;touch-action:manipulation;cursor:pointer}
      #mesas-red [data-mr=go]{background:#ffcb5b;border-color:#ffe59c;color:#102f2d}`;
    document.head.append(style);
    document.getElementById('game-shell').append(box);
    ui = Object.fromEntries([...box.querySelectorAll('[data-mr]')].map(n => [n.dataset.mr,n]));
    const canvas = box.querySelector('canvas');
    window.PirinolaArte?.draw(canvas.getContext('2d'), canvas.width, canvas.height, 2, -1, 0);
    ui.go.addEventListener('click', () => {
      const cmd = command();
      if (!cmd) return;
      warning = ''; send(cmd); refresh();
    });
    ui.local.addEventListener('click', () => {
      const callback = solo;
      if (callback && !pending) { close(); callback(); }
    });
    ui.exit.addEventListener('click', close);
    box.addEventListener('cancel', e => { e.preventDefault(); close(); });
  }
  function controls() {
    if (!playing) return [box, ui.go.hidden ? ui.exit : ui.go];
    const root = document.getElementById('toma-dialog');
    return [root,root?.querySelector('[data-tt="go"]')];
  }
  Object.assign(api, {
    init, receive, reset,
    request: () => pending || base.request(),
    period: () => pending || playing && room?.phase === 'play' ? 350 : box?.open ? 650 : base.period(),
    isOpen: () => active() || base.isOpen(),
    showInvite(show) { if(room)invitations(show);else base.showInvite(show); showNotice(); },
    close: () => active() ? close() : base.close(),
    score(...args) { base.score(...args); memoryLabels(); },
    offer(id, callback) {
      if (id === game) return offer(callback);
      if (active() || room) return false;
      const ok = base.offer(id, callback); memoryLabels(); return ok;
    },
    open(id, callback) {
      if (id === game || !id && room) return offer(callback);
      if (active() || room) return false;
      const ok = base.open(id, callback); memoryLabels(); return ok;
    },
    key(e) {
      if (!active()) return base.key(e);
      if (e.key === 'Escape') { if (!e.repeat) close(); return true; }
      const [root, target] = controls();
      return !!root && window.SchoolKeyboard?.key(e, root, {defaultTarget:target});
    },
    pad(x,y,ok,back,time,select) {
      if (!active()) return base.pad(x,y,ok,back,time,select);
      if (back) return close();
      const [root, target] = controls();
      if (root) select?.(root,x,y,ok,time,target);
    }
  });
  window.MesasRed = {active, offer, close};
})();
