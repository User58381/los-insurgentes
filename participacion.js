(function () {
  'use strict';

  const grades = {'3A':'3.º A', '6B':'6.º B'};
  const periods = {today:'Hoy', week:'7 días', month:'30 días'};
  const labels = {
    daniel:'Portería · duelo 1', alexis:'Portería · duelo 2', joaquin:'Tiros a gol',
    dalila:'Saltar la cuerda', criss:'Limpieza del patio', cesia:'Limpieza · salón 4.º B',
    diana:'Limpieza · salón 1.º B', dibujo:'Dibujo', ingles:'Inglés',
    uniforme:'Uniforme', puntualidad:'Puntualidad', romina:'Escondidas',
    memoangel:'Memorama · Ángel', memoemilio:'Memorama · Emilio', quiz:'Preguntas de la escuela',
    theater:'Ritmo en el teatro', pacman:'Maquinita · saltos y laberinto',
    trompo:'Trompo', futbol:'Fútbol del patio', otros:'Otros premios'
  };
  const dateFormat = new Intl.DateTimeFormat('es-MX', {day:'numeric', month:'short', timeZone:'UTC'});
  const dayFormat = new Intl.DateTimeFormat('es-MX', {weekday:'short', timeZone:'UTC'});
  const clock = new Intl.DateTimeFormat('es-MX', {
    timeZone:'America/Matamoros', day:'numeric', month:'short', year:'numeric',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  });
  const school = '<svg class="pp-school" viewBox="0 0 62 54" shape-rendering="crispEdges" aria-hidden="true">' +
    '<path fill="#78d7bf" d="M0 48h62v4H0zM3 36h3v-6h6v6h3v9H3zm42 0h3v-6h6v6h3v9H45z"/>' +
    '<path fill="#f7c354" d="M30 1h2v14h-2zM11 26h40v22H11z"/><path fill="#fff2cc" d="M20 23h22v25H20z"/>' +
    '<path fill="#ff8265" d="M32 1h12v7H32zM7 23h48v5H7zM17 20h4v-3h5v-3h10v3h5v3h4v4H17z"/>' +
    '<path fill="#174340" d="M13 32h4v5h-4zm0 8h4v5h-4zm32-8h4v5h-4zm0 8h4v5h-4zm-19-4h10v12H26zM27 25h8v8h-8z"/>' +
    '<path fill="#fff7dc" d="M30 26h2v3h2v2h-4zM24 48h14v4H24z"/></svg>';
  const text = (tag, cls, value) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (value != null) node.textContent = value;
    return node;
  };
  const button = (cls, title, action) => {
    const node = text('button', cls, title);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  };
  const accounts = n => n + (n === 1 ? ' cuenta' : ' cuentas');
  function choices(items, initial, label, change) {
    const row = text('div','pp-switch');
    row.setAttribute('role','group');
    row.setAttribute('aria-label',label);
    for (const [value, title] of Object.entries(items)) {
      const item = button('',title,()=>{
        if (item.getAttribute('aria-pressed') === 'true') return;
        for (const sibling of row.children) sibling.setAttribute('aria-pressed', String(sibling===item));
        change(value);
      });
      item.setAttribute('aria-pressed',String(value===initial));
      row.append(item);
    }
    return row;
  }

  function chart(period,view) {
    const {days} = period;
    const card = text('section','pp-box pp-chart');
    const head = text('div','pp-row');
    const first = dateFormat.format(Date.parse(days[0].date));
    const last = dateFormat.format(Date.parse(days.at(-1).date));
    head.append(text('h3','','Con puntos por día'),text('span','pp-dates',days.length===1 ? last : first+' – '+last));
    card.append(head);
    const plot = text('div','pp-plot');
    const scale = Math.max(1,...days.map(d=>d.unique));
    const readout = text('output','pp-readout');
    readout.setAttribute('aria-live','polite');
    const dense = days.length > 7;
    if (dense) plot.classList.add('pp-dense');
    const select = index => {
      for (const [i,bar] of Array.from(plot.children).entries()) {
        bar.setAttribute('aria-pressed', String(i===index));
        bar.tabIndex = i===index ? 0 : -1;
      }
      view.date=days[index].date;
      readout.textContent = plot.children[index].getAttribute('aria-label');
    };
    days.forEach((day,idx)=>{
      const ms = Date.parse(day.date);
      const label = dayFormat.format(ms).replace('.','')+' '+dateFormat.format(ms);
      const bar = button('pp-bar',null,()=>select(idx));
      bar.setAttribute('aria-label',label+' · '+accounts(day.unique)+' con puntos');
      bar.title = bar.getAttribute('aria-label');
      bar.addEventListener('keydown',event=>{
        if (event.key!=='ArrowLeft' && event.key!=='ArrowRight') return;
        event.preventDefault();
        const i = Math.min(days.length-1,Math.max(0,idx+(event.key==='ArrowRight'?1:-1)));
        select(i);
        plot.children[i].focus();
      });
      const fill = text('span','pp-column');
      fill.style.height = day.unique ? (day.unique / scale * 100)+'%' : '3px';
      if (!day.unique) fill.classList.add('pp-zero');
      if (!dense) fill.append(text('b','',day.unique));
      const tick = !dense ? dayFormat.format(ms).replace('.','') :
        (idx%7===0 && idx<days.length-3 || idx===days.length-1 ? String(new Date(ms).getUTCDate()) : '');
      bar.append(fill,text('span','pp-tick',tick));
      plot.append(bar);
    });
    const peak = days.map(d=>d.unique).lastIndexOf(scale);
    const prior = days.findIndex(day=>day.date===view.date);
    select(prior>=0 ? prior : peak<0 ? days.length-1 : peak);
    card.append(plot,readout);
    return card;
  }

  function gamesCard(period,roster,view) {
    const card = text('section','pp-box pp-games');
    const title = text('div','pp-row');
    title.append(text('h3','','Actividades con puntos'),text('span','pp-dates','Cuentas distintas'));
    card.append(title);
    if (!period.unique) {
      card.append(text('p','pp-empty','Ninguna cuenta sumó puntos en este periodo. Aun así, alguien pudo entrar y explorar la escuela.'));
      return card;
    }
    const list = text('ol','pp-list');
    let showAll = view.expanded;
    function update() {
      list.replaceChildren();
      for (const {id,unique} of period.games.slice(0,showAll ? undefined : 5)) {
        const row = text('li');
        const track = text('div','pp-track');
        const fill = text('div');
        fill.style.width = (unique/roster*100)+'%';
        track.append(fill);
        row.append(text('span','',labels[id] || labels.otros), track, text('b','',unique));
        list.append(row);
      }
    }
    update();
    card.append(list);
    if (period.games.length>5) {
      const expand = 'Ver las '+period.games.length+' actividades';
      const more = button('pp-link',showAll ? 'Mostrar solo cinco' : expand,()=>{
        view.expanded=showAll=!showAll;
        more.textContent = showAll ? 'Mostrar solo cinco' : expand;
        more.setAttribute('aria-expanded',String(showAll));
        update();
      });
      more.setAttribute('aria-expanded',String(showAll));
      card.append(more);
    }
    card.append(text('p','pp-small','Las barras muestran la proporción de cuentas registradas. Una cuenta puede aparecer en varias actividades.'));
    return card;
  }

  function idea(period) {
    if (!period.unique) return 'Prueba una misión corta con una pista al inicio. Luego revisa si más cuentas consiguen su primer punto.';
    const top = period.games.filter(g=>g.unique===period.games[0].unique);
    if (top.length>1) {
      const leaders=top.map(g=>g.id);
      if (leaders.includes('trompo') && leaders.includes('quiz')) {
        return 'El trompo y las preguntas empatan con '+accounts(top[0].unique)+' cada uno. Prueba un reto opcional de cálculo entre rondas de trompo y revisa cuántas cuentas lo resuelven.';
      }
      return 'Hay un empate entre '+top.length+' actividades con '+accounts(top[0].unique)+' cada una. Prueba una variante la próxima semana y compara los resultados.';
    }
    const game = top[0];
    const ideas = {
      trompo:'Prueba una ronda con un desafío opcional de multiplicaciones para ganar un giro extra.',
      uniforme:'Prueba una misión para elegir el uniforme según el día y el clima.',
      quiz:'Prueba una ronda de tres preguntas con pistas y temas de esta semana.',
      pacman:'Prueba un reto de cálculo mental al inicio de la maquinita. Los dos juegos comparten marcador.',
      memoangel:'Añade un tablero corto de vocabulario de la semana con lectura en voz alta.',
      memoemilio:'Prueba otro tablero con parejas de conceptos y definiciones.',
      criss:'Prueba una segunda misión para clasificar residuos en equipo.',
      dalila:'Prueba una ronda de saltos en parejas con dificultad gradual.'
    };
    return (labels[game.id] || labels.otros)+' reunió a '+accounts(game.unique)+' con puntos. '+
      (ideas[game.id] || 'Añade una variante corta de este reto y revisa cuántas cuentas suman puntos la próxima semana.');
  }

  function reportView(data,key,view) {
    const period = data.periods[key];
    const percent = Math.round(period.unique*100/data.roster);
    const layout = text('div','pp-layout');
    const hero = text('section','pp-hero');
    const count = text('div','pp-number');
    count.append(text('strong','',period.unique),text('span','',' de '+data.roster));
    const ring = text('div','pp-ring');
    ring.style.setProperty('--pp-percent',percent+'%');
    ring.append(text('b','',percent+'%'));
    const summary = text('div','pp-summary');
    summary.append(text('h3','','Cuentas con puntos'),count,text('p','',key==='today' ? 'Hoy, hasta el corte' : 'En los últimos '+periods[key]));
    hero.append(summary,ring);
    const stats = text('section','pp-box pp-stats');
    stats.append(text('h3','',data.group==='all'?'Historial de ambos grupos':'Historial del grupo'));
    for (const [label,n] of [['Con partida guardada',data.saved],['Con puntos alguna vez',data.rewarded]]) {
      if (n==null) continue;
      const stat = text('div','pp-row');
      stat.append(text('span','',label),text('b','',n));
      stats.append(stat);
    }
    const side = text('div','pp-side');
    side.append(hero,stats);
    const prompt = text('aside','pp-tip');
    prompt.append(text('h3','','★  Idea para probar'),text('p','',idea(period)));
    const details = text('details','pp-guide');
    details.append(text('summary','','¿Qué mide el panel?'),
      text('p','','Se cuenta una vez cada cuenta de alumno del grupo actual que obtuvo puntos durante el periodo. Se excluyen docentes, personal e invitados. Repetir un juego o jugar varios días no multiplica el total.'),
      text('p','','Una partida guardada acredita avance registrado. Puede haber visitas sin guardado o sin premios. Los juegos que dan puntos más fácilmente pueden destacar aquí. Estas cifras no miden preferencias, calificaciones ni asistencia.'),
      text('p','','El historial abarca todos los registros disponibles. Los filtros incluyen hoy según la hora de Nuevo Laredo. Un día en cero significa que no hay puntos registrados, incluso si es anterior al inicio del juego.'));
    if (data.online!=null) details.append(text('p','','En línea incluye las cuentas de alumnos activas durante los 35 segundos anteriores al corte. El panel consulta la sala cada 20 segundos mientras está visible. El servidor puede reutilizar un corte durante 15 segundos.'));
    const second = text('div','pp-side');
    second.append(chart(period,view),prompt);
    layout.append(side,second,gamesCard(period,data.roster,view),details);
    return layout;
  }

  let updateDialogPresence;
  const REFRESH_MS = 20000;
  const MAX_RETRY_MS = 120000;
  const validCount = n => Number.isSafeInteger(n) && n>=0;
  function validReport(value,group,review) {
    const count = n => validCount(n) && n<=value.roster;
    return value?.group===group && value.ok!==false && Number.isFinite(value.asOf) &&
      Math.abs(value.asOf)<=8640000000000000 && validCount(value.roster) && value.roster>0 &&
      (review && value.online==null || count(value.online)) &&
      Object.keys(periods).every(key=>{
        const p=value.periods?.[key];
        return p && count(p.unique) && Array.isArray(p.days) && p.days.length &&
          p.days.every(d=>count(d?.unique) && Number.isFinite(Date.parse(d.date))) &&
          Array.isArray(p.games) && (!p.unique || p.games.length) &&
          p.games.every(g=>count(g?.unique) && typeof g.id==='string');
      });
  }

  // read(group, signal) never receives an ID. The caller owns the session.
  // A standalone owner-only page can mount this same view and call dispose on logout.
  function mount(root,group,read,mode=false) {
    const review=mode===true, compare=mode==='live';
    let active=true, expired=false, suspended=false, generation=0;
    let timer, timeout, pending, switching=false, roomCount, failures=0;
    let selected='week', data, signature, view={expanded:false};
    const modal = root.tagName==='DIALOG';
    const paused = ()=>!review && (suspended || document.hidden || window.navigator?.onLine===false);
    root.classList.add('pp-panel');
    const head = text('div','pp-head');
    head.innerHTML = school+'<div><div class="pp-brand">LOS INSURGENTES</div><h2 id="pp-title">Participación</h2></div>';
    const tag = text('span','pp-tag',review ? 'Vista previa' : compare ? 'Privado' : 'Docente');
    head.append(tag);
    const toolbar = text('div','pp-tools');
    const body = text('div','pp-body');
    const status = text('div','pp-status');
    const stamp = text('div','pp-stamp');
    const notice = text('div','pp-notice');
    notice.setAttribute('role','status');
    status.append(stamp,notice);
    const live = text('section','pp-live');
    const liveCount = text('strong','pp-live-count','—');
    const liveLabel = text('div','pp-live-title','En línea ahora');
    const liveText = text('div','pp-live-text');
    liveText.append(liveLabel,liveCount);
    liveText.setAttribute('aria-live','polite');
    liveText.setAttribute('aria-atomic','true');
    live.append(liveText,status);
    const refresh = button('pp-refresh','Actualizar',()=>load());
    if (review || compare) {
      toolbar.append(choices({all:'Ambos',...grades},group,'Grupo',value=>{
        group=value;
        clearReport();
        failures=0;
        if (pending) {
          // Wait for the cancelled read to settle before starting the next one.
          switching=true;
          pending.abort();
        } else load();
      }));
    } else {
      if (modal) head.append(button('pp-close','Cerrar',close));
      toolbar.append(text('strong','pp-grade',grades[group] || group));
    }
    toolbar.append(choices(periods,selected,'Periodo',value=>{
      selected=value;
      view={expanded:false};
      if(data)render();
    }));
    if (!review) toolbar.append(refresh);
    root.replaceChildren(head,toolbar,review ? status : live,body);

    function setOnline(n) {
      if (liveCount.textContent!==String(n)) liveCount.textContent=String(n);
    }
    if (modal && !review) {
      updateDialogPresence=(id,n)=>{
        if (!active || expired || paused() || id!==group || !validCount(n) || (data && n>data.roster)) return;
        roomCount={n,at:Date.now()};
        setOnline(n);
        live.classList.add('pp-current');
        if (liveLabel.textContent!=='En línea ahora') liveLabel.textContent='En línea ahora';
      };
    }

    function clearReport() {
      data=null;
      roomCount=null;
      signature=null;
      view={expanded:false};
      body.replaceChildren();
      stamp.textContent='';
      liveCount.textContent='—';
      live.classList.remove('pp-current');
    }

    function render() {
      // Presence and timestamp normally change more often than the breakdown.
      const key=JSON.stringify([selected,data.roster,data.saved,data.rewarded,data.periods[selected]]);
      if (key===signature) return;
      const focus=document.activeElement;
      const focused=focus && body.contains(focus);
      const expanded=body.querySelector('.pp-guide')?.open;
      const top=root.scrollTop;
      body.replaceChildren(reportView(data,selected,view));
      if (expanded) body.querySelector('.pp-guide').open=true;
      if (focused) {
        const selector=focus.classList.contains('pp-bar') ? '.pp-bar[aria-pressed="true"]' :
          focus.tagName==='SUMMARY' ? 'summary' : '.pp-link';
        body.querySelector(selector)?.focus({preventScroll:true});
      }
      if (modal) root.scrollTop=top;
      signature=key;
    }

    function setNotice(message,current=false) {
      live.classList.toggle('pp-current',current);
      const label=current || !data ? 'En línea ahora' : 'En el último corte';
      if (liveLabel.textContent!==label) liveLabel.textContent=label;
      if (notice.textContent!==message) notice.textContent=message;
    }

    function cancelTimer() {
      window.clearTimeout(timer);
      timer=undefined;
    }

    async function load() {
      if (!active || expired || paused() || (!review && pending)) return;
      cancelTimer();
      const request=++generation;
      const controller=review ? null : new AbortController();
      pending=controller;
      refresh.disabled=true;
      if (!data) setNotice('Consultando el grupo…');
      timeout=controller && window.setTimeout(()=>controller.abort(),12000);
      let delay=REFRESH_MS;
      try {
        const next=await read(group,controller?.signal);
        if (!active || generation!==request || paused() || switching) return;
        if (controller?.signal.aborted) throw new Error();
        if (next?.group!==group) clearReport();
        if (!validReport(next,group,review) || (data && next.asOf<data.asOf)) throw new Error();
        data=next;
        render();
        failures=0;
        stamp.textContent=(review ? 'Corte fijo' : 'Último corte')+' · '+clock.format(data.asOf)+' · Nuevo Laredo';
        if (!review) {
          // The game already gets presence updates when synchronizing the room.
          const age=roomCount ? Date.now()-roomCount.at : Infinity;
          setOnline(age>=0 && age<REFRESH_MS && roomCount.n<=data.roster ? roomCount.n : data.online);
        }
        setNotice(review ? '' : 'Actualización automática cada 20 s',!review);
      } catch (error) {
        if (!active || generation!==request || switching) return;
        if (!review && ([401,403].includes(error?.status) ||
            ['expired','unauthorized','forbidden','teacher_only'].includes(error?.code))) {
          expired=true;
          clearReport();
          setNotice('Vuelve a iniciar sesión con tu cuenta docente.');
        } else if (!paused()) {
          delay=Math.min(MAX_RETRY_MS, REFRESH_MS * 2**Math.min(3,failures++));
          setNotice(review ? 'No se pudo consultar el grupo.' :
            'No se pudo actualizar. Se reintentará en '+delay/1000+' s.');
        }
      } finally {
        if (controller) window.clearTimeout(timeout);
        if (active && generation===request) {
          pending=null;
          refresh.disabled=expired || paused();
          if (switching) {
            switching=false;
            load();
          } else if (!review && !expired && !paused()) timer=window.setTimeout(load,delay);
        }
      }
    }

    function resumeOrPause() {
      if (!active || expired) return;
      if (paused()) {
        cancelTimer();
        refresh.disabled=true;
        setNotice(window.navigator?.onLine===false ? 'Sin conexión. Se actualizará al volver la red.' : 'Actualización en pausa');
      } else if (!pending && timer==null) load();
    }
    function pageHide() {suspended=true;resumeOrPause();}
    function pageShow() {suspended=false;resumeOrPause();}
    const events=[
      [document,'visibilitychange',resumeOrPause],
      [window,'offline',resumeOrPause],[window,'online',resumeOrPause],
      [window,'pagehide',pageHide],[window,'pageshow',pageShow]
    ];
    if (!review) for (const [target,name,fn] of events) target.addEventListener(name,fn);
    if (paused()) resumeOrPause();
    else load();
    return ()=>{
      if (!active) return;
      active=false;
      generation++;
      cancelTimer();
      if (modal) updateDialogPresence=null;
      window.clearTimeout(timeout);
      pending?.abort();
      if (!review) for (const [target,name,fn] of events) target.removeEventListener(name,fn);
      clearReport();
      root.replaceChildren();
    };
  }

  let dialog,dispose;
  function close() {
    if (!dialog) return;
    const current=dialog;
    dialog=null;
    dispose();
    dispose=null;
    if (current.open) current.close();
    current.remove();
  }
  function open(group,read) {
    close();
    const current=dialog=document.createElement('dialog');
    current.setAttribute('aria-labelledby','pp-title');
    current.addEventListener('close',()=>{if(dialog===current)close();},{once:true});
    document.body.append(current);
    dispose=mount(current,group,read);
    current.showModal();
  }
  window.SchoolParticipation={
    mount,open,close,
    updateOnline(group,count) {updateDialogPresence?.(group,count);},
    isOpen:()=>Boolean(dialog?.open),
    pad(x,y,confirm,back,timestamp,menu) {
      if (back) close();
      else if (dialog) menu(dialog,x,y,confirm,timestamp,dialog.querySelector('.pp-close'));
    }
  };
})();
