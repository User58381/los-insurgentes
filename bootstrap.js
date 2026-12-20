(function () {
  'use strict';
  const documentVersion = document.documentElement.dataset.version;
  const base = new URL('.', location.href);
  const online = ['http:', 'https:'].includes(location.protocol);
  const page = new URL(location.href);
  const refresh = page.searchParams.get('_refresh');
  const manifestKey = 'insurgentes-manifest:' + base.pathname;
  const checkPeriod = 15000;
  let current = {version: documentVersion, release: documentVersion, assets: {}};
  let hooks = null, pending = null, reported = '';
  let busy = false, navigating = false, waitingForPlay = false;

  function valid(data) {
    return data && /^[a-zA-Z0-9._-]{1,96}$/.test(data.version) && typeof data.version === 'string'
      && data.assets && typeof data.assets === 'object' && !Array.isArray(data.assets);
  }

  function cachedManifest() {
    try {
      const saved = JSON.parse(localStorage.getItem(manifestKey));
      if (valid(saved) && saved.version === documentVersion) return saved;
    } catch { /* A private tab can still fetch the current release. */ }
    return null;
  }

  async function fetchFresh(path, method = 'GET') {
    const target = new URL(path, base);
    target.searchParams.set('_check', String(Date.now()));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const response = await fetch(target.href, {method, cache: 'no-store', signal: controller.signal});
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response;
    } finally { clearTimeout(timer); }
  }

  // Pages replicas can stamp the same deploy several seconds apart. Use
  // dates only as a fallback for uploads without a new manifest version.
  const replicaSkew = 20000;
  function sameStamp(a, b) {
    return a === b || Boolean(a && b && Math.abs(a - b) <= replicaSkew);
  }

  function publishedAt(response) {
    if (!base.hostname.endsWith('.github.io')) return 0;
    return Date.parse(response.headers?.get('Last-Modified')) || 0;
  }

  async function latest(previous, target = '') {
    const response = await fetchFresh('version.json');
    const data = await response.json();
    if (!valid(data)) throw new Error('Versión no válida.');
    let stamp = publishedAt(response);
    const sameVersion = previous?.version === data.version;
    // Preserve the exact release chosen before a tab's automatic navigation.
    // The next request may land on another replica of this same deployment.
    const prefix = data.version + '.p';
    const requested = target?.startsWith(prefix) ? target.slice(prefix.length) : '';
    if (stamp && /^\d{13}$/.test(requested) && sameStamp(stamp, Number(requested))) {
      stamp = Number(requested);
    } else if (sameVersion && sameStamp(stamp, previous.stamp)) {
      stamp = previous.stamp;
    }
    const release = stamp ? data.version + '.p' + stamp : data.version;
    const direct = Boolean(stamp && (refresh === release || (sameVersion && previous.stamp &&
      (stamp > previous.stamp + replicaSkew || (sameStamp(previous.stamp, stamp) && previous.direct)))));
    return {version: data.version, assets: data.assets, stamp, release, direct};
  }

  async function publishedTogether(manifest) {
    const response = await fetchFresh('index.html');
    const html = await response.text();
    const version = /<html\b[^>]*\bdata-version\s*=\s*["']([^"']+)["']/i.exec(html)?.[1];
    return manifest.version === version && sameStamp(manifest.stamp, publishedAt(response));
  }

  function url(path) {
    if (!online) return path;
    const value = new URL(path, base);
    if (value.origin !== location.origin) return path;
    value.searchParams.set('v', current.direct ? current.release : current.assets[path] || current.version);
    if (refresh) value.searchParams.set('_refresh', refresh);
    return value.href;
  }

  function announce(message) {
    if (message === reported) return;
    reported = message;
    const status = document.getElementById('update-status');
    if (status) status.textContent = message;
  }

  function openRelease(release) {
    const target = new URL(location.href);
    if (pending?.direct) target.searchParams.set('_refresh', release);
    else target.searchParams.delete('_refresh');
    target.searchParams.set('_build', release);
    navigating = true;
    try { location.replace(target.href); }
    catch (error) {
      navigating = false;
      window.SchoolSala?.cancelUpdate?.();
      throw error;
    }
  }

  function ready() {
    // Replace the inner game only between turns, keeping the cabinet and
    // its fullscreen clock alive while a release waits.
    if(window.frameElement?.dataset?.turno === 'activo')return false;
    return !navigating && !document.hidden && window.navigator?.onLine !== false && hooks?.canReload();
  }

  function applyPending() {
    waitingForPlay = !ready();
    if (waitingForPlay) return false;
    if (hooks.save() === false) {
      announce('Actualización en espera. Guarda una copia de tu partida desde el mapa.');
      return false;
    }
    if (window.SchoolSala?.prepareUpdate?.(pending.release) === false) {
      announce('Tu navegador no pudo conservar la sesión. La actualización esperará a que salgas de la sala.');
      return false;
    }
    announce('Partida guardada. Abriendo la nueva versión…');
    openRelease(pending.release);
    return true;
  }

  // Pages publishes a Last-Modified header. Check just that header when
  // possible, with full rechecks for edits, unsupported proxies and clock skew.
  let nextFullCheck = Date.now() + 300000, useHead = true;
  async function unchanged() {
    if (!useHead || !current.stamp || Date.now() >= nextFullCheck) return false;
    try {
      const stamp = publishedAt(await fetchFresh('version.json', 'HEAD'));
      if (stamp) return stamp === current.stamp;
    } catch { /* A proxy may refuse HEAD even when GET works. */ }
    useHead = false;
    return false;
  }

  async function check(manual = false) {
    if (!online) {
      if (manual) announce('Abre el juego desde el enlace de la escuela para recibir actualizaciones.');
      return false;
    }
    if (busy || navigating || (!manual && (document.hidden || window.navigator?.onLine === false))) return false;
    busy = true;
    waitingForPlay = false;
    try {
      if (!manual && !pending && await unchanged()) return false;
      const next = await latest(current);
      nextFullCheck = Date.now() + 300000;
      if (next.release === current.release) {
        if (pending || manual) announce('Ya tienes la versión más reciente.');
        pending = null;
        return false;
      }
      // A lagging CDN edge must not roll players back to the previous release.
      if ((current.stamp && next.stamp <= current.stamp) || !(await publishedTogether(next))) {
        pending = null;
        announce('Se está publicando una actualización. Seguimos jugando mientras termina.');
        return false;
      }
      pending = next;
      announce('Nueva versión lista. Al volver al juego se guardará tu partida y se aplicará el cambio.');
      return applyPending();
    } catch {
      if (manual) announce('Revisa tu conexión. Volveremos a comprobar la versión automáticamente.');
      return false;
    } finally { busy = false; }
  }

  window.SchoolUpdater = {
    check, configure(value) { hooks = value; },
    isPending: () => Boolean(pending), status: () => reported
  };

  async function load(path) {
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url(path);
      script.async = false;
      script.onload = resolve;
      script.onerror = () => reject(new Error('No se pudo cargar ' + path));
      document.head.append(script);
    });
  }

  async function start(retries = 0) {
    if (online) {
      const saved = cachedManifest();
      let manifest;
      try { manifest = await latest(saved, page.searchParams.get('_build')); }
      catch {
        if (saved) current = {...current, ...saved};
      }
      if (manifest) {
        if (manifest.version !== documentVersion || (manifest.direct && saved?.stamp < manifest.stamp)) {
          if (!(await publishedTogether(manifest))) {
            if (retries >= 5) throw new Error('La publicación todavía se está sincronizando.');
            document.getElementById('load-status').textContent = 'Se está publicando una actualización. Enseguida continuamos.';
            setTimeout(() => start(retries + 1).catch(loadFailed), 4000);
            return;
          }
          if (page.searchParams.get('_build') !== manifest.release) {
            openRelease(manifest.release);
            return;
          }
          if (documentVersion !== manifest.version) throw new Error('La publicación todavía se está sincronizando.');
        }
        current = manifest;
        try { localStorage.setItem(manifestKey, JSON.stringify(current)); } catch { /* Optional cache. */ }
      }
    }
    window.SchoolAssets = {url, load, version: current.version, release: current.release, refresh};
    function style(name, path){
      let link=document.getElementById(name+'-style');
      const href=url(path);
      if(!link){
        link=document.createElement('link');
        link.id=name+'-style';
        link.rel='stylesheet';
        link.href=href;
        document.head.append(link);
        return;
      }
      // The HTML already contains the per-file hash on a normal load.
      // Direct uploads and explicit refreshes still use the release URL.
      if(link.href!==href)link.href=href;
    }
    style('game','style.css');
    window.INSURGENTES_SALA_URL ??= 'https://sala-los-insurgentes.mariposasamarillasmauriciobab1.workers.dev/api/sala';
    for(const name of ['saltos','weather','controls','hide-seek','sala-online','pase-invitado','ruleta','pantallas','arcade','patio-responsive','ritmo-responsive','misiones-responsive','menus-responsive','honor','memoramas','partidas','ajedrez','tomatodo','navidad','recreo','pinata'])style(name,name+'.css');
    const scripts = ['direccion.js','engine.js','visita.js','weather.js','characters.js','adventure-save.js','cloud-save.js','update-runtime.js','audio.js','navidad-voz.js','school-settings.js','keyboard.js','controls-ui.js','character-ui.js','playground-engine.js','playground-ui.js','missions-engine.js','missions-ui.js','pacman-engine.js','pacman-ui.js','saltos-ui.js','theater-song.js','theater-engine.js','theater-ui.js','hide-seek-engine.js','hide-seek-ui.js','recordar-id.js','pase-invitado.js','ruleta.js','sala-online.js','juego-puntos.js','mundo-online.js','patio-detalles.js','honor.js','memoramas.js','memoramas-ui.js','partidas.js','pirinola-arte.js','tomatodo.js','musica-mesas.js','ajedrez.js','mesas-red.js','mesas-aula.js','cartas.js','pino-arte.js','pino-cancha.js','recreo-arte.js','recreo-retos.js','recreo-mesas.js','recreo.js','pinata.js','game.js','school-editor.js'];
    // Discover downloads together, execute strictly in dependency order.
    if (online && document.createElement('link').relList?.supports?.('preload')) {
      // Prepare the cover while the scripts are evaluated, using the same
      // image request the title and welcome screen will share.
      if(!window.INSURGENTES_ASSETS){
        const cover=document.createElement('link');
        cover.rel='preload';cover.as='image';cover.href=url('assets/escuela-intro.png');
        cover.fetchPriority='high';
        document.head.append(cover);
      }
      for (const path of scripts) {
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'script';
        link.href = url(path);
        document.head.append(link);
      }
    }
    for (const path of scripts) await load(path);
    if (online) {
      setInterval(() => void check(), checkPeriod);
      // Reconfirm the latest release after a long challenge or a disconnected tab.
      setInterval(() => { if (pending && waitingForPlay && ready()) void check(); }, 1200);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) void check(); });
      window.addEventListener('focus', () => void check());
      window.addEventListener('online', () => void check());
    }
  }

  function loadFailed(error) {
    console.error(error);
    document.getElementById('load-status').textContent = 'Revisa tu conexión y vuelve a abrir el juego.';
    const button = document.getElementById('start-button');
    button.disabled = false;
    button.textContent = 'Volver a cargar';
    button.addEventListener('click', () => {
      const fresh = new URL(location.href);
      fresh.searchParams.set('_refresh', String(Date.now()));
      location.replace(fresh.href);
    }, {once: true});
  }
  start().catch(loadFailed);
})();
