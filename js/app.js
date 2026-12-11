import { COUNTRIES, fetchEntries, parseM3U, selectLineup } from './lineup.js';
import snapshot from './snapshot.js';
import { Player, setupCast } from './player.js';
import { buildTop30 } from './top30.js';
import { setupInstall } from './install.js';
import { createTour, zap as zapLogo } from './tour.js';
import { loadEpg, nowNext, programmes, hhmm, dayLabel } from './epg.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('zapp.' + k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem('zapp.' + k, JSON.stringify(v)),
};
const REFRESH_MS = 12 * 60 * 60 * 1000;

const state = {
  view: 'tv',
  country: store.get('country', 'top'),
  lineups: { ...snapshot.countries },
  updatedAt: snapshot.builtAt,
  source: 'ingebouwde lijst',
  favorites: new Set(store.get('favorites', [])),
  current: null,
  query: '',
  epg: {},
  guideKey: null,
};

const video = $('video');
const player = new Player(video);
player.preferBuffer = store.get('timeshift', true);
let castApi = null;

// ---------- Zenderdata ----------

function tabs() {
  const t = COUNTRIES.map((c) => ({ code: c.code, label: `${c.code === 'nl' ? '📍' : c.flag} ${{ nl: 'NL regio', free: 'Gratis' }[c.code] || c.code.toUpperCase()}` }));
  // Top 30 als tweede tabblad, na NL regio.
  t.splice(1, 0, { code: 'top', label: '🇳🇱 Top 30' });
  if (state.lineups.own?.length) t.push({ code: 'own', label: '★ Eigen' });
  return t;
}

function rebuildTop() {
  state.lineups.top = buildTop30(state.lineups.own || [], state.lineups.nl || []);
  // Na verversen zijn de zenderobjecten nieuw: houd de huidige zender gekoppeld.
  if (state.current) {
    const k = favKey(state.current);
    state.current = (state.lineups[state.current.country] || []).find((c) => favKey(c) === k) || state.current;
  }
}

function mergeLogos(cc, lineup) {
  const old = new Map((snapshot.countries[cc] || []).map((c) => [c.id, c.logo]));
  return lineup.map((c) => ({ ...c, logo: c.logo || old.get(c.id) || old.get(c.id.split('@')[0]) || '' }));
}

async function refreshLineups(force = false) {
  const cached = store.get('lineups', null);
  if (cached && !force && Date.now() - cached.at < REFRESH_MS) {
    Object.assign(state.lineups, cached.data);
    state.updatedAt = new Date(cached.at).toISOString();
    state.source = 'iptv-org (bewaard)';
    return;
  }
  const getText = async (url) => {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(res.status);
    return res.text();
  };
  const results = await Promise.allSettled(COUNTRIES.map(async (country) => {
    const code = country.code;
    const lineup = mergeLogos(code, selectLineup(code, await fetchEntries(country, getText)));
    if (lineup.length < 5) throw new Error('te weinig zenders');
    return [code, lineup];
  }));
  const data = {};
  for (const r of results) if (r.status === 'fulfilled') data[r.value[0]] = r.value[1];
  if (Object.keys(data).length) {
    Object.assign(state.lineups, data);
    store.set('lineups', { at: Date.now(), data });
    state.updatedAt = new Date().toISOString();
    state.source = 'iptv-org (actueel)';
  } else if (force) {
    toast('Kon de zenderlijst niet verversen. De vorige lijst blijft in gebruik.');
  }
}

async function loadOwnPlaylist() {
  const url = store.get('m3u', '');
  if (!url) { delete state.lineups.own; return; }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    const entries = parseM3U(await res.text()).filter((e) => e.url.startsWith('https://'));
    if (!entries.length) throw new Error('leeg');
    const used = new Set();
    state.lineups.own = entries.map((e, i) => {
      let key = e.id || e.title;
      for (let n = 2; used.has(key); n++) key = `${e.id || e.title}#${n}`; // dubbele ID's uniek maken
      used.add(key);
      return {
        key, id: e.id, name: e.title.replace(/\s*\[[^\]]*\]|\s*\(\d+[pi]\)/g, ''),
        quality: '', part247: true, logo: e.logo, urls: [e.url], number: i + 1, country: 'own',
      };
    });
  } catch {
    delete state.lineups.own;
    toast('Eigen playlist kon niet worden geladen (controleer de link en of de server CORS toestaat).');
  }
}

// ---------- Weergave ----------

function currentList() {
  if (state.view === 'fav') {
    return Object.values(state.lineups).flat().filter((c) => state.favorites.has(favKey(c)));
  }
  return state.lineups[state.country] || [];
}

const favKey = (c) => `${c.country}:${c.key}`;

function renderTabs() {
  const nav = $('country-tabs');
  nav.hidden = state.view !== 'tv' && state.view !== 'guide';
  nav.innerHTML = '';
  for (const t of tabs()) {
    const b = document.createElement('button');
    b.className = 'tab' + (t.code === state.country ? ' active' : '');
    b.textContent = t.label;
    b.setAttribute('role', 'tab');
    b.dataset.code = t.code;
    b.setAttribute('aria-selected', String(t.code === state.country));
    b.onclick = () => { state.country = t.code; store.set('country', t.code); render(); };
    nav.appendChild(b);
  }
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

function renderList() {
  const ul = $('channel-list');
  ul.hidden = state.view === 'settings';
  $('search').parentElement.hidden = state.view === 'settings';
  $('settings').hidden = state.view !== 'settings';
  if (state.view === 'settings') return renderSettings();

  const q = state.query.trim().toLowerCase();
  const list = currentList().filter((c) => !q || c.name.toLowerCase().includes(q) || String(c.number) === q);
  ul.innerHTML = '';
  if (!list.length) {
    ul.innerHTML = `<li class="empty">${state.view === 'fav'
      ? 'Nog geen favorieten. Tik op het hartje bij een zender.'
      : 'Geen zenders gevonden.'}</li>`;
    return;
  }
  for (const c of list) {
    const li = document.createElement('li');
    li.className = 'channel' + (state.current && favKey(state.current) === favKey(c) ? ' playing' : '');
    const logo = c.logo
      ? `<div class="ch-logo"><img loading="lazy" alt="" src="${encodeURI(c.logo)}" referrerpolicy="no-referrer"></div>`
      : `<div class="ch-logo fallback">${initials(c.name)}</div>`;
    const sub = [
      state.view === 'fav' ? c.country.toUpperCase() : '',
      c.quality,
      c.part247 ? '' : '<span class="warn">niet 24/7</span>',
      c.external ? (c.external.length ? c.external.map((a) => a.sub).join(' · ') : '<span class="warn">geen gratis stream</span>') : '',
      c.via ? `Speelt hier via ${c.via}` : '',
    ].filter(Boolean).join(' · ');
    li._ch = c;
    li.innerHTML = `<span class="ch-num">${c.number}</span>${logo}
      <div class="ch-meta"><div class="ch-name"><span class="n"></span><span class="np"></span></div>
        <div class="ch-now" hidden><span class="t"></span><span class="bar"><i></i></span></div>
        <div class="ch-sub">${sub || 'Live'}</div></div>
      <button class="icon-btn ch-fav${state.favorites.has(favKey(c)) ? ' on' : ''}" aria-label="Favoriet">
        <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>`;
    li.querySelector('.ch-name .n').textContent = c.name;
    fillNow(li, c);
    const img = li.querySelector('img');
    if (img) img.onerror = () => { img.parentElement.className = 'ch-logo fallback'; img.parentElement.textContent = initials(c.name); };
    li.onclick = (e) => {
      if (e.target.closest('.ch-fav')) { toggleFav(c); return; }
      if (state.view === 'guide') {
        state.guideKey = state.guideKey === favKey(c) ? null : favKey(c);
        renderList();
        return;
      }
      tune(c);
    };
    ul.appendChild(li);
    if (state.view === 'guide' && state.guideKey === favKey(c)) ul.appendChild(renderGuide(c));
  }
}

// ---------- Realtime programma ----------

// Het moment dat de kijker nu ziet: bij uitgesteld kijken ligt dat in het verleden.
function viewerTime(c) {
  const t = Date.now() / 1000;
  const cur = state.current;
  if (c && cur && favKey(cur) === favKey(c) && !c.external && player.mode !== 'idle') return t - player.behindLive();
  return t;
}

function fillNow(li, c) {
  const nn = nowNext(state.epg[c.country], c.key, viewerTime(c));
  const el = li.querySelector('.ch-now');
  if (!el) return;
  // Huidig programma direct achter de zendernaam.
  const np = li.querySelector('.ch-name .np');
  const nowText = nn?.now ? nn.now.title : '';
  if (np.textContent !== nowText) np.textContent = nowText;
  el.hidden = !nn;
  if (!nn) return;
  const text = nn.now
    ? (nn.next ? `daarna ${hhmm(nn.next.start)} ${nn.next.title}` : `tot ${hhmm(nn.now.stop)}`)
    : `${hhmm(nn.next.start)} ${nn.next.title}`;
  const t = el.querySelector('.t');
  if (t.textContent !== text) t.textContent = text;
  el.querySelector('i').style.width = (nn.progress * 100).toFixed(1) + '%';
}

const fmtLeft = (sec) => (sec >= 3600 ? `nog ${Math.floor(sec / 3600)} u ${Math.round((sec % 3600) / 60)} min` : sec >= 60 ? `nog ${Math.round(sec / 60)} min` : 'eindigt zo');

let lastProgKey = '';
let tunedAt = 0; // de eerste seconden na zappen verspringt de afspeelpositie nog
function updateLive() {
  // Zenderlijst
  for (const li of document.querySelectorAll('#channel-list > li.channel')) if (li._ch) fillNow(li, li._ch);

  // Open gids: NU-markering verschuift vanzelf
  for (const row of document.querySelectorAll('.guide .prog')) {
    const at = viewerTime(row.closest('.guide')._ch);
    const start = +row.dataset.start, stop = +row.dataset.stop;
    const live = start <= at && stop > at;
    row.classList.toggle('live', live);
    row.classList.toggle('past', stop <= at);
    row.querySelector('.badge').hidden = !live;
  }

  const c = state.current;
  if (!c) return;
  const at = viewerTime(c);
  const nn = nowNext(state.epg[c.country], c.key, at);

  // Speler-OSD: programma direct achter de zendernaam
  const osdName = nn?.now ? `${c.name} · ${nn.now.title}` : c.name;
  if ($('osd-name').textContent !== osdName) $('osd-name').textContent = osdName;
  const prog = $('osd-prog');
  prog.hidden = !nn?.now;
  if (nn?.now) {
    prog.querySelector('.t').textContent = nn.next ? `Daarna: ${hhmm(nn.next.start)} ${nn.next.title}` : '';
    prog.querySelector('.m').textContent = `${hhmm(nn.now.start)} - ${hhmm(nn.now.stop)} · ${fmtLeft(nn.remaining)}`;
    prog.querySelector('i').style.width = (nn.progress * 100).toFixed(1) + '%';
  }

  // Kaart van een beveiligde zender
  const ext = document.querySelector('.ext-now');
  const h3 = document.querySelector('.ext-card h3');
  if (h3?.dataset.name === c.name) h3.textContent = nn?.now ? `${c.name} · ${nn.now.title}` : c.name;
  if (ext) ext.textContent = nn?.now ? `${hhmm(nn.now.start)} - ${hhmm(nn.now.stop)}, ${fmtLeft(nn.remaining)}${nn.next ? ` · daarna ${nn.next.title}` : ''}` : '';

  // Programmawissel: melding en vergrendelscherm bijwerken
  const key = `${favKey(c)}|${nn?.now?.start ?? ''}`;
  if (key !== lastProgKey) {
    const prevStart = lastProgKey.startsWith(favKey(c) + '|') ? +lastProgKey.split('|').pop() : NaN;
    lastProgKey = key;
    // Alleen melden bij een echte overgang naar het volgende programma tijdens het kijken.
    const forward = nn?.now && nn.now.start > prevStart;
    const watching = c.external || !video.paused;
    if (forward && watching && Date.now() - tunedAt > 8000) toast(`Nu op ${c.name}: ${nn.now.title}`);
    if ('mediaSession' in navigator) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: nn?.now?.title || c.name, artist: nn?.now ? c.name : 'Tony TV · live',
        artwork: c.logo ? [{ src: c.logo }] : [],
      });
    }
  }
}

let epgLoadedAt = 0;
async function reloadEpg(force = false) {
  const lists = ['top', 'nl', 'uk', 'us', 'free'];
  await Promise.all(lists.map(async (l) => { state.epg[l] = await loadEpg(l, { force }); }));
  epgLoadedAt = Date.now();
  updateLive();
}

// Programmaoverzicht van één zender (Gids-tabblad).
function renderGuide(c) {
  const li = document.createElement('li');
  li.className = 'guide';
  li._ch = c;
  const list = programmes(state.epg[c.country], c.key);
  const t = Date.now() / 1000;
  if (c.external?.length) {
    // Zelfde knoppen als op de zenderkaart: direct naar de juiste pagina.
    const row = document.createElement('div');
    row.className = 'guide-actions';
    c.external.forEach((a, i) => {
      const el = document.createElement('a');
      el.href = a.url; el.target = '_blank'; el.rel = 'noopener';
      el.className = 'pill' + (i === 0 ? ' primary' : '');
      el.textContent = a.button;
      row.appendChild(el);
    });
    li.appendChild(row);
  } else if (!c.external) {
    const watch = document.createElement('button');
    watch.className = 'pill primary';
    watch.textContent = `Kijk ${c.name} live`;
    watch.onclick = () => { state.view = 'tv'; render(); tune(c); window.scrollTo({ top: 0 }); };
    li.appendChild(watch);
  }
  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = 'Geen programmagegevens voor deze zender.';
    li.appendChild(p);
    return li;
  }
  let day = '';
  for (const prog of list.filter((p) => p.stop > t - 3 * 3600)) {
    const d = dayLabel(prog.start);
    if (d !== day) {
      day = d;
      const h = document.createElement('div');
      h.className = 'guide-day';
      h.textContent = d;
      li.appendChild(h);
    }
    const row = document.createElement('details');
    const at = viewerTime(c);
    const live = prog.start <= at && prog.stop > at;
    row.className = 'prog' + (live ? ' live' : prog.stop <= at ? ' past' : '');
    row.dataset.start = prog.start;
    row.dataset.stop = prog.stop;
    row.innerHTML = `<summary><span class="time"></span><span class="title"></span><span class="badge live"${live ? '' : ' hidden'}>NU</span></summary><p></p>`;
    row.querySelector('.time').textContent = hhmm(prog.start);
    row.querySelector('.title').textContent = prog.title;
    row.querySelector('p').textContent = `${hhmm(prog.start)} - ${hhmm(prog.stop)}${prog.desc ? '. ' + prog.desc : ''}`;
    li.appendChild(row);
  }
  requestAnimationFrame(() => {
    const live = li.querySelector('.prog.live');
    if (live) li.scrollTop = live.offsetTop - 60; // alleen binnen de gids scrollen
  });
  return li;
}

function renderSettings() {
  $('opt-timeshift').checked = player.preferBuffer;
  $('opt-m3u').value = store.get('m3u', '');
  const when = new Date(state.updatedAt).toLocaleString('nl-NL');
  $('about-source').textContent =
    `Bron: ${state.source}, bijgewerkt ${when}. De zenders komen uit de openbare playlists van ` +
    `iptv-org en worden gefilterd op streams die door de omroep zelf of door een officieel gratis ` +
    `platform worden aangeboden. Beveiligde zenders in Top 30 spelen niet in Tony TV: NPO opent live in ` +
    `NPO Start (gratis), SBS6, Net5, Veronica en SBS9 openen in KIJK (gratis terugkijken) of NLZiet ` +
    `(live, proefperiode). RTL- en themazenders hebben geen gratis legale stream. ` +
    `Gids: ${Object.values(state.epg).some((e) => e.builtAt) ? 'bijgewerkt ' + new Date(Object.values(state.epg).find((e) => e.builtAt).builtAt).toLocaleString('nl-NL') : 'nog niet beschikbaar'}.`;
}

function render() {
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === state.view);
    if (b.dataset.view === state.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  renderTabs();
  renderList();
}

// ---------- Casten naar tv (Google Cast, de Android-versie van AirPlay) ----------

const CAST_TIPS = `
  <li><strong>Zelfde wifi</strong><span>Je telefoon en je Chromecast of tv moeten op hetzelfde wifi-netwerk zitten.</span></li>
  <li><strong>Tv zonder Chromecast?</strong><span>Samsung: veeg omlaag en tik op <b>Smart View</b>. Andere Android-telefoons: snelle instellingen, <b>Scherm casten</b>. Je hele scherm gaat dan naar de tv.</span></li>`;

function castSheet(kind) {
  const android = /Android/.test(navigator.userAgent);
  const body = $('cast-body');
  if (kind === 'connected') {
    body.innerHTML = `<p class="install-lead">Tony TV speelt op <strong></strong>. Kies een zender in de lijst om te wisselen.</p>
      <button class="pill primary sheet-btn" data-stop>Stoppen met casten</button>`;
    body.querySelector('strong').textContent = castApi.deviceName || 'je tv';
  } else if (kind === 'loading') {
    body.innerHTML = '<p class="install-lead">Even geduld, Tony TV zoekt naar je Chromecast. Probeer het over een paar seconden opnieuw.</p>';
  } else if (kind === 'nodevices') {
    body.innerHTML = `<p class="install-lead">Er is geen Chromecast of Google TV gevonden.</p><ul class="cast-tips">${CAST_TIPS}</ul>`;
  } else {
    const intent = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    body.innerHTML = `<p class="install-lead">Casten naar een Chromecast of Google TV werkt in <strong>Chrome</strong>${android ? '' : ' of Edge'}.</p>
      ${android ? `<a class="pill primary sheet-btn" href="${intent}">Open in Chrome</a>` : ''}
      <ul class="cast-tips" style="margin-top:12px">${android ? CAST_TIPS : '<li><strong>Op de computer</strong><span>Open Tony TV in Chrome of Edge en tik op het cast-icoon.</span></li>'}</ul>`;
  }
  body.querySelector('[data-stop]')?.addEventListener('click', () => { castApi.stop(); $('cast-sheet').hidden = true; });
  $('cast-sheet').hidden = false;
}

function castTo(c) {
  if (!c?.urls?.length) return;
  castApi.cast(c).then((ok) => { if (!ok) toast(`${c.name} kan niet naar je tv. Probeer een andere zender.`); });
}

function renderCast() {
  if (!castApi) return;
  const on = castApi.connected;
  $('btn-cast').classList.toggle('on', on);
  $('cast-overlay').hidden = !on || !state.current || !!state.current.external;
  $('cast-device').textContent = castApi.deviceName || 'je tv';
  $('cast-channel').textContent = state.current ? `${state.current.number} · ${state.current.name}` : '';
  $('cast-pause').textContent = castApi.isPaused?.() ? 'Verder' : 'Pauze';
}

function setupCasting() {
  castApi = setupCast();
  if (castApi.status === 'ios') return; // op iPhone en iPad is AirPlay de weg naar de tv
  $('btn-cast').hidden = false;
  let wasConnected = false;
  castApi.onChange(() => {
    if (castApi.connected && !wasConnected) {
      // Niet tegelijk op telefoon en tv: lokaal stoppen en de zender naar de tv sturen.
      player.stop();
      $('spinner').hidden = true;
      if (state.current?.urls?.length) {
        castTo(state.current); // het vak 'Speelt op ...' in de speler laat zien dat het gelukt is
      } else {
        toast(`Verbonden met ${castApi.deviceName}. Kies een zender.`);
      }
    } else if (!castApi.connected && wasConnected) {
      toast('Casten gestopt. Je kijkt weer op dit scherm.');
      if (state.current?.urls?.length && !state.current.external) player.play(state.current);
    }
    wasConnected = castApi.connected;
    renderCast();
  });
  $('btn-cast').onclick = async () => {
    if (castApi.connected) { castSheet('connected'); return; }
    if (castApi.status !== 'ready') { castSheet(castApi.status); return; }
    try {
      await castApi.request();
    } catch (e) {
      const code = typeof e === 'string' ? e : e?.code;
      if (code !== 'cancel') castSheet('nodevices');
    }
  };
  $('cast-stop').onclick = () => castApi.stop();
  $('cast-pause').onclick = () => { castApi.togglePause(); setTimeout(renderCast, 300); };
  $('cast-close').onclick = () => { $('cast-sheet').hidden = true; };
  $('cast-sheet').addEventListener('click', (e) => { if (e.target === $('cast-sheet')) $('cast-sheet').hidden = true; });
}

// ---------- Afspelen ----------

function tune(c) {
  state.current = c;
  tunedAt = Date.now();
  store.set('last', { country: c.country, key: c.key });
  if (c.external) { showExternal(c); renderCast(); renderList(); return; }
  $('placeholder').onclick = null;
  $('placeholder').hidden = true;
  $('osd').hidden = false;
  $('osd-number').textContent = c.number;
  $('osd-name').textContent = c.name;
  $('btn-fav').classList.toggle('on', state.favorites.has(favKey(c)));
  // Wordt er gecast, dan gaat de nieuwe zender naar de tv in plaats van naar de telefoon.
  if (castApi?.connected) castTo(c); else player.play(c);
  renderCast();
  showOsd();
  renderList();
  updateLive();
}

// Beveiligde zender: niet afspeelbaar in Tony TV, wel via de officiële app.
function showExternal(c) {
  player.stop();
  if (castApi?.connected) toast(`${c.name} kan niet naar je tv; open de officiële app en cast vanuit daar.`);
  $('spinner').hidden = true;
  $('osd').hidden = true;
  const ph = $('placeholder');
  ph.hidden = false;
  ph.onclick = null;
  ph.innerHTML = `<div class="ext-card">
      <div class="ext-num">${c.number}</div>
      <h3></h3>
      <p class="ext-now"></p>
      <div class="ext-actions"></div>
      <p class="ext-text"></p>
    </div>`;
  ph.querySelector('h3').textContent = c.name;
  ph.querySelector('h3').dataset.name = c.name;
  const hasLiveFree = c.external.some((a) => a.label === 'NPO Start');
  const hasTrial = c.external.some((a) => a.label === 'NLZiet');
  ph.querySelector('.ext-text').textContent = hasLiveFree
    ? 'Beveiligde stream: speelt in de gratis NPO Start-app. Van daaruit kun je naar je tv streamen.'
    : hasTrial
      ? 'Geen gratis livestream. Gratis terugkijken in KIJK, of live in NLZiet (proefperiode, daarna betaald).'
      : 'Alleen te zien met een betaald abonnement. De programmering staat wel in de Gids.';
  c.external.forEach((a, i) => {
    const el = document.createElement('a');
    el.href = a.url; el.target = '_blank'; el.rel = 'noopener';
    el.className = 'pill' + (i === 0 ? ' primary' : '');
    el.textContent = a.button;
    ph.querySelector('.ext-actions').appendChild(el);
  });
  updateLive();
}

function zap(step) {
  const list = state.view === 'fav' ? currentList() : (state.lineups[state.current?.country] || currentList());
  if (!list.length) return;
  const i = state.current ? list.findIndex((c) => favKey(c) === favKey(state.current)) : -1;
  tune(list[(i + step + list.length) % list.length]);
}

function toggleFav(c) {
  const k = favKey(c);
  state.favorites.has(k) ? state.favorites.delete(k) : state.favorites.add(k);
  store.set('favorites', [...state.favorites]);
  if (state.current && favKey(state.current) === k) $('btn-fav').classList.toggle('on', state.favorites.has(k));
  renderList();
}

function fmt(sec) {
  sec = Math.round(sec);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}

let scrubbing = false;
function updateTimeline() {
  const r = player.range();
  const scrub = $('scrubber');
  const live = player.isLive();
  scrub.disabled = !r;
  if (r && !scrubbing) scrub.value = Math.round(((video.currentTime - r.start) / (r.end - r.start)) * 1000);
  const behind = player.behindLive();
  $('time-behind').textContent = live ? (r ? `-${fmt(r.end - r.start)}` : 'Live') : `-${fmt(behind)}`;
  $('time-behind').title = live ? 'Zoveel kun je terugspoelen' : 'Achter op live';
  const badge = $('osd-badge');
  badge.textContent = live ? 'LIVE' : 'UITGESTELD';
  badge.className = 'badge ' + (live ? 'live' : 'shifted');
  $('btn-live').classList.toggle('is-live', live);
  $('btn-play').setAttribute('aria-label', video.paused ? 'Afspelen' : 'Pauzeren');
  $('btn-play').querySelector('.i-pause').style.display = video.paused ? 'none' : '';
  $('btn-play').querySelector('.i-play').style.display = video.paused ? '' : 'none';
}

let osdTimer;
function showOsd() {
  const osd = $('osd');
  osd.classList.remove('dim');
  clearTimeout(osdTimer);
  osdTimer = setTimeout(() => { if (!video.paused && !scrubbing) osd.classList.add('dim'); }, 4000);
}

let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4500);
}

// ---------- Koppelingen ----------

function bind() {
  document.querySelectorAll('.nav-btn').forEach((b) => (b.onclick = () => { state.view = b.dataset.view; render(); window.scrollTo({ top: 0 }); }));
  $('search').oninput = (e) => { state.query = e.target.value; renderList(); };
  $('btn-refresh').onclick = async () => {
    toast('Zenderlijst verversen...');
    await refreshLineups(true); await loadOwnPlaylist(); rebuildTop(); render();
    toast('Zenderlijst bijgewerkt.');
  };

  $('btn-play').onclick = () => { player.togglePlay(); showOsd(); };
  $('btn-back').onclick = () => { player.seekBy(-30); showOsd(); };
  $('btn-fwd').onclick = () => { player.seekBy(30); showOsd(); };
  $('btn-live').onclick = () => { player.goLive(); showOsd(); };
  $('btn-prev').onclick = () => zap(-1);
  $('btn-next').onclick = () => zap(1);
  $('btn-fav').onclick = () => state.current && toggleFav(state.current);

  const scrub = $('scrubber');
  scrub.addEventListener('input', () => { scrubbing = true; showOsd(); });
  scrub.addEventListener('change', () => {
    const r = player.range();
    if (r) player.seekTo(r.start + (scrub.value / 1000) * (r.end - r.start));
    scrubbing = false;
  });

  const stage = $('stage');
  stage.addEventListener('click', (e) => { if (e.target === video || e.target === stage || e.target.id === 'osd') showOsd(); });
  let sx = null;
  stage.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (sx == null || e.target.closest('.timeline')) return;
    const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 80) zap(dx < 0 ? 1 : -1);
  });

  $('btn-full').onclick = () => {
    if (video.webkitEnterFullscreen && !document.fullscreenEnabled) video.webkitEnterFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen();
    else stage.requestFullscreen?.();
  };

  if (document.pictureInPictureEnabled || video.webkitSupportsPresentationMode) {
    $('btn-pip').hidden = false;
    $('btn-pip').onclick = () => {
      if (video.webkitSetPresentationMode && !document.pictureInPictureEnabled) {
        video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
      } else if (document.pictureInPictureElement) document.exitPictureInPicture();
      else video.requestPictureInPicture().catch(() => {});
    };
  }

  // Op iOS altijd tonen: in de terugspoelstand meldt Safari geen AirPlay-
  // apparaten (hls.js schakelt remote playback uit), terwijl ze er wel zijn.
  if (window.WebKitPlaybackTargetAvailabilityEvent && video.webkitShowPlaybackTargetPicker) {
    $('btn-airplay').hidden = false;
    $('btn-airplay').onclick = () => player.airplay();
  }

  setupCasting();

  player.addEventListener('loading', () => ($('spinner').hidden = false));
  player.addEventListener('playing', () => ($('spinner').hidden = true));
  player.addEventListener('waiting', () => ($('spinner').hidden = false));
  player.addEventListener('pause', () => { $('spinner').hidden = true; showOsd(); });
  for (const ev of ['timeupdate', 'progress', 'pause', 'play', 'loadedmetadata']) player.addEventListener(ev, updateTimeline);
  player.addEventListener('needs-tap', () => { $('spinner').hidden = true; toast('Tik op afspelen om te starten.'); updateTimeline(); });
  player.addEventListener('airplay', (e) => {
    $('btn-airplay').classList.toggle('on', e.detail.wireless);
    toast(e.detail.wireless ? 'AirPlay: beeld en geluid op je tv.' : 'AirPlay gestopt.');
  });
  player.addEventListener('failed', (e) => {
    $('spinner').hidden = true;
    if (castApi?.connected) return; // de tv speelt; een fout van de telefoon-speler is dan niet relevant
    toast(e.detail?.reason || 'Deze zender is nu niet beschikbaar. Probeer later opnieuw of kies een andere zender.');
  });

  $('opt-timeshift').onchange = (e) => {
    player.preferBuffer = e.target.checked;
    store.set('timeshift', e.target.checked);
    if (state.current) player.play(state.current);
  };
  $('btn-save-m3u').onclick = async () => {
    const v = $('opt-m3u').value.trim();
    if (v && !/^https:\/\//.test(v)) { toast('Gebruik een https-link.'); return; }
    store.set('m3u', v);
    await loadOwnPlaylist();
    rebuildTop();
    if (state.lineups.own?.length) { toast(`${state.lineups.own.length} eigen zenders geladen.`); state.view = 'tv'; state.country = 'own'; }
    else if (!v) toast('Eigen playlist verwijderd.');
    render();
  };

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (document.body.classList.contains('touring') || document.querySelector('.sheet-backdrop:not([hidden])')) return;
    if (castApi?.connected && e.key === ' ') { e.preventDefault(); castApi.togglePause(); return; }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); zap(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); zap(1); }
    else if (e.key === ' ') { e.preventDefault(); player.togglePlay(); }
    else if (e.key === 'ArrowLeft') player.seekBy(-10);
    else if (e.key === 'ArrowRight') player.seekBy(10);
  });

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('previoustrack', () => zap(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => zap(1));
    navigator.mediaSession.setActionHandler('seekbackward', () => player.seekBy(-30));
    navigator.mediaSession.setActionHandler('seekforward', () => player.seekBy(30));
  }
}

// ---------- Start ----------

// Opstartscherm: verdwijnt vanzelf (CSS-animatie) of als je erop tikt.
function splashDone() {
  const el = $('splash');
  if (!el) return Promise.resolve();
  try { localStorage.setItem('zapp.seenSplash', '1'); } catch { /* genegeerd */ }
  return new Promise((resolve) => {
    let done = false;
    const end = () => { if (done) return; done = true; el.remove(); resolve(); };
    el.addEventListener('animationend', (e) => { if (e.target === el && e.animationName === 'splash-out') end(); });
    el.addEventListener('click', () => el.classList.add('skip'));
    setTimeout(end, 3500);
  });
}

async function start() {
  bind();
  const wantsInstall = new URLSearchParams(location.search).has('install');
  let tour = null;
  const install = setupInstall({ toast, canNudge: () => !!tour && tour.isDone() && !tour.isRunning() });
  tour = createTour({ isStandalone: install.isStandalone, openInstall: install.open });
  $('btn-tour').onclick = () => tour.start();
  const brand = $('brand');
  brand.onclick = () => zapLogo(brand.querySelector('.brand-mark'));
  brand.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brand.onclick(); } };
  splashDone().then(async () => {
    if (wantsInstall || tour.isDone()) return;
    // Wachten tot de zenderlijst er staat, dan de rondleiding starten.
    for (let i = 0; i < 40 && !document.querySelector('#channel-list .channel'); i++) await new Promise((r) => setTimeout(r, 100));
    setTimeout(() => tour.start(), 250);
  });
  rebuildTop();
  if (!tabs().some((t) => t.code === state.country)) state.country = 'top';
  render();
  const epgLoad = reloadEpg();
  // Elke seconde bijwerken; gidsgegevens elke 30 minuten opnieuw ophalen,
  // en direct als de app weer op de voorgrond komt (iOS pauzeert timers op de achtergrond).
  setInterval(updateLive, 1000);
  setInterval(() => reloadEpg(true), 30 * 60 * 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - epgLoadedAt > 15 * 60 * 1000) reloadEpg(true); else updateLive();
  });
  await Promise.all([refreshLineups(), loadOwnPlaylist()]);
  await epgLoad;
  rebuildTop();
  if (!tabs().some((t) => t.code === state.country)) state.country = 'top';
  render();

  // Laatst bekeken zender klaarzetten (iOS staat automatisch afspelen met geluid niet toe).
  const last = store.get('last', null);
  const c = last && (state.lineups[last.country] || []).find((x) => x.key === last.key);
  if (c?.external) {
    state.current = c;
    showExternal(c);
    renderList();
  } else if (c) {
    state.current = c;
    $('placeholder').innerHTML = `<p>Tik op een zender. Laatst bekeken: <strong></strong></p>`;
    $('placeholder').querySelector('strong').textContent = c.name;
    $('placeholder').onclick = () => tune(c);
    renderList();
  }

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Nieuwe versie actief: eenmalig herladen zodat de nieuwe code draait.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
  }
}

start();
