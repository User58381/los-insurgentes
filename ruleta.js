(() => {
  'use strict';
  // The room has credited the award already. The wheel never draws a winner
  // locally, nor does it submit points if a delayed response arrives twice.
  const teams = {
    '3A': {label:'3.º A', teacher:'Maestro Ángel', turn:1080},
    '6B': {label:'6.º B', teacher:'Maestro Emilio', turn:900}
  };
  const seen = new Set(), queue = [], timers = new Set();
  let panel, clearCurrent, playTone;

  function later(callback, delay) {
    const timer = setTimeout(() => { timers.delete(timer); callback(); }, delay);
    timers.add(timer);
  }
  function cue(kind) {
    if (!document.hidden) playTone?.(kind);
  }

  // The blue semicircle starts at noon. A further half turn puts green under
  // the fixed red pointer. Both labels face upright when the wheel stops.
  function wheel() {
    const bulbs = Array.from({length:20}, (_,i) =>
      `<circle transform="rotate(${i*18} 76 80)" cx="76" cy="16" r="3" fill="${i%2?'#fffdd4':'#ffba37'}"/>`
    ).join('');
    const rays = Array.from({length:12}, (_,i) =>
      `<path transform="rotate(${i*30} 76 80)" d="M76 80 68 24H84Z" fill="#fff" opacity=".085"/>`
    ).join('');
    return `<svg aria-hidden="true" class="ru-wheel" viewBox="0 0 152 156" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="ru-gold" x2="0" y2="1">
          <stop stop-color="#fff5a2"/><stop offset=".5" stop-color="#ffbd42"/><stop offset="1" stop-color="#cd732c"/>
        </linearGradient>
        <radialGradient id="ru-glass"><stop offset=".65" stop-color="#001a2d" stop-opacity="0"/><stop offset="1" stop-color="#001a2d" stop-opacity=".42"/></radialGradient>
      </defs>
      <circle cx="76" cy="83" r="71" fill="#8e4523" stroke="#13282f" stroke-width="4"/>
      <circle cx="76" cy="80" r="71" fill="url(#ru-gold)" stroke="#452c23" stroke-width="3"/>
      <circle cx="76" cy="80" r="68" fill="#9c4c21"/>${bulbs}
      <circle cx="76" cy="80" r="59" fill="#ffe697"/>
      <g class="ru-rotor">
        <path fill="#217de3" d="M20 80a56 56 0 0 1 112 0Z"/>
        <path fill="#009468" d="M20 80a56 56 0 0 0 112 0Z"/>
        ${rays}<circle cx="76" cy="80" r="56" fill="url(#ru-glass)"/>
        <path d="M20 80H132" stroke="#ffe79d" stroke-width="3"/>
        <text x="76" y="55" style="transform-origin:76px 47px">3.º A</text>
        <text x="76" y="121" style="transform-origin:76px 113px">6.º B</text>
      </g>
      <circle cx="76" cy="80" r="16" fill="#173238" stroke="#fff2aa" stroke-width="3"/>
      <path fill="url(#ru-gold)" d="M76 68l4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z"/>
      <path d="M63 4H89V15L76 33 63 15Z" fill="#ff6447" stroke="#482d27" stroke-width="3" stroke-linejoin="round"/>
      <path d="M66 7H86M66 8V14L75 26" fill="none" stroke="#ffdb9c" stroke-width="2.5"/>
      <circle cx="76" cy="13" r="4" fill="#ffed9c" stroke="#993a26" stroke-width="2"/>
    </svg>`;
  }

  function confetti() {
    const colors = ['#ffe469','#62ecc1','#ff8365','#66caff','#fff8de'];
    return Array.from({length:22}, (_,i) => {
      const side = i%2 ? 1 : -1;
      const dx = side * (1 + (i*7%19)/4), dy = 1.8 + (i*13%17)/3;
      return `<i style="left:${side>0?85:15}%;--dx:${dx}em;--dy:${dy}em;--lag:${i*43%210}ms;background:${colors[i%5]}"></i>`;
    }).join('');
  }

  function next() {
    if (!queue.length) return;
    const {group,points,quick} = queue.shift(), team = teams[group];
    const quiet = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const cabinet = window.frameElement?.dataset?.maquinita === 'escolar';
    const spin = quiet ? 0 : quick ? 380 : queue.length ? 900 : cabinet ? 1280 : 1640;
    const started = performance.now();
    panel = document.createElement('div');
    panel.id = 'school-roulette';
    panel.dataset.group = group;
    if (quick) panel.dataset.quick = 'true';
    panel.dataset.phase = 'spinning';
    panel.style.setProperty('--turn', team.turn+'deg');
    panel.style.setProperty('--spin', spin+'ms');
    panel.innerHTML = `<div class="ru-ticket">
      ${wheel()}
      <div class="ru-copy" role="status" aria-atomic="true">
        <div class="ru-target">Ruleta de puntos</div>
        <div class="ru-points">+${points} ${points===1?'punto':'puntos'}</div>
        <div class="ru-teacher">¿A qué grupo ${points===1?'va':'van'}?</div>
      </div>
      <div class="ru-sparks" aria-hidden="true"></div>
    </div>`;

    // A manual popover handles the top layer without pausing, taking focus
    // or intercepting input. Follow the current modal, including on exit.
    function mount() {
      const dialogs = document.querySelectorAll('dialog[open]');
      const host = document.activeElement?.closest('dialog[open]') ||
        dialogs[dialogs.length-1] || document.fullscreenElement || document.body;
      if (panel.parentNode === host) return;
      panel.style.setProperty('--elapsed', Math.min(0,started-performance.now())+'ms');
      host.appendChild(panel);
      if (panel.showPopover) {
        panel.popover = 'manual';
        try { panel.showPopover(); } catch { panel.removeAttribute('popover'); }
      }
    }
    mount();
    const observer = window.MutationObserver && new MutationObserver(mount);
    observer?.observe(document.body, {subtree:true, attributes:true, attributeFilter:['open']});
    document.addEventListener('fullscreenchange', mount);
    if (spin && !quick) for (const tick of [.06,.19,.37,.61]) later(()=>cue('pac-dot'),spin*tick);
    later(() => {
      panel.dataset.phase = 'won';
      panel.querySelector('.ru-target').textContent = '¡Para '+team.label+'!';
      panel.querySelector('.ru-teacher').textContent = team.teacher;
      if (!quiet) panel.querySelector('.ru-sparks').innerHTML = confetti();
      if (!quick) cue('victory');
      later(() => {
        panel.dataset.phase = 'leaving';
        later(() => { clear(); next(); }, quiet ? 0 : 160);
      }, quick ? 850 : queue.length ? 1400 : cabinet ? 1740 : 2160);
    }, spin);

    function clear() {
      observer?.disconnect();
      document.removeEventListener('fullscreenchange', mount);
      panel.remove();
      panel = clearCurrent = null;
    }
    clearCurrent = clear;
  }

  function reset() {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    queue.length = 0;
    seen.clear();
    clearCurrent?.();
  }
  function show(award) {
    const {id, group, points} = award || {};
    if (typeof id !== 'string' || !id || seen.has(id) || typeof group !== 'string' || !Object.hasOwn(teams,group) ||
        !Number.isSafeInteger(points) || points<=0) return;
    seen.add(id);
    // Fast consecutive actions can earn several small prizes while the wheel
    // is spinning. Combine only waiting receipts already assigned to the same team.
    const quick = points === 5;
    const bundle = quick && queue.find(prize => prize.quick && prize.group === group);
    if (bundle) bundle.points += points;
    else queue.push({group,points,quick});
    if (!panel) next();
  }
  window.addEventListener('sala-left', reset);
  window.SchoolRoulette = {show, reset, setSound: callback => { playTone = callback; }};
})();
