// Zappen als vroeger: veeg over het beeld naar de volgende of vorige zender, met even sneeuw
// en het zendernummer groot in beeld. Nummers intikken kan met de cijfertoetsen (computer,
// afstandsbediening van een tv-browser) of met het cijferblok achter het zendernummer.

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Eén keer een plaatje met ruis maken; de sneeuw schuift daarna alleen met CSS.
let noise = '';
function noiseUrl() {
  if (noise) return noise;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  const img = g.createImageData(96, 96);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.random() * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  noise = c.toDataURL();
  return noise;
}

let bigTimer = 0;
/** Groot nummer (en naam) linksboven in het beeld, zoals op een oude tv. */
export function showBig(stage, number, name = '') {
  let el = stage.querySelector('.zap-big');
  if (!el) {
    el = document.createElement('div');
    el.className = 'zap-big';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<b></b><span></span>';
    stage.appendChild(el);
  }
  el.querySelector('b').textContent = number;
  el.querySelector('span').textContent = name;
  el.classList.remove('out');
  el.hidden = false;
  clearTimeout(bigTimer);
  bigTimer = setTimeout(() => { el.classList.add('out'); bigTimer = setTimeout(() => { el.hidden = true; }, 400); }, 1600);
}

/** Overgang bij zappen: kort sneeuw en het nieuwe nummer. */
export function zapEffect(stage, c) {
  if (!stage || !c) return;
  if (!calm()) {
    stage.querySelector('.zap-snow')?.remove();
    const s = document.createElement('div');
    s.className = 'zap-snow';
    s.style.backgroundImage = `url(${noiseUrl()})`;
    s.addEventListener('animationend', () => s.remove());
    stage.appendChild(s);
    setTimeout(() => s.remove(), 900);
  }
  showBig(stage, c.number ?? '', c.name || '');
}

/** Vegen over het beeld: omhoog = volgende zender, omlaag = vorige. */
export function setupSwipe(stage, { onZap, enabled = () => true }) {
  let start = null;
  let vertical = false;
  const skip = (t) => t.closest('button, input, a, select, .cc-menu, .numpad, .mv-grid, .zap-ignore');
  stage.addEventListener('touchstart', (e) => {
    start = null;
    if (e.touches.length !== 1 || !enabled() || skip(e.target)) return;
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, at: Date.now() };
    vertical = false;
  }, { passive: true });
  stage.addEventListener('touchmove', (e) => {
    if (!start) return;
    const t = e.touches[0];
    const dx = t.clientX - start.x, dy = t.clientY - start.y;
    if (!vertical && Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx) * 1.5) vertical = true;
    // Duidelijk verticaal over het beeld: de pagina niet mee laten scrollen.
    if (vertical && e.cancelable) e.preventDefault();
  }, { passive: false });
  stage.addEventListener('touchend', (e) => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x, dy = t.clientY - start.y;
    const quick = Date.now() - start.at < 700;
    start = null;
    if (vertical && quick && Math.abs(dy) > 50 && Math.abs(dy) > Math.abs(dx) * 1.5) onZap(dy < 0 ? 1 : -1);
  }, { passive: true });
}

/**
 * Nummers intikken. `type(d)` voegt een cijfer toe; na 1,5 seconde zonder nieuw cijfer (of met
 * `commit()`) gaat `onNumber(n)` af. `onTyping(text)` toont wat er tot nu toe staat.
 */
export function numberEntry({ onNumber, onTyping }) {
  let buf = '';
  let timer = 0;
  const commit = () => {
    clearTimeout(timer);
    const n = parseInt(buf, 10);
    buf = '';
    if (Number.isFinite(n) && n > 0) onNumber(n);
  };
  return {
    type(d) {
      if (buf.length >= 3) buf = '';
      buf += d;
      onTyping(buf);
      clearTimeout(timer);
      timer = setTimeout(commit, 1500);
    },
    back() { buf = buf.slice(0, -1); onTyping(buf); clearTimeout(timer); if (buf) timer = setTimeout(commit, 1500); },
    commit,
    /** Wissen zonder te zappen (cijferblok gesloten). */
    cancel() { clearTimeout(timer); buf = ''; },
    get text() { return buf; },
  };
}

/** Cijferblok over het beeld (telefoon): tik op het zendernummer om het te openen. */
export function openNumpad(stage, { L, onNumber }) {
  stage.querySelector('.numpad')?.remove();
  const pad = document.createElement('div');
  pad.className = 'numpad';
  pad.setAttribute('role', 'dialog');
  pad.setAttribute('aria-label', L('Zendernummer intikken', 'Type a channel number'));
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
  pad.innerHTML = `<div class="np-top"><span class="np-show" aria-live="polite">-</span><button class="np-close" aria-label="${L('Sluiten', 'Close')}">✕</button></div>
    <div class="np-keys">${keys.map((k) => `<button data-k="${k}" class="${k === 'ok' ? 'ok' : ''}">${k === 'del' ? '⌫' : k === 'ok' ? 'OK' : k}</button>`).join('')}</div>`;
  const show = pad.querySelector('.np-show');
  // Dicht is dicht: een half ingetikt nummer zapt daarna niet alsnog.
  const close = () => { entry.cancel(); pad.remove(); };
  const entry = numberEntry({
    onTyping: (t) => { show.textContent = t || '-'; },
    onNumber: (n) => { close(); onNumber(n); },
  });
  pad.addEventListener('click', (e) => {
    e.stopPropagation();
    const k = e.target.closest('[data-k]')?.dataset.k;
    if (e.target.closest('.np-close') || e.target === pad) { close(); return; }
    if (!k) return;
    if (k === 'del') entry.back();
    else if (k === 'ok') { if (entry.text) entry.commit(); else close(); }
    else entry.type(k);
  });
  stage.appendChild(pad);
  return pad;
}
