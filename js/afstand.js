// Telefoon als afstandsbediening. Het scherm (laptop, tv-browser) toont een QR-code; de telefoon
// die hem scant bedient daarna dat scherm: zenders kiezen, zappen, pauze, geluid, ondertiteling.
// Beide toestellen praten via de eigen Cloudflare-server (dezelfde kamers als samen kijken).
// Er gaan alleen korte opdrachten doorheen; het beeld haalt het scherm zelf bij de omroep.

import { loadQr } from './install.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const ALPHA = 'abcdefghjkmnpqrstuvwxyz23456789';
const newCode = () => 'r' + [...crypto.getRandomValues(new Uint8Array(7))].map((b) => ALPHA[b % ALPHA.length]).join('');

export function setupAfstand(x) {
  // x: { server(), L, toast, stage, bar, now() -> { ch, prog, next, paused, muted, vol, cc, hasCc, list },
  //      onCmd(m) (scherm), onNow(m) (telefoon), onMode(role) }
  const { L } = x;
  let role = null; // 'screen' | 'remote' | null
  let code = '';
  let ws = null;
  let tries = 0;
  let ping = 0;
  let peers = 1;
  let sheet = null;
  let last = null; // laatste 'now' van het scherm (telefoon)

  const link = () => `${location.origin}${location.pathname}?remote=${code}`;
  const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

  function connect() {
    const s = x.server();
    if (!role) return;
    if (!s) { x.toast(L('De afstandsbediening heeft de Tony TV-server nodig; die staat uit in Instellingen.', 'The remote needs the Tony TV server; it is switched off in Settings.')); stop(true); return; }
    let sock;
    try { sock = new WebSocket(`${s.replace(/^http/, 'ws')}/samen?k=${code}`); } catch { retry(); return; }
    ws = sock;
    sock.onopen = () => {
      tries = 0;
      clearInterval(ping);
      ping = setInterval(() => send({ t: 'ping' }), 25e3);
      send({ t: 'hello', role });
      if (role === 'remote') send({ t: 'cmd', c: 'sync' });
      else local();
    };
    sock.onmessage = (ev) => { if (ws === sock) onMessage(ev); };
    sock.onclose = () => { if (ws !== sock) return; clearInterval(ping); ws = null; if (role) retry(); };
  }
  function retry() {
    tries++;
    if (tries > 6) { x.toast(L('De afstandsbediening is even niet bereikbaar.', 'The remote is not reachable right now.')); stop(true); return; }
    setTimeout(() => { if (role && !ws) connect(); }, Math.min(15e3, 1000 * 2 ** tries));
  }

  function onMessage(ev) {
    let m;
    try { m = JSON.parse(ev.data); } catch { return; }
    if (m.t === 'n') {
      const before = peers;
      peers = m.n;
      if (role === 'screen') {
        if (peers > before && peers > 1) { closeSheet(); x.toast(L('📱 Telefoon gekoppeld. Je bedient dit scherm nu met je telefoon.', '📱 Phone connected. You now control this screen with your phone.')); }
        else if (peers < before && peers <= 1) x.toast(L('Telefoon losgekoppeld.', 'Phone disconnected.'));
      } else if (role === 'remote' && peers <= 1) { last = null; x.onNow(null); }
      renderBar();
      renderPanel();
      return;
    }
    if (m.t === 'hello' && role === 'screen' && m.role === 'remote') { local(); return; }
    if (m.t === 'cmd' && role === 'screen') {
      if (m.c !== 'sync') x.onCmd(m);
      // Even wachten tot de opdracht is uitgevoerd, dan melden wat er nu speelt.
      setTimeout(local, m.c === 'sync' ? 0 : 900);
      return;
    }
    if (m.t === 'now' && role === 'remote') { last = m; x.onNow(m); renderPanel(); }
  }

  /** Scherm: meld de telefoon wat er nu speelt (na elke wissel, pauze of geluidsknop). */
  let localT = 0;
  function local() {
    if (role !== 'screen') return;
    clearTimeout(localT);
    localT = setTimeout(() => { const n = x.now(); if (n) send({ t: 'now', ...n }); }, 150);
  }

  /** Telefoon: een opdracht naar het scherm. */
  function cmd(c, extra = {}) {
    if (role !== 'remote') return false;
    if (ws?.readyState !== 1) { x.toast(L('Nog niet verbonden met je scherm...', 'Not connected to your screen yet...')); return true; }
    send({ t: 'cmd', c, ...extra });
    navigator.vibrate?.(8);
    return true;
  }

  // ---------- Scherm: koppelen met een QR-code ----------
  function pair() {
    if (role === 'remote') return;
    if (role !== 'screen') { role = 'screen'; code = newCode(); peers = 1; connect(); x.onMode(role); }
    showSheet();
    renderBar();
  }
  function showSheet() {
    closeSheet();
    sheet = document.createElement('div');
    sheet.className = 'sheet-backdrop';
    sheet.innerHTML = `<div class="sheet remote-sheet" role="dialog" aria-modal="true" aria-label="${esc(L('Telefoon als afstandsbediening', 'Phone as remote'))}">
      <div class="sheet-head"><span class="tour-icon cast-head" aria-hidden="true">📱</span>
        <div><h2>${esc(L('Telefoon als afstandsbediening', 'Phone as remote'))}</h2><small>${esc(L('Bedien dit scherm vanaf de bank', 'Control this screen from the sofa'))}</small></div></div>
      <div class="qr remote-qr" aria-hidden="true"></div>
      <p class="remote-steps">${esc(L('Scan de code met de camera van je telefoon. Tony TV opent dan als afstandsbediening voor dit scherm.', 'Scan the code with your phone camera. Tony TV then opens as a remote for this screen.'))}</p>
      <p class="remote-code"><span>${esc(L('Of open op je telefoon', 'Or open on your phone'))}</span><code>${esc(link().replace(/^https?:\/\//, ''))}</code></p>
      <p class="remote-wait">${esc(peers > 1 ? L('Je telefoon is gekoppeld.', 'Your phone is connected.') : L('Wacht op je telefoon…', 'Waiting for your phone…'))}</p>
      <button class="pill sheet-close" data-close>${esc(L('Sluiten', 'Close'))}</button></div>`;
    sheet.addEventListener('click', (e) => { if (e.target === sheet || e.target.closest('[data-close]')) closeSheet(); });
    document.body.appendChild(sheet);
    loadQr().then((qrcode) => {
      const qr = qrcode(0, 'M');
      qr.addData(link());
      qr.make();
      const el = sheet?.querySelector('.remote-qr');
      if (el) el.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
    }).catch(() => sheet?.querySelector('.remote-qr')?.remove());
  }
  function closeSheet() { sheet?.remove(); sheet = null; }

  // ---------- Telefoon: geopend via de QR-code ----------
  function join(c) {
    if (!/^r[a-z0-9]{6,11}$/.test(c)) return;
    role = 'remote';
    code = c;
    peers = 1;
    x.onMode(role);
    renderPanel();
    connect();
  }

  // ---------- Telefoon: de bediening in het beeldvlak ----------
  const BTN = (c, label, ico, extra = '') => `<button class="rm-btn" data-cmd="${c}" ${extra} aria-label="${esc(label)}" title="${esc(label)}">${ico}</button>`;
  function renderPanel() {
    let p = x.stage.querySelector('.remote-panel');
    if (role !== 'remote') { p?.remove(); return; }
    if (!p) {
      p = document.createElement('div');
      p.className = 'remote-panel zap-ignore';
      p.addEventListener('click', (e) => {
        e.stopPropagation();
        const b = e.target.closest('[data-cmd]');
        if (!b) return;
        const c = b.dataset.cmd;
        if (c === 'stop') stop();
        else if (c === 'numpad') x.numpad((n) => cmd('num', { n }));
        else cmd(c, b.dataset.n ? { n: Number(b.dataset.n) } : {});
      });
      x.stage.appendChild(p);
    }
    const m = last;
    const linked = peers > 1 && m;
    const ch = m?.ch;
    p.innerHTML = `<div class="rm-top"><span>📱 ${esc(L('Afstandsbediening', 'Remote'))}</span>${BTN('stop', L('Stoppen met bedienen', 'Stop remote'), '✕', 'data-plain')}</div>
      <div class="rm-now">${linked
        ? `${ch?.name ? `<b class="rm-num">${esc(ch.number || '')}</b><div><p class="rm-name">${esc(ch.name)}</p><p class="rm-prog">${esc(m.prog || (m.paused ? L('Gepauzeerd', 'Paused') : ''))}</p></div>`
          : `<div><p class="rm-name">${esc(L('Je scherm is klaar', 'Your screen is ready'))}</p><p class="rm-prog">${esc(L('Kies hieronder een zender.', 'Pick a channel below.'))}</p></div>`}`
        : `<div><p class="rm-name">${esc(L('Verbinden met je scherm…', 'Connecting to your screen…'))}</p><p class="rm-prog">${esc(L('Laat de QR-code op je scherm openstaan.', 'Keep the QR code open on your screen.'))}</p></div>`}</div>
      <div class="rm-keys">
        ${BTN('zap', L('Vorige zender', 'Previous channel'), '⏮', 'data-n="-1"')}
        ${BTN('play', m?.paused ? L('Afspelen', 'Play') : L('Pauzeren', 'Pause'), m?.paused ? '▶' : '⏸')}
        ${BTN('zap', L('Volgende zender', 'Next channel'), '⏭', 'data-n="1"')}
        ${BTN('numpad', L('Zendernummer', 'Channel number'), '123')}
        ${BTN('vol', L('Zachter', 'Quieter'), '🔉', 'data-n="-10"')}
        ${BTN('mute', m?.muted ? L('Geluid aan', 'Unmute') : L('Geluid uit', 'Mute'), m?.muted ? '🔇' : '🔈')}
        ${BTN('vol', L('Harder', 'Louder'), '🔊', 'data-n="10"')}
        ${m?.hasCc ? BTN('cc', L('Ondertiteling', 'Subtitles'), 'CC', `aria-pressed="${!!m.cc}"`) : ''}
        ${BTN('back', L('30 seconden terug', 'Back 30 seconds'), '↺30')}
        ${BTN('live', 'Live', 'Live')}
      </div>`;
    p.querySelectorAll('[data-plain]').forEach((b) => b.classList.add('plain'));
  }

  function stop(silent = false) {
    const was = role;
    role = null;
    clearInterval(ping);
    try { ws?.close(1000, 'dag'); } catch { /* al dicht */ }
    ws = null;
    last = null;
    closeSheet();
    renderBar();
    renderPanel();
    x.onMode(null);
    if (!silent && was) x.toast(was === 'remote' ? L('Je telefoon is weer gewoon Tony TV.', 'Your phone is regular Tony TV again.') : L('Afstandsbediening losgekoppeld.', 'Remote disconnected.'));
  }

  function renderBar() {
    const bar = x.bar;
    bar.hidden = role !== 'screen';
    if (role !== 'screen') { bar.innerHTML = ''; return; }
    bar.innerHTML = `<span class="samen-ico" aria-hidden="true">📱</span>
      <div class="samen-info"><p class="samen-title">${esc(L('Afstandsbediening', 'Remote'))}</p>
        <p class="samen-sub">${esc(peers > 1 ? L('Je telefoon bedient dit scherm', 'Your phone controls this screen') : L('Wacht op je telefoon…', 'Waiting for your phone…'))}</p></div>
      <button class="pill small" data-qr>${esc(L('QR-code', 'QR code'))}</button>
      <button class="icon-btn small" data-stop aria-label="${esc(L('Afstandsbediening stoppen', 'Stop remote'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    bar.querySelector('[data-qr]').onclick = showSheet;
    bar.querySelector('[data-stop]').onclick = () => stop();
  }

  const fromLink = new URLSearchParams(location.search).get('remote');
  if (fromLink) {
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(() => join(fromLink.toLowerCase()), 0);
  }

  return {
    pair, join, stop, cmd, local,
    get role() { return role; },
    get remote() { return role === 'remote'; },
    get screen() { return role === 'screen'; },
    get connected() { return peers > 1 && ws?.readyState === 1; },
    get last() { return last; },
  };
}
