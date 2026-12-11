(function () {
  'use strict';

  const groups = {'3A': '3.º A', '6B': '6.º B'};
  const rooms = {outside: 'Patio', classroom: 'Salón de 3.º A', classroom6b: 'Salón de 6.º B'};
  const directions = ['down', 'left', 'right', 'up'];
  const pollMs = 2400, totalsMs = 180000;
  let hooks, dialog, ui, session = null, peers = new Map(), totals = {'3A': null, '6B': null};
  let updatedAt = {'3A': null, '6B': null};
  let timer, requestInFlight = false, sendSoon = false, greetingQueued = false, nextGreeting = 0;
  let joining = false, joinAttempt = 0, retryDelay = 0, guestReadAt = 0, guestRequest = false;
  let connectionText = '', lastResponse = 0;

  function endpoint() { return window.INSURGENTES_SALA_URL || ''; }
  async function post(body) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint(), {
        method: 'POST', headers: {'Content-Type': 'text/plain;charset=UTF-8'},
        body: JSON.stringify(body), signal: controller.signal, credentials: 'omit',
        referrerPolicy: 'no-referrer', cache: 'no-store'
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.ok === false || data.error) {
        const error = new Error('La sala no respondió.');
        error.status = response.status;
        error.code = data?.code;
        throw error;
      }
      return data;
    } finally { clearTimeout(timeout); }
  }

  function updateTotals(value, dates) {
    if (!value) return;
    let changed = false;
    const normalized = {};
    for (const key of Object.keys(groups)) {
      if (dates) {
        const date = Number.isFinite(dates[key]) ? dates[key] : null;
        if (date !== updatedAt[key]) changed = true;
        updatedAt[key] = date;
      }
      normalized[key] = Number.isFinite(value[key]) ? value[key] : null;
      if (normalized[key] !== totals[key]) changed = true;
    }
    if (!changed) return;
    totals = normalized;
    window.dispatchEvent(new CustomEvent('sala-totals', {detail: {...totals}}));
  }

  async function readGuestTotals() {
    if (!endpoint() || session || document.hidden || guestRequest || Date.now() - guestReadAt < totalsMs) return;
    guestReadAt = Date.now();
    guestRequest = true;
    try {
      const response = await post({action: 'totals'});
      if (!session) updateTotals(response.totals, response.updatedAt);
    } catch (_) {
      // Keep the last successful reading with its original date until a new one arrives.
    } finally { guestRequest = false; }
  }

  function release(token) {
    if (!token || !endpoint()) return;
    // A small keepalive request can complete even while a mobile browser closes the page.
    void fetch(endpoint(), {method: 'POST', body: JSON.stringify({action: 'leave', token}),
      headers: {'Content-Type': 'text/plain;charset=UTF-8'}, keepalive: true,
      referrerPolicy: 'no-referrer', credentials: 'omit'}).catch(() => {});
  }

  function resetSession(message) {
    session = null;
    peers.clear();
    clearTimeout(timer);
    greetingQueued = false;
    nextGreeting = 0;
    retryDelay = 0;
    sendSoon = false;
    connectionText = message || '';
    updatePanel();
  }

  function labelButton(host, id, text, style) {
    const button = document.createElement('button');
    button.id = id;
    button.type = 'button';
    button.className = style;
    button.textContent = text;
    button.addEventListener('click', open);
    host.append(button);
    return button;
  }

  function updatePanel() {
    const joined = Boolean(session), reachable = Boolean(endpoint());
    ui.form.hidden = joined;
    ui.connected.hidden = !joined;
    ui.join.disabled = joining || !reachable;
    ui.status.textContent = connectionText || (reachable ? '' : 'La sala todavía no está disponible. Puedes entrar a la aventura individual.');
    ui.titleButton.textContent = joined ? 'Mi sala · ' + session.alias : 'Entrar con mi ID';
    ui.mapButton.textContent = joined ? 'Ver compañeros en línea' : 'Entrar a la sala con mi ID';
    const here = hooks.position().room;
    const herePeers = Array.from(peers.values()).filter(peer => peer.room === here);
    ui.hudButton.textContent = joined ? (retryDelay ? 'Sala · …' : 'Sala · ' + (1 + herePeers.length)) : 'Sala';
    ui.hudButton.setAttribute('aria-label', joined ? 'Ver sala, ' + (1 + herePeers.length) + ' en este lugar' : 'Abrir sala de alumnos');
    if (!joined) return;
    ui.identity.textContent = session.alias + ' · ' + groups[session.group];
    ui.location.textContent = (rooms[here] || 'Escuela') + ' · ' + (1 + herePeers.length) + ' en este lugar';
    ui.greet.disabled = retryDelay > 0 || nextGreeting > Date.now();
    if (!dialog.open) return;
    ui.roster.replaceChildren();
    const ordered = herePeers.sort((a, b) => a.alias.localeCompare(b.alias, 'es'));
    for (const peer of ordered) {
      const item = document.createElement('li');
      const name = document.createElement('b'), place = document.createElement('small');
      name.textContent = peer.alias;
      place.textContent = groups[peer.group] + ' · ' + (rooms[peer.room] || 'Escuela');
      item.append(name, place);
      ui.roster.append(item);
    }
    ui.empty.hidden = ordered.length > 0;
  }

  function open() {
    if (!dialog.open) dialog.showModal();
    hooks.onModalChange();
    updatePanel();
    (session ? ui.greet : ui.id).focus({preventScroll: true});
    if (session) schedule(0);
    else void readGuestTotals();
  }

  async function join(event) {
    event.preventDefault();
    if (joining || session || !endpoint() || !ui.form.reportValidity()) return;
    const id = ui.id.value.trim(), group = ui.group.value;
    if (!id) { ui.id.focus(); return; }
    const attempt = ++joinAttempt;
    joining = true;
    connectionText = 'Comprobando tu ID…';
    updatePanel();
    try {
      const data = await post({action: 'join', group, studentId: id});
      if (attempt !== joinAttempt) { release(data.token); return; }
      if (!data.token || !data.playerId || !data.alias || !Object.hasOwn(groups, data.group)) throw new Error();
      session = {token: data.token, playerId: data.playerId, alias: data.alias, group: data.group};
      ui.id.value = '';
      connectionText = '';
      updateTotals(data.totals, data.updatedAt);
      lastResponse = Date.now();
      dialog.close();
      hooks.onJoined();
      schedule(0);
    } catch (error) {
      if (attempt !== joinAttempt) return;
      if (error.status === 429 || error.code === 'rate_limited') connectionText = 'Espera un momento antes de volver a intentar.';
      else if ([400, 401, 403].includes(error.status) || error.code === 'invalid_id') connectionText = 'Revisa tu grupo y el ID que usas en Aula Digital QR.';
      else connectionText = 'No pudimos conectar con la sala. Puedes volver a intentar o jugar individualmente.';
    } finally {
      if (attempt === joinAttempt) { joining = false; updatePanel(); }
    }
  }

  function schedule(delay) {
    clearTimeout(timer);
    if (!session || document.hidden) return;
    if (requestInFlight) { sendSoon = true; return; }
    timer = setTimeout(sync, delay);
  }

  function positionAt(peer, time) {
    const t = Math.min(1, Math.max(0, (time - peer.start) / 850));
    return {x: peer.fromX + (peer.x - peer.fromX) * t, y: peer.fromY + (peer.y - peer.fromY) * t,
      walking: t < 1 && Math.hypot(peer.x - peer.fromX, peer.y - peer.fromY) > 2};
  }

  function updatePeers(list, self) {
    const updated = new Map(), time = performance.now();
    for (const p of list) {
      if (!p || typeof p.playerId !== 'string' || p.playerId === self || typeof p.alias !== 'string' ||
          !Object.hasOwn(groups, p.group) || !Object.hasOwn(rooms, p.room) || !directions.includes(p.dir) ||
          !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const previous = peers.get(p.playerId);
      let from = {x: p.x, y: p.y};
      if (previous?.room === p.room && Math.hypot(previous.x - p.x, previous.y - p.y) < 240) {
        from = positionAt(previous, time);
      }
      updated.set(p.playerId, {alias: p.alias.slice(0, 42), group: p.group, room: p.room,
        x: p.x, y: p.y, dir: p.dir, avatar: p.avatar === 'girl' ? 'girl' : 'boy',
        fromX: from.x, fromY: from.y, start: time,
        greeting: p.greeting === 'hola' && Number.isFinite(p.greetedAt) ? p.greetedAt : 0});
    }
    peers = updated;
  }

  async function sync() {
    if (requestInFlight || !session || document.hidden) return;
    requestInFlight = true;
    const current = session, greeting = greetingQueued;
    greetingQueued = false;
    try {
      const data = await post({action: 'sync', token: current.token, ...hooks.position(), ...(greeting ? {greeting: 'hola'} : {})});
      if (session !== current) return;
      if (!Array.isArray(data.players)) throw new Error();
      updatePeers(data.players, current.playerId);
      updateTotals(data.totals, data.updatedAt);
      lastResponse = Date.now();
      retryDelay = 0;
      connectionText = greeting ? 'Saludaste a tus compañeros.' : '';
    } catch (error) {
      if (session !== current) return;
      if (error.status === 401 || error.code === 'expired') {
        resetSession('Tu sesión terminó. Entra de nuevo con tu ID.');
        hooks.notify(connectionText);
        return;
      }
      retryDelay = Math.min(15000, retryDelay ? retryDelay * 2 : 3000);
      if (Date.now() - lastResponse > 35000) peers.clear();
      connectionText = 'Reconectando con la sala…';
    } finally {
      requestInFlight = false;
      const delay = sendSoon ? 0 : (retryDelay || pollMs);
      sendSoon = false;
      if (session) schedule(delay);
      updatePanel();
    }
  }

  function greet() {
    if (!session || nextGreeting > Date.now() || retryDelay) return;
    greetingQueued = true;
    nextGreeting = Date.now() + 5000;
    connectionText = 'Enviando tu saludo…';
    schedule(0);
    updatePanel();
  }

  function draw(context, scene, time, reducedMotion, sprite) {
    if (!session || !peers.size || Date.now() - lastResponse > 35000) return;
    const now = Date.now(), ms = performance.now();
    const actors = [];
    for (const peer of peers.values()) {
      if (peer.room !== scene) continue;
      const motion = reducedMotion ? {x: peer.x, y: peer.y, walking: false} : positionAt(peer, ms);
      actors.push({...motion, peer});
    }
    actors.sort((a, b) => a.y - b.y);
    context.save();
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    for (const {peer, x, y, walking} of actors) {
      context.fillStyle = '#194f5670';
      context.beginPath();
      context.ellipse(x, y, 12, 4, 0, 0, Math.PI * 2);
      context.fill();
      sprite(context, {x, y, facing: peer.dir, time, walking, style: peer.avatar, kind: 'student'}, 44);
      const greeting = peer.greeting > 0 && Math.abs(now - peer.greeting) < 7000;
      const label = greeting ? '¡Hola! · ' + peer.alias : peer.alias + ' · ' + groups[peer.group];
      context.font = 'bold 10px Trebuchet MS, sans-serif';
      const width = context.measureText(label).width + 14;
      context.fillStyle = greeting ? '#ffdd81' : '#163e45';
      context.strokeStyle = greeting ? '#7e541c' : '#9de7d9';
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(x - width / 2, y - 62, width, 16, 5);
      context.fill();
      context.stroke();
      context.fillStyle = greeting ? '#3b2e20' : '#f5fff7';
      context.fillText(label, x, y - 54);
    }
    context.restore();
  }

  function init(options) {
    hooks = options;
    document.getElementById('game-shell').insertAdjacentHTML('beforeend', `
      <dialog id="sala-dialog" aria-labelledby="sala-heading">
        <header><h2 id="sala-heading">Sala de alumnos</h2><button type="button" class="close-button" data-sala="close" aria-label="Volver al juego">✕</button></header>
        <form data-sala="form" autocomplete="off">
          <p>Entra con tu ID de Aula Digital QR. Tus compañeros te verán con un apodo.</p>
          <label>Grupo<select data-sala="group"><option value="3A">3.º A · Maestro Ángel</option><option value="6B">6.º B · Maestro Emilio</option></select></label>
          <label>Mi ID de alumno<input data-sala="id" type="password" maxlength="160" autocomplete="off" autocapitalize="none" spellcheck="false" required></label>
          <button data-sala="join" class="primary-button" type="submit">Entrar a la sala</button>
        </form>
        <section data-sala="connected" hidden>
          <h3 data-sala="identity"></h3><p data-sala="location"></p>
          <button type="button" class="primary-button" data-sala="greet">👋 Saludar aquí</button>
          <h4>Compañeros en este lugar</h4><ul data-sala="roster"></ul>
          <p data-sala="empty">Todavía no hay otros compañeros aquí.</p>
          <button type="button" class="uniform-button" data-sala="leave">Salir de la sala</button>
        </section>
        <p data-sala="status" role="status" aria-live="polite"></p>
      </dialog>`);
    dialog = document.getElementById('sala-dialog');
    ui = {};
    for (const node of dialog.querySelectorAll('[data-sala]')) ui[node.dataset.sala] = node;
    ui.titleButton = labelButton(document.querySelector('.title-composition'), 'sala-title-button', 'Entrar con mi ID', 'title-music');
    ui.hudButton = labelButton(document.querySelector('.hud-actions'), 'sala-hud-button', 'Sala', 'square-button');
    ui.mapButton = labelButton(document.querySelector('.map-guide'), 'sala-map-button', 'Entrar a la sala con mi ID', 'uniform-button');
    ui.form.addEventListener('submit', join);
    ui.close.addEventListener('click', () => dialog.close());
    ui.greet.addEventListener('click', greet);
    ui.leave.addEventListener('click', () => {
      if (session) release(session.token);
      resetSession('Saliste de la sala.');
      dialog.close();
      hooks.notify('Saliste de la sala. Tu aventura continúa.');
    });
    dialog.addEventListener('close', () => {
      ++joinAttempt;
      joining = false;
      ui.id.value = '';
      if (!session && connectionText === 'Comprobando tu ID…') connectionText = '';
      hooks.onModalChange();
      updatePanel();
    });
    document.addEventListener('visibilitychange', () => {
      clearTimeout(timer);
      if (!document.hidden) {
        if (Date.now() - lastResponse > 35000) peers.clear();
        if (session) schedule(0);
        else void readGuestTotals();
      }
    });
    window.addEventListener('online', () => {
      if (session) schedule(0);
      else { guestReadAt = 0; void readGuestTotals(); }
    });
    window.addEventListener('pagehide', () => {
      if (session) release(session.token);
      resetSession();
    });
    updatePanel();
    void readGuestTotals();
    setInterval(readGuestTotals, totalsMs);
  }

  window.SchoolSala = {
    init, draw, isOpen: () => Boolean(dialog?.open), totals: () => totals, updatedAt: () => updatedAt,
    identity: () => session ? session.alias + ' · ' + groups[session.group] : '',
    pad(x, y, confirm, back, timestamp, menu) {
      if (back) dialog.close();
      else menu(dialog, x, y, confirm, timestamp, ui.close);
    }
  };
})();
