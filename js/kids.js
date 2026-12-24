// Kinderprofiel: alleen de kinderzenders (Alles, Peuters, Tekenfilms), zonder stemmingen,
// teletekst, samen kijken of instellingen. Een ouder zet het aan met een eigen pincode en kan
// een kijktijd per dag instellen. Is de tijd op, dan stopt het beeld rustig: "tijd voor iets anders".
// Uitzetten of meer tijd geven kan alleen met de pincode (of, vergeten, met een lastige rekensom).

export const KIDS_LISTS = ['kids', 'k_small', 'k_toons'];
const LIMITS = [0, 30, 60, 90, 120];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
// Eenvoudige hash: de pincode staat zo niet leesbaar in de opslag van de browser.
const hash = (s) => { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
const today = () => new Date().toDateString();

export function setupKids({ L, store, toast, playing, stopWatching, onChange }) {
  let cfg = store.get('kids', null) || { on: false };
  const save = () => store.set('kids', cfg);
  const used = () => { const u = store.get('kidsTime', null); return u?.day === today() ? u.sec : 0; };
  const addUsed = (sec) => store.set('kidsTime', { day: today(), sec: used() + sec });
  const extra = () => { const e = store.get('kidsExtra', null); return e?.day === today() ? e.min : 0; };
  const limitSec = () => (cfg.limit ? (cfg.limit + extra()) * 60 : 0);
  let warned = false;

  function apply(tell = true) {
    document.documentElement.classList.toggle('kids-mode', !!cfg.on);
    if (tell) onChange?.(!!cfg.on);
  }

  // ---------- Schermen: pincode kiezen, pincode vragen, tijd is op ----------
  function sheet(html, cls = '') {
    document.querySelector('.kids-sheet')?.remove();
    const el = document.createElement('div');
    el.className = `sheet-backdrop kids-sheet ${cls}`;
    el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${html}</div>`;
    document.body.appendChild(el);
    return el;
  }
  const head = (ico, title, sub) => `<div class="sheet-head"><span class="tour-icon cast-head" aria-hidden="true">${ico}</span><div><h2>${esc(title)}</h2>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
  const pad = () => `<div class="pin-dots" aria-live="polite"><i></i><i></i><i></i><i></i></div>
    <div class="pin-pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', ''].map((k) => (k ? `<button data-k="${k}" aria-label="${k === 'del' ? esc(L('Wissen', 'Delete')) : k}">${k === 'del' ? '⌫' : k}</button>` : '<span></span>')).join('')}</div>`;

  /** Vier cijfers intikken; `done(pin)` als ze er alle vier staan. */
  function pinInput(el, done) {
    let pin = '';
    const dots = el.querySelectorAll('.pin-dots i');
    const show = () => dots.forEach((d, i) => d.classList.toggle('on', i < pin.length));
    const type = (k) => {
      if (k === 'del') pin = pin.slice(0, -1);
      else if (/^\d$/.test(k) && pin.length < 4) pin += k;
      show();
      if (pin.length === 4) { const p = pin; pin = ''; setTimeout(() => { show(); done(p); }, 150); }
    };
    el.querySelector('.pin-pad').addEventListener('click', (e) => { const k = e.target.closest('[data-k]')?.dataset.k; if (k) type(k); });
    const key = (e) => { if (!el.isConnected) { removeEventListener('keydown', key, true); return; } if (/^\d$/.test(e.key) || e.key === 'Backspace') { e.preventDefault(); e.stopPropagation(); type(e.key === 'Backspace' ? 'del' : e.key); } };
    addEventListener('keydown', key, true);
    return { shake() { const d = el.querySelector('.pin-dots'); d.classList.remove('shake'); void d.offsetWidth; d.classList.add('shake'); } };
  }

  function enable() {
    let first = '';
    let limit = cfg.limit || 0;
    const el = sheet(`${head('🧸', L('Kinderprofiel', 'Kids profile'), L('Alleen kinderzenders, rustig en veilig', 'Only kids channels, calm and safe'))}
      <p class="kids-step">${esc(L('Kies een pincode van 4 cijfers. Die heb je nodig om het kinderprofiel weer uit te zetten.', 'Choose a 4-digit PIN. You need it to switch the kids profile off again.'))}</p>
      ${pad()}
      <div class="kids-limit"><strong>${esc(L('Kijktijd per dag', 'Viewing time per day'))}</strong>
        <div class="seg">${LIMITS.map((m) => `<button class="pill${m === limit ? ' primary' : ''}" data-min="${m}">${m ? `${m} min` : esc(L('Geen', 'None'))}</button>`).join('')}</div></div>
      <button class="pill sheet-close" data-close>${esc(L('Annuleren', 'Cancel'))}</button>`);
    el.querySelectorAll('[data-min]').forEach((b) => { b.onclick = () => { limit = Number(b.dataset.min); el.querySelectorAll('[data-min]').forEach((x) => x.classList.toggle('primary', x === b)); }; });
    el.querySelector('[data-close]').onclick = () => el.remove();
    const step = el.querySelector('.kids-step');
    const input = pinInput(el, (pin) => {
      if (!first) { first = pin; step.textContent = L('Tik dezelfde pincode nog een keer.', 'Type the same PIN once more.'); return; }
      if (pin !== first) { first = ''; input.shake(); step.textContent = L('Dat was niet dezelfde. Kies opnieuw een pincode.', 'That was not the same. Choose a PIN again.'); return; }
      cfg = { on: true, salt: Math.random().toString(36).slice(2, 8), limit };
      cfg.pin = hash(cfg.salt + pin);
      save();
      el.remove();
      warned = false;
      apply();
      toast(L('🧸 Kinderprofiel staat aan. Alleen kinderzenders.', '🧸 Kids profile is on. Only kids channels.'));
      check();
    });
  }

  /** Vraagt de pincode van een ouder. `ok()` als die klopt. */
  function unlock(why, ok) {
    const el = sheet(`${head('🔒', L('Voor ouders', 'For parents'), why)}
      <p class="kids-step">${esc(L('Tik de pincode van het kinderprofiel.', 'Type the kids profile PIN.'))}</p>
      ${pad()}
      <button class="pill link-btn" data-forgot>${esc(L('Pincode vergeten?', 'Forgot the PIN?'))}</button>
      <button class="pill sheet-close" data-close>${esc(L('Annuleren', 'Cancel'))}</button>`);
    el.querySelector('[data-close]').onclick = () => el.remove();
    el.querySelector('[data-forgot]').onclick = () => sum(el, ok);
    const input = pinInput(el, (pin) => {
      if (hash(cfg.salt + pin) === cfg.pin) { el.remove(); ok(); return; }
      input.shake();
      el.querySelector('.kids-step').textContent = L('Die pincode klopt niet.', 'That PIN is not right.');
    });
  }
  // Vergeten: een som die een volwassene kan uitrekenen en een klein kind niet.
  function sum(el, ok) {
    const a = 12 + Math.floor(Math.random() * 18);
    const b = 13 + Math.floor(Math.random() * 16);
    const box = el.querySelector('.sheet');
    box.innerHTML = `${head('🧮', L('Rekensom voor ouders', 'Sum for parents'), L('Reken uit om verder te gaan', 'Work it out to continue'))}
      <p class="kids-step">${a} × ${b} = ?</p>
      <div class="inline"><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" aria-label="${esc(L('Antwoord', 'Answer'))}"><button class="pill primary" data-ok>OK</button></div>
      <button class="pill sheet-close" data-close>${esc(L('Annuleren', 'Cancel'))}</button>`;
    const inp = box.querySelector('input');
    const go = () => { if (Number(inp.value) === a * b) { el.remove(); ok(); } else { inp.value = ''; box.querySelector('.kids-step').textContent = `${a} × ${b} = ? ${L('(niet goed)', '(not right)')}`; } };
    box.querySelector('[data-ok]').onclick = go;
    inp.onkeydown = (e) => { if (e.key === 'Enter') go(); };
    box.querySelector('[data-close]').onclick = () => el.remove();
    setTimeout(() => inp.focus(), 50);
  }

  function disable() {
    unlock(L('Kinderprofiel uitzetten', 'Switch the kids profile off'), () => {
      cfg.on = false;
      save();
      document.querySelector('.kids-lock')?.remove();
      apply();
      toast(L('Kinderprofiel uit. Alle zenders zijn er weer.', 'Kids profile off. All channels are back.'));
    });
  }

  // ---------- Kijktijd ----------
  function timeUp() {
    if (document.querySelector('.kids-lock')) return;
    stopWatching();
    const el = document.createElement('div');
    el.className = 'kids-lock';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = `<div class="kids-lock-box"><div class="kids-moon" aria-hidden="true">🌙</div>
      <h2>${esc(L('Tijd voor iets anders!', 'Time for something else!'))}</h2>
      <p>${esc(L('Je hebt vandaag lekker tv gekeken. Morgen is er weer meer.', 'You watched lots of TV today. There is more tomorrow.'))}</p>
      <button class="pill" data-more>${esc(L('Ouder: nog 15 minuten', 'Parent: 15 more minutes'))}</button>
      <button class="pill link-btn" data-off>${esc(L('Ouder: kinderprofiel uit', 'Parent: kids profile off'))}</button></div>`;
    el.querySelector('[data-more]').onclick = () => unlock(L('Nog 15 minuten kijken', '15 more minutes'), () => {
      store.set('kidsExtra', { day: today(), min: extra() + 15 });
      warned = false;
      el.remove();
      toast(L('Nog 15 minuten. Veel plezier!', '15 more minutes. Enjoy!'));
    });
    el.querySelector('[data-off]').onclick = disable;
    document.body.appendChild(el);
  }
  function check() {
    if (!cfg.on || !cfg.limit) return;
    const left = limitSec() - used();
    if (left <= 0) { timeUp(); return; }
    if (left <= 300 && !warned) { warned = true; toast(L('🧸 Nog 5 minuten tv, dan is het tijd voor iets anders.', '🧸 5 more minutes of TV, then it is time for something else.')); }
  }
  let lastTick = Date.now();
  setInterval(() => {
    const now = Date.now();
    const dt = Math.min(30, (now - lastTick) / 1000);
    lastTick = now;
    if (!cfg.on || !cfg.limit) return;
    if (playing()) addUsed(dt);
    check();
  }, 10e3);

  apply(false);
  setTimeout(check, 1500);

  return {
    get on() { return !!cfg.on; },
    allowed: (c) => !cfg.on || (KIDS_LISTS.includes(c?.country) && !c.yt),
    enable, disable, unlock,
    left: () => (cfg.limit ? Math.max(0, limitSec() - used()) : Infinity),
  };
}
