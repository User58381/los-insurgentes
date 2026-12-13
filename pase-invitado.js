(() => {
  'use strict';

  // One dialog is shared by the title screen and the cabinet's QR reader.
  // Neither the pass nor the character choice survives closing it.
  const valid = code => /^INV-[A-F0-9]{8}$/.test(code);
  function format(value) {
    const text = value.toUpperCase().replace(/[\s–—-]/g, '');
    if (!text || text === 'I' || text === 'IN') return text;
    return 'INV-' + text.replace(/^INV/, '');
  }

  let dialog, code, avatars, form, play, cancel, error, session;
  const isOpen = () => Boolean(dialog?.open);
  const selected = () => avatars.find(radio => radio.checked);

  function drawPlayers() {
    // The cabinet can reuse the already downloaded sheet in its game iframe.
    const game = document.getElementById('juego')?.contentWindow || window;
    const sheet = new Image();
    sheet.onload = () => {
      const school = game.SchoolGame;
      for (const canvas of dialog.querySelectorAll('canvas')) {
        const ctx = canvas.getContext('2d');
        const actor = {kind:'student', groupCode:'G', style:canvas.dataset.avatar};
        ctx.clearRect(0,0,canvas.width,canvas.height);
        if (school && game.SchoolCharacters?.draw) {
          game.SchoolCharacters.draw(ctx, school, {students:sheet}, actor, school.schoolDay(), 86, 220, 214);
        } else {
          // Front view in the red school polo, also available before the engine starts.
          const [x,y,w,h,anchor] = actor.style === 'girl' ? [1151,32,141,210,54] : [938,27,117,215,58];
          ctx.drawImage(sheet,x,y,w,h,86-anchor,220-h,w,h);
        }
      }
    };
    const path = 'assets/alumnos-uniformes.png';
    sheet.src = game.SchoolAssets?.url(path) || path;
  }

  function build() {
    dialog = document.createElement('dialog');
    dialog.id = 'guest-pass';
    dialog.setAttribute('aria-labelledby','guest-title');
    const choice = (avatar, name) => `
      <label for="guest-${avatar}">
        <input id="guest-${avatar}" type="radio" name="guest-avatar" value="${avatar}" ${avatar==='boy'?'checked':''}>
        <canvas aria-hidden="true" width="172" height="224" data-avatar="${avatar}"></canvas>
        <span>${name}</span>
      </label>`;
    dialog.innerHTML = `
      <header>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#e58a23" d="M10 1h4v4h2v3h7v4h-3v3h-2v4h2v4h-5v-2H9v2H4v-4h2v-4H4v-3H1V8h7V5h2z"/>
          <path fill="#ffdb65" d="M10 1h4v4h2v3h7v2h-3v3h-2v4h2v4h-5v-2H9v2H4v-4h2v-4H4v-3H1V8h7V5h2z"/>
          <path fill="#fffac8" d="M5 8h5v2H5zm5-3h2v3h-2z"/>
          <path fill="#513924" d="M9 11h2v4H9zm5 0h2v4h-2z"/>
        </svg>
        <h2 id="guest-title">Pase de invitado</h2>
        <button id="guest-close" type="button" aria-label="Cerrar">×</button>
      </header>
      <form novalidate autocomplete="off">
        <label class="guest-id" for="guest-code">ID de invitado
          <input id="guest-code" type="text" placeholder="INV-XXXXXXXX" autocomplete="off" autocapitalize="characters"
            autocorrect="off" spellcheck="false" enterkeyhint="next" maxlength="32" aria-describedby="guest-error">
        </label>
        <fieldset>
          <legend>Elige tu personaje</legend>
          <div class="guest-choices">${choice('boy','Niño')}${choice('girl','Niña')}</div>
        </fieldset>
        <p class="guest-hint">
          <svg viewBox="0 0 32 32" aria-hidden="true">
            <circle cx="16" cy="17" r="14" fill="#2777ba" stroke="#143c42" stroke-width="1.5"/>
            <path fill="#138769" d="M16 4a13 13 0 0 1 0 26z"/>
            <circle cx="16" cy="17" r="12.5" fill="none" stroke="#ffd45b" stroke-width="2"/>
            <circle cx="16" cy="17" r="3" fill="#fff4cd"/>
            <path d="M11 1h10l-5 10z" fill="#ffb337" stroke="#323b2e" stroke-linejoin="round"/>
          </svg>
          <span>La ruleta decide si tus puntos van a <b>3.º A</b> o a <b>6.º B</b>.</span>
        </p>
        <div class="guest-actions">
          <p id="guest-error" role="alert"></p>
          <button id="guest-play" type="submit">Jugar</button>
          <p class="guest-note">Juegas con un apodo. Tu pase no se guarda.</p>
        </div>
      </form>`;
    document.body.append(dialog);
    form = dialog.querySelector('form');
    avatars = [...form.querySelectorAll('input[type=radio]')];
    code = dialog.querySelector('#guest-code');
    play = dialog.querySelector('#guest-play');
    cancel = dialog.querySelector('#guest-close');
    error = dialog.querySelector('#guest-error');
    cancel.onclick = close;
    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      if (!session?.busy) close();
    });
    dialog.addEventListener('close', () => { if (!isOpen()) close(); });
    dialog.addEventListener('keydown', keydown);
    dialog.addEventListener('keyup', e => e.stopPropagation());
    code.addEventListener('input', event => {
      // Preserve the caret on a mid-code edit or deletion.
      const previous = code.value, before = previous.slice(0,code.selectionStart);
      const next = event.inputType?.startsWith('delete') && /^INV-?$/.test(previous) ? '' : format(previous);
      if (previous !== next) {
        code.value = next;
        const cursor = format(before).length;
        code.setSelectionRange(cursor,cursor);
      }
      error.textContent = '';
      code.removeAttribute('aria-invalid');
    });
    form.addEventListener('submit', login);
    window.addEventListener('pagehide', close);
  }

  function open(options) {
    if (isOpen()) return;
    if (!dialog) build();
    session = {options, busy:false, direction:''};
    form.reset();
    code.value = format(options.code || '');
    code.removeAttribute('aria-invalid');
    error.textContent = '';
    setBusy(false);
    drawPlayers();
    dialog.showModal();
    dialog.scrollTop = 0;
    (valid(code.value) ? selected() : code).focus({preventScroll:true});
  }

  function close() {
    if (!session) return;
    const {options} = session;
    session = null;
    form.reset();
    if (isOpen()) dialog.close();
    options.close?.();
  }

  function setBusy(busy) {
    session.busy = busy;
    for (const element of [code, ...avatars, play, cancel]) element.disabled = busy;
    play.textContent = busy ? 'Entrando…' : 'Jugar';
  }

  function problem(message) {
    error.textContent = message;
    code.setAttribute('aria-invalid','true');
    code.focus();
    code.select();
  }
  function checkCode() {
    if (valid(code.value)) return true;
    problem('Después de INV- escribe 8 dígitos del 0 al 9 o letras de la A a la F.');
    return false;
  }
  async function login(e) {
    e.preventDefault();
    const owner = session;
    if (!owner || owner.busy || !checkCode()) return;
    error.textContent = '';
    setBusy(true);
    let message;
    try { message = await owner.options.submit(code.value,selected().value); }
    catch { message = 'No pudimos entrar. Revisa tu conexión e inténtalo otra vez.'; }
    if (owner !== session) return;
    if (!message) return close();
    setBusy(false);
    problem(message);
  }

  function keydown(e) {
    e.stopPropagation();
    if (!session || session.busy || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
    const target = e.target;
    if (e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return;
      if (target === code) { if (checkCode()) selected().focus(); }
      else if (target === cancel) close();
      else play.click();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const elements = [cancel, code, selected(), play];
      const next = elements.indexOf(target) + (e.key === 'ArrowDown' ? 1 : -1);
      elements[next]?.focus();
    }
  }

  function pad(x,y,confirm,back) {
    if (!session || session.busy) return;
    if (back) return close();
    const direction = Math.abs(x)>Math.abs(y) ? (x<-.55?'left':x>.55?'right':'') : (y<-.55?'up':y>.55?'down':'');
    if (direction && direction !== session.direction) {
      if (direction==='left' || direction==='right') {
        const avatar = avatars[direction==='left'?0:1];
        avatar.checked = true;
        avatar.focus();
      } else if (direction==='up') (document.activeElement===play ? selected() : code).focus();
      else (document.activeElement===code ? selected() : play).focus();
    }
    session.direction = direction;
    if (confirm) {
      if (document.activeElement===code) { if (checkCode()) selected().focus(); }
      else play.click();
    }
  }

  window.GuestPass = {open, close, isOpen, pad};
})();
