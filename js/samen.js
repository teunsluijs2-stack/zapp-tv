// Samen kijken op afstand. Je deelt een link; wie hem opent kijkt dezelfde zender, op hetzelfde
// punt (even ver achter live), en ziet elkaars emoji-reacties. De eigen Cloudflare-server geeft
// alleen die afspraken door; het beeld haalt ieder zelf bij de omroep.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const SAMEN_EMOJI = ['😂', '😮', '❤️', '👏', '😱', '🔥'];
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';

export function setupSamen(x) {
  // x: { server(), L, toast, stage, bar, current(), behind(), paused(), apply(state), find(ch) }
  const { L } = x;
  let ws = null;
  let code = '';
  let left = true;
  let tries = 0;
  let n = 1;
  let quietUntil = 0; // na een wissel van een ander: even niet zelf doorsturen (geen pingpong)
  let ping = 0;

  const link = () => `${location.origin}${location.pathname}?samen=${code}`;

  function renderBar() {
    const bar = x.bar;
    bar.hidden = left;
    if (left) return;
    bar.innerHTML = `<span class="samen-ico" aria-hidden="true">👥</span>
      <div class="samen-info"><p class="samen-title">${esc(L('Samen kijken', 'Watching together'))}</p>
        <p class="samen-sub">${esc(n > 1 ? L(`${n} kijkers`, `${n} viewers`) : L('Wacht op je kijkgenoten…', 'Waiting for friends…'))}</p></div>
      <div class="samen-emoji">${SAMEN_EMOJI.map((e) => `<button class="emo" data-e="${e}" aria-label="${e}">${e}</button>`).join('')}</div>
      <button class="pill small" data-share>${esc(L('Deel', 'Share'))}</button>
      <button class="icon-btn small" data-leave aria-label="${esc(L('Stoppen met samen kijken', 'Stop watching together'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    bar.querySelectorAll('.emo').forEach((b) => { b.onclick = () => react(b.dataset.e); });
    bar.querySelector('[data-share]').onclick = share;
    bar.querySelector('[data-leave]').onclick = leave;
  }

  function float(e) {
    const el = document.createElement('span');
    el.className = 'samen-float';
    el.textContent = e;
    el.style.left = `${10 + Math.random() * 75}%`;
    (x.layer?.() || x.stage).appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  function react(e) {
    float(e);
    send({ t: 'emoji', e });
  }

  function send(m) { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); }

  /** De app meldt een eigen wissel, pauze of spoelactie. */
  function local() {
    if (left || Date.now() < quietUntil) return;
    const c = x.current();
    if (!c) return;
    send({ t: 'state', ch: { country: c.country, key: c.key, name: c.name }, behind: Math.round(x.behind()), paused: x.paused() });
  }

  function onMessage(ev) {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.t === 'n') { const before = n; n = m.n; renderBar(); if (n > before && before > 0) x.toast(L('Er kijkt iemand mee.', 'Someone joined.')); return; }
    if (m.t === 'emoji') { float(m.e); return; }
    if (m.t === 'state' && m.ch?.key) {
      quietUntil = Date.now() + 6000;
      // Gepauzeerd loopt live door: dan ligt het punt elke seconde verder achter live.
      const behind = m.paused && m.at ? m.behind + Math.max(0, (Date.now() - m.at) / 1000) : m.behind;
      x.apply({ ch: m.ch, behind, paused: !!m.paused });
    }
  }

  function connect() {
    const s = x.server();
    if (!s || left) return;
    let sock;
    try { sock = new WebSocket(`${s.replace(/^http/, 'ws')}/samen?k=${code}`); } catch { return retry(); }
    ws = sock;
    sock.onopen = () => {
      tries = 0;
      clearInterval(ping);
      ping = setInterval(() => send({ t: 'ping' }), 25e3);
      // Eerste in de kamer? Dan bepaalt jouw zender wat iedereen ziet.
      setTimeout(() => { if (n <= 1) local(); }, 800);
    };
    sock.onmessage = (ev) => { if (ws === sock) onMessage(ev); };
    // Alleen de huidige verbinding telt: een oude (na wisselen van kamer) sluit stil.
    sock.onclose = () => { if (ws !== sock) return; clearInterval(ping); ws = null; if (!left) retry(); };
  }

  function retry() {
    if (left) return;
    tries++;
    if (tries > 6) { x.toast(L('Samen kijken is even niet bereikbaar.', 'Watching together is not reachable right now.')); leave(); return; }
    setTimeout(connect, Math.min(15e3, 1000 * 2 ** tries));
  }

  async function share() {
    const url = link();
    const text = L('Kijk je mee op Tony TV?', 'Watch with me on Tony TV?');
    try {
      if (navigator.share) { await navigator.share({ title: 'Tony TV', text, url }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); x.toast(L('Link gekopieerd. Stuur hem naar wie mee wil kijken.', 'Link copied. Send it to whoever wants to watch along.')); }
    catch { x.toast(url); }
  }

  function join(c) {
    if (!/^[a-z0-9]{6,12}$/.test(c)) return;
    if (!left) leave(true);
    code = c;
    left = false;
    n = 1;
    renderBar();
    connect();
  }

  function start() {
    if (!left) { share(); return; }
    const r = crypto.getRandomValues(new Uint8Array(8));
    join([...r].map((b) => ALPHA[b % ALPHA.length]).join(''));
    share();
  }

  function leave(silent = false) {
    left = true;
    clearInterval(ping);
    try { ws?.close(1000, 'dag'); } catch { /* al dicht */ }
    ws = null;
    renderBar();
    if (silent !== true) x.toast(L('Je kijkt weer alleen.', 'You are watching on your own again.'));
  }

  // Geopend via een gedeelde link?
  const fromLink = new URLSearchParams(location.search).get('samen');
  if (fromLink) {
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(() => join(fromLink.toLowerCase()), 0);
  }

  return { start, join, leave, local, react, get active() { return !left; } };
}
