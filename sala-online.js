(function () {
  'use strict';

  // A same-origin cabinet hosts this very game. A query string alone never
  // enables a second kind of login, and no credential crosses a frame URL.
  const cabinet = window.frameElement?.dataset?.maquinita === 'escolar';
  const shortCode = /^[A-CE-HJ-NP-Z][A-HJ-NP-Z]{4}$/i;
  const groups = {'3A': '3.º A', '6B': '6.º B', P: 'Personal de apoyo', G: 'Invitado'};
  const colors = {'3A':'#ffd459','6B':'#6eebff',P:'#76f2bd',G:'#ffacda'};
  const groupLabel = (name, group) => group === 'G' ? name : name + ' · ' + groups[group];
  const rooms = {outside: 'Patio', classroom: 'Salón de 3.º A', classroom6b: 'Salón de 6.º B', juntas: 'Sala de juntas', direccion: 'Dirección'};
  const directions = ['down', 'left', 'right', 'up'];
  const pollMs = 900;
  let channel = null, nextSocket = 0, classmates = [], present = new Set();
  const classmateNames = new Map();
  const sixthId = /^s6b-(?:0[1-9]|[12]\d|3[01])$/;
  function givenName(value) {
    if(typeof value !== 'string')return '';
    const word=value.trim().normalize('NFC');
    return word.length<=32 && /^[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)?$/u.test(word) ? word : '';
  }
  function setClassmates(rows) {
    // Names belong to the current session, never to saved games or the map.
    classmateNames.clear();
    classmates=[];
    const seen=new Set(), sameName=new Map(), secondNames=new Map();
    for(const row of Array.isArray(rows)?rows:[]){
      if(!Array.isArray(row))continue;
      const [id,style,value,second]=row;
      if(typeof id!=='string'||!sixthId.test(id)||seen.has(id))continue;
      seen.add(id);
      classmates.push({id,style:style===1?'girl':'boy'});
      const name=givenName(value);
      if(!name)continue;
      classmateNames.set(id,name);
      const extra=givenName(second);
      if(extra)secondNames.set(id,extra);
      const key=name.toLocaleLowerCase('es');
      if(!sameName.has(key))sameName.set(key,[]);
      sameName.get(key).push(id);
    }
    // Only use a second given name supplied by the room for a complete set
    // of namesakes. Older versions of the room may send only first names.
    for(const ids of sameName.values()){
      if(ids.length<2)continue;
      const distinct=new Set(ids.map(id=>secondNames.get(id)?.toLocaleLowerCase('es')));
      if(!distinct.has(undefined) && distinct.size===ids.length){
        for(const id of ids)classmateNames.set(id,classmateNames.get(id)+' '+secondNames.get(id));
      }else{
        ids.sort().forEach((id,i)=>classmateNames.set(id,classmateNames.get(id)+' '+(i+1)));
      }
    }
  }
  let socketRetry = 0, wsDue = 0, httpDue = 0, inActivity = false;
  // The quota belongs to the whole school, even when players split across rooms.
  // 58 active players: 72.5 inbound messages/s. HTTPS polls cost a full request.
  // Only accepted, live matches use the faster clock. The Worker has a
  // six-message/s limit and we still allow only one request in flight.
  function leaguePeriod() { return session?.league && window.SchoolPartidas?.period?.(); }
  function socketPeriod() { return leaguePeriod() || Math.max(330, Math.ceil(800 * online.size / 58)); }
  function httpPeriod() { return Math.max(2500, 250 * online.size); }
  function channelReady() { return channel?.readyState === 1; }
  function postponeSocket() {
    socketRetry = Math.min(300000, socketRetry ? socketRetry * 2 : 45000);
    nextSocket = Date.now() + socketRetry;
  }
  function nextPeriod() {
    if (!session?.live) return peers.size ? pollMs : 2400;
    if (!channelReady()) return httpPeriod();
    if (leaguePeriod()) return leaguePeriod();
    if(window.SchoolRecreo?.atTable()||window.PinoCancha?.editing())return Math.max(520,socketPeriod());
    if (!hooks.isPlaying() && !dialog.open) return 4500;
    return peers.size ? socketPeriod() : 1300;
  }
  // One sync in flight per player. Keep IDs and session tokens out of URLs.
  function disconnect() {
    const socket = channel;
    channel = null;
    if (socket) {
      clearTimeout(socket.openTimer);
      socket.fail?.();
      socket.onopen = socket.onclose = socket.onerror = null;
      try { socket.close(1000); } catch { /* Already closed. */ }
    }
  }
  function openChannel(owner) {
    const url = new URL(endpoint(), location.href);
    if (url.protocol !== 'https:') throw Error('Se requiere una conexión segura.');
    url.protocol = 'wss:';
    const socket = channel = new WebSocket(url.href);
    // HTTPS keeps the player visible throughout a slow WebSocket handshake.
    const failed = () => {
      if (channel !== socket) return;
      disconnect();
      postponeSocket();
    };
    socket.openTimer = setTimeout(failed,25000);
    socket.onerror = socket.onclose = failed;
    socket.onopen = () => {
      clearTimeout(socket.openTimer);
      if (channel===socket && session===owner) schedule(0);
    };
  }
  function exchange(body) {
    const socket = channel;
    return new Promise((resolve,reject) => {
      function finish(error, data) {
        clearTimeout(timeout);
        socket.onopen = socket.onmessage = socket.onclose = socket.onerror = socket.fail = null;
        if (error) reject(error); else resolve(data);
      }
      socket.fail = () => finish(new Error('Conexión interrumpida.'));
      const timeout = setTimeout(socket.fail, 5500);
      socket.onerror = socket.onclose = socket.fail;
      socket.onmessage = e => {
        try {
          const data = JSON.parse(e.data);
          if (data?.ok && Array.isArray(data.moves)) {
            if (Array.isArray(data.online)) socket.roster = data.online;
            if (!socket.roster) throw Error('Falta la lista de la sala.');
            data.online = socket.roster;
            data.players = data.moves.map(([i,x,y,dir,avatar,greetedAt,gold,phrase]) => ({
              ...socket.roster[i],x,y,dir,avatar,greetedAt,greeting:greetedAt?(phrase||'hola'):null,gold:gold===1
            }));
          }
          if (data?.ok) finish(null,data);
          else finish(Object.assign(new Error('No se pudo sincronizar.'),{code:data?.code}));
        } catch { socket.fail?.(); }
      };
      try { socket.send(JSON.stringify(body)); } catch { socket.fail?.(); }
    });
  }
  async function movement(body) {
    const owner=session;
    if (owner?.live && window.WebSocket && Date.now() >= nextSocket) {
      try {
        if (!channel || channel.readyState > 1) openChannel(owner);
        if (channelReady()) {
          wsDue = Math.max(performance.now(), wsDue) + socketPeriod();
          const result = await exchange({...body,compact:1});
          socketRetry = 0;
          return result;
        }
      }
      catch (error) {
        if (session !== owner) throw error;
        disconnect();
        if (error.code) throw error;
        // A filtered network can temporarily use slower HTTPS sync.
        postponeSocket();
      }
    }
    if (owner?.live) httpDue = performance.now() + httpPeriod();
    return post(body);
  }
  const updateLifetime = 90000;
  let hooks, dialog, ui, remembered, session = null, peers = new Map(), totals = {'3A': null, '6B': null};
  let updatedAt = {'3A': null, '6B': null};
  let timer, requestInFlight = false, sendSoon = false, greetingQueued = false, nextGreeting = 0;
  let joining = false, joinAttempt = 0, retryDelay = 0;
  let resuming = false, updateDeadline = 0;
  let online = new Map(), personal = null, noticeUntil = 0, lastRoom = '';
  let lastRoster = null, lastPanel = null;
  let panelRows = new Map();
  const nameOrder = new Intl.Collator('es');
  const tagWidths = new Map();
  let tagContext;
  let sidebar, sidebarLabel, sidebarPeople, sidebarNotice;
  let connectionText = '', lastResponse = 0;

  function endpoint() { return window.INSURGENTES_SALA_URL || ''; }

  // Only a server-authenticated profile may expose school controls. A typed
  // prefix merely turns off the saved-ID option while entering a credential.
  function teacherProfile(profile) {
    return profile?.role === 'teacher' &&
      ((profile.group === '3A' && profile.characterId === 'angel') ||
       (profile.group === '6B' && profile.characterId === 'emilio'));
  }
  function isTeacher() { return teacherProfile(session); }
  // Las tarjetas de apoyo anteriores al retrato llegan sin characterId.
  // Solo la sala autenticada puede asociar ese perfil con el personaje.
  function characterFor(profile) {
    if(profile.group!=='P')return profile.characterId;
    return !isGuest() && profile.role==='staff' ? profile.characterId||'alex' : null;
  }
  function staffSprite(profile) {
    return teacherProfile(profile) || (profile?.role==='staff' && profile.group==='P' && profile.characterId==='alex');
  }
  function wearingGold() {
    return session?.role==='student' ? window.SchoolNavidad?.wearing?.()===true : session?.staffGold===true;
  }
  function refreshOutfit() {
    if (!ui) return;
    const student=session?.role==='student' && window.SchoolNavidad?.earnedGold?.()===true;
    const unlocked=student || typeof session?.staffGold==='boolean';
    const active=unlocked && wearingGold();
    const pending=student && window.SchoolNavidad.holidayPending?.();
    for(const button of [ui.hudGold,ui.mapGold,ui.staffGold]){
      if(!button)continue;
      button.hidden=!unlocked;
      button.title=active?'Volver al uniforme sin perder el oro':'Usar mi traje de oro';
      if(button===ui.hudGold){
        button.setAttribute('aria-pressed',String(active));
      }else{
        button.dataset.active=String(active);
        setText(button,active?'Desactivar oro':'Activar oro');
      }
    }
    for(const note of [ui.mapGoldStatus,ui.goldStatus]){
      if(note)setText(note,pending?'Se guardará cuando vuelva la conexión.':'');
    }
  }
  function toggleOutfit(event) {
    if(session?.role==='student'){
      if(!window.SchoolNavidad?.toggleGold?.())return;
    }else if(typeof session?.staffGold==='boolean'){
      session.staffGold=!session.staffGold;
      refreshOutfit();
    }else return;
    schedule(0);
    if(event?.currentTarget===ui.hudGold){
      // Keep the next Enter available to interact with the world after a tap.
      if(event.detail)ui.hudGold.blur();
    }else hooks.notify(wearingGold()?'¡Ya llevas tu traje de oro!':'Volviste a tu uniforme.');
  }
  // In the shared cabinet the teacher role selects the correct sprite and
  // keeps teaching sessions out of the ranking. It never enables editing.
  function canEditSchool() { return !cabinet && isTeacher(); }
  function isGuest() { return session?.role === 'guest' && session.group === 'G'; }
  function usesRoulette() { return isGuest() || (session?.role === 'staff' && session.group === 'P'); }
  function showProfileControls() {
    const tools=document.getElementById('teacher-tools'), button=document.getElementById('teacher-edit');
    const allowed=canEditSchool();
    if(tools)tools.hidden=!allowed;
    if(button)button.disabled=!allowed;
    refreshOutfit();
  }
  async function verifyEditor() {
    const owner=session;
    if(!canEditSchool())return false;
    try {
      const check=await post({action:'editor',token:owner.token});
      return owner===session && check.ok===true && teacherProfile(check) &&
        check.group===owner.group && check.characterId===owner.characterId;
    } catch(error) {
      if(owner===session && (error.status===401 || error.code==='expired'))expire();
      return false;
    }
  }

  // Transfer only across an updater-initiated navigation in this tab.
  function updateKey() {
    return 'insurgentes:sala-update:' + new URL('.', location.href).pathname + ':' + endpoint();
  }

  function releaseVersion() {
    return window.SchoolAssets?.release || document.documentElement.dataset.version;
  }

  function cancelUpdate() {
    if (!updateDeadline) return;
    updateDeadline = 0;
    try { sessionStorage.removeItem(updateKey()); } catch { /* Unavailable storage. */ }
  }

  function prepareUpdate(version) {
    if (joining || resuming || (cabinet && session)) return false;
    if (!session) return true;
    if (!version || version === releaseVersion()) return false;
    cancelUpdate();
    try {
      const until = Date.now() + updateLifetime;
      sessionStorage.setItem(updateKey(), JSON.stringify({version, until, token: session.token}));
      updateDeadline = until;
      return true;
    } catch { return false; }
  }

  function consumeUpdate() {
    try {
      // Before v20 this key was shared by all servers on the same game path.
      // A change of provider always requires a new login.
      sessionStorage.removeItem('insurgentes:sala-update:' + new URL('.', location.href).pathname);
      const key = updateKey(), raw = sessionStorage.getItem(key);
      if (!raw) return null;
      sessionStorage.removeItem(key);
      const {version, until, token} = JSON.parse(raw);
      const remaining = until - Date.now();
      if (!Number.isFinite(until) || remaining <= 0 || remaining > updateLifetime ||
          version !== releaseVersion() ||
          version !== new URL(location.href).searchParams.get('_build') ||
          typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return null;
      return token;
    } catch { return null; }
  }

  async function post(body, keepalive = false) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch(endpoint(), {
        method: 'POST', headers: {'Content-Type': 'text/plain;charset=UTF-8'},
        body: JSON.stringify(body), signal: controller.signal, credentials: 'omit', keepalive,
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

  // La marca de estreno se asocia al mismo acceso que abrió el corto.
  // Sigue siendo válida al cambiar de dispositivo. No mueve puntos ni premios.
  async function markCupFilm(retry=0) {
    const owner=session;
    if(!owner?.cupFilmCloud || owner.cupFilmSeen || owner.cupFilmSending)return;
    owner.cupFilmSending=true;
    try{
      const saved=await post({action:'cupFilm',token:owner.token},true);
      if(owner===session && saved.cupFilmSeen===true)owner.cupFilmSeen=true;
    }catch(error){
      // Si se cerró la sesión, el próximo ingreso conciliará el registro local.
      if(session===owner && retry<2 && (!error.status||error.status>=500)){
        setTimeout(()=>{if(session===owner)void markCupFilm(retry+1);},1500*(retry+1));
      }
    }finally{owner.cupFilmSending=false;}
  }

  // Only changed stars or an explicit clothing choice. No writes on walks.
  // This queue belongs to one login, even on a shared phone or cabinet.
  function holidayPacket(owner) {
    return owner?.goldCloud && owner.role==='student' ? window.SchoolNavidad?.holidayPacket?.() : null;
  }
  async function saveHoliday(force=false) {
    const owner=session;
    const holiday=holidayPacket(owner);
    if (!holiday || owner.holidaySending || (owner.holidayTimer && !force)) return;
    clearTimeout(owner.holidayTimer);
    owner.holidayTimer=null;
    owner.holidaySending=true;
    window.SchoolNavidad.holidayStatus(false);
    let accepted=false;
    try {
      const reply=await post({action:'save',token:owner.token,holiday},true);
      if (session!==owner) return;
      if (!window.SchoolNavidad.receiveHoliday(reply.holiday,holiday)) throw Error('Falta confirmación.');
      owner.holidayRetries=0;
      accepted=true;
    } catch (error) {
      if (session!==owner) return;
      if (error.code==='expired' || error.status===401) { expire(); return; }
      window.SchoolNavidad.holidayStatus(true);
      if ([400,403,404].includes(error.status)) return;
      const delay=Math.min(60000,2000*2**Math.min(owner.holidayRetries||0,5));
      owner.holidayRetries=(owner.holidayRetries||0)+1;
      owner.holidayTimer=setTimeout(()=>{
        owner.holidayTimer=null;
        if(session===owner)void saveHoliday();
      },delay);
    } finally {
      owner.holidaySending=false;
      if (accepted && session===owner && holidayPacket(owner)) void saveHoliday();
    }
  }

  // Compatibility while an older room still accepts only completed awards.
  async function registerGold() {
    const owner=session;
    if (!owner?.goldRegistry || owner.goldCloud || owner.role!=='student' || !['3A','6B'].includes(owner.group) ||
        owner.goldDone || owner.goldPending || owner.goldTimer || !window.SchoolNavidad?.earnedGold?.()) return;
    owner.goldPending=true;
    try {
      const r=await post({action:'goldClaim',token:owner.token,stars:4095},true);
      if (r.registered===true && session===owner && !owner.goldCloud) {
        owner.goldDone=true;
        window.SchoolNavidad?.holidayStatus?.(false);
      }
    } catch (error) {
      // No interferir con el movimiento ni con la partida si falla la red.
      if (session!==owner || [400,401,403,404].includes(error.status)) return;
      const delay=Math.min(120000,5000*3**Math.min(owner.goldRetries||0,3));
      owner.goldRetries=(owner.goldRetries||0)+1;
      owner.goldTimer=setTimeout(()=>{
        owner.goldTimer=null;
        if (session===owner) void registerGold();
      },delay);
    } finally { owner.goldPending=false; }
  }

  function updateTotals(value, dates) {
    if (!value) return;
    let changed = false;
    const normalized = {};
    for (const key of ['3A','6B']) {
      if (dates) {
        const date = Number.isFinite(dates[key]) ? dates[key] : null;
        if (date !== updatedAt[key]) changed = true;
        updatedAt[key] = date;
      }
      normalized[key] = Number.isFinite(value[key]) ? Math.max(totals[key] || 0, value[key]) : null;
      if (normalized[key] !== totals[key]) changed = true;
    }
    if (!changed) return;
    totals = normalized;
    window.dispatchEvent(new CustomEvent('sala-totals', {detail: {...totals}}));
  }

  function displayName(row) {
    if(row?.group==='6B' && classmateNames.has(row.characterId))return classmateNames.get(row.characterId);
    return typeof row?.displayName === 'string' && row.displayName.trim()
      ? row.displayName.trim().slice(0, 36) : 'Alumno';
  }

  function applyScore(data) {
    if (data.type !== 'game') return;
    updateTotals(data.totals, data.updatedAt);
    if (Number.isSafeInteger(data.personalPoints) && data.personalPoints >= 0 && (personal === null || data.personalPoints > personal)) {
      personal = data.personalPoints;
      window.dispatchEvent(new CustomEvent('sala-score', {detail: {personalPoints: personal, totals: {...totals}}}));
    }
  }

  async function submitScore(key, eventId) {
    const owner = session;
    if (!owner) throw Object.assign(new Error('Inicia sesión para registrar puntos.'), {code: 'expired'});
    if (isTeacher()) return {added:0, personalPoints:0};
    try {
      const result = await post({action: 'score', token: owner.token, key, eventId});
      if (session === owner) {
        applyScore(result);
        if (usesRoulette() && result.spin) window.SchoolRoulette?.show(result.spin);
      }
      return result;
    } catch (error) {
      if (session === owner && (error.status === 401 || error.code === 'expired')) expire();
      throw error;
    }
  }

  function announce(text) {
    sidebarNotice.textContent = text;
    noticeUntil = Date.now() + 6000;
  }

  function clearOnline() {
    online.clear();
    tagWidths.clear();
    lastRoster = lastPanel = null;
  }

  // HTTPS includes the whole roster even when only coordinates changed.
  // Keep both its order and the fields used for names, roles and rooms.
  function sameRoster(list) {
    if (!Array.isArray(list) || !lastRoster || list.length !== lastRoster.length) return false;
    for (let i = 0; i < list.length; i++) {
      const a = list[i], b = lastRoster[i];
      if (!a || !b || a.playerId !== b.playerId || a.characterId !== b.characterId ||
          a.displayName !== b.displayName || a.group !== b.group || a.room !== b.room ||
          a.role !== b.role || a.joinedAt !== b.joinedAt) return false;
    }
    return true;
  }

  function applyOnline(list, announceChanges) {
    // Compact WebSocket frames reuse the roster object until a member changes.
    // Movement still goes through updatePeers on every frame.
    if (list && (list === lastRoster || sameRoster(list))) {
      lastRoster = list;
      return;
    }
    tagWidths.clear();
    lastRoster = list;
    const next = new Map();
    for (const item of Array.isArray(list) ? list : []) {
      if (!item || typeof item.playerId !== 'string' || !Object.hasOwn(groups, item.group)) continue;
      next.set(item.playerId, {playerId: item.playerId, characterId:characterFor(item), name: displayName(item), group: item.group,
        role: teacherProfile(item) ? 'teacher' : item.group==='G' ? 'guest' : item.group==='P' ? 'staff' : 'student',
        room: Object.hasOwn(rooms, item.room) ? item.room : null, joinedAt: item.joinedAt || 0});
    }
    const newcomers = [];
    if (announceChanges) {
      for (const [id,item] of next) if (id !== session.playerId && !online.has(id)) newcomers.push(item.playerId);
    }
    const duplicates = new Map();
    const keyOf = item => item.group + ':' + item.name.toLocaleLowerCase('es');
    for (const member of next.values()) {
      const key = keyOf(member);
      duplicates.set(key, (duplicates.get(key) || 0) + 1);
    }
    for (const member of next.values()) {
      member.label = member.name;
      if (duplicates.get(keyOf(member)) > 1) member.label += ' · ' + member.playerId.slice(-3).toUpperCase();
    }
    online = next;
    present = new Set([...next.values()].map(p=>p.characterId).filter(Boolean));
    if (session?.characterId) present.add(session.characterId);
    const labels = newcomers.map(id => groupLabel(next.get(id).label,next.get(id).group));
    if (labels.length) announce(labels.length === 1 ? labels[0] + ' se conectó.' :
      labels.slice(0, 2).join(' y ') + (labels.length > 2 ? ' y ' + (labels.length - 2) + ' más' : '') + ' se conectaron.');
  }

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function roomRow() {
    const item = document.createElement('li');
    const name = document.createElement('b'), place = document.createElement('small');
    item.append(name, place);
    return {item, name, place};
  }

  // Changes to one player's room or name should not recreate every child in
  // both lists. Each row lives only for the duration of this player's stay.
  function showRows(rows, here) {
    const next = new Map();
    let reorder = rows.length !== panelRows.size;
    for (const member of rows) {
      const row = panelRows.get(member.playerId) || {pair: [roomRow(), roomRow()], index: -1};
      const label = groupLabel(member.label,member.group) + (member.playerId === session.playerId ? ' (tú)' : '');
      const location = rooms[member.room] || 'Entrando', nearby = String(member.room === here);
      for (const {item, name, place} of row.pair) {
        setText(name, label);
        setText(place, location);
        if (item.dataset.group !== member.group) item.dataset.group = member.group;
        if (item.dataset.here !== nearby) item.dataset.here = nearby;
      }
      if (row.index !== next.size) reorder = true;
      row.index = next.size;
      next.set(member.playerId, row);
    }
    if (reorder) {
      sidebarPeople.replaceChildren(...Array.from(next.values(), row => row.pair[0].item));
      ui.roster.replaceChildren(...Array.from(next.values(), row => row.pair[1].item));
    }
    panelRows = next;
  }

  // Measure on layout changes, not on movement packets or animation frames.
  // The scrolling window fits whole rows even when text wraps or the HUD zooms.
  function fitOnlineList() {
    if (!window.ResizeObserver) return;
    const world = document.getElementById('world-ui');
    const pad = document.getElementById('dpad');
    const summary = sidebar.querySelector('summary');
    const scroller = sidebarPeople.parentElement;
    function fit() {
      const first = sidebarPeople.firstElementChild;
      if (!first || sidebar.hidden) return;
      const row = first.getBoundingClientRect().height;
      if (!row) return; // The player collapsed the list.
      const zoom = world.getBoundingClientRect().height / world.clientHeight;
      const cap = Number(getComputedStyle(sidebarPeople).getPropertyValue('--visible-rows'));
      const space = pad.getBoundingClientRect().top - summary.getBoundingClientRect().bottom - 8 * zoom;
      const count = Math.max(0, Math.min(cap, sidebarPeople.childElementCount, Math.floor(space / row)));
      const height = count * row;
      const notice = sidebarNotice.getBoundingClientRect().height;
      scroller.style.maxHeight = (height / zoom) + 'px';
      sidebar.classList.toggle('count-only', !count);
      sidebar.classList.toggle('hide-notice', height + notice > space);
    }
    // Reopening the sidebar after a fullscreen activity also resizes its
    // ancestors. Apply at most one change outside the observation cycle.
    let pendingFit = false;
    function requestFit() {
      if (pendingFit) return;
      pendingFit = true;
      requestAnimationFrame(() => { pendingFit = false; fit(); });
    }
    window.addEventListener('resize', requestFit);
    const observer = new ResizeObserver(requestFit);
    for (const node of [world, pad, summary, sidebarPeople, sidebarNotice]) observer.observe(node);
    new MutationObserver(requestFit).observe(document.documentElement, {attributes:true, attributeFilter:['data-touch-size']});
    summary.addEventListener('click', event => {
      if (!sidebar.classList.contains('count-only')) return;
      event.preventDefault();
      open();
    });
  }

  function refreshSidebar() {
    if (!sidebar) return;
    const show = Boolean(session && hooks.isPlaying());
    if (show && inActivity) schedule(0);
    inActivity = Boolean(session && !show);
    if (sidebar.hidden !== !show) sidebar.hidden = !show;
    if (session?.league) window.SchoolPartidas?.showInvite(show);
    if (noticeUntil && Date.now() > noticeUntil) {
      sidebarNotice.textContent = '';
      noticeUntil = 0;
    }
    if (show && lastRoom !== hooks.position().room) updatePanel();
  }

  async function flushCloud(keepalive=false) {
    const owner=session;
    if(!owner || isGuest())return;
    void saveHoliday(true);
    const save=window.SchoolCloud?.packet(true,hooks.position());
    if(!save)return;
    if(owner.flushing===save)return;
    owner.flushing=save;
    try{
      const result=await post({action:'save',token:owner.token,save},keepalive);
      if(owner===session)window.SchoolCloud.acknowledge(save,result.saved);
    }catch(error){
      if(owner!==session)return;
      window.SchoolCloud.acknowledge(save,null);
      if(error.code==='expired')expire();
    }finally{if(owner.flushing===save)owner.flushing=null;}
  }

  function release(token,save=null,updating=false,holiday=null) {
    if (!token || !endpoint()) return;
    // A small keepalive request can complete even while a mobile browser closes the page.
    void fetch(endpoint(), {method: 'POST', body: JSON.stringify({action: updating?'save':'leave', token, ...(save?{save}:{}), ...(holiday?{holiday}:{})}),
      headers: {'Content-Type': 'text/plain;charset=UTF-8'}, keepalive: true,
      referrerPolicy: 'no-referrer', credentials: 'omit'}).catch(() => {});
  }

  function resetSession(message, pagehide = false, leaving = false) {
    if (!pagehide) cancelUpdate();
    const signedIn = session;
    const holiday=holidayPacket(signedIn);
    if(signedIn?.holidayTimer)clearTimeout(signedIn.holidayTimer);
    if(signedIn?.goldTimer)clearTimeout(signedIn.goldTimer);
    session = null;
    window.SchoolPartidas?.reset();
    showProfileControls();
    disconnect(); nextSocket=socketRetry=wsDue=httpDue=0; inActivity=false; setClassmates([]); present=new Set();
    clearOnline();
    personal = null;
    noticeUntil = 0;
    if (sidebarNotice) sidebarNotice.textContent = '';
    if (signedIn) {
      // Stop play immediately. Keep only the previous token for the last
      // awards, even when a different pupil signs in before the reply.
      const scoring = leaving && !pagehide && signedIn.role !== 'teacher' &&
        window.SchoolGamePoints?.finish?.((key,eventId) =>
          post({action:'score',token:signedIn.token,key,eventId},true));
      window.dispatchEvent(new CustomEvent('sala-left'));
      window.SchoolWorld?.reset?.();
      window.SchoolRoulette?.reset();
      hooks.onLeft(pagehide);
      // onLeft closes activities and captures their last records before departure.
      const finalSave=signedIn.role==='guest'?null:window.SchoolCloud?.packet(true);
      if(cabinet && !pagehide) {
        // One request finishes the turn and commits the last snapshot. Do
        // not let a late acknowledgement touch the next student's profile.
        const leave = () => post({action:'leave',token:signedIn.token,...(finalSave?{save:finalSave}:{}),...(holiday?{holiday}:{})},true)
          .then(reply => reply.ok === true && (!holiday || ((reply.holiday?.stars&holiday.stars)===holiday.stars &&
            reply.holiday.seq>=(holiday.seq||0))) && (!finalSave || (reply.saved?.seq === finalSave.seq && Number.isSafeInteger(reply.saved?.rev))))
          .catch(()=>false);
        const done = !leaving ? Promise.resolve(false) : scoring
          ? scoring.then(async credited => (await leave()) && credited) : leave();
        window.dispatchEvent(new CustomEvent('maquinita-fin',{detail:{done}}));
      } else if(leaving || (pagehide && (finalSave || holiday))) {
        const close = () => release(signedIn.token,finalSave,!leaving,holiday);
        if (scoring) void scoring.then(close,close);
        else close();
      }
      window.SchoolCloud?.end();
      if(!pagehide)void remembered?.refresh();
    }
    updateTotals({'3A': null, '6B': null}, {'3A': null, '6B': null});
    peers.clear();
    clearTimeout(timer);
    greetingQueued = false;
    nextGreeting = 0;
    retryDelay = 0;
    sendSoon = false;
    connectionText = message || '';
    updatePanel();
  }

  function expire() {
    if (dialog.open) dialog.close();
    resetSession('Tu sesión terminó. Entra de nuevo con tu ID.');
    hooks.notify(connectionText);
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
    if (ui.form.hidden !== joined) ui.form.hidden = joined;
    if (ui.connected.hidden !== !joined) ui.connected.hidden = !joined;
    const disableJoin = joining || !reachable;
    if (ui.join.disabled !== disableJoin) ui.join.disabled = disableJoin;
    setText(ui.status, connectionText || (reachable ? '' : 'La sala no está disponible. Intenta conectarte más tarde.'));
    const here = hooks.position().room;
    lastRoom = here;
    const hidden = !joined || !hooks.isPlaying();
    if (sidebar.hidden !== hidden) sidebar.hidden = hidden;
    const fresh = joined && !retryDelay;
    setText(ui.hudButton, joined ? (fresh ? 'Sala · ' + online.size : 'Sala · …') : 'Sala');
    if (!joined) {
      if (panelRows.size) showRows([], here);
      setText(ui.identity, ''); setText(ui.location, ''); return;
    }
    const mode = !session.live || !fresh ? '' : channelReady() ? ' · En vivo' :
      ' · Conexión lenta · cada ' + Math.ceil(httpPeriod() / 1000) + ' s';
    setText(ui.identity, groupLabel(online.get(session.playerId)?.label || session.name,session.group) + mode);
    setText(sidebarLabel, fresh ? 'En línea · ' + online.size : 'Reconectando…');
    const disableGreet = !fresh || (!window.SchoolRecreo && nextGreeting > Date.now());
    if (ui.greet.disabled !== disableGreet) ui.greet.disabled = disableGreet;
    if (lastPanel?.members === online && lastPanel.here === here && lastPanel.fresh === fresh) return;
    lastPanel = {members:online, here, fresh};
    const rows = Array.from(online.values()).map(member => member.playerId === session.playerId ? {...member, room: here} : member);
    rows.sort((a, b) => Number(b.room === here) - Number(a.room === here) || nameOrder.compare(a.name, b.name));
    const hereCount = rows.filter(item => item.room === here).length;
    setText(ui.location, fresh ? (rooms[here] || 'Escuela') + ' · ' + hereCount + ' aquí de ' + online.size + ' en línea' : 'Buscando conexión…');
    showRows(fresh ? rows : [], here);
    ui.empty.hidden = rows.length > 0 || !fresh;
  }

  function open() {
    if (resuming || (cabinet && !session)) return;
    if (!dialog.open) dialog.showModal();
    hooks.onModalChange();
    updatePanel();
    (session ? ui.greet : ui.id).focus({preventScroll: true});
    if (session) schedule(0);
  }

  function updateCredentialForm() {
    if(!ui.remember)return;
    const teacherInput=/^DOC/i.test(ui.id.value.trim());
    ui.remember.disabled=teacherInput || /^INV/i.test(ui.id.value.trim());
    if(ui.remember.disabled)ui.remember.checked=false;
    if(ui.teacherNote)ui.teacherNote.hidden=!teacherInput;
    ui.form.dataset.privateId=teacherInput?'true':'false';
    return teacherInput;
  }

  function join(event) {
    event.preventDefault();
    if (cabinet || joining || resuming || session || !endpoint() || !ui.form.reportValidity()) return;
    const id = ui.id.value.trim();
    if (!id) { ui.id.focus(); return; }
    if (/^INV-?[0-9A-F]{8}$/i.test(id) && window.GuestPass) {
      ui.id.value='';
      dialog.close();
      window.GuestPass.open({code:id,submit:enterGuest,close:hooks.onModalChange});
      return;
    }
    const privateId=updateCredentialForm();
    if(privateId || shortCode.test(id))ui.id.value='';
    return enter({action:'join',studentId:id},privateId?'private':ui.remember?.checked?'remember':'manual');
  }

  function manualEntry(message='') {
    if(session || joining || resuming)return;
    ui.id.value='';
    if(ui.remember)ui.remember.checked=false;
    updateCredentialForm();
    connectionText=message;
    open();
  }

  async function enter(request,source='resume') {
    const attempt = ++joinAttempt;
    const restoring = request.action === 'resume';
    resuming = restoring;
    joining = true;
    connectionText = restoring ? 'Recuperando tu partida…' : 'Comprobando tu ID…';
    updatePanel();
    try {
      const sent = performance.now();
      const data = await post(request);
      if (attempt !== joinAttempt) { release(data.token); return; }
      const guest = data.role === 'guest' && data.group === 'G';
      const teacher = teacherProfile(data);
      const staff = data.role === 'staff' && data.group === 'P';
      const cabinetCard = source === 'cabinet';
      // Five-letter passes can resolve to either a pupil or support staff.
      // The verified room response, never the length of the code, sets the role.
      const pupil = ['3A','6B'].includes(data.group) && (!data.role || data.role==='student');
      const wrongPass = !restoring && (shortCode.test(request.studentId)
        ? !pupil && !staff : staff !== /^IX[0-9A-F]{24}$/i.test(request.studentId));
      if ((guest !== (data.group === 'G')) || (!restoring && guest !== (source === 'guest')) ||
          (staff !== (data.group === 'P')) || (data.role === 'staff' && !staff) ||
          wrongPass ||
          (data.role === 'teacher' && !teacher) ||
          (cabinetCard && teacher !== request.studentId.startsWith('DOC')) ||
          !data.token || !data.playerId || !/^[a-f0-9]{64}$/i.test(data.profileKey) || !Object.hasOwn(groups, data.group)) {
        release(data.token); throw new Error();
      }
      setClassmates(guest ? [] : data.classmates);
      session = {token:data.token, playerId:data.playerId, name:displayName(data), group:data.group,
        pinata:data.pinata===1, recreo:data.recreo===1, cartasDiez:data.cartasDiez===1, courtTree:data.courtTree===1, goldRegistry:data.goldRegistry===1, goldCloud:data.goldCloud===1 && !!data.holiday,
        cupFilmCloud:typeof data.cupFilmSeen==='boolean', cupFilmSeen:data.cupFilmSeen===true,
        characterId:characterFor(data), live:data.transport==='ws', repeatScores:data.scoring===2, league:data.league===1,
        role:guest?'guest':teacher?'teacher':staff?'staff':'student'};
      if (data.staffGold===1 && staffSprite(session)) session.staffGold=true;
      showProfileControls();
      applyOnline(data.online, false);
      ui.id.value = '';
      connectionText = '';
      applyScore(data);
      lastResponse = Date.now();
      if (dialog.open) dialog.close();
      const temporary = cabinet && teacher;
      if (!guest) window.SchoolCloud?.begin(data.profileKey,data.cloud,personal,temporary);
      window.dispatchEvent(new CustomEvent('sala-joined', {detail: {profileKey: data.profileKey, group: data.group, role:session.role, personalPoints: personal}}));
      hooks.onJoined(data.profileKey, restoring, {
        displayName: session.name, group: session.group, groupLabel: groups[session.group],
        ...(session.cupFilmCloud ? {cupFilmSeen:session.cupFilmSeen} : {}),
        ...(session.goldCloud && session.role==='student' ? {holiday:data.holiday} : {}),
        characterId: session.characterId, avatar: data.avatar, ...(guest?{role:'guest'}:teacher?{role:'teacher',temporary}:staff?{role:'staff'}:{})
      });
      window.PinoCancha?.connect(data.court,session.role!=='guest');
      if (data.world) window.SchoolWorld?.receive?.(data.world, session.playerId, sent);
      if(!guest && !isTeacher() && (source==='remember' || source==='manual')) {
        void remembered?.accept(request.studentId,source==='remember').then(ok=>{
          if(!ok && session?.playerId===data.playerId)hooks.notify('Revisa el acceso guardado al salir del juego.');
        });
      }
      if (!restoring) announce(data.cloud?.data?'Recuperaste tu partida de la nube.':'Entraste como ' + session.name + '.');
      schedule(0);
    } catch (error) {
      if (attempt !== joinAttempt) return;
      if(source==='saved' && error.code==='invalid_id')void remembered?.accept(null,false);
      if (restoring) {
        connectionText = error.status === 401 || error.code === 'expired'
          ? 'Tu sesión terminó. Entra de nuevo con tu ID.'
          : 'No pudimos recuperar la sesión. Revisa tu conexión y entra con tu ID.';
      } else if (error.status === 429 || error.code === 'rate_limited') connectionText = shortCode.test(request.studentId) ? 'Demasiados intentos. Usa tu QR original o prueba el código más tarde.' : 'Espera un momento antes de volver a intentar.';
      else if ([400, 401, 403].includes(error.status) || error.code === 'invalid_id') connectionText = source==='guest'?'Revisa tu pase de invitado y vuelve a intentar.':source==='private'?'Revisa tu ID docente y vuelve a intentar.':'Revisa tu ID o tu código y vuelve a intentar.';
      else connectionText = 'No pudimos conectar con la sala. Revisa tu conexión y vuelve a intentar.';
    } finally {
      if (attempt === joinAttempt) {
        joining = false;
        resuming = false;
        updatePanel();
        if (source==='saved' && !session) {
          manualEntry(connectionText);
        }
        if (restoring && !session) {
          hooks.onResumeFailed?.();
          open();
        }
      }
    }
  }

  function schedule(delay) {
    clearTimeout(timer);
    if (!session || document.hidden) return;
    if (requestInFlight) { sendSoon = true; return; }
    // Allow one early WebSocket message for a kick, greeting or return to play.
    // Repeated UI events cannot bypass the school-wide pacing.
    if (session.live) {
      const due = channelReady() ? wsDue - socketPeriod() : httpDue;
      delay = Math.max(delay, Math.ceil(due - performance.now()));
    }
    timer = setTimeout(sync, delay);
  }

  function interpolationPeriod() { return channelReady() ? socketPeriod() + 10 : 850; }

  function positionAt(peer, time, period) {
    const t = Math.min(1, Math.max(0, (time - peer.start) / period));
    return {x: peer.fromX + (peer.x - peer.fromX) * t, y: peer.fromY + (peer.y - peer.fromY) * t,
      walking: t < 1 && peer.moving, peer};
  }

  function updatePeers(list, self) {
    const updated = new Map(), time = performance.now(), period = interpolationPeriod();
    for (const p of list) {
      if (!p || typeof p.playerId !== 'string' || p.playerId === self ||
          !Object.hasOwn(groups, p.group) || !Object.hasOwn(rooms, p.room) || !directions.includes(p.dir) ||
          !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue;
      const previous = peers.get(p.playerId);
      let from = {x: p.x, y: p.y};
      if (previous?.room === p.room && Math.hypot(previous.x - p.x, previous.y - p.y) < 450) {
        from = positionAt(previous, time, period);
      }
      updated.set(p.playerId, {playerId: p.playerId, name: displayName(p), group: p.group, room: p.room,
        gold:p.gold===true&&(p.group==='3A'||p.group==='6B'||staffSprite(p)),
        x: p.x, y: p.y, dir: p.dir, avatar: typeof p.avatar === 'string' ? p.avatar : 'boy',
        fromX: from.x, fromY: from.y, start: time, moving: Math.hypot(p.x - from.x, p.y - from.y) > 2,
        phrase:p.greeting, greeting: (p.greeting === 'hola'||window.SchoolRecreo?.phrase(p.greeting)) && Number.isFinite(p.greetedAt) ? p.greetedAt : 0});
    }
    peers = updated;
  }

  async function sync() {
    if (requestInFlight || !session || document.hidden) return;
    requestInFlight = true;
    const current = session, greeting = greetingQueued;
    const save=isGuest()?null:window.SchoolCloud?.packet();
    greetingQueued = false;
    try {
      const worldRequest = window.SchoolWorld?.request?.() || {};
      const table=current.recreo&&window.SchoolRecreo?.request();
      const match = current.league ? window.SchoolPartidas?.request() : null;
      const sent = performance.now();
      // Para el equipo, la sala interpreta la ausencia de gold como el traje de cortesía.
      const outfit=typeof current.staffGold==='boolean'?{gold:current.staffGold}:wearingGold()?{gold:true}:{};
      // Only while a signed-in student is still on the previous room version.
      // Piggyback on normal traffic. No polling request or new session.
      const ask=current.role==='student' && current.goldRegistry && !current.goldCloud &&
        window.SchoolNavidad?.activateHoliday && Date.now()>=(current.holidayCheck||0);
      if(ask)current.holidayCheck=Date.now()+30000;
      const courtRev=window.PinoCancha?.revision();
      const data = await movement({action: 'sync', token: current.token, copa:1, pinata:1, ...hooks.position(), ...outfit, ...worldRequest,
        ...(Number.isSafeInteger(courtRev)?{courtRev}:{}),
        ...(ask?{wantHoliday:1}:{}), ...(match?{match}:{}), ...(save?{save}:{}), ...(table?{table}:{}), ...(greeting ? {greeting} : {})});
      if (session !== current) return;
      if(save)window.SchoolCloud.acknowledge(save,data.saved);
      if (!Array.isArray(data.players)) throw new Error();
      if(ask && data.goldCloud===1 && data.holiday){
        current.goldCloud=true;
        if(!window.SchoolNavidad.activateHoliday(data.holiday))current.goldCloud=false;
        else clearTimeout(current.goldTimer);
      }
      if (data.world) window.SchoolWorld?.receive?.(data.world, current.playerId, sent, worldRequest);
      const goal = data.world?.lastGoal;
      if (usesRoulette() && goal?.by === current.playerId && goal.spin) window.SchoolRoulette?.show(goal.spin);
      updatePeers(data.players, current.playerId);
      applyOnline(data.online, retryDelay === 0);
      if(data.pinata===1){
        current.pinata=true;
        window.SchoolPinata?.invitations(data.pinataInvites||[]);
      }
      if (data.recreo===1)current.recreo=true;
      if (data.cartasDiez===1)current.cartasDiez=true;
      if (data.courtTree===1)current.courtTree=true;
      if (data.court)window.PinoCancha?.receive(data.court);
      window.SchoolRecreo?.receive(data.table,table);
      if (data.league===1) current.league = true;
      if(current.league){
        window.SchoolPartidas?.cupInvite?.(data.invite||null);
        window.SchoolPartidas?.receive(data.match,sent,match);
      }
      applyScore(data);
      lastResponse = Date.now();
      retryDelay = 0;
      connectionText = greeting ? data.spoken===false?'Espera unos segundos para volver a hablar.':'Frase enviada.' : '';
    } catch (error) {
      if (session !== current) return;
      if(save)window.SchoolCloud.acknowledge(save,null);
      if (error.status === 401 || error.code === 'expired') {
        expire();
        return;
      }
      retryDelay = Math.min(15000, retryDelay ? retryDelay * 2 : 3000);
      updateTotals({'3A': null, '6B': null}, {'3A': null, '6B': null});
      if (Date.now() - lastResponse > 35000) { peers.clear(); clearOnline(); present=new Set([session?.characterId].filter(Boolean)); }
      connectionText = 'Reconectando con la sala…';
    } finally {
      requestInFlight = false;
      const delay = retryDelay || (sendSoon ? 0 : nextPeriod());
      sendSoon = false;
      if (session) schedule(delay);
      updatePanel();
    }
  }

  function greet(code='hola') {
    if(!session||nextGreeting>Date.now()||retryDelay||greetingQueued)return false;
    if(code!=='hola'&&(!session.recreo||!window.SchoolRecreo?.phrase(code)))return false;
    greetingQueued=code;
    nextGreeting = Date.now() + 5000;
    connectionText = 'Enviando tu saludo…';
    schedule(0);
    updatePanel();
    return true;
  }

  // Tags only move upwards in 18-unit steps. Visit lower tags first so a
  // crowded spawn doesn't rescan the whole stack after every single step.
  function stackTag(ordered, local, self, center, width, top, actorX, actorY) {
    const nearPlayer = !self && Math.abs(center - local.x) < width / 2 + 16;
    for (let i = 0; ; i++) {
      if (nearPlayer) while (top > local.y - 72 && top < local.y + 8) top -= 18;
      const box = ordered[i];
      if (!box || top - box.top >= 18) break;
      if (Math.abs(center - box.x) < (width + box.w) / 2 + 2) {
        while (Math.abs(top - box.top) < 18) top -= 18;
      }
    }
    const tag = {x:center, w:width, top, actorX, actorY};
    let index = ordered.length;
    while (index && ordered[index-1].top < top) index--;
    if (index === ordered.length) ordered.push(tag);
    else ordered.splice(index, 0, tag);
    return tag;
  }

  function draw(context, scene, time, reducedMotion, sprite, view) {
    if (!session) return;
    const now = Date.now(), ms = performance.now(), period = interpolationPeriod();
    const actors = [], local = hooks.position();
    if (now - lastResponse <= 35000 && !retryDelay) {
      for (const peer of peers.values()) {
        if (peer.room !== scene) continue;
        actors.push(reducedMotion ? {x: peer.x, y: peer.y, walking: false, peer} : positionAt(peer, ms, period));
      }
    }
    actors.sort((a, b) => a.y - b.y);
    // Keep both silhouettes visible when several players spawn on the same tile.
    let sharedTile = 0;
    for (const actor of actors) {
      if (Math.hypot(actor.x - local.x, actor.y - local.y) < 9) {
        actor.x += (sharedTile % 2 === 0 ? -1 : 1) * (13 + 5 * Math.floor(sharedTile / 2));
        sharedTile++;
      }
    }
    actors.push({peer: session, x: local.x, y: local.y, self: true});
    context.save();
    for (const {peer, x, y, walking, self} of actors) {
      // Include the complete walking silhouette and ring. Offscreen players
      // still participate in interpolation, tile offsets and tag placement.
      if (view && (x + 32 < view.left || x - 32 > view.right ||
                   y + 12 < view.viewportTop || y - 66 > view.bottom)) continue;
      const accent = colors[peer.group];
      context.lineWidth = 4;
      context.strokeStyle = '#183434';
      context.beginPath(); context.ellipse(x, y, 16, 6, 0, 0, Math.PI * 2); context.stroke();
      context.lineWidth = 2;
      context.strokeStyle = accent;
      context.stroke();
      if (!self) {
        const person=online.get(peer.playerId);
        const staff=staffSprite(person) && window.SchoolGame?.TEACHERS?.find(t=>t.id===person.characterId);
        if(staff)sprite(context, {...staff,kind:'staff',x,y,facing:peer.dir,time,walking,gold:peer.gold},53);
        else sprite(context, {kind: 'student', groupCode: peer.group, style: peer.avatar === 'girl' ? 'girl' : 'boy',
          x, y, facing: peer.dir, time, walking,gold:peer.gold}, 45);
      }
    }

    // Stack tags when two children meet at exactly the same map coordinate.
    const placed = [], ordered = [];
    context.textAlign = 'center'; context.textBaseline = 'middle'; context.font = 'bold 11px Trebuchet MS, sans-serif';
    if (tagContext !== context) { tagWidths.clear(); tagContext = context; }
    for (const {peer, x, y, self} of actors.reverse()) {
      const phrase=window.SchoolRecreo?.talk(self,peer,scene,now);
      const greeting = !!phrase || (!window.SchoolRecreo&&!self&&peer.greeting>0&&Math.abs(now-peer.greeting)<7000);
      const member = online.get(peer.playerId);
      const label = phrase ? (self?'Tú':(member?.label||peer.name))+' · '+phrase :
        (self?'Tú · ':greeting?'¡Hola! · ':'')+groupLabel(member?.label||peer.name,peer.group)+(peer.group==='3A'?' ◆':peer.group==='6B'?' ●':'');
      const bounds = view && x>=view.left && x<=view.right;
      // Only the intrinsic width is stable. Clamp it to the current camera
      // every frame, including immediately after a rotation or zoom.
      let natural = tagWidths.get(label);
      if (natural === undefined) {
        natural = context.measureText(label).width + 14;
        if (member || self) tagWidths.set(label, natural);
      }
      let width = Math.min(natural, bounds ? view.right-view.left-8 : Infinity);
      // Keep the local name inside the viewport, even at the corners of the field.
      let center = bounds ? Math.max(view.left+width/2+4, Math.min(view.right-width/2-4, x)) : x;
      const gold=self?wearingGold():peer.gold;
      const above = y - 69 - (staffSprite(member)?8:0) - (gold?8:0);
      let labelTop = bounds && above < view.top+3 ? y+11 : above;
      const pine=scene==='outside'&&window.RecreoArte?.spots?.pine;
      if(bounds&&pine&&Math.abs(center-pine.x)<width/2+81&&labelTop<pine.y+14&&
        labelTop+16>pine.y-182&&y+30<view.bottom)labelTop=Math.max(y+10,pine.y+22);
      const star=view?.holidayStar;
      if(star&&Math.abs(center-star.x)<width/2+star.r&&
        labelTop<star.y+star.r&&labelTop+16>star.y-star.r)labelTop=star.y-star.r-18;
      // Al saludar desde el frente, colocar el nombre bajo los pies para
      // que se vean el rostro y la gorra de la persona que está saludando.
      if(bounds && view.greeters?.some(a=>Math.abs(center-a.x)<width/2+16 &&
          labelTop+19>a.y-53 && labelTop<a.y+3) && y+30<view.bottom) labelTop=y+11;
      // Mantener legible la fachada desde los dos pasillos de Usos múltiples.
      const board = scene==='outside' && window.PatioDetalles?.frontage;
      if (bounds && board && labelTop+19>board.y && labelTop<board.y+board.h+3) {
        // En vertical, usar el ancho libre del patio antes de subir la etiqueta.
        const space=x<board.x ? board.x-view.left-8 : view.right-board.x-board.w-8;
        if (space>width*.62) width=Math.min(width,space);
        if (x<board.x) center=Math.max(view.left+width/2+4,Math.min(x,board.x-width/2-4));
        if (x>board.x+board.w) center=Math.min(view.right-width/2-4,Math.max(x,board.x+board.w+width/2+4));
        if (center+width/2>board.x-3 && center-width/2<board.x+board.w+3)
          labelTop=board.y-20;
      }
      // La etiqueta nunca debe ocultar la copa ni parecer parte de un botón.
      if(bounds&&(view.rankBoard||view.musicButtons)&&y+30<view.bottom){
        const covers=b=>center+width/2+3>b.x&&center-width/2-3<b.x+b.w&&
          labelTop+19>b.y&&labelTop<b.y+b.h+3;
        const below=y+11;
        const starBelow=star&&Math.abs(center-star.x)<width/2+star.r&&below+18>star.y-star.r&&below<star.y+star.r;
        if(!starBelow&&((view.rankBoard&&covers(view.rankBoard))||view.musicButtons?.some(covers)))labelTop=below;
      }
      const tag = stackTag(ordered, local, self, center, width, labelTop, x, y);
      placed.push(tag);
      const top = tag.top;
      if (view && (center + width / 2 + 2 < view.left || center - width / 2 - 2 > view.right)) continue;
      const accent = colors[peer.group];
      if (top < labelTop) {
        context.strokeStyle = accent; context.lineWidth = 1;
        context.beginPath(); context.moveTo(x, top + 16); context.lineTo(x, y - 46); context.stroke();
      }
      if (view && (top + 20 < view.viewportTop || top - 4 > view.bottom)) continue;
      context.fillStyle = phrase?'#fff3c8':gold?'#452344':'#18343e'; context.strokeStyle = phrase?'#c8872b':gold?'#ffda62':accent; context.lineWidth = 1.5;
      context.beginPath(); context.roundRect(center - width / 2, top, width, 16, 5); context.fill(); context.stroke();
      if(phrase){
        context.beginPath();context.moveTo(center-4,top+15);context.lineTo(center,top+20);context.lineTo(center+4,top+15);
        context.fill();context.stroke();
      }
      context.fillStyle = phrase?'#152f33':greeting||gold?'#ffe68f':'#fff'; context.fillText(label, center, top + 8, width - 13);
    }
    context.restore();
    return placed;
  }

  function init(options) {
    hooks = options;
    document.getElementById('world-ui').insertAdjacentHTML('beforeend', `
      <aside id="sala-sidebar" aria-label="Jugadores en línea" hidden>
        <details open>
          <summary><span data-online-count>En línea</span></summary>
          <div class="online-scroll"><ul data-online-people></ul></div>
        </details>
        <p data-online-notice role="status" aria-live="polite"></p>
      </aside>`);
    document.getElementById('game-shell').insertAdjacentHTML('beforeend', `
      <dialog id="sala-dialog" aria-labelledby="sala-heading">
        <header><h2 id="sala-heading">Sala de la escuela</h2><button type="button" class="close-button" data-sala="close" aria-label="Volver al juego">✕</button></header>
        <form data-sala="form" autocomplete="off">
          <p>Escribe tu ID de Aula Digital QR o tu código de cinco letras. Tus compañeros verán tu nombre de pila.</p>
          <label>Mi ID<input data-sala="id" type="password" maxlength="160" autocomplete="off" data-1p-ignore data-lpignore="true" autocapitalize="none" spellcheck="false" required></label>
          <label id="remember-choice" hidden>
            <input data-sala="remember" type="checkbox" autocomplete="off" aria-describedby="remember-hint">
            <span>Recordar mi ID<small id="remember-hint">Solo en tu dispositivo. Quien lo use podrá entrar.</small></span>
          </label>
          <p id="remember-note" hidden></p>
          <p data-sala="teacherNote" hidden>El acceso docente es privado. El juego no guardará este ID.</p>
          <button data-sala="join" class="primary-button" type="submit">Entrar a la sala</button>
        </form>
        <section data-sala="connected" hidden>
          <h3 data-sala="identity"></h3><p data-sala="location"></p>
          <button type="button" class="primary-button" data-sala="greet">👋 Saludar aquí</button>
          <button type="button" class="uniform-button gold-toggle" data-sala="staffGold" hidden>Activar oro</button>
          <small class="gold-status" data-sala="goldStatus" role="status"></small>
          <h4>Jugadores en línea</h4><ul data-sala="roster"></ul>
          <p data-sala="empty">Aún no hay compañeros en línea.</p>
          <button type="button" class="uniform-button" data-sala="leave">Salir de la sala</button>
        </section>
        <p data-sala="status" role="status" aria-live="polite"></p>
      </dialog>`);
    dialog = document.getElementById('sala-dialog');
    ui = {};
    for (const node of dialog.querySelectorAll('[data-sala]')) ui[node.dataset.sala] = node;
    sidebar = document.getElementById('sala-sidebar');
    sidebarLabel = sidebar.querySelector('[data-online-count]');
    sidebarPeople = sidebar.querySelector('[data-online-people]');
    sidebarNotice = sidebar.querySelector('[data-online-notice]');
    fitOnlineList();
    ui.hudButton = labelButton(document.querySelector('.hud-actions'), 'sala-hud-button', 'Sala', 'square-button');
    ui.hudButton.setAttribute('aria-label', 'Abrir sala de la escuela');
    ui.mapButton = labelButton(document.querySelector('.map-guide'), 'sala-map-button', 'Ver jugadores en línea', 'uniform-button');
    if(cabinet){
      // A shared machine never reads or changes a family device's saved ID.
      for(const id of ['title-controls-settings','adventure-import','adventure-export','adventure-import-file']){
        const item=document.getElementById(id);
        if(item){item.disabled=true;item.hidden=true;}
      }
      const buttons=document.querySelector('.backup-buttons');
      if(buttons)buttons.style.display='none';
      const note=document.querySelector('#adventure-import-file + .fine-print');
      if(note)note.textContent='Tu partida se guarda con tu ID. Al terminar el turno, el lector queda listo para el siguiente jugador.';
    }else remembered=window.SchoolRemember?.mount({
      endpoint:endpoint(),change:manualEntry,
      use:id=>{
        if(!session && !joining && !resuming && !dialog.open) {
          return enter({action:'join',studentId:id},'saved');
        }
      }
    });
    ui.id.addEventListener('input',updateCredentialForm);
    ui.form.addEventListener('submit', join);
    ui.close.addEventListener('click', () => dialog.close());
    ui.greet.addEventListener('click',()=>window.SchoolRecreo?window.SchoolRecreo.open('chat'):greet());
    if(window.SchoolRecreo)setText(ui.greet,'Chat de frases');
    ui.hudGold=document.getElementById('gold-hud-button');
    ui.mapGold=document.getElementById('map-gold');
    ui.mapGoldStatus=document.getElementById('map-gold-status');
    for(const button of [ui.hudGold,ui.mapGold,ui.staffGold])button?.addEventListener('click',toggleOutfit);
    window.SchoolPartidas?.init({
      menu: dialog, insertBefore: ui.greet, onModalChange: hooks.onModalChange,
      openCup: hooks.onCup, startGame: hooks.onTeamGame, endGame: hooks.onTeamEnd,
      sprite: hooks.drawLeagueSprite, sound: hooks.sound, notify: hooks.notify,
      self: () => session?.playerId, online: () => online.size,
      ready: () => Boolean(session?.league && channelReady()),
      canInvite: () => hooks.isPlaying() && !document.querySelector('dialog[open]'),
      wake: () => schedule(0),
      person(id) {
        const person = online.get(id);
        if (!person) return {};
        const groupCode = person.group, label = person.label;
        const staff = staffSprite(person) && window.SchoolGame?.TEACHERS?.find(t=>t.id===person.characterId);
        const gold=id===session?.playerId?wearingGold():peers.get(id)?.gold===true;
        if (staff) return {...staff, kind:'staff', groupCode, label, gold};
        const style = (id===session?.playerId ? hooks.position().avatar : peers.get(id)?.avatar) ||
          (groupCode==='6B' ? classmates : window.SchoolGame?.STUDENTS)?.find(p=>p.id===person.characterId)?.style;
        return {kind:'student', groupCode, label, gold, style:style==='girl'?'girl':'boy'};
      }
    });
    document.getElementById('cloud-save-now')?.addEventListener('click',()=>void flushCloud());
    ui.leave.addEventListener('click', () => {
      dialog.close();
      resetSession('Saliste de la sala.',false,true);
      hooks.notify('Sesión cerrada. Ingresa con tu ID para jugar.');
    });
    dialog.addEventListener('close', () => {
      ++joinAttempt;
      joining = false;
      ui.id.value = '';
      if(ui.remember)ui.remember.checked=false;
      updateCredentialForm();
      if (!session && connectionText === 'Comprobando tu ID…') connectionText = '';
      hooks.onModalChange();
      updatePanel();
    });
    document.addEventListener('visibilitychange', () => {
      clearTimeout(timer);
      if(document.hidden && session)void flushCloud(true);
      if (!document.hidden) {
        void saveHoliday(true);
        if (Date.now() - lastResponse > 35000) { peers.clear(); clearOnline(); present=new Set([session?.characterId].filter(Boolean)); updatePanel(); }
        if (session) schedule(0);

      }
    });
    window.addEventListener('online', () => {
      void saveHoliday(true);
      if (session) schedule(0);

    });
    window.addEventListener('offline', () => {
      if (!session) return;
      retryDelay = 3000; peers.clear(); clearOnline();
      updateTotals({'3A': null, '6B': null}, {'3A': null, '6B': null});
      connectionText = 'Reconectando con la sala…'; updatePanel();
    });
    window.addEventListener('pagehide', () => {
      ++joinAttempt;
      ui.id.value='';
      if(ui.remember)ui.remember.checked=false;
      updateCredentialForm();
      joining = resuming = false;
      const leaving=Date.now()>=updateDeadline;
      if(leaving)cancelUpdate();
      resetSession('', true, leaving);
    });
    showProfileControls();
    updatePanel();
    const token = cabinet ? null : consumeUpdate();
    if (token && endpoint()) void enter({action: 'resume', token});
  }

  // Only the cabinet page controls this clock. All authorization, profile
  // recovery, world updates and rewards still go through the regular room.
  async function enterGuest(code, avatar) {
    if (!ui || !endpoint() || joining || resuming || session || document.getElementById('start-button').disabled)
      return 'Espera a que termine de cargar la escuela.';
    if (!/^INV-[A-F0-9]{8}$/.test(code) || !['boy','girl'].includes(avatar)) return 'Revisa tu pase y elige un personaje.';
    await enter({action:'join', studentId:code, avatar}, 'guest');
    if (!isGuest()) return connectionText || 'Vuelve a intentar con tu pase.';
    if (cabinet && document.getElementById('welcome-dialog')?.open) document.getElementById('welcome-continue').click();
    return '';
  }
  async function enterCabinet(id){
    if(typeof id!=='string' || (!/^(?:ID[0-9A-F]{8}|(?:DOC|IX)[0-9A-F]{24})$/.test(id) && !shortCode.test(id)) || !ui || !endpoint() || joining || session ||
        document.getElementById('start-button').disabled)return 'El lector aún no está listo.';
    await enter({action:'join',studentId:id},'cabinet');
    if(!session)return connectionText || 'Vuelve a escanear tu tarjeta.';
    if(document.getElementById('welcome-dialog')?.open)document.getElementById('welcome-continue').click();
    return '';
  }
  function leaveCabinet(){
    ++joinAttempt;
    joining=false;
    if(dialog.open)dialog.close();
    if(session)resetSession('',false,true);
  }
  async function honorKey(){
    const owner=session;
    if(!owner || isGuest())throw new Error('Acceso escolar requerido.');
    const {key}=await post({action:'honor',token:owner.token});
    if(owner!==session || !/^[a-f0-9]{64}$/.test(key))throw new Error('Sesión cerrada.');
    return crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),h=>parseInt(h,16)),'AES-GCM',false,['decrypt']);
  }
  // Sesión escolar existente, canal independiente para que una sincronización
  // del patio no retrase el salto. Solo viajan intenciones, en orden y sin URL
  // con credenciales. El contexto de sesión queda dentro de este cierre.
  function activityLink(game){
    const owner=session;
    if(!owner)return null;
    let socket=null,retry=0,closed=false,controller;
    function cut(){
      const old=socket;socket=null;
      if(old){
        clearTimeout(old.timer);
        for(const req of old.queue||[]){
          clearTimeout(req.timer);req.reject(Error('Se perdió la conexión.'));
        }
        old.queue=[];
        old.onopen=old.onmessage=old.onerror=old.onclose=null;
        try{old.close(1000);}catch{}
      }
      controller?.abort();controller=null;
    }
    function connect(){
      if(!owner.live||!window.WebSocket||performance.now()<retry||socket)return;
      try{
        const url=new URL(endpoint(),location.href);
        if(url.protocol!=='https:')return;
        url.protocol='wss:';
        const ws=socket=new WebSocket(url.href);
        // WebSocket entrega en orden. Un salto puede adelantarse al acuse
        // pendiente del movimiento anterior, con una cola máxima de dos.
        ws.queue=[];
        ws.onmessage=e=>{
          const req=ws.queue.shift();
          if(!req)return;
          clearTimeout(req.timer);
          try{req.resolve(JSON.parse(e.data));}catch{req.reject(Error('Paquete incompleto'));cut();}
        };
        ws.timer=setTimeout(()=>{if(socket===ws)cut();},5500);
        ws.onopen=()=>clearTimeout(ws.timer);
        ws.onerror=ws.onclose=()=>{if(ws===socket){retry=performance.now()+2400;cut();}};
      }catch{retry=performance.now()+3100;cut();}
    }
    async function call(cmd){
      const op=cmd.op;
      if(closed||session!==owner&&op!=='leave')throw Error('Cambió la sesión');
      const packet={...cmd,token:owner.token,action:game};
      if(op==='frame')connect();
      const ws=socket;
      let data;
      if(op==='frame'&&ws?.readyState===1){
        data=await new Promise((resolve,reject)=>{
          if(ws.queue.length>1)return reject(Error('Hay otra entrada en curso.'));
          const timer=setTimeout(()=>{if(ws===socket)cut();},2100);
          ws.queue.push({resolve,reject,timer});
          try{ws.send(JSON.stringify(packet));}catch{cut();}
        });
      }else if(op==='frame'){
        const abort=controller=new AbortController();
        const timer=setTimeout(()=>abort.abort(),2200);
        try{
          const res=await fetch(endpoint(),{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},
            body:JSON.stringify(packet),signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
          data=await res.json();
        }finally{clearTimeout(timer);if(controller===abort)controller=null;}
      }else data=await post(packet,op==='leave');
      if(closed||session!==owner||!data?.ok)throw Error('Sala no disponible');
      if(game==='pinata'){
        if(!data.party)throw Error('Piñata no disponible');
        const receipt=data.party.receipt;
        if(receipt){
          applyScore(receipt);
          if(usesRoulette()&&receipt.spin)window.SchoolRoulette?.show(receipt.spin);
        }
        return data.party;
      }
      if(!data.cup)throw Error('Copa no disponible');
      return data.cup;
    }
    return {call,cut,close(){closed=true;cut();},isFast:()=>socket?.readyState===1,
      group:owner.group,role:owner.role};
  }
  window.SchoolSala = {
    cupLink:()=>activityLink('copa'),markCupFilm,
    pinataLink:()=>session?.pinata?activityLink('pinata'):null,
    pinataGuests:()=>Array.from(online.values()).filter(p=>p.playerId!==session?.playerId)
      .map(p=>({id:p.playerId,name:p.label,group:p.group})),
    honorKey,registerGold,wearingGold,saveHoliday,refreshOutfit,
    greet,readyToSpeak:()=>Math.max(0,nextGreeting-Date.now()),recess:()=>!!session?.recreo,cardTable:()=>!!session?.cartasDiez,
    tableName:id=>online.get(id)?.label||'Compañero',
    closePanel(){if(dialog?.open)dialog.close();},
    async editCourtTree(changes){
      const owner=session;
      if(!owner?.courtTree||owner.role==='guest')throw Error('Se necesita un perfil escolar');
      const data=await post({action:'courtTree',token:owner.token,changes},true);
      if(owner!==session)throw Error('Cambió la sesión');
      return data;
    },
    async recessData(action,design){
      const owner=session;
      if(!owner?.recreo||!['classBoard','pine'].includes(action))throw Error('Sin sala');
      const data=await post({action,token:owner.token,...(action==='classBoard'?{both:1}:design?{design}:{})},!!design);
      if(owner!==session)throw Error('Cambió la sesión');
      return data;
    },
    goldRegistered: () => session?.goldDone===true,
    league: () => session?.league===true,
    repeatScores: () => session?.repeatScores===true,
    ...(cabinet ? {enterCabinet,leaveCabinet} : {}),
    classmates:()=>classmates, classmateName:id=>classmateNames.get(id)||'', activeCharacters:()=>present,
    prepareUpdate, cancelUpdate, isResuming: () => resuming,
    init, draw, open, refreshSidebar, isTeacher: canEditSchool, isGuest, enterGuest, verifyEditor, submitScore, wake: () => schedule(0), authenticated: () => Boolean(session), personalPoints: () => personal, isOpen: () => Boolean(dialog?.open), totals: () => totals, updatedAt: () => updatedAt,
    identity: () => session ? groupLabel(online.get(session.playerId)?.label || session.name,session.group) : '',
    pad(x, y, confirm, back, timestamp, menu) {
      if (back) dialog.close();
      else menu(dialog, x, y, confirm, timestamp, ui.close);
    }
  };
})();
