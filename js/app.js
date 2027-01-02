import { COUNTRIES, fetchEntries, parseM3U, selectLineup } from './lineup.js';
import snapshot from './snapshot.js';
import LOGOS from './logos.js';
import { Player, setupCast, tidyCaptions, previewTarget } from './player.js';
import { buildTop30 } from './top30.js';
import * as tubeData from './ytlive.js';
import { ytChannels, ytLink, openYt } from './yt.js';
import { setupInstall, isAndroidOther, chromeIntent } from './install.js';
import { setupVpn, where as vpnWhere, inCountry, flagOf, vpnActive, homeCountry, connectFor } from './vpn.js';
import { createTour, zap as zapLogo } from './tour.js';
import { zapEffect, setupSwipe, numberEntry, openNumpad, showBig } from './zap.js';
import { askTaste } from './taste.js';
import { setupStoring } from './storing.js';
import { MOODS, moodList, moodPick } from './mood.js';
import { showRecap, closeRecap } from './gemist.js';
import { openMultiview, roomy } from './multiview.js';
import { setupSamen } from './samen.js';
import { setupRetro } from './retro.js';
import { openTeletekst } from './teletekst.js';
import { setupAfstand } from './afstand.js';
import { setupStem, parseCommand, rankChannels } from './stem.js';
import { setupKids, KIDS_LISTS } from './kids.js';
import { calm, setRust, rust } from './rust.js';
import { setupVerder } from './verder.js';
import { setupSmaak } from './smaak.js';
import { searchProgrammes } from './programmas.js';
import { setupBingo } from './bingo.js';
import { setupReis } from './wereldreis.js';
import camsData from './cams.js';
import { setupSeason, seasonIcons, seasonQuips, seasonMood, season } from './seizoen.js';
import { loadEpg, nowNext, programmes, hhmm, dayLabel, noGuide } from './epg.js';
import { L, locale, getLang, setLang, hasChosen, askLanguage, applyStatic, onLangChange } from './i18n.js';

const $ = (id) => document.getElementById(id);
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem('zapp.' + k)) ?? d; } catch { return d; } },
  // Opslag vol of geblokkeerd (bijvoorbeeld Safari met 'Blokkeer alle cookies'): niet onthouden, wel doorgaan.
  set: (k, v) => { try { localStorage.setItem('zapp.' + k, JSON.stringify(v)); } catch { /* genegeerd */ } },
};
const REFRESH_MS = 12 * 60 * 60 * 1000;
const verder = setupVerder(store);
const smaak = setupSmaak(store);
const bingo = setupBingo(store);

const state = {
  view: 'tv',
  country: 'free', // daarna: waar je de vorige keer was (terugNaarPlek)
  lineups: { ...snapshot.countries },
  updatedAt: snapshot.builtAt,
  source: 'builtin',
  favorites: new Set(store.get('favorites', [])),
  current: null,
  query: '',
  epg: {},
  guideKey: null,
  mood: store.get('mood', seasonMood() || 'laugh'),
};
// Storingen (wat andere kijkers melden) en samen kijken: ingevuld in start().
let storing = { isDown: () => false, report() {}, failCard() {}, diagnose() {}, refresh() {} };
let samen = null;
let multiview = null;
let retro = null;
let afstand = null;
let kids = null;
let kidsOn = () => false; // kinderprofiel aan? (ingevuld in bind)
let kidsAllowed = () => true; // mag deze zender in het kinderprofiel?

const video = $('video');
const { default: ytlive, episodes = [], makers = [] } = tubeData;
const player = new Player(video);
let yt = null; // de YouTube-speler, als die in beeld is
const P = () => yt || player;
const V = () => (yt ? yt.video : video);
player.preferBuffer = store.get('timeshift', true);
// Ondertitelserver voor AirPlay: een eigen, gratis Cloudflare Worker (worker/ondertitels.js).
// Vul hier een vast adres in om hem voor iedereen aan te zetten; anders via Instellingen.
const CC_SERVER = 'https://patient-union-901f.teun-380.workers.dev';
const ccServer = () => {
  const own = store.get('ccServer', '');
  return own === 'off' ? '' : (own || CC_SERVER).trim().replace(/\/+$/, '');
};
// Pas gebruiken als de server echt antwoordt als Tony TV-ondertitelserver; anders gaat AirPlay
// gewoon rechtstreeks. Lukt de controle niet (bijvoorbeeld offline), dan later opnieuw.
function checkCcServer() {
  const s = ccServer();
  if (!s || player.ccServer === s) { if (!s) player.ccServer = ''; return; }
  fetch(s + '/', { cache: 'no-store' }).then((r) => r.text())
    .then((t) => { if (/Tony TV/.test(t) && ccServer() === s) player.ccServer = s; })
    .catch(() => {});
}
checkCcServer();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkCcServer(); });
// De tv kijkt zelf via een VPN (bijvoorbeeld Windscribe op Google TV): AirPlay en casten dan direct.
const tvHasVpn = () => store.get('tvVpn', false);
let castApi = null;

// ---------- Zenderdata ----------

// Lijsten in rustige hoofdgroepen; een groep met meer lijsten toont daaronder subcategorieën.
// In de kerstperiode (6 t/m 31 december) staat 🎄 Kerst vooraan: kerstfilm- en kerstmuziekzenders.
const xmasTime = () => season() === 'kerst' || season() === 'oud';
const GROUPS = () => (kidsOn() ? [{ id: 'kids', icon: '🧸', label: 'Kids', lists: KIDS_LISTS }] : [
  ...(xmasTime() ? [{ id: 'xmas', icon: '🎄', label: L('Kerst', 'Xmas'), lists: ['xmas'] }] : []),
  { id: 'discover', icon: '✨', label: L('Ontdek', 'Explore'), lists: ['free', 'fun', 'bbc', 'chill', 'odd', 'comedy', 'adultswim', 'reality', 'games', 'cams', 'make', 'short'] },
  { id: 'docs', icon: '🌿', label: L('Docu', 'Docs'), lists: ['live', 'blue', 'nature', 'history', 'space', 'crime', 'cars', 'food', 'travel', 'home', 'green', 'mind'] },
  { id: 'movies', icon: '🎬', label: L('Films', 'Movies'), lists: ['movies', 'oneshow', 'series', 'm_action', 'm_romance', 'm_classic', 'm_family'] },
  { id: 'kids', icon: '🧸', label: 'Kids', lists: ['kids', 'k_nl', 'k_small', 'k_toons', 'k_learn', 'k_anime'] },
  { id: 'sport', icon: '⚽', label: 'Sport', lists: ['sport', 'sp_foot', 'sp_sail', 'sp_winter', 'sp_hockey', 'sp_ball', 'sp_athl', 'sp_action', 'sp_fight', 'sp_odd'] },
  { id: 'music', icon: '🎵', label: L('Muziek', 'Music'), lists: ['music', 'mu_live', 'mu_radio', 'mu_pop', 'mu_dance', 'mu_retro', 'mu_urban', 'mu_rock', 'mu_jazz', 'mu_calm', 'mu_latin'] },
  { id: 'news', icon: '📰', label: L('Nieuws', 'News'), lists: ['news', 'nw_eu', 'nw_am', 'nw_asia', 'nw_mea', 'nw_biz', 'nw_weather'] },
  { id: 'world', icon: '🌍', label: L('Landen', 'World'), lists: ['top', 'nl', 'de', 'be', 'es', 'uk', 'us', 'ca', 'in', 'af', 'me'] },
  ...(state.lineups.own?.length ? [{ id: 'own', icon: '★', label: L('Eigen', 'Own'), lists: ['own'] }] : []),
]).map((g) => ({ ...g, lists: g.lists.filter(listReady) }));

// Een subcategorie met te weinig zenders (bijvoorbeeld na de streamcontrole) blijft verborgen.
// Live-beelden, ijshockey en zeilen zijn zeldzaam: die lijsten mogen kleiner zijn.
const FIXED_LISTS = new Set(['fun', 'free', 'movies', 'music', 'news', 'top', 'nl', 'uk', 'us', 'own']);
const MIN_LIST = { live: 2, sp_hockey: 1, sp_sail: 1, bbc: 1, green: 1, mind: 1 };
function listReady(code) { return FIXED_LISTS.has(code) || (state.lineups[code]?.length || 0) >= (MIN_LIST[code] || 4); }

function tabs() {
  const names = {
    xmas: L('🎄 Kerst', '🎄 Xmas'), free: '✨ Mix', fun: L('🎪 Beleef', '🎪 Play'), odd: L('🦄 Curiosa', '🦄 Oddities'), chill: '🐌 Slow TV', bbc: '🇬🇧 BBC', comedy: '😂 Comedy', reality: '🎭 Reality',
    games: L('🎲 Spelshows', '🎲 Game shows'),
    kids: L('🧸 Alles', '🧸 All'), k_small: L('👶 Peuters', '👶 Toddlers'), k_toons: L('🦸 Tekenfilms', '🦸 Cartoons'), k_anime: '🍥 Anime & manga', k_nl: L('🇳🇱 In het Nederlands', '🇳🇱 In Dutch'), k_learn: L('🔬 Ontdekken', '🔬 Learning'),
    cams: L('📹 Livecamera\'s', '📹 Live cams'), make: L('🔧 Makers', '🔧 Makers'), short: L('🎞️ Korte films', '🎞️ Short films'),
    sport: L('🏅 Alles', '🏅 All'), sp_foot: L('⚽ Voetbal', '⚽ Football'), sp_hockey: L('🏒 IJshockey', '🏒 Ice hockey'), sp_sail: L('⛵ Zeilen', '⛵ Sailing'), sp_fight: L('🥊 Vechtsport', '🥊 Combat'),
    sp_winter: L('⛷️ Wintersport', '⛷️ Winter sports'), sp_ball: L('🏐 Balsporten', '🏐 Ball sports'), sp_athl: L('🏃 Atletiek & fietsen', '🏃 Athletics & cycling'),
    sp_action: L('🏄 Actie & motor', '🏄 Action & motor'), sp_odd: L('🎳 Bijzonder', '🎳 Unusual'),
    oneshow: L('🔁 Eén show', '🔁 One show'), series: '📺 Series',
    mu_live: L('🎤 Concerten', '🎤 Concerts'), mu_radio: '📻 Radio', mu_dance: '💃 Dance', mu_calm: L('🌙 Rustig', '🌙 Calm'),
    adultswim: '📺 Adult Swim', blue: '🌊 Blue Planet',
    live: '🛰️ Live', nature: L('🌿 Natuur', '🌿 Nature'), history: L('🏛️ Geschiedenis', '🏛️ History'), space: L('🚀 Wetenschap', '🚀 Science'),
    crime: L('🔎 Misdaad', '🔎 Crime'), cars: L('🏎️ Auto & techniek', '🏎️ Cars & tech'), food: L('🍳 Eten', '🍳 Food'),
    travel: L('✈️ Reizen', '✈️ Travel'), home: L('🏡 Wonen & stijl', '🏡 Home & style'),
    green: L('🌱 Tuin & ambacht', '🌱 Garden & craft'), mind: L('🧠 Filosofie', '🧠 Philosophy'),
    movies: L('🎬 Alles', '🎬 All'), m_action: L('💥 Actie & horror', '💥 Action & horror'), m_romance: L('💕 Romantiek & drama', '💕 Romance & drama'),
    m_classic: L('🤠 Westerns & klassiekers', '🤠 Westerns & classics'), m_family: L('👨‍👩‍👧 Familie', '👨‍👩‍👧 Family'),
    music: L('🎵 Alles', '🎵 All'), mu_pop: '⭐ Pop', mu_retro: '📼 Retro', mu_urban: '🎧 Hip-hop & R&B',
    mu_rock: '🎸 Rock & country', mu_jazz: L('🎷 Jazz & klassiek', '🎷 Jazz & classical'), mu_latin: L('🌎 Latin & wereld', '🌎 Latin & world'),
    news: L('📰 Alles', '📰 All'), nw_eu: L('🇪🇺 Europa', '🇪🇺 Europe'), nw_am: L('🌎 Amerika', '🌎 Americas'), nw_asia: L('🌏 Azië & Oceanië', '🌏 Asia & Pacific'),
    nw_mea: L('🌍 Midden-Oosten & Afrika', '🌍 Middle East & Africa'), nw_biz: L('📈 Economie', '📈 Business'), nw_weather: L('⛅ Weer', '⛅ Weather'),
    top: '🇳🇱 NL', nl: L('📍 NL regionaal', '📍 NL regional'), uk: '🇬🇧 UK', us: '🇺🇸 US', ca: '🇨🇦 Canada', in: '🇮🇳 India',
    de: L('🇩🇪 Duitsland', '🇩🇪 Germany'), be: L('🇧🇪 België', '🇧🇪 Belgium'), es: L('🇪🇸 Spanje', '🇪🇸 Spain'),
    af: L('🌍 Afrika', '🌍 Africa'), me: L('🕌 Midden-Oosten', '🕌 Middle East'), own: L('★ Eigen', '★ Own'),
  };
  return GROUPS().flatMap((g) => g.lists.map((code) => ({ code, group: g.id, label: names[code] || code })));
}
const groupOf = (code) => GROUPS().find((g) => g.lists.includes(code)) || GROUPS()[0];

function rebuildTop() {
  state.lineups.top = buildTop30(state.lineups.own || [], state.lineups.nl || [], state.lineups.de || [], ytlive, episodes);
  noGuide.clear();
  for (const c of state.lineups.top) if (c.yt?.live.length) noGuide.add(c.key);
  // Officiële livestreams op YouTube achteraan in hun lijst.
  const tube = [...ytlive, ...makers.map((m) => ({ ...m, maker: true }))];
  for (const code of new Set(tube.flatMap((y) => y.lists))) {
    const list = (state.lineups[code] || []).filter((c) => !c.yt);
    state.lineups[code] = [...list, ...ytChannels(tube, code, list.length + 1, L)];
  }
  // De livecamera's van de Reisradar zijn ook gewone zenders: te zoeken, te bewaren en te zappen.
  const cams = state.lineups.cams || [];
  const twin = (x) => cams.find((c) => c.yt.live?.length === 1 && c.yt.live[0].v === x.v);
  camsData.forEach((x) => { const c = twin(x); if (c) c.cam = x; });
  state.lineups.cams = [...cams, ...camsData.filter((x) => !twin(x)).map((x, i) => ({
    key: `cam:${x.nl}`, id: '', get name() { return L(x.nl, x.en); }, quality: '', part247: true, logo: '', number: cams.length + 1 + i, country: 'cams',
    aliases: [x.nl, x.en], cam: x, ...ytLink({ videos: [{ v: x.v, t: L(x.nl, x.en) }] }, L),
  }))];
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
    state.source = 'cached';
    return;
  }
  const memo = new Map();
  const getText = (url) => {
    if (!memo.has(url)) memo.set(url, fetch(url, { cache: 'no-store' }).then((res) => { if (!res.ok) throw new Error(res.status); return res.text(); }));
    return memo.get(url);
  };
  // Thema's en extra landen komen alleen uit de ingebouwde lijst (elke 6 uur
  // bijgewerkt en gecontroleerd); dat scheelt de telefoon megabytes aan playlists.
  const results = await Promise.allSettled(COUNTRIES.filter((c) => !c.open).map(async (country) => {
    const code = country.code;
    const lineup = mergeLogos(code, selectLineup(code, await fetchEntries(country, getText)));
    if (lineup.length < 5) throw new Error('too few channels');
    return [code, lineup];
  }));
  const data = {};
  for (const r of results) if (r.status === 'fulfilled') data[r.value[0]] = r.value[1];
  if (Object.keys(data).length) {
    Object.assign(state.lineups, data);
    store.set('lineups', { at: Date.now(), data });
    state.updatedAt = new Date().toISOString();
    state.source = 'live';
  } else if (force) {
    toast(L('Kon de zenderlijst niet verversen. De vorige lijst blijft in gebruik.', 'Could not refresh the channel list. The previous list stays in use.'));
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
    toast(L('Eigen playlist kon niet worden geladen (controleer de link en of de server CORS toestaat).', 'Your playlist could not be loaded (check the link and whether the server allows CORS).'));
  }
}

// ---------- Weergave ----------

// Stemming: de zenders die nu het best passen, met een korte reden.
let moodWhy = new Map();
function moodNow() {
  const mood = MOODS(L).find((m) => m.id === state.mood) || MOODS(L)[0];
  const list = moodList(mood, { lineups: state.lineups, epg: state.epg, nowNext, hhmm, isDown: storing.isDown, needsVpn, L });
  moodWhy = new Map(list.map((x) => [x.c, x.why]));
  return list;
}

function currentList() {
  if (state.view === 'mood') return moodNow().map((x) => x.c);
  if (state.view === 'fav') {
    return Object.values(state.lineups).flat().filter((c) => state.favorites.has(favKey(c)) && kidsAllowed(c));
  }
  const list = state.lineups[state.country] || [];
  return kidsOn() ? list.filter(kidsAllowed) : list;
}

const favKey = (c) => `${c.country}:${c.key}`;

// Eigen logo (tv-logos, gemaakt voor een donkere achtergrond) gaat voor; anders het logo uit iptv-org.
const logoOf = (c) => (!c.retitled && LOGOS[c.key]) || c.logo || '';

function renderTabs() {
  const nav = $('country-tabs');
  nav.hidden = state.view !== 'tv' && state.view !== 'guide' && state.view !== 'mood';
  if (state.view === 'mood') {
    const moods = MOODS(L);
    // Een seizoensstemming van vorig seizoen bestaat niet meer: dan de eerste.
    if (!moods.some((m) => m.id === state.mood)) state.mood = moods[0].id;
    nav.innerHTML = `<div class="groups moods${moods.length > 8 ? ' many' : ''}" style="--n:${moods.length}">${moods.map((m) => `<button class="group${m.id === state.mood ? ' active' : ''}" data-mood="${m.id}" role="tab" aria-selected="${m.id === state.mood}"><span class="gi">${m.icon}</span><span class="gl">${m.label}</span></button>`).join('')}</div>`;
    nav.querySelectorAll('[data-mood]').forEach((b) => (b.onclick = () => { state.mood = b.dataset.mood; store.set('mood', state.mood); render(); }));
    holdTabs(nav);
    centerActiveGroup(nav);
    return;
  }
  const current = groupOf(state.country);
  const pick = (code) => {
    state.query = ''; $('search').value = '';
    state.country = code; store.set('country', code); store.set('group.' + groupOf(code).id, code);
    render();
    // Vast bovenin tijdens scrollen: na een keuze naar het begin van de nieuwe lijst.
    if (nav.classList.contains('stuck')) window.scrollTo({ top: window.scrollY + sentinelTop() - stickTop(), behavior: 'smooth' });
  };
  const groups = GROUPS().map((g) => {
    const single = g.lists.length === 1;
    return `<button class="group${g.id === current.id ? ' active' : ''}${single ? ' tab' : ''}" data-group="${g.id}" data-lists="${g.lists.join(' ')}"${single ? ` data-code="${g.lists[0]}"` : ''}
      role="tab" aria-selected="${g.id === current.id}"><span class="gi">${g.icon}</span><span class="gl">${g.label}</span></button>`;
  }).join('');
  const subs = current.lists.length > 1
    ? `<div class="subtabs">${tabs().filter((t) => t.group === current.id).map((t) => `<button class="tab${t.code === state.country ? ' active' : ''}" data-code="${t.code}" role="tab" aria-selected="${t.code === state.country}">${t.label}</button>`).join('')}</div>`
    : '';
  const n = GROUPS().length;
  nav.innerHTML = `<div class="groups${n > 8 ? ' many' : ''}" style="--n:${n}">${groups}</div>${subs}`;
  holdTabs(nav);
  centerActiveGroup(nav);
  nav.querySelectorAll('.group').forEach((b) => (b.onclick = () => {
    const g = GROUPS().find((x) => x.id === b.dataset.group);
    if (g.id === current.id && g.lists.length > 1) return;
    const last = store.get('group.' + g.id, g.lists[0]);
    pick(g.lists.includes(last) ? last : g.lists[0]);
  }));
  nav.querySelectorAll('.subtabs .tab').forEach((b) => (b.onclick = () => pick(b.dataset.code)));
  centerActiveSub();
}

// ---------- Categorieën blijven zichtbaar tijdens het scrollen ----------
// De balk plakt onder de speler. Eenmaal vast wordt hij compact: alleen iconen,
// en de subcategorieën in één rij met de gekozen in het midden.
let stickTopPx = 0;
const stickTop = () => stickTopPx;
const sentinelTop = () => $('tabs-sentinel')?.getBoundingClientRect().top ?? 0;
// Smalle telefoons met negen groepen (zoals in de kerstperiode): de rij scrolt, de gekozen in beeld.
function centerActiveGroup(nav) {
  const row = nav.querySelector('.groups.many');
  const a = row?.querySelector('.group.active');
  if (a && row.scrollWidth > row.clientWidth) row.scrollLeft = Math.max(0, a.offsetLeft - row.offsetLeft - (row.clientWidth - a.offsetWidth) / 2);
}
function centerActiveSub() {
  const nav = $('country-tabs');
  const row = nav.querySelector('.subtabs');
  const a = row?.querySelector('.tab.active');
  if (!a) return;
  row.scrollLeft = a.offsetLeft - row.offsetLeft - (row.clientWidth - a.offsetWidth) / 2;
}
// De compacte balk is lager dan de gewone. Dat verschil blijft als marge staan, zodat de pagina even
// lang blijft. Anders wordt een korte lijst (Beleef) te kort, veert hij terug en klapt de balk op en neer.
function holdTabs(nav) {
  const stuck = nav.classList.contains('stuck');
  if (!stuck) { nav.style.marginBottom = ''; return; }
  nav.classList.remove('stuck');
  const full = nav.offsetHeight;
  nav.style.marginBottom = full + 'px'; // eerst ruim: ook tijdens het meten mag de pagina niet te kort worden
  nav.classList.add('stuck');
  nav.style.marginBottom = Math.max(0, full - nav.offsetHeight) + 'px';
}
function setupStickyTabs() {
  const nav = $('country-tabs');
  const sentinel = document.createElement('div');
  sentinel.id = 'tabs-sentinel';
  nav.before(sentinel);
  const measure = () => {
    if (nav.classList.contains('stuck')) { holdTabs(nav); centerActiveSub(); } // andere breedte, andere hoogte
    const wide = matchMedia('(min-width: 900px)').matches;
    const pw = $('player-wrap');
    const low = matchMedia('(orientation: landscape) and (max-height: 520px)').matches;
    stickTopPx = wide || low ? document.querySelector('.topbar').offsetHeight : (parseFloat(getComputedStyle(pw).top) || 0) + pw.offsetHeight;
    document.documentElement.style.setProperty('--tabs-top', stickTopPx + 'px');
    document.documentElement.style.setProperty('--tabs-h', (nav.classList.contains('stuck') ? nav.offsetHeight : 84) + 'px');
    check();
  };
  let ticking = false;
  const check = () => {
    ticking = false;
    const stuck = !nav.hidden && sentinelTop() < stickTop() - 1;
    if (stuck !== nav.classList.contains('stuck')) { if (stuck) nav.style.marginBottom = nav.offsetHeight + 'px'; nav.classList.toggle('stuck', stuck); holdTabs(nav); centerActiveSub(); }
    if (stuck) document.documentElement.style.setProperty('--tabs-h', nav.offsetHeight + 'px');
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(check); } }, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe($('player-wrap'));
  measure();
}

// Naam van een lijst zonder icoon, bijvoorbeeld voor Favorieten.
// De eerste lijst van een groep heet in de balk Alles of Mix; los genoemd zegt de groep meer.
const listName = (code) => {
  const t = tabs().find((x) => x.code === code);
  const name = (t?.label || code).replace(/^\S+\s/, '');
  return /^(Alles|All|Mix)$/.test(name) ? GROUPS().find((g) => g.id === t.group)?.label || name : name;
};

// Herkomst van een zender uit de iptv-org-ID: "DW.de@English" -> 🇩🇪 Engels.
const LANGS = {
  English: ['Engels', 'English'], Arabic: ['Arabisch', 'Arabic'], French: ['Frans', 'French'],
  Spanish: ['Spaans', 'Spanish'], Espanol: ['Spaans', 'Spanish'], Russian: ['Russisch', 'Russian'],
  German: ['Duits', 'German'], Hindi: ['Hindi', 'Hindi'], Portuguese: ['Portugees', 'Portuguese'],
};
function origin(c) {
  const m = /\.([a-z]{2})(?:@(\w+))?$/.exec(c.id || '');
  if (!m) return '';
  const cc = (m[1] === 'uk' ? 'gb' : m[1]).toUpperCase();
  const flag = String.fromCodePoint(...[...cc].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));
  const lang = LANGS[m[2]];
  return lang ? `${flag} ${L(lang[0], lang[1])}` : flag;
}

function initials(name) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
}

// Zoeken gaat door alle zenders (in het kinderprofiel: alle kinderzenders). De lijst die open staat
// gaat voor, en dezelfde zender uit meer lijsten staat er één keer, het liefst een die hier speelt.
function searchAll(q) {
  const here = currentList();
  if (/^\d+$/.test(q)) {
    const n = here.filter((c) => String(c.number) === q);
    if (n.length) return n;
  }
  const flat = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const want = flat(q);
  const score = (c) => {
    const names = [c.name, ...(c.aliases || [])].map(flat);
    if (names.includes(want)) return 4;
    if (names[0].startsWith(want)) return 3;
    if (names.some((a) => a.split(/[^a-z0-9]+/).some((w) => w.startsWith(want)))) return 2;
    return names.some((a) => a.includes(want)) ? 1 : 0;
  };
  const how = (c) => (plays(c, true) && !needsVpn(c) && !storing.isDown(c) ? 2 : plays(c) ? 1 : 0);
  const best = new Map();
  const lists = GROUPS().flatMap((g) => g.lists);
  for (const c of [...here, ...lists.flatMap((l) => state.lineups[l] || [])]) {
    const s = kidsAllowed(c) ? score(c) : 0;
    if (!s) continue;
    const k = flat(c.name);
    const o = best.get(k);
    if (!o || how(c) > how(o.c)) best.set(k, { c, s, at: o?.at ?? best.size });
  }
  return [...best.values()].sort((a, b) => b.s - a.s || a.at - b.at).slice(0, 80).map((x) => x.c);
}

let lastListKey = '';
function renderList() {
  const ul = $('channel-list');
  // Andere lijst: de rijen komen rustig binnen (niet bij elke update van dezelfde lijst).
  const listKey = state.view + ':' + state.country;
  if (listKey !== lastListKey) { lastListKey = listKey; ul.classList.remove('fresh'); void ul.offsetWidth; ul.classList.add('fresh'); }
  ul.hidden = state.view === 'settings';
  $('search').parentElement.hidden = state.view === 'settings';
  $('settings').hidden = state.view !== 'settings';
  if (state.view === 'settings') return renderSettings();

  const q = state.query.trim().toLowerCase();
  let list = q ? searchAll(q) : currentList();
  // Zenders met een gemelde storing zakken naar het eind (niet in de gids: daar telt de volgorde van de omroep).
  if (state.view !== 'guide') list = [...list.filter((c) => !storing.isDown(c)), ...list.filter((c) => storing.isDown(c))];
  ul.innerHTML = '';
  // Gids: ook als teletekst, zoals vroeger.
  if (state.view === 'guide' && !q && !kidsOn()) {
    const li = document.createElement('li');
    li.className = 'mood-pick ttx-pick';
    li.innerHTML = `<button class="pill">📟 ${L('Bekijk als teletekst', 'View as teletext')}</button>`;
    li.querySelector('button').onclick = () => teletekst(101);
    ul.appendChild(li);
  }
  if (state.view === 'mood' && list.length) {
    const li = document.createElement('li');
    li.className = 'mood-pick';
    li.innerHTML = `<button class="pill">🎲 ${L('Kies er een voor mij', 'Pick one for me')}</button>`;
    li.querySelector('button').onclick = () => moodGo();
    ul.appendChild(li);
  }
  // Kerst: wijs ook de zenders aan waar nu elders een kerstfilm of kerstshow op is.
  let xmasMore = null;
  if (state.view === 'tv' && state.country === 'xmas' && !q) {
    const mood = MOODS(L).find((m) => m.id === 'xmas');
    const own = new Set(list.map((c) => c.key));
    const more = mood ? moodList(mood, { lineups: state.lineups, epg: state.epg, nowNext, hhmm, isDown: storing.isDown, needsVpn, L })
      .filter((x) => x.score >= 3 && !own.has(x.c.key)).length : 0;
    if (more) {
      const li = document.createElement('li');
      li.className = 'mood-pick xmas-more';
      li.innerHTML = `<button class="pill">🎄 ${L(`Nu op ${more} andere zenders iets in kerstsfeer`, `Something festive on ${more} other channels now`)}</button>`;
      li.querySelector('button').onclick = () => { state.view = 'mood'; state.mood = 'xmas'; store.set('mood', 'xmas'); render(); window.scrollTo({ top: 0 }); };
      xmasMore = li;
    }
  }
  // Beleef: geen zenders, maar vijf dingen om te doen.
  if (state.country === 'fun' && !q && (state.view === 'tv' || state.view === 'guide')) { ul.appendChild(bingo.on ? bingoCard() : funCards()); return; }
  // Favorieten: verder met de video's waar je middenin zat.
  if (state.view === 'fav' && !q && !kidsOn()) {
    for (const x of verder.list().filter((h) => chByFav(h.k)).slice(0, 3)) ul.appendChild(verderRow(x));
  }
  const progs = q ? searchProgrammes(q, state.lineups, state.epg, { allowed: kidsAllowed, how: playRank }) : { now: [], later: [] };
  if (!list.length && (progs.now.length || progs.later.length)) { progRows(ul, progs); return; }
  if (!list.length && ul.querySelector('.verder')) return;
  if (!list.length) {
    ul.innerHTML = `<li class="empty">${state.view === 'fav'
      ? L('Nog geen favorieten. Tik op het hartje bij een zender.', 'No favourites yet. Tap the heart next to a channel.')
      : L('Geen zenders gevonden.', 'No channels found.')}</li>`;
    return;
  }
  for (const c of list) {
    const li = document.createElement('li');
    li.className = 'channel' + (state.current && favKey(state.current) === favKey(c) ? ' playing' : '') + (storing.isDown(c) ? ' down' : '');
    const logo = logoOf(c)
      ? `<div class="ch-logo${LOGOS[c.key] ? ' tv' : ''}"><img loading="lazy" alt="" src="${encodeURI(logoOf(c))}" referrerpolicy="no-referrer"></div>`
      : `<div class="ch-logo fallback">${initials(c.name)}</div>`;
    const sub = [
      state.view === 'mood' && moodWhy.get(c) ? `<span class="ok">${moodWhy.get(c)}</span>` : '',
      q || state.view === 'fav' || state.view === 'mood' ? listName(c.country) : '',
      storing.isDown(c) ? `<span class="warn">⚠️ ${L('storing gemeld', 'outage reported')}</span>` : '',
      ['news', 'movies', 'free', 'fav'].includes(state.view === 'fav' ? 'fav' : c.country) ? origin(c) : '',
      c.part247 ? '' : `<span class="warn">${L('niet 24/7', 'not 24/7')}</span>`,
      c.geo ? (vpnWhere() === c.geo ? `<span class="ok">${L('speelt via je VPN', 'plays via your VPN')}</span>`
        : `<span class="warn">🛡️ ${L('alleen in', 'only in')} ${inCountry(c.geo)}</span>`) : '',
      c.radio && state.view === 'fav' ? L('Radio', 'Radio') : '',
      c.external ? (c.external.length ? c.external.filter((a) => !c.yt || ['YouTube', 'NPO Start'].includes(a.label)).map((a) => a.sub).join(' · ') : `<span class="warn">${L('geen gratis stream', 'no free stream')}</span>`) : '',
      c.via === 'own' ? L('Speelt hier via je eigen playlist', 'Plays here via your own playlist') : '',
      c.via === 'free' && !c.geo ? L('Speelt hier via de gratis stream', 'Plays here via the free stream') : '',
    ].filter(Boolean).join(' · ');
    li._ch = c;
    // In de gids: direct naar de stream (of naar de officiële pagina van een beveiligde zender).
    let go = '';
    if (state.view === 'guide' && (!c.external || c.yt)) {
      go = `<button class="icon-btn ch-play" aria-label="${L('Kijk nu', 'Watch now')}" title="${L('Kijk nu', 'Watch now')}"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z"/></svg></button>`;
    } else if (state.view === 'guide' && c.external?.length) {
      go = `<a class="icon-btn ch-play ext" target="_blank" rel="noopener" href="${encodeURI(c.external[0].url)}" aria-label="${c.external[0].button}" title="${c.external[0].button}"><svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg></a>`;
    }
    li.innerHTML = `<span class="ch-num">${c.number}</span>${logo}
      <div class="ch-meta"><div class="ch-name"><span class="n"></span><span class="np"></span></div>
        <div class="ch-now" hidden><span class="t"></span><span class="bar"><i></i></span></div>
        ${sub ? `<div class="ch-sub">${sub}</div>` : ''}</div>
      ${go}<button class="icon-btn ch-fav${state.favorites.has(favKey(c)) ? ' on' : ''}" aria-label="${L('Favoriet', 'Favourite')}">
        <svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg></button>`;
    li.querySelector('.ch-name .n').textContent = c.name;
    fillNow(li, c);
    const img = li.querySelector('img');
    if (img) img.onerror = () => { img.parentElement.className = 'ch-logo fallback'; img.parentElement.textContent = initials(c.name); };
    li.onclick = (e) => {
      if (e.target.closest('.ch-fav')) { toggleFav(c); return; }
      if (e.target.closest('a.ch-play')) return; // link opent zelf
      if (e.target.closest('.ch-play')) { watchNow(c); return; }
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
  if (xmasMore) ul.appendChild(xmasMore);
  if (q) progRows(ul, progs);
}

// Hoe goed speelt een zender hier: 2 = direct, 1 = met een omweg, 0 = nu niet.
const playRank = (c) => (plays(c, true) && !needsVpn(c) && !storing.isDown(c) ? 2 : plays(c) ? 1 : 0);
const chByFav = (k) => { const i = k.indexOf(':'); return (state.lineups[k.slice(0, i)] || []).find((c) => c.key === k.slice(i + 1)); };

// Zoekresultaten uit de gids: wat er nu is en wat er straks komt.
function progRows(ul, { now, later }) {
  const head = (t) => { const li = document.createElement('li'); li.className = 'list-head'; li.textContent = t; ul.appendChild(li); };
  const row = (x, live) => {
    const li = document.createElement('li');
    li.className = 'channel prog';
    li.innerHTML = `<span class="prog-when">${live ? L('nu', 'now') : hhmm(x.start)}</span><div class="ch-meta"><div class="ch-name"><span class="n"></span></div><div class="ch-sub"></div></div>`;
    li.querySelector('.n').textContent = x.title;
    const day = !live && dayLabel(x.start) !== L('Vandaag', 'Today') ? `${dayLabel(x.start)} · ` : '';
    li.querySelector('.ch-sub').textContent = `${day}${x.c.name} · ${live ? L(`tot ${hhmm(x.stop)}`, `until ${hhmm(x.stop)}`) : listName(x.c.country)}${needsVpn(x.c) ? ` · 🛡️ ${L('alleen in', 'only in')} ${inCountry(x.c.geo)}` : ''}`;
    li.onclick = () => { tune(x.c); if (!live) toast(L(`${x.title} begint om ${hhmm(x.start)} op ${x.c.name}.`, `${x.title} starts at ${hhmm(x.start)} on ${x.c.name}.`)); };
    ul.appendChild(li);
  };
  if (now.length) { head(L('Nu op tv', 'On now')); now.forEach((x) => row(x, true)); }
  if (later.length) { head(L('Straks op tv', 'Coming up')); later.forEach((x) => row(x, false)); }
}
function verderRow(x) {
  const c = chByFav(x.k);
  const li = document.createElement('li');
  li.className = 'channel verder';
  li.innerHTML = `<span class="prog-when" aria-hidden="true">▶</span><div class="ch-meta"><div class="ch-name"><span class="n"></span></div><div class="ch-sub"></div><span class="verder-bar"><i style="width:${Math.round((x.p / x.d) * 100)}%"></i></span></div>
    <button class="icon-btn small verder-x" aria-label="${L('Niet verder kijken', 'Remove')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  li.querySelector('.n').textContent = x.t || c.name;
  li.querySelector('.ch-sub').textContent = `${L('Verder kijken', 'Continue watching')} · ${c.name} · ${L(`nog ${Math.max(1, Math.round((x.d - x.p) / 60))} min`, `${Math.max(1, Math.round((x.d - x.p) / 60))} min left`)}`;
  li.onclick = (e) => {
    if (e.target.closest('.verder-x')) { verder.forget(x.v); renderList(); return; }
    verder.choose(x.v);
    tune(c);
  };
  return li;
}

// ---------- Beleef: Wereldreis, Tijdmachine, Zenderquiz, Reisradar en Zapbingo ----------
let reis = null;
let seizoen = null;
const canPlay = (c) => plays(c, true) && !c.radio && !needsVpn(c) && !storing.isDown(c) && kidsAllowed(c);
function funCards() {
  const li = document.createElement('li');
  li.className = 'beleef';
  const best = store.get('quizBest', 0);
  li.innerHTML = [
    ['reis', '🧳', L('Wereldreis', 'World trip'), reis?.line || ''],
    ['tijd', '⏳', L('Tijdmachine', 'Time machine'), L('Kies een jaar en kijk wat er toen was', 'Pick a year and see what was on')],
    ['quiz', '❓', L('Zenderquiz', 'Channel quiz'), best ? L(`Welke zender is dit? Record: ${best}`, `Which channel is it? Best: ${best}`) : L('Welke zender is dit? Met 1 tot 4 spelers', 'Which channel is it? For 1 to 4 players')],
    ['radar', '🗺️', L('Reisradar', 'Travel radar'), L(`${camsData.length} livecamera's op de wereldkaart`, `${camsData.length} live cams on the world map`)],
    ['bingo', '🎯', 'Zapbingo', bingo.line],
  ].map(([id, ico, t, sub]) => `<button data-fun="${id}"><span class="bi" aria-hidden="true">${ico}</span><b>${t}</b><small>${sub}</small></button>`).join('');
  li.onclick = (e) => { const b = e.target.closest('[data-fun]'); if (b) openFun(b.dataset.fun); };
  return li;
}
// De bingokaart staat in de lijst; "Andere zender" kiest zoals Tony zapt, zonder de kaart te verlaten.
function bingoCard() {
  return bingo.card({
    close: renderList,
    zap: () => {
      const mood = autoz.mood;
      autoz.mood = false;
      let pick = autoZapPick();
      if (!pick && autoz.recent.length) { autoz.recent = []; pick = autoZapPick(); }
      autoz.mood = mood;
      if (!pick) { toast(L('Even geduld, de zenderlijst wordt nog geladen.', 'One moment, the channel list is still loading.')); return; }
      autoz.recent.push(favKey(pick.c));
      if (autoz.recent.length > 40) autoz.recent.shift();
      zapFx(pick.c);
      retro?.click();
      tune(pick.c);
      document.querySelector('.bingo [data-zap]')?.focus({ preventScroll: true });
    },
  });
}
// Uit een venster naar een zender.
function funTune(c) {
  if (afstand?.remote) { tune(c); return; }
  zapFx(c);
  retro?.click();
  tune(c);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
async function openFun(id, year) {
  if (kidsOn()) return;
  leaveFull();
  try {
    if (id === 'bingo') {
      if (afstand?.remote) { toast(L('De bingokaart open je op het scherm zelf.', 'Open the bingo card on the screen itself.')); return; }
      bingo.start();
      state.view = 'tv'; state.country = 'fun'; state.query = ''; $('search').value = '';
      render();
    } else if (id === 'reis') reis?.open();
    else if (id === 'tijd') {
      (await import('./tijdmachine.js')).openTijdmachine({ lineups: state.lineups, ok: canPlay, year, play: funTune });
    } else if (id === 'radar') {
      const cams = state.lineups.cams.filter((c) => c.cam && !storing.isDown(c)).map((c) => ({ c, ...c.cam, name: L(c.cam.nl, c.cam.en) }));
      (await import('./reisradar.js')).openRadar({ cams, play: funTune });
    } else if (id === 'quiz') {
      if (afstand?.remote) { toast(L('De quiz speel je op het scherm zelf.', 'Play the quiz on the screen itself.')); return; }
      const names = new Set();
      const lists = ['free', 'bbc', 'nature', 'history', 'space', 'crime', 'cars', 'food', 'travel', 'home', 'reality', 'comedy', 'oneshow', 'sport', 'news', 'nl', 'movies', 'mu_pop', 'mu_retro'];
      const pool = lists.flatMap((l) => (state.lineups[l] || []).filter((c) => !c.yt && !c.geo && canPlay(c) && !names.has(c.name) && names.add(c.name)).map((c) => ({ c, group: l })));
      if (pool.length < 12) { toast(L('Even geduld, de zenderlijst wordt nog geladen.', 'One moment, the channel list is still loading.')); return; }
      if (autoz.on) autoZap(false);
      multiview?.destroy(); multiview = null;
      const was = !!state.current && !V().paused;
      V().pause();
      (await import('./quiz.js')).openQuiz({ pool, store, onClose: (c) => { renderList(); if (c) funTune(c); else if (was) V().play()?.catch?.(() => {}); } });
    }
  } catch { toast(L('Dit laadt nu niet. Controleer je verbinding.', 'This does not load right now. Check your connection.')); }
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
    ? (nn.next ? `${L('daarna', 'next')} ${hhmm(nn.next.start)} ${nn.next.title}` : `${L('tot', 'until')} ${hhmm(nn.now.stop)}`)
    : `${hhmm(nn.next.start)} ${nn.next.title}`;
  const t = el.querySelector('.t');
  if (t.textContent !== text) t.textContent = text;
  el.querySelector('i').style.width = (nn.progress * 100).toFixed(1) + '%';
}

const fmtLeft = (sec) => (sec >= 3600
  ? L(`nog ${Math.floor(sec / 3600)} u ${Math.round((sec % 3600) / 60)} min`, `${Math.floor(sec / 3600)} h ${Math.round((sec % 3600) / 60)} min left`)
  : sec >= 60 ? L(`nog ${Math.round(sec / 60)} min`, `${Math.round(sec / 60)} min left`) : L('eindigt zo', 'ending now'));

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
  // Afleveringen op YouTube lopen niet gelijk met de gids: toon dan de titel van de video.
  const osdName = yt ? `${c.name} · ${yt.title}` : nn?.now ? `${c.name} · ${nn.now.title}` : c.name;
  if ($('osd-name').textContent !== osdName) $('osd-name').textContent = osdName;
  const prog = $('osd-prog');
  prog.hidden = !nn?.now || !!yt;
  if (nn?.now) {
    prog.querySelector('.t').textContent = nn.next ? `${L('Daarna', 'Next')}: ${hhmm(nn.next.start)} ${nn.next.title}` : '';
    prog.querySelector('.m').textContent = `${hhmm(nn.now.start)} - ${hhmm(nn.now.stop)} · ${fmtLeft(nn.remaining)}`;
    prog.querySelector('i').style.width = (nn.progress * 100).toFixed(1) + '%';
  }

  // Kaart van een beveiligde zender
  const ext = document.querySelector('.ext-now');
  const h3 = document.querySelector('.ext-card h3');
  if (h3?.dataset.name === c.name) h3.textContent = nn?.now ? `${c.name} · ${nn.now.title}` : c.name;
  if (ext) ext.textContent = nn?.now ? `${hhmm(nn.now.start)} - ${hhmm(nn.now.stop)}, ${fmtLeft(nn.remaining)}${nn.next ? ` · ${L('daarna', 'next')} ${nn.next.title}` : ''}` : '';

  // Programmawissel: vergrendelscherm bijwerken (in de app zie je de titel al wisselen)
  const key = `${favKey(c)}|${nn?.now?.start ?? ''}`;
  if (key !== lastProgKey) {
    lastProgKey = key;
    if ('mediaSession' in navigator && !yt) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: nn?.now?.title || c.name, artist: nn?.now ? c.name : 'Tony TV · live',
        artwork: logoOf(c) ? [{ src: new URL(logoOf(c), location.href).href }] : [],
      });
    }
  }
}

let epgLoadedAt = 0;
async function reloadEpg(force = false) {
  const lists = ['top', ...COUNTRIES.map((c) => c.code)];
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
  }
  if (!c.external || c.yt) {
    const watch = document.createElement('button');
    watch.className = 'pill primary';
    watch.textContent = L(`Kijk ${c.name}`, `Watch ${c.name}`);
    watch.onclick = () => watchNow(c);
    li.appendChild(watch);
  }
  if (!list.length) {
    const p = document.createElement('p');
    p.className = 'empty';
    p.textContent = L('Geen programmagegevens voor deze zender.', 'No programme data for this channel.');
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
    // Programma dat nu loopt: vanaf het begin kijken.
    if (!c.external && prog.stop > t) {
      const b = document.createElement('button');
      b.className = 'pill restart-pill';
      b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5v14M19 6l-9 6 9 6z"/></svg><span></span>';
      b.querySelector('span').textContent = L('Vanaf begin', 'Start over');
      b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); watchNow(c, prog.start); };
      row.querySelector('summary').appendChild(b);
    }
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
  document.querySelectorAll('#opt-retro [data-retro]').forEach((b) => {
    const on = b.dataset.retro === (retro?.mode || 'off');
    b.classList.toggle('primary', on);
    b.setAttribute('aria-pressed', String(on));
  });
  const learned = Object.entries(smaak.data.l);
  const names = (n) => learned.filter(([, v]) => Math.sign(v) === n).map(([l]) => listName(l)).join(', ');
  const gone = Object.values(smaak.data.c).filter((v) => v < 0).length;
  $('smaak-uitleg').textContent = !smaak.knows ? L('Nog niets. Geef een duim tijdens Tony zapt voor je.', 'Nothing yet. Give a thumb while Tony zaps for you.')
    : [names(1) && `${L('Vaker', 'More')}: ${names(1)}.`, names(-1) && `${L('Minder', 'Less')}: ${names(-1)}.`, gone && L(`Niet meer: ${gone} ${gone === 1 ? 'zender' : 'zenders'}.`, `Never: ${gone} ${gone === 1 ? 'channel' : 'channels'}.`)].filter(Boolean).join(' ');
  $('btn-smaak').disabled = !smaak.knows;
  $('opt-rust').checked = rust();
  $('opt-zapsound').checked = store.get('zapSound', false);
  $('opt-m3u').value = store.get('m3u', '');
  $('opt-ccserver').value = ccServer();
  $('opt-tvvpn').checked = tvHasVpn();
  document.querySelectorAll('#opt-lang [data-lang]').forEach((b) => {
    b.classList.toggle('primary', b.dataset.lang === getLang());
    b.setAttribute('aria-pressed', String(b.dataset.lang === getLang()));
  });
}

function render() {
  if (kidsOn() && !['tv', 'guide', 'fav'].includes(state.view)) state.view = 'tv';
  const setBtn = document.querySelector('.nav-btn[data-view="settings"] span');
  if (setBtn) setBtn.textContent = kidsOn() ? L('Ouders', 'Parents') : L('Instellingen', 'Settings');
  document.querySelectorAll('.nav-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === state.view);
    if (b.dataset.view === state.view) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  renderTabs();
  renderList();
  savePlace();
}

// ---------- Verder waar je was in de app ----------
// De tab, de categorie en de plek in de lijst. Niet in het kinderprofiel, en niet als je via een
// link binnenkomt. Heb je zelf al iets aangeraakt, dan verspringt er niets meer.
const plek = { was: null, touched: false, ready: false, timer: 0 };
const listTop = () => { const nav = $('country-tabs'); return stickTop() + (nav.classList.contains('stuck') ? nav.offsetHeight : 0); };
const placeRows = () => [...document.querySelectorAll('#channel-list > li')].filter((li) => li._ch);
function savePlaceNow() {
  clearTimeout(plek.timer);
  if (!plek.ready || kidsOn() || state.view === 'settings') return;
  const at = { view: state.view, country: state.country };
  if (scrollY > 40 && !state.query.trim()) {
    const top = listTop();
    const li = placeRows().find((x) => x.getBoundingClientRect().top >= top - 8);
    if (li) Object.assign(at, { k: favKey(li._ch), dy: Math.round(li.getBoundingClientRect().top - top) });
  }
  store.set('plek', at);
}
function savePlace() { if (plek.ready) { clearTimeout(plek.timer); plek.timer = setTimeout(savePlaceNow, 500); } }
function loadPlace() {
  if (/[?&](samen|remote|install)\b/.test(location.search) || kidsOn()) { plek.ready = true; return; }
  plek.was = store.get('plek', null);
  history.scrollRestoration = 'manual';
  const on = (e) => { if (!e.target.closest?.('#splash')) { plek.touched = true; plek.ready = true; } };
  for (const ev of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(ev, on, { capture: true, passive: true });
}
function terugNaarPlek() {
  const w = plek.was;
  if (!w || plek.touched || kidsOn()) return;
  if (['tv', 'guide', 'mood', 'fav'].includes(w.view)) state.view = w.view;
  if (tabs().some((t) => t.code === w.country)) state.country = w.country;
}
function scrollNaarPlek(again = true) {
  const w = plek.was;
  if (!w?.k || plek.touched || state.view !== w.view || state.country !== w.country) return;
  if (matchMedia('(orientation: landscape) and (max-height: 520px)').matches) return; // daar staat het beeld bovenaan
  const li = placeRows().find((x) => favKey(x._ch) === w.k);
  if (!li) return;
  window.scrollTo({ top: scrollY + li.getBoundingClientRect().top - listTop() - (w.dy || 0), behavior: 'instant' });
  // De balk met categorieën wordt compact zodra hij vaststaat: daarna nog één keer precies.
  if (again) requestAnimationFrame(() => requestAnimationFrame(() => scrollNaarPlek(false)));
}

// ---------- Casten naar tv (Google Cast, de Android-versie van AirPlay) ----------

const CAST_TIPS = () => L(`
  <li><strong>Zelfde wifi</strong><span>Je telefoon en je Chromecast of tv moeten op hetzelfde wifi-netwerk zitten.</span></li>
  <li><strong>Tv zonder Chromecast?</strong><span>Samsung: veeg omlaag en tik op <b>Smart View</b>. Andere Android-telefoons: snelle instellingen, <b>Scherm casten</b>. Je hele scherm gaat dan naar de tv.</span></li>`, `
  <li><strong>Same Wi-Fi</strong><span>Your phone and your Chromecast or TV must be on the same Wi-Fi network.</span></li>
  <li><strong>TV without Chromecast?</strong><span>Samsung: swipe down and tap <b>Smart View</b>. Other Android phones: quick settings, <b>Screen cast</b>. Your whole screen then goes to the TV.</span></li>`);

// Android zonder (kiesbare) Chromecast. De meeste smart-tv's (Samsung, LG) hebben wel AirPlay
// maar geen Chromecast, en AirPlay bestaat niet op Android. Wat wel werkt: scherm
// spiegelen (Smart View op Samsung) of de stream openen in een cast-app.
const SAMSUNG_PHONE = /SamsungBrowser|SM-[A-Z]\d/i.test(navigator.userAgent);
function tvWays() {
  const c = state.current;
  const url = c && !c.external && player.mode !== 'idle' ? player.url : '';
  const app = url ? (() => {
    const u = new URL(url);
    const store = encodeURIComponent('https://play.google.com/store/apps/details?id=com.instantbits.cast.webvideo');
    return `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};type=video/*;S.title=${encodeURIComponent(c.name)};S.browser_fallback_url=${store};end`;
  })() : '';
  const mirror = SAMSUNG_PHONE
    ? L('Veeg met twee vingers vanaf de bovenkant omlaag, tik op <b>Smart View</b> en kies je tv.', 'Swipe down from the top with two fingers, tap <b>Smart View</b> and choose your TV.')
    : L('Veeg vanaf de bovenkant omlaag, tik op <b>Scherm casten</b> (of Smart View) en kies je tv.', 'Swipe down from the top, tap <b>Screen cast</b> (or Smart View) and choose your TV.');
  // Samsung Internet en andere browsers kunnen niet naar Chromecast/Google TV; Chrome wel.
  if (isAndroidOther()) {
    return `<p class="install-lead">${L('Heeft je tv Chromecast of Google TV (zoals Sony, Philips, TCL)? Open Tony TV dan in Chrome. Deze browser kan daar niet naartoe casten, Chrome wel.', 'Does your TV have Chromecast or Google TV (such as Sony, Philips, TCL)? Then open Tony TV in Chrome. This browser cannot cast to it, Chrome can.')}</p>
      <a class="pill primary sheet-btn" href="${chromeIntent()}">${L('Open in Chrome', 'Open in Chrome')}</a>
      <p class="install-note">${L('Andere tv, zoals Samsung of LG?', 'Another TV, such as Samsung or LG?')}</p>
      <ol class="install-steps tv-steps">
        <li><span><strong>${SAMSUNG_PHONE ? 'Smart View' : L('Scherm spiegelen', 'Mirror your screen')}</strong><br>${mirror} ${L('Zet de zender daarna op volledig scherm.', 'Then put the channel in full screen.')}</span></li>
      </ol>
      ${state.current && !state.current.external ? `<button class="pill sheet-btn" data-full>${L('Volledig scherm', 'Full screen')}</button>` : ''}
      ${app ? `<a class="pill sheet-btn" data-app href="${app}">${L('Open in cast-app', 'Open in cast app')}</a>` : ''}`;
  }
  return `<p class="install-lead">${L('Je tv heeft geen Chromecast, dus Android kan hem niet direct kiezen. AirPlay werkt alleen vanaf een iPhone. Zo lukt het wel:', 'Your TV has no Chromecast, so Android cannot pick it directly. AirPlay only works from an iPhone. This is how it works:')}</p>
    <ol class="install-steps tv-steps">
      <li><span><strong>${SAMSUNG_PHONE ? 'Smart View' : L('Scherm spiegelen', 'Mirror your screen')}</strong> ${L('(werkt met elke smart-tv)', '(works with any smart TV)')}<br>${mirror} ${L('Zet de zender daarna op volledig scherm.', 'Then put the channel in full screen.')}</span></li>
    </ol>
    ${state.current && !state.current.external ? `<button class="pill primary sheet-btn" data-full>${L('Volledig scherm', 'Full screen')}</button>` : ''}
    ${app ? `<p class="install-note">${L('Liever alleen de zender naar de tv, zonder je scherm? Dat kan met een gratis cast-app zoals Web Video Caster.', 'Rather send only the channel, not your screen? Use a free cast app such as Web Video Caster.')}</p>
      <a class="pill sheet-btn" data-app href="${app}">${L('Open in cast-app', 'Open in cast app')}</a>` : ''}`;
}

const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
function sheetHead(title, sub) {
  $('cast-title').textContent = title;
  $('cast-title').nextElementSibling.textContent = sub;
}

// Tv-modus met VPN: een tv (AirPlay, Chromecast) haalt een zender zelf op en kijkt dus niet
// via de VPN van je telefoon. Spiegelen laat de telefoon de zender via de VPN spelen.
function vpnTvSheet(kind) {
  leaveFull();
  const c = state.current;
  const ios = kind === 'ios';
  const via = `${flagOf(vpnWhere())} ${inCountry(vpnWhere())}`;
  const needs = !!(c?.geo && c.geo !== homeCountry());
  const land = inCountry(c?.geo && c.geo !== homeCountry() ? c.geo : vpnWhere());
  const mirror = ios
    ? L('Veeg rechtsboven omlaag voor het Bedieningspaneel, tik op <b>Scherm synchroniseren</b> en kies je tv.', 'Swipe down from the top right for Control Center, tap <b>Screen Mirroring</b> and choose your TV.')
    : SAMSUNG_PHONE
      ? L('Veeg met twee vingers vanaf de bovenkant omlaag, tik op <b>Smart View</b> en kies je tv.', 'Swipe down from the top with two fingers, tap <b>Smart View</b> and choose your TV.')
      : L('Veeg vanaf de bovenkant omlaag, tik op <b>Scherm casten</b> en kies je tv.', 'Swipe down from the top, tap <b>Screen cast</b> and choose your TV.');
  sheetHead(L('Op tv kijken met VPN', 'Watch on TV with VPN'), L(`Je VPN staat aan: ${via}`, `Your VPN is on: ${via}`));
  const body = $('cast-body');
  body.innerHTML = `<p class="install-lead">${ios
    ? L('Met AirPlay haalt je tv de zender zelf op, buiten de VPN van je telefoon om. Geef je tv daarom zelf een VPN; dan werkt AirPlay gewoon, in volle kwaliteit.', 'With AirPlay your TV fetches the channel itself, outside your phone\'s VPN. So give your TV its own VPN; then AirPlay just works, in full quality.')
    : L('Bij casten haalt je tv de zender zelf op, buiten de VPN van je telefoon om. Geef je tv daarom zelf een VPN; dan werkt casten gewoon, in volle kwaliteit.', 'When casting, your TV fetches the channel itself, outside your phone\'s VPN. So give your TV its own VPN; then casting just works, in full quality.')}</p>
    <h3 class="tv-h">${L('1. VPN op je tv (beste beeld)', '1. VPN on your TV (best picture)')}</h3>
    <ol class="install-steps tv-steps">
      <li><span>${L('Op de tv: open <b>Google Play</b>, zoek <b>Windscribe</b> en installeer de app (gratis).', 'On the TV: open <b>Google Play</b>, search for <b>Windscribe</b> and install the app (free).')}</span></li>
      <li><span>${L('Open Windscribe op de tv en log in met je gratis account; de tv toont een code die je met je telefoon invult.', 'Open Windscribe on the TV and log in with your free account; the TV shows a code you enter with your phone.')}</span></li>
      <li><span>${L(`Kies <b>${land}</b> en verbind. Zet bij Preferences <b>Allow LAN traffic</b> aan, zodat je telefoon de tv blijft vinden.`, `Choose <b>${land}</b> and connect. In Preferences switch on <b>Allow LAN traffic</b>, so your phone keeps finding the TV.`)}</span></li>
    </ol>
    ${c && !c.external ? `<button class="pill primary sheet-btn" data-tvvpn>${ios ? L('Mijn tv heeft VPN: AirPlay', 'My TV has VPN: AirPlay') : L('Mijn tv heeft VPN: casten', 'My TV has VPN: cast')}</button>` : ''}
    <p class="install-note">${L('Werkt op Google TV en Android TV, zoals Sony en Philips. Tony TV onthoudt het; daarna gaat het meteen. Gratis is 10 GB per maand: een paar uur tv in HD.', 'Works on Google TV and Android TV, such as Sony and Philips. Tony TV remembers this; after that it goes straight away. Free is 10 GB a month: a few hours of TV in HD.')}</p>
    <h3 class="tv-h">${L('2. Of spiegel je scherm', '2. Or mirror your screen')}</h3>
    <ol class="install-steps tv-steps">
      ${ios ? '' : `<li><span>${L('Eenmalig: zet in Windscribe op je telefoon bij Voorkeuren <b>LAN-verkeer toestaan</b> (Allow LAN traffic) aan.', 'Once: in Windscribe on your phone, switch on <b>Allow LAN traffic</b> in preferences.')}</span></li>`}
      <li><span>${mirror}</span></li>
      <li><span>${L('Tik hieronder op <b>Volledig scherm</b> en draai je telefoon.', 'Tap <b>Full screen</b> below and turn your phone sideways.')}</span></li>
    </ol>
    ${c && !c.external ? `<button class="pill sheet-btn" data-mirror>${L('Volledig scherm', 'Full screen')}</button>` : ''}
    ${needs ? '' : `<p class="install-note">${L('Speelt de zender ook zonder VPN? Dan kan de tv hem ook zonder VPN ophalen.', 'Does the channel also play without VPN? Then the TV can also fetch it without VPN.')}</p>
    <button class="pill sheet-btn" data-direct>${ios ? L('AirPlay zonder VPN', 'AirPlay without VPN') : L('Casten zonder VPN', 'Cast without VPN')}</button>`}`;
  const direct = () => { $('cast-sheet').hidden = true; if (ios) player.airplay(); else startCast(); };
  body.querySelector('[data-tvvpn]')?.addEventListener('click', () => {
    store.set('tvVpn', true);
    toast(L('Onthouden: je tv kijkt via zijn eigen VPN. Uitzetten kan bij Instellingen.', 'Remembered: your TV uses its own VPN. Switch off in Settings.'));
    direct();
  });
  body.querySelector('[data-mirror]')?.addEventListener('click', () => {
    player.setMirrorOnly(true);
    $('cast-sheet').hidden = true;
    tvMode(true);
  });
  body.querySelector('[data-direct]')?.addEventListener('click', direct);
  $('cast-sheet').hidden = false;
}

// Tv-modus: het beeld vult het hele scherm, met de ondertiteling van de app. Bedoeld voor
// spiegelen: in het volledige scherm van iOS zelf zou de stream alsnog naar de tv gaan.
function tvMode(on) {
  document.body.classList.toggle('tv-mode', on);
  if (on) { showOsd(); tip('draai', yt ? L('Draai je telefoon. Terug met dezelfde knop.', 'Turn your phone sideways. Go back with the same button.') : L('Draai je telefoon voor een beeldvullende tv. Terug met de knop voor volledig scherm.', 'Turn your phone sideways to fill the TV. Go back with the full screen button.')); }
}

// Een beeld van YouTube kan alleen YouTube of de browser zelf losmaken.
function ytPip() {
  toast(matchMedia('(hover: hover)').matches
    ? L('Klik twee keer met rechts op het beeld en kies Beeld-in-beeld.', 'Right-click the picture twice and choose Picture in picture.')
    : document.fullscreenEnabled
      ? L('Zet het beeld op volledig scherm en ga dan naar je beginscherm. Beeld-in-beeld start als je telefoon dat toelaat.', 'Go full screen, then go to your home screen. Picture-in-picture starts if your phone allows it.')
      : L('Zet het beeld met de knop van YouTube op volledig scherm; daar vind je beeld-in-beeld, als je telefoon dat toelaat.', 'Use the YouTube button for full screen; picture-in-picture is there, if your phone allows it.'));
}

// Een YouTube-zender naar de tv: dat doet YouTube zelf, met zijn eigen cast- en AirPlay-knop.
function ytTvSheet() {
  if (!yt) return;
  leaveFull();
  const ios = !!video.webkitShowPlaybackTargetPicker && matchMedia('(pointer: coarse)').matches;
  const c = state.current;
  sheetHead(L('Naar je tv', 'To your TV'), L(`${c.name} speelt via YouTube`, `${c.name} plays via YouTube`));
  const app = `<a class="pill primary sheet-btn" data-ytapp href="${esc(yt.link)}" target="_blank" rel="noopener">${L('Open in YouTube', 'Open in YouTube')}</a>`;
  $('cast-body').innerHTML = ios ? `
    <p class="install-lead">${L('AirPlay zit in het beeld van YouTube zelf:', 'AirPlay is in the YouTube picture itself:')}</p>
    <ol class="install-steps tv-steps">
      <li><span>${L('Tik in het beeld en dan op de knop voor <b>volledig scherm</b> van YouTube.', 'Tap the picture, then the YouTube <b>full screen</b> button.')}</span></li>
      <li><span>${L('Tik op het <b>AirPlay-icoon</b> en kies je tv.', 'Tap the <b>AirPlay icon</b> and choose your TV.')}</span></li>
    </ol>
    <p class="install-note">${L('Heeft je tv een YouTube-app of Chromecast? Open de zender dan in YouTube en tik daar op het tv-icoon.', 'Does your TV have a YouTube app or Chromecast? Then open the channel in YouTube and tap the TV icon there.')}</p>${app}` : `
    <p class="install-lead">${L('Bijna elke smart-tv heeft YouTube. Zo gaat deze zender er rechtstreeks heen:', 'Almost every smart TV has YouTube. This sends the channel straight to it:')}</p>
    <ol class="install-steps tv-steps">
      <li><span>${L('Tik hieronder op <b>Open in YouTube</b>; de zender gaat daar verder.', 'Tap <b>Open in YouTube</b> below; the channel continues there.')}</span></li>
      <li><span>${L('Tik daar op het <b>tv-icoon</b> en kies je tv.', 'Tap the <b>TV icon</b> there and choose your TV.')}</span></li>
    </ol>${app}
    <p class="install-note">${L('Zie je in het beeld van YouTube al een tv-icoon? Dan kun je ook meteen daarop tikken.', 'Do you already see a TV icon in the YouTube picture? Then you can tap that straight away.')}</p>`;
  // Het beeld gaat verder in YouTube: hier dan niet ook nog geluid.
  $('cast-body').querySelector('[data-ytapp]').addEventListener('click', () => setTimeout(() => { yt?.video.pause(); $('cast-sheet').hidden = true; }, 400));
  $('cast-sheet').hidden = false;
}

function castSheet(kind) {
  leaveFull();
  const android = /Android/.test(navigator.userAgent);
  const body = $('cast-body');
  sheetHead(L('Naar je tv casten', 'Cast to your TV'), L('De Android-versie van AirPlay', 'The Android version of AirPlay'));
  if (kind === 'tv') {
    body.innerHTML = tvWays();
    body.querySelector('[data-full]')?.addEventListener('click', () => { $('cast-sheet').hidden = true; $('btn-full').click(); });
    body.querySelector('[data-app]')?.addEventListener('click', () => setTimeout(() => { video.pause(); $('cast-sheet').hidden = true; }, 400));
  } else if (kind === 'connected') {
    body.innerHTML = `<p class="install-lead">${L('Tony TV speelt op <strong></strong>. Kies een zender in de lijst om te wisselen.', 'Tony TV is playing on <strong></strong>. Pick a channel in the list to switch.')}</p>
      <button class="pill primary sheet-btn" data-stop>${L('Stoppen met casten', 'Stop casting')}</button>`;
    body.querySelector('strong').textContent = castName();
  } else if (kind === 'loading') {
    body.innerHTML = `<p class="install-lead">${L('Even geduld, Tony TV zoekt naar je Chromecast. Probeer het over een paar seconden opnieuw.', 'One moment, Tony TV is looking for your Chromecast. Try again in a few seconds.')}</p>`;
  } else if (kind === 'nodevices') {
    body.innerHTML = `<p class="install-lead">${L('Er is geen Chromecast of tv gevonden.', 'No Chromecast or TV was found.')}</p><ul class="cast-tips">${CAST_TIPS()}</ul>`;
  } else if (kind === 'noplay') {
    body.innerHTML = `<p class="install-lead">${L('Kies eerst een zender die hier speelt. Tik daarna op het cast-icoon.', 'First pick a channel that plays here. Then tap the cast icon.')}</p>`;
  } else {
    // Geen casten via de browser mogelijk (bijvoorbeeld Firefox): scherm delen of Chrome.
    const intent = `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
    body.innerHTML = `<p class="install-lead">${L('Deze browser kan niet zelf naar je tv casten. Zo lukt het wel:', 'This browser cannot cast to your TV by itself. This is how it works:')}</p>
      ${android ? `<a class="pill primary sheet-btn" href="${intent}">${L('Open in Chrome', 'Open in Chrome')}</a>` : ''}
      <ul class="cast-tips" style="margin-top:12px">${android ? CAST_TIPS() : L('<li><strong>Op de computer</strong><span>Open Tony TV in Chrome of Edge en tik op het cast-icoon.</span></li>', '<li><strong>On a computer</strong><span>Open Tony TV in Chrome or Edge and tap the cast icon.</span></li>')}</ul>`;
  }
  body.querySelector('[data-stop]')?.addEventListener('click', () => { stopCasting(); $('cast-sheet').hidden = true; });
  $('cast-sheet').hidden = false;
}

// Stoppen, hoe je ook cast: via Google Cast of via het cast-menu van de browser.
function stopCasting() {
  if (castApi?.connected) castApi.stop();
  if (player.remoteConnected) player.stopRemote();
}

function castTo(c) {
  if (!c?.urls?.length) return;
  // De stream die nu speelt (na een uitgevallen eerste adres is dat een reserve-adres).
  castApi.cast(c, player.channel === c && player.url ? player.url : c.urls[0]).then((ok) => { if (ok) castApi.setCaptions?.(player.captionsOn, ccLang()); if (!ok) toast(L(`${c.name} kan niet naar je tv. Probeer een andere zender.`, `${c.name} cannot go to your TV. Try another channel.`)); });
}

const castName = () => castApi?.deviceName || L('je tv', 'your TV');

let castBarHidden = false;
let startCast = () => {};
let mutedBeforeCast = false;

// ---------- Geluid uit ----------
// Eén stand voor alles: blijft staan bij zappen, ook tussen een gewone zender en YouTube. Tijdens
// casten gaat het om het geluid van de tv; de telefoon zelf is dan al stil. Na herstarten is er weer geluid.
let stil = false;
let luistert = false; // de microfoon luistert: de tv is dan even stil, dat is geen keuze van de kijker
const opTv = () => !yt && !!castApi?.connected;
const isStil = () => (opTv() ? castApi.isMuted() : V().muted);
function muteBtn() {
  const b = $('btn-mute');
  const on = luistert ? stil : isStil();
  b.classList.toggle('on', on);
  b.setAttribute('aria-pressed', String(on));
  b.title = on ? L('Geluid aan (M)', 'Sound on (M)') : L('Geluid uit (M)', 'Mute (M)');
  b.setAttribute('aria-label', on ? L('Geluid aan', 'Sound on') : L('Geluid uit', 'Mute'));
}
function setStil(on) {
  if (opTv()) { castApi.mute(on); setTimeout(muteBtn, 300); return; }
  stil = on;
  video.muted = on;
  if (yt) yt.video.muted = on;
  muteBtn();
}
// Het geluid veranderde ergens anders: in het beeld van YouTube of in de speler van de telefoon.
function geluidAnders() {
  if (!luistert && !opTv() && !multiview?.open) {
    stil = V().muted;
    if (yt && !castApi?.connected && video.muted !== stil) video.muted = stil;
  }
  muteBtn();
}
function renderCast() {
  if (!castApi) return;
  const on = castApi.connected || player.remoteConnected;
  $('btn-cast').classList.toggle('on', on);
  $('cast-overlay').hidden = !on || !state.current || !!state.current.external || castBarHidden;
  $('cast-pause').hidden = !castApi.connected; // pauzeren via de browser doet de tv-afstandsbediening
  $('cast-device').textContent = castName();
  const c = state.current;
  const now = c && !c.external ? nowNext(state.epg[c.country], c.key, viewerTime(c))?.now?.title : '';
  $('cast-channel').textContent = c ? `${c.name}${now ? ' · ' + now : ''}` : '';
  muteBtn();
  $('cast-pause').textContent = castApi.isPaused?.() ? L('Verder', 'Resume') : L('Pauze', 'Pause');
}

// Casten via het cast-menu van de browser (Remote Playback API): Samsung
// Internet, Chrome zonder Cast-bibliotheek en andere Android-browsers.
const ANDROID = /Android/.test(navigator.userAgent);
function remoteCast() {
  const c = state.current;
  if (!c?.urls?.length || c.external || player.mode === 'idle') { castSheet('noplay'); return; }
  // Reageert het cast-menu van de browser niet (geen lijst te zien), of sluit je het zonder
  // keuze, dan op Android meteen de wegen die wel werken.
  let opened = false;
  const seen = () => { opened = true; };
  addEventListener('blur', seen, { once: true });
  document.addEventListener('visibilitychange', seen, { once: true });
  const silent = ANDROID ? setTimeout(() => { if (!opened) castSheet('tv'); }, 1500) : 0;
  player.remotePrompt().then(() => clearTimeout(silent), (e) => {
    clearTimeout(silent);
    if (ANDROID && !player.remoteConnected) { castSheet('tv'); return; }
    if (e?.name === 'AbortError' || e?.name === 'NotAllowedError') return; // zelf geannuleerd
    castSheet(e?.name === 'NotFoundError' ? 'nodevices' : 'unsupported');
  });
}

function setupCasting() {
  castApi = setupCast();
  if (castApi.status === 'ios') return; // op iPhone en iPad is AirPlay de weg naar de tv
  $('btn-cast').hidden = false;
  let wasConnected = false;
  castApi.onChange(() => {
    if (castApi.connected && !wasConnected) {
      // Het beeld blijft op de telefoon, zonder geluid: zo zie je wat er speelt en kun je
      // de ondertiteling kiezen. Het geluid komt van de tv.
      mutedBeforeCast = video.muted;
      video.muted = true;
      castBarHidden = false;
      if (state.current?.urls?.length) {
        castTo(state.current); // het vak 'Speelt op ...' in de speler laat zien dat het gelukt is
      } else {
        toast(L(`Verbonden met ${castName()}. Kies een zender.`, `Connected to ${castName()}. Pick a channel.`));
      }
    } else if (!castApi.connected && wasConnected) {
      toast(L('Casten gestopt. Je kijkt weer op dit scherm.', 'Casting stopped. You are watching on this screen again.'));
      video.muted = mutedBeforeCast;
      if (state.current?.urls?.length && !state.current.external) {
        if (player.mode === 'idle') player.play(state.current); else video.play().catch(() => {});
      }
    }
    wasConnected = castApi.connected;
    renderCast();
  });
  $('btn-cast').onclick = () => {
    if (yt) { ytTvSheet(); return; }
    // Tijdens casten: de castbalk (weer) tonen, met Pauze en Stop.
    if (castApi.connected || player.remoteConnected) { castBarHidden = false; renderCast(); return; }
    // VPN aan op de telefoon: de tv kijkt niet via de VPN, dus eerst de keuze spiegelen of direct.
    if (ANDROID && vpnActive() && !tvHasVpn()) { vpnTvSheet('android'); return; }
    startCast();
  };
  startCast = async () => {
    // Samsung Internet en andere Android-browsers: eerst de weg via Chrome (Chromecast, Google TV).
    if (isAndroidOther() && !player.remoteConnected) { castSheet('tv'); return; }
    // Geen Google Cast-bibliotheek (Samsung Internet e.d.): het cast-menu van de browser zelf.
    if (castApi.status === 'unsupported' && player.canRemote()) { remoteCast(); return; }
    // Android: staat er geen Chromecast op het wifi-netwerk, dan meteen de wegen die wel werken.
    if (ANDROID && (castApi.status !== 'ready' || !castApi.hasDevices)) { castSheet('tv'); return; }
    if (castApi.status !== 'ready') { castSheet(castApi.status); return; }
    try {
      await castApi.request();
    } catch (e) {
      const code = typeof e === 'string' ? e : e?.code;
      if (ANDROID) castSheet('tv'); // lijst gesloten: tv stond grijs of ontbrak
      else if (code !== 'cancel') castSheet('nodevices');
    }
  };
  $('cast-stop').onclick = stopCasting;
  $('cast-hide').onclick = () => { castBarHidden = true; renderCast(); };
  $('cast-pause').onclick = () => { castApi.togglePause(); setTimeout(renderCast, 300); };
  $('cast-close').onclick = () => { $('cast-sheet').hidden = true; };
  $('cast-sheet').addEventListener('click', (e) => { if (e.target === $('cast-sheet')) $('cast-sheet').hidden = true; });
}

// ---------- Afspelen ----------

// Naar een andere app: Tony TV speelt dan niet stilletjes door. Zo neemt hij AirPlay of
// het geluid van die andere app niet over. Uitzonderingen: casten, AirPlay, radio en
// beeld-in-beeld. Terug in Tony TV gaat de zender live verder.
function setupBackground() {
  let pausedByHide = false;
  document.addEventListener('visibilitychange', () => {
    const c = state.current;
    if (document.hidden) {
      const keep = castApi?.connected || player.remoteConnected || video.webkitCurrentPlaybackTargetIsWireless
        || c?.radio || document.pictureInPictureElement || video.webkitPresentationMode === 'picture-in-picture';
      if (!keep && !video.paused) { pausedByHide = true; video.pause(); }
    } else if (pausedByHide) {
      pausedByHide = false;
      if (c && !c.external && state.current === c) player.goLive();
    }
  });
  // Neemt een andere app AirPlay over terwijl Tony TV op de achtergrond staat,
  // dan pauzeren we hier, zodat we de verbinding niet terugpakken.
  video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () => {
    if (document.hidden && !video.webkitCurrentPlaybackTargetIsWireless && !video.paused && !state.current?.radio) {
      pausedByHide = true;
      video.pause();
    }
  });
}

// Radio: een rustige kaart in beeld met het logo of de beginletters van de zender.
// Zender die alleen in een ander land speelt: een aanwijzing naar het VPN-schildje.
// Speelt de zender toch, dan verdwijnt de kaart na een paar seconden; het schildje blijft oplichten.
const needsVpn = (c) => !!(c?.geo && !c.external && c.geo !== homeCountry() && vpnWhere() !== c.geo);
let hintTimer = 0;
function showVpnHint(c) {
  clearTimeout(hintTimer);
  const box = $('vpn-hint');
  const on = needsVpn(c);
  box.hidden = !on;
  $('btn-vpn').classList.toggle('attn', on);
  if (!on) return;
  box.querySelector('.vpn-hint-title').textContent = L(`Alleen in ${flagOf(c.geo)} ${inCountry(c.geo)}`, `Only in ${flagOf(c.geo)} ${inCountry(c.geo)}`);
  box.querySelector('.vpn-hint-text').textContent = L('Zet je VPN aan met het schildje rechtsboven.', 'Switch on your VPN with the shield at the top right.');
  $('vpn-hint-go').textContent = L('VPN aanzetten', 'Turn on VPN');
  $('vpn-hint-go').onclick = () => connectFor(c.geo, toast);
}

// AirPlay: iOS toont in de speler alleen "wordt afgespeeld op ...". Een tweede speler (zonder
// geluid, nooit naar de tv) laat dezelfde zender tegelijk op de telefoon zien, met ondertiteling.
function setupAirplayPreview() {
  const local = $('video-local');
  local.disableRemotePlayback = true;
  local.muted = true;
  let src = '';
  const cc = () => {
    const list = [...local.textTracks].filter((t) => t.kind === 'captions' || t.kind === 'subtitles');
    const lang = ccSource();
    list.sort((a, b) => (a.kind === 'subtitles' ? 0 : 1) - (b.kind === 'subtitles' ? 0 : 1));
    const pick = player.captionsOn ? (list.find((t) => (t.language || '').toLowerCase().startsWith(lang)) || list.find((t) => (t.language || '').toLowerCase().startsWith('en')) || list[0]) : null;
    for (const t of list) t.mode = t === pick ? 'hidden' : 'disabled';
  };
  local.textTracks.addEventListener?.('addtrack', cc);
  local.addEventListener('timeupdate', () => paintCc());
  // Gelijk lopen met de tv: kleine verschillen rustig inhalen (iets sneller of trager afspelen),
  // grote verschillen in één keer. Elke 2 seconden opnieuw meten, want de tv buffert anders.
  let behind = 0;
  const align = () => {
    if (!src || local.paused || local.seeking || local.readyState < 2 || video.paused || video.seeking) return;
    const want = previewTarget(video, local);
    if (want == null) return;
    const d = want - local.currentTime;
    behind = Math.abs(d) > 1 ? behind + 1 : 0;
    if (Math.abs(d) > 2 || behind > 8) { local.playbackRate = 1; local.currentTime = want; behind = 0; }
    else local.playbackRate = Math.abs(d) > 0.4 ? (d > 0 ? 1.1 : 0.9) : 1;
  };
  let alignTimer = 0;
  local.addEventListener('playing', () => setTimeout(align, 300));
  video.addEventListener('seeked', () => setTimeout(align, 500));
  const sync = () => {
    const c = state.current;
    const on = !!video.webkitCurrentPlaybackTargetIsWireless && player.mode === 'native' && !!player.url && !c?.radio && !c?.external;
    if (on) {
      if (src !== player.url) { src = player.url; behind = 0; local.playbackRate = 1; local.src = src; }
      local.hidden = false;
      if (!video.paused) local.play().catch(() => {});
      if (!alignTimer) alignTimer = setInterval(align, 2000);
      cc();
    } else if (src) {
      src = ''; local.hidden = true; local.removeAttribute('src'); local.load();
      clearInterval(alignTimer); alignTimer = 0;
    }
  };
  video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () => setTimeout(sync, 400));
  player.addEventListener('mode', () => setTimeout(sync, 300));
  video.addEventListener('play', () => { if (src) local.play().catch(() => {}); });
  video.addEventListener('pause', () => { if (src) local.pause(); });
  const shown = () => [...local.textTracks].find((x) => x.mode === 'hidden');
  const text = (map = (x) => x) => {
    const t = shown();
    return t ? tidyCaptions([...(t.activeCues || [])].sort((a, b) => a.startTime - b.startTime).map((c) => map(c.text))) : '';
  };
  const upcoming = (ahead = 30) => {
    const t = shown();
    const now = local.currentTime;
    return t ? [...(t.cues || [])].filter((c) => c.endTime >= now && c.startTime <= now + ahead).map((c) => c.text) : [];
  };
  const lang = () => { const t = shown(); return t ? (t.language || '').toLowerCase() : null; };
  const tracks = () => [...local.textTracks].filter((t) => t.kind === 'captions' || t.kind === 'subtitles')
    .map((t) => ({ label: t.label, lang: (t.language || '').toLowerCase() }));
  return { sync, cc, text, tracks, upcoming, lang, active: () => !!src };
}
let airplayPreview = null;

// Onthouden dat er via AirPlay gekeken wordt. Sluit iOS de app op de achtergrond af, dan biedt
// de volgende start aan om op dezelfde zender verder te kijken.
function rememberAirplay() {
  const c = state.current;
  store.set('airplayLast', video.webkitCurrentPlaybackTargetIsWireless && c && !c.external ? { country: c.country, key: c.key, at: Date.now() } : null);
}
setInterval(() => { if (video.webkitCurrentPlaybackTargetIsWireless) rememberAirplay(); }, 30 * 1000);
document.addEventListener('visibilitychange', () => { if (document.hidden && video.webkitCurrentPlaybackTargetIsWireless) rememberAirplay(); });
addEventListener('pagehide', () => { if (video.webkitCurrentPlaybackTargetIsWireless) rememberAirplay(); });

// Na verder kijken: gaat het beeld niet vanzelf naar de tv, dan licht het AirPlay-icoon op.
function airplayAgain() {
  const btn = $('btn-airplay');
  const check = () => {
    player.removeEventListener('playing', check);
    setTimeout(() => {
      if (video.webkitCurrentPlaybackTargetIsWireless || btn.hidden) return;
      btn.classList.add('attn');
      toast(L('Tik op het AirPlay-icoon om weer naar je tv te sturen.', 'Tap the AirPlay icon to send it to your TV again.'));
      setTimeout(() => btn.classList.remove('attn'), 20 * 1000);
    }, 1500);
  };
  player.addEventListener('playing', check);
}

function showRadio(c) {
  const card = $('radio-card');
  card.hidden = !c?.radio;
  if (!c?.radio) return;
  const logo = logoOf(c);
  const box = card.querySelector('.radio-logo');
  box.innerHTML = logo ? `<img alt="" src="${logo}">` : '';
  if (!logo) box.textContent = c.name.replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
  card.querySelector('.radio-name').textContent = c.name;
}

function tune(c) {
  // Kinderprofiel: alleen kinderzenders (ook via spraak, teletekst of een afstandsbediening).
  if (!kidsAllowed(c)) { toast(L('Deze zender zit niet in het kinderprofiel.', 'This channel is not in the kids profile.')); return; }
  // Deze telefoon is een afstandsbediening: de zender gaat naar het scherm.
  if (afstand?.remote) {
    afstand.cmd('tune', { ch: { country: c.country, key: c.key, name: c.name } });
    toast(L(`Op je scherm: ${c.name}`, `On your screen: ${c.name}`));
    return;
  }
  // Zelf een zender gekozen: Tony zapt niet meer voor je.
  if (autoz.on && !autoz.busy) autoZap(false);
  // Meerbeeld open: de zender komt in de gekozen tegel.
  if (multiview?.open && plays(c)) { multiview.replace(c); renderList(); return; }
  multiview?.destroy(); multiview = null;
  closeRecap();
  stuckOff();
  surprising = false;
  swapNote(c);
  state.current = c;
  tunedAt = Date.now();
  // Liggende telefoon: de speler staat niet vast, dus terug naar het beeld.
  if (matchMedia('(orientation: landscape) and (max-height: 520px)').matches) window.scrollTo({ top: 0, behavior: 'smooth' });
  store.set('last', { country: c.country, key: c.key });
  if (!c.yt) ytOff();
  if (c.external) {
    showRadio(null); showVpnHint(null);
    if (c.yt) showYt(c); else showExternal(c);
    renderCast(); renderList();
    if (c.yt) { samen?.local(); afstand?.local(); }
    return;
  }
  $('placeholder').onclick = null;
  $('placeholder').hidden = true;
  $('osd').hidden = false;
  $('osd-number').textContent = c.number;
  $('osd-name').textContent = c.name;
  $('btn-fav').classList.toggle('on', state.favorites.has(favKey(c)));
  // Wordt er gecast, dan gaat de nieuwe zender naar de tv in plaats van naar de telefoon.
  // Het beeld speelt dan zonder geluid ook op de telefoon.
  if (castApi?.connected) { castTo(c); video.muted = true; }
  player.play(c);
  showRadio(c);
  showVpnHint(c);
  renderCast();
  showOsd();
  renderList();
  updateLive();
  samen?.local();
  afstand?.local();
}

// ---------- Verras me: een willekeurige zender uit Ontdek, Films en NL regio ----------

const SURPRISE_LISTS = ['free', 'cams', 'make', 'short', 'sp_winter', 'sp_ball', 'sp_athl', 'live', 'bbc', 'blue', 'oneshow', 'sp_odd', 'sp_hockey', 'sp_sail', 'odd', 'chill', 'comedy', 'reality', 'games', 'sport', 'nature', 'history', 'space', 'crime', 'cars', 'food', 'travel', 'home', 'green', 'mind', 'movies', 'nl'];
const surpriseRecent = [];
let surpriseRetries = 0; // speelt de gekozen zender niet, dan meteen een andere

function surprise(auto = false) {
  if (!auto) surpriseRetries = 0;
  const pool = (kidsOn() ? KIDS_LISTS : SURPRISE_LISTS).flatMap((cc) => (state.lineups[cc] || []).filter((c) => plays(c, true) && !storing.isDown(c) && kidsAllowed(c) && !smaak.blocked(favKey(c))));
  if (!pool.length) { toast(L('Even geduld, de zenderlijst wordt nog geladen.', 'One moment, the channel list is still loading.')); return; }
  const id = (c) => `${c.country}:${c.key}`;
  const fresh = pool.filter((c) => c !== state.current && !surpriseRecent.includes(id(c)));
  const pick = (fresh.length ? fresh : pool)[Math.floor(Math.random() * (fresh.length || pool.length))];
  surpriseRecent.push(id(pick));
  if (surpriseRecent.length > 20) surpriseRecent.shift();
  state.view = 'tv';
  state.country = pick.country;
  state.query = ''; $('search').value = '';
  render();
  tune(pick);
  surprising = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  const btn = $('btn-surprise');
  btn.classList.remove('spin'); void btn.offsetWidth; btn.classList.add('spin');
}
let surprising = false;
video.addEventListener('playing', () => { surprising = false; });

// ---------- Livestreams op YouTube ----------
// `yt` is de YouTube-speler als die in beeld is (js/yt.js). Hij heeft dezelfde functies als de gewone
// speler; P() en V() geven steeds de speler die nu speelt, dus alle knoppen werken op allebei.
// De knoppen (#osd) staan bij YouTube onder het beeld: over die speler mag niets heen liggen.
function dock(on) {
  const stage = $('stage'), osd = $('osd');
  if (on === (osd.parentNode !== stage)) return;
  if (on) $('yt-dock').prepend(osd); else stage.insertBefore(osd, $('cc-layer'));
  $('yt-dock').hidden = !on;
  $('player-wrap').classList.toggle('yt-on', on);
}
// Het beeld krijgt niet meer hoogte dan er over is naast de knoppen, zodat die nooit achter de
// onderbalk vallen (laptop, balken van Tony zapt of samen kijken erbij).
function fitYt() {
  if (!yt) return;
  const wrap = $('player-wrap');
  const top = parseFloat(getComputedStyle(wrap).top) || document.querySelector('.topbar').offsetHeight;
  const rest = wrap.offsetHeight - $('stage').offsetHeight;
  const nav = document.querySelector('.bottombar').offsetHeight;
  wrap.style.setProperty('--yt-max', `${Math.max(202, innerHeight - top - nav - rest - 6)}px`);
}
new ResizeObserver(() => fitYt()).observe($('yt-dock'));
new ResizeObserver(() => fitYt()).observe($('autozap-bar'));
new ResizeObserver(() => fitYt()).observe($('samen-bar'));
addEventListener('resize', () => fitYt());
// Na een klik in het beeld luisteren de toetsen naar YouTube. Gaat de muis eruit, dan weer naar Tony TV.
document.addEventListener('pointerover', (e) => {
  if (yt && e.pointerType === 'mouse' && document.activeElement === yt.frame) { yt.frame.blur(); window.focus(); }
});
// Volledig scherm verlaten: nodig voor vensters die buiten de speler staan.
function leaveFull() {
  if (document.body.classList.contains('tv-mode')) tvMode(false);
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
function ytOff() {
  if (!yt) return;
  yt.destroy();
  yt = null;
  clearTimeout(ytMuted);
  dock(false);
  $('cc-menu').hidden = true;
  document.querySelector('.numpad.float')?.remove();
}
let ytMuted = 0;
function showYt(c, eps = !c.yt.live.length) {
  player.stop();
  // De tv kan YouTube niet via deze verbinding spelen: stop daar de vorige zender, met uitleg.
  if (castApi?.connected) {
    castApi.stop();
    setTimeout(() => tip('yttv', L(`${c.name} gaat via YouTube naar je tv: tik op het tv-icoon.`, `${c.name} goes to your TV via YouTube: tap the TV icon.`)), 900);
  }
  $('spinner').hidden = true;
  $('placeholder').hidden = true;
  $('placeholder').onclick = null;
  const cc = store.get('cc', false);
  // Verder waar je was. Niet als Tony zapt of als je samen kijkt: dan begint iedereen gelijk.
  const keep = eps && !autoz.busy && !samen?.active;
  const videos = keep ? verder.order(favKey(c), c.yt.eps) : eps ? c.yt.eps : c.yt.live;
  const opts = {
    stage: $('stage'), videos, live: !eps, title: c.name, lang: getLang(),
    cc: cc ? ccLang() : '', soft: autoz.busy, muted: stil,
    on: (kind, x) => ytEvent(c, kind, x),
    onFail: () => {
      ytOff();
      if (state.current !== c) return;
      if (!eps && c.yt.eps.length && !autoz.on) { showYt(c, true); return; }
      player.dispatchEvent(new CustomEvent('failed', { detail: { code: 'yt', eps } }));
    },
  };
  if (yt) yt.load(opts); else yt = openYt(opts);
  if (video.webkitDisplayingFullscreen) video.webkitExitFullscreen?.(); // iPhone: het volledige scherm hoorde bij de vorige zender
  dock(true);
  fitYt();
  $('osd').hidden = false;
  $('osd').classList.remove('dim');
  $('osd-number').textContent = c.number;
  $('btn-fav').classList.toggle('on', state.favorites.has(favKey(c)));
  ytBar(c, eps, videos[0]?.s);
  muteBtn();
  applyCc();
  updateCc();
  updateTimeline();
  updateLive();
  stuckWatch();
}
// Regel onder de knoppen: wat dit is, en de andere keuzes.
function ytBar(c, eps, from = 0) {
  const bar = $('yt-bar');
  bar.innerHTML = '<span class="yt-what"></span><div class="yt-acts"></div>';
  bar.firstChild.textContent = c.yt.maker ? L('Nieuwste video\'s, via YouTube', 'Latest videos, via YouTube') : eps
    ? L(`Niet live: van ${c.yt.from}, via YouTube`, `Not live: from ${c.yt.from}, via YouTube`)
    : L('Officieel, via YouTube', 'Official, via YouTube');
  const add = (label, fn) => { const b = document.createElement('button'); b.className = 'pill small'; b.textContent = label; b.onclick = fn; bar.querySelector('.yt-acts').appendChild(b); };
  if (from) add(L('Vanaf het begin', 'From the start'), () => { yt?.seekTo(0); yt?.video.play(); ytBar(c, eps); });
  if (yt.many) add(eps ? L('Volgende video', 'Next video') : L('Andere stream', 'Other stream'), () => yt?.next());
  if (!eps && c.yt.eps.length) add(L('Nederlands', 'Dutch episodes'), () => showYt(c, true));
  if (eps && c.yt.live.length) add('Live', () => showYt(c, false));
  const npo = c.external.find((a) => a.label === 'NPO Start');
  if (npo) add(npo.button, () => window.open(npo.url, '_blank', 'noopener'));
}
// Wat de YouTube-speler meldt, gaat via dezelfde weg als bij de gewone speler.
let ytState = '';
function ytEvent(c, kind, x) {
  if (!yt || state.current !== c) return;
  if (kind === 'state') {
    if (yt.playing) { surprising = false; moodRetry = false; }
    const now = yt.playing ? 'playing' : yt.video.paused ? 'pause' : '';
    if (now && now !== ytState) player.dispatchEvent(new Event(now));
    ytState = now || ytState;
    updateTimeline();
    samenSoon();
    afstand?.local();
  } else if (kind === 'time') {
    if (!scrubbing) updateTimeline();
    if (!yt.live && !autoz.on && yt.playing && yt.settled) verder.note(favKey(c), yt.id, yt.title, yt.video.currentTime, yt.duration);
  }
  else if (kind === 'gone') verder.forget(x);
  else if (kind === 'seek') { updateTimeline(); samenSoon(); }
  else if (kind === 'volume') { if (!yt.video.muted) clearTimeout(ytMuted); geluidAnders(); afstand?.local(); }
  else if (kind === 'captions') { applyCc(); updateCc(); if (!$('cc-menu').hidden) ccMenu(); }
  else if (kind === 'video') { if (!yt.live) ytBar(c, true); ytState = ''; updateLive(); updateCc(); updateTimeline(); }
  else if (kind === 'blocked') {
    stuckOff();
    updateTimeline();
    toast(x ? L('Zonder geluid gestart: zet het geluid aan in het beeld.', 'Started without sound: switch the sound on in the picture.')
      : L('Tik in het beeld om te starten. Daarna gaat zappen tussen YouTube-zenders vanzelf.', 'Tap the picture to start. After that, zapping between YouTube channels works by itself.'));
  }
}
// Pauze of spoelen tijdens samen kijken: de anderen gaan mee.
let samenT = 0;
function samenSoon() { clearTimeout(samenT); samenT = setTimeout(() => samen?.local(), 700); }
// Zit er iets over het beeld (nummer, emoji), dan bij YouTube over de balk eronder.
const layer = () => (yt ? $('yt-dock') : $('stage'));
// Zapbeeld: sneeuw en het nummer. Niet bij een YouTube-zender; daar staat het nummer onder het beeld.
const zapFx = (c) => { if (!c?.yt) zapEffect($('stage'), c); };
// Speelt deze zender hier in beeld? `live`: als zender op zich (dus geen vervangende afleveringen).
const plays = (c, live = false) => !!c && (c.yt ? !live || c.yt.live.length > 0 || c.yt.maker : !!c.urls?.length && !c.external);

// Beveiligde zender: niet afspeelbaar in Tony TV, wel via de officiële app.
function showExternal(c) {
  player.stop();
  if (castApi?.connected) toast(L(`${c.name} kan niet naar je tv; open de officiële app en cast vanuit daar.`, `${c.name} cannot go to your TV; open the official app and cast from there.`));
  $('spinner').hidden = true;
  $('osd').hidden = true;
  const ph = $('placeholder');
  ph.hidden = false;
  ph.onclick = null;
  ph.innerHTML = `<div class="ext-card">
      ${LOGOS[c.key] ? `<img class="ext-logo" alt="" src="${LOGOS[c.key]}">` : ''}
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
  const tips = freeTips(c, 3);
  ph.querySelector('.ext-text').textContent = c.yt
    ? L('Deze livestream speelt hier nu niet. Misschien wel op YouTube zelf.', 'This live stream does not play here right now. It may play on YouTube itself.')
    : hasLiveFree
    ? L('Beveiligde stream: speelt in de gratis NPO Start-app. Van daaruit kun je naar je tv streamen.', 'Protected stream: plays in the free NPO Start app. From there you can stream to your TV.')
    : hasTrial
      ? L('Geen gratis livestream. Gratis terugkijken in KIJK, of live in NLZiet (proefperiode, daarna betaald).', 'No free live stream. Free catch-up on KIJK, or live on NLZiet (trial, paid afterwards).')
      : tips.length
        ? L('Alleen met een betaald abonnement. Deze gratis zenders lijken erop.', 'Paid subscription only. These free channels are similar.')
        : L('Alleen te zien met een betaald abonnement. De programmering staat wel in de Gids.', 'Only available with a paid subscription. The schedule is in the Guide.');
  c.external.forEach((a, i) => {
    const el = document.createElement('a');
    el.href = a.url; el.target = '_blank'; el.rel = 'noopener';
    el.className = 'pill' + (i === 0 ? ' primary' : '');
    el.textContent = a.button;
    ph.querySelector('.ext-actions').appendChild(el);
  });
  for (const t of tips) {
    const el = document.createElement('button');
    el.className = 'pill';
    el.textContent = `▶ ${t.name.replace('National Geographic', 'Nat Geo')}`;
    el.onclick = (e) => { e.stopPropagation(); tune(t); };
    ph.querySelector('.ext-actions').appendChild(el);
  }
  updateLive();
}

// Gratis zenders die op een betaalzender lijken (zie `tips` in top30.js) en hier nu spelen.
function freeTips(c, max) {
  const all = Object.entries(state.lineups).filter(([l]) => l !== 'top').flatMap(([, v]) => v || []);
  const same = (a, b) => a === b || a.replace(/ (us|uk|au)$/, '') === b;
  return (c.tips || [])
    .map((n) => all.find((z) => same(z.name.toLowerCase(), n.toLowerCase()) && z.urls?.length && !z.external && !needsVpn(z) && !storing.isDown(z)))
    .filter(Boolean).slice(0, max);
}

// Gids: direct naar de stream, eventueel vanaf het begin van het programma.
function watchNow(c, startAt) {
  state.view = 'tv';
  render();
  window.scrollTo({ top: 0 });
  const same = state.current && favKey(state.current) === favKey(c) && player.mode !== 'idle';
  if (!same) tune(c);
  if (startAt == null || c.external) return;
  if (same) { restartProgramme(startAt); return; }
  // Eerst laten starten; daarna is er een bereik om in te spoelen.
  const once = () => {
    player.removeEventListener('playing', once);
    // Alleen als de kijker nog op deze zender zit.
    setTimeout(() => { if (state.current && favKey(state.current) === favKey(c)) restartProgramme(startAt); }, 1500);
  };
  player.addEventListener('playing', once);
}

// Vanaf begin: terug naar de start van het programma dat nu loopt. Lukt dat
// niet helemaal, dan naar het vroegste punt dat de stream of de buffer heeft.
function restartProgramme(startAt) {
  const c = state.current;
  if (yt) { if (!yt.startOver(Infinity)) toast(L('Terugspoelen kan niet bij deze livestream.', 'This live stream cannot be rewound.')); return; }
  if (!c || c.external) return;
  if (castApi?.connected || player.remoteConnected) {
    toast(L('Vanaf begin werkt niet tijdens casten.', 'Start over does not work while casting.'));
    return;
  }
  if (startAt == null) startAt = nowNext(state.epg[c.country], c.key, viewerTime(c))?.now?.start;
  const res = player.startOver(startAt != null ? Date.now() / 1000 - startAt : Infinity);
  if (!res) { toast(L('Even geduld, de stream laadt nog.', 'One moment, the stream is still loading.')); return; }
  if (startAt == null) {
    toast(L('Geen gids voor deze zender: zo ver mogelijk teruggespoeld.', 'No guide for this channel: rewound as far as possible.'));
  } else if (!res.ok) {
    const min = Math.max(1, Math.round(res.short / 60));
    toast(L(
      `Het begin (${hhmm(startAt)}) is niet meer beschikbaar. Je kijkt vanaf het vroegste punt, ${min} min erna.`,
      `The start (${hhmm(startAt)}) is no longer available. You are watching from the earliest point, ${min} min in.`));
  }
}

// De lijst waarin je zapt: Favorieten, of de lijst van de zender die speelt.
const zapList = () => (state.view === 'fav' || state.view === 'mood' ? currentList() : (state.lineups[state.current?.country] || currentList()));

function zap(step) {
  if (afstand?.remote) { afstand.cmd('zap', { n: step }); return; }
  const list = zapList();
  if (!list.length) return;
  const i = state.current ? list.findIndex((c) => favKey(c) === favKey(state.current)) : -1;
  const c = list[(i + step + list.length) % list.length];
  zapFx(c);
  retro?.click();
  tune(c);
}

// Zendernummer intikken (cijfertoetsen of het cijferblok): naar die zender in dezelfde lijst.

// ---------- Terug naar de vorige zender, en Reclamewacht ----------
// Eén knop (⇄) naast de zapknoppen. Staat de Reclamewacht aan, dan telt dezelfde knop af: na twee
// minuten ben je vanzelf terug bij de zender waar je was. Eerder terug kan met een tik.
const ADS_MS = 2 * 60e3;
let vorige = null; // favKey van de vorige zender
const wacht = { k: null, due: 0, timer: 0, away: false };
// Waar de knop naartoe gaat: de bewaakte zender als je daar weg bent, anders de vorige.
const swapTo = (now) => {
  const c = chByFav(wacht.k && wacht.k !== now ? wacht.k : vorige || '');
  return c && favKey(c) !== now && kidsAllowed(c) ? c : null;
};
function swapNote(c) {
  const k = favKey(c);
  const was = state.current ? favKey(state.current) : null;
  if (was && was !== k) vorige = was;
  if (wacht.k) { if (k !== wacht.k) wacht.away = true; else if (wacht.away) adsOff(); }
  swapBtn(k);
}
function swapBtn(now = state.current ? favKey(state.current) : null) {
  const b = $('btn-swap');
  const to = swapTo(now);
  b.hidden = !wacht.k && !to;
  b.classList.toggle('wacht', !!wacht.k);
  const left = Math.max(0, Math.ceil((wacht.due - Date.now()) / 1000));
  b.querySelector('span').textContent = wacht.k ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
  const label = to ? L(`Terug naar ${to.name}`, `Back to ${to.name}`) : L('Reclamewacht loopt', 'Ad break timer running');
  if (b.title !== label) { b.title = label; b.setAttribute('aria-label', label); }
}
function swapBack() {
  const now = state.current ? favKey(state.current) : null;
  const c = swapTo(now);
  if (!c) return false;
  zapFx(c);
  retro?.click();
  tune(c);
  return true;
}
function adsOff() { clearInterval(wacht.timer); wacht.k = null; wacht.away = false; swapBtn(); }
function adsOn() {
  const c = state.current;
  if (!c || multiview?.open) return;
  if (autoz.on) autoZap(false);
  clearInterval(wacht.timer);
  Object.assign(wacht, { k: favKey(c), due: Date.now() + ADS_MS, away: false });
  wacht.timer = setInterval(() => {
    // Midden in de quiz niet storen: dan pas terug als die dicht is.
    if (Date.now() < wacht.due || document.querySelector('.venster.quiz')) { swapBtn(); return; }
    const { k } = wacht;
    const back = chByFav(k);
    const away = !state.current || favKey(state.current) !== k;
    adsOff();
    if (back && away && !multiview?.open) { zapFx(back); retro?.click(); tune(back); toast(L(`Terug bij ${back.name}.`, `Back to ${back.name}.`)); }
  }, 1000);
  swapBtn();
  tip('wacht', L(`Zap gerust rond. Over 2 minuten ben je terug bij ${c.name}.`, `Zap around. In 2 minutes you are back at ${c.name}.`));
}
function tuneNumber(n) {
  if (afstand?.remote) { afstand.cmd('num', { n }); return; }
  // Geheime codes: 1980 = oude tv, 1950 = zwart-wit.
  if (retro?.code(n)) return;
  const c = zapList().find((x) => x.number === n);
  if (!c) { showBig(layer(), n, L('Geen zender', 'No channel')); return; }
  zapFx(c);
  retro?.click();
  tune(c);
}
// Cijferblok over het beeld; bij YouTube onder in het scherm.
function openPad(onNumber) {
  const pad = openNumpad(!yt ? $('stage') : document.fullscreenElement || document.body.classList.contains('tv-mode') ? $('player-wrap') : document.body, { L, onNumber });
  pad.classList.toggle('float', !!yt);
}
const keyNumber = numberEntry({ onNumber: tuneNumber, onTyping: (t) => { if (t) showBig(layer(), `${t}-`); } });

// ---------- Ondertiteling (als de zender die meestuurt) ----------

function updateCc() {
  // YouTube vertelt pas na het laden welke ondertitels er zijn: de knop staat er dan altijd.
  const has = !!yt || player.captionTracks().length > 0;
  const btn = $('btn-cc');
  btn.hidden = !has;
  btn.classList.toggle('on', has && P().captionsOn);
  btn.setAttribute('aria-pressed', String(has && P().captionsOn));
  $('cc-layer').hidden = !player.captionsOn || player.mode === 'idle';
  if ($('cc-layer').hidden) $('cc-layer').firstElementChild.textContent = '';
}

// ---------- Ondertiteling: keuze ----------
// Keuze in het CC-menu: 'en' of 'nl' (geleverd door de zender), 'en-t' of 'nl-t' (automatisch
// vertaald door Tony TV), of een andere taal van de zender. Zonder keuze: de taal van de app.
// 'nl' en 'en' vallen terug op de vertaling als de zender die taal niet heeft.
const ccPref = () => store.get('ccLang', '') || getLang();
const ccLang = () => ccPref().slice(0, 2);
const CC_NAMES = { nl: 'Nederlands', en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français' };
let paintCc = () => {};
// Ondertiteling aan of uit zonder menu (teletekst 888, spraak, afstandsbediening). null = de zender heeft geen ondertiteling.
let ccToggle = () => null;
// Zwevende menu's gaan dicht bij echt scrollen, niet bij een verschuiving van niets.
let menuY = 0;
// Onderrand voor zo'n menu: boven de knoppenbalk van de app (niet in volledig scherm).
const menuFloor = () => {
  const nav = document.querySelector('.bottombar').getBoundingClientRect();
  const full = document.fullscreenElement || document.body.classList.contains('tv-mode');
  return (!full && nav.height && nav.top > innerHeight / 2 ? nav.top : innerHeight) - 8;
};
const moved = (ev) => ev === 'resize' || Math.abs(scrollY - menuY) > 6;
let ccMenu = () => {}; // opent (of ververst) het CC-menu

// Sporen van de zender zoals die zelf ze levert (tijdens AirPlay: de tweede speler, met de originele stream).
const ccTracks = () => (yt ? yt.captionTracks() : airplayPreview?.active() ? airplayPreview.tracks() : player.captionTracks());
const haveLangs = () => new Set(ccTracks().map((t) => (t.lang || '').slice(0, 2)));
// Vertalen naar taal l kan als de server werkt en er een spoor in een andere taal is.
const canTr = (l) => (yt ? yt.canTranslate(l) : !!player.ccServer) && ccTracks().some((t) => !(t.lang || '').startsWith(l));
function ccChoice() {
  const pref = ccPref();
  const lang = pref.slice(0, 2);
  const wantTr = pref.endsWith('-t');
  if (wantTr && canTr(lang)) return { lang, tr: true };
  if (haveLangs().has(lang)) return { lang, tr: false };
  if ((lang === 'nl' || lang === 'en') && canTr(lang)) return { lang, tr: true };
  return { lang, tr: false };
}
// Welk spoor van de zender toont de telefoon? Bij vertalen: de bron (voor Nederlands bij voorkeur Engels).
function ccSource() {
  const c = ccChoice();
  if (!c.tr) return c.lang;
  const have = haveLangs();
  return [c.lang === 'en' ? 'nl' : 'en'].find((l) => have.has(l)) || [...have].find((l) => l && l !== c.lang) || 'en';
}
function applyCc() {
  const pref = ccPref();
  const lang = pref.slice(0, 2);
  // YouTube tekent en vertaalt de ondertitels zelf, in zijn eigen beeld.
  if (yt) return yt.setCaptions(store.get('cc', false), ccSource(), ccChoice().tr ? ccChoice().lang : '');
  // Voor de tv (AirPlay via de ondertitelserver): t=1 altijd vertalen, t=a alleen als de zender de taal niet heeft.
  player.tvChoice = { lang, t: lang === 'nl' || lang === 'en' ? (pref.endsWith('-t') ? '1' : 'a') : '' };
  const r = player.setCaptions(store.get('cc', false), ccSource());
  airplayPreview?.cc();
  return r;
}

// ---------- Vertalen (via de ondertitelserver) ----------
// Op de tv gebeurt dat in de playlist (AirPlay); op de telefoon vertaalt de app de regels hier,
// alvast een halve minuut vooruit, zodat de vertaling klaarstaat als de regel in beeld komt.
const cleanCue = (t) => String(t || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const tr = { done: new Map(), queue: new Map(), busy: false, until: 0, warned: false };
// Welke taal heeft de tekst die de telefoon nu toont? (tijdens AirPlay: de tweede speler)
const shownLang = () => (yt ? yt.captionLang : airplayPreview?.active() ? airplayPreview.lang() : player.captionLang);
function translating() {
  const c = ccChoice();
  const l = shownLang();
  return P().captionsOn && c.tr && (!!yt || !!player.ccServer) && l != null && !l.startsWith(c.lang);
}
const trKey = (to, k) => `${to}|${k}`;
function trWant(k) {
  const to = ccChoice().lang;
  const from = (shownLang() || 'en').slice(0, 2) || 'en';
  if (!tr.done.has(trKey(to, k))) tr.queue.set(trKey(to, k), { k, to, from });
}
function trText(t) {
  const k = cleanCue(t);
  if (!k) return t;
  const v = tr.done.get(trKey(ccChoice().lang, k));
  if (v != null) return v;
  if (Date.now() >= tr.until) { trWant(k); trFlush(); }
  return t;
}
async function trFlush() {
  if (tr.busy || !tr.queue.size || !player.ccServer) return;
  tr.busy = true;
  const first = tr.queue.values().next().value;
  const batch = [...tr.queue.entries()].filter(([, x]) => x.to === first.to && x.from === first.from).slice(0, 30);
  batch.forEach(([key]) => tr.queue.delete(key));
  const q = batch.map(([, x]) => x.k);
  try {
    const r = await fetch(`${player.ccServer}/vertaal`, { method: 'POST', body: JSON.stringify({ q, s: first.from, d: first.to }), headers: { 'content-type': 'text/plain' } });
    const { t = [], ok } = await r.json();
    q.forEach((k, i) => { if (t[i] && t[i] !== k) tr.done.set(trKey(first.to, k), t[i]); });
    while (tr.done.size > 3000) tr.done.delete(tr.done.keys().next().value);
    if (!ok && !q.some((k) => tr.done.has(trKey(first.to, k)))) {
      tr.until = Date.now() + 10 * 60e3;
      if (!tr.warned) { tr.warned = true; toast(L('Vertalen lukt nu niet (de gratis hoeveelheid van vandaag is misschien op). Je ziet de ondertiteling van de zender.', 'Translating is not possible now (today\'s free amount may be used up). You see the channel\'s subtitles.')); }
    }
  } catch {
    tr.until = Date.now() + 60e3;
  } finally {
    tr.busy = false;
    paintCc();
    if (tr.queue.size) setTimeout(trFlush, 300);
  }
}
setInterval(() => {
  if (!translating() || Date.now() < tr.until || document.hidden) return;
  const next = airplayPreview?.active() ? airplayPreview.upcoming() : player.upcomingCaptions(30);
  for (const t of next) { const k = cleanCue(t); if (k) trWant(k); }
  trFlush();
}, 2000);

function setupCaptions() {
  // Eenmaal aangezet blijft ondertiteling aan, ook bij andere zenders, met dezelfde keuze.
  applyCc();
  const layer = $('cc-layer').firstElementChild;
  // Tijdens AirPlay toont de telefoon de tweede speler; de tekst komt dan uit die speler.
  const paint = () => {
    if ($('cc-layer').hidden) return;
    const map = translating() ? trText : undefined;
    const text = airplayPreview?.active() ? airplayPreview.text(map) : player.captionText(map);
    if (layer.textContent !== text) layer.textContent = text;
  };
  paintCc = paint;
  video.addEventListener('timeupdate', paint);
  video.addEventListener('seeked', paint);
  // Nieuwe sporen (andere zender, of de stream meldt ze later): de keuze opnieuw toepassen.
  player.addEventListener('captions', () => { applyCc(); updateCc(); });
  player.addEventListener('mode', updateCc);
  onLangChange(() => { if (!store.get('ccLang', '')) applyCc(); updateCc(); });
  // CC: een menu met per taal de ondertiteling van de zender en de vertaling van Tony TV.
  const menu = $('cc-menu');
  const zender = () => state.current?.name || L('de zender', 'the channel');
  const by = () => (yt ? 'YouTube' : 'Tony TV');
  const current = () => {
    if (!P().captionsOn) return 'off';
    const c = ccChoice();
    if (c.tr && translating()) return `${c.lang}-t`;
    return (shownLang() || '').slice(0, 2) || 'und';
  };
  const choose = (val) => {
    menu.hidden = true;
    const on = val !== 'off';
    if (on && val !== 'und') store.set('ccLang', val);
    store.set('cc', on);
    const t = applyCc();
    if (castApi?.connected) castApi.setCaptions?.(on, ccLang());
    updateCc();
    paint();
    let msg = L('Ondertiteling uit', 'Subtitles off');
    if (on) {
      const c = ccChoice();
      const shown = (shownLang() || '').slice(0, 2);
      // YouTube meldt de ondertitels pas even na het aanzetten.
      if (yt && !shown) { toast(L('Ondertiteling aan. Heeft deze uitzending die, dan zie je hem zo.', 'Subtitles on. If this broadcast has them, they appear shortly.')); showOsd(); return; }
      const name = CC_NAMES[c.tr ? c.lang : shown] || (t?.label && !/^(cc\d|captions?|subtitles?|unknown)$/i.test(t.label) ? t.label : L('ondertiteling', 'subtitles'));
      msg = c.tr
        ? L(`Ondertiteling: ${name}, automatisch vertaald door ${by()}`, `Subtitles: ${name}, automatically translated by ${by()}`)
        : L(`Ondertiteling: ${name}, geleverd door ${zender()}`, `Subtitles: ${name}, provided by ${zender()}`);
      if (t?.reload) msg += L('. Je tv laadt de zender even opnieuw.', '. Your TV briefly reloads the channel.');
      else if (video.webkitCurrentPlaybackTargetIsWireless) msg += L('. Gaat mee naar je tv via AirPlay.', '. Sent to your TV over AirPlay.');
    }
    toast(msg);
    showOsd();
  };
  ccToggle = (on) => {
    if (!yt && !ccTracks().length) return null;
    const want = on === undefined ? !P().captionsOn : !!on;
    choose(want ? 'und' : 'off');
    return P().captionsOn;
  };
  $('btn-cc').onclick = (e) => {
    e.stopPropagation();
    if (!menu.hidden) { menu.hidden = true; return; }
    yt?.askCaptions();
    ccMenu();
  };
  ccMenu = () => {
    const have = haveLangs();
    const z = esc(zender());
    const cur = current();
    const none = yt && !have.size;
    const no = none ? L('deze uitzending heeft geen ondertitels', 'this broadcast has no subtitles') : L('niet bij deze zender', 'not on this channel');
    const noTr = yt ? (none ? no : L('YouTube vertaalt deze niet', 'YouTube does not translate these')) : player.ccServer ? L('geen ondertiteling om te vertalen', 'no subtitles to translate') : L('ondertitelserver nodig (Instellingen)', 'needs the subtitle server (Settings)');
    const items = [
      { v: 'en', label: `English - provided by ${z}`, ok: have.has('en'), why: no },
      { v: 'en-t', label: `English - automatically translated by ${by()}`, ok: canTr('en'), why: noTr },
      { v: 'nl', label: `Nederlands - geleverd door ${z}`, ok: have.has('nl'), why: no },
      { v: 'nl-t', label: `Nederlands - automatisch vertaald door ${by()}`, ok: canTr('nl'), why: noTr },
      ...[...have].filter((l) => l && l !== 'nl' && l !== 'en').map((l) => ({ v: l, label: `${CC_NAMES[l] || l} - ${L('geleverd door', 'provided by')} ${z}`, ok: true })),
    ];
    if (have.has('') && ![...have].some((l) => l)) items.push({ v: 'und', label: `${L('Ondertiteling', 'Subtitles')} - ${L('geleverd door', 'provided by')} ${z}`, ok: true });
    const opt = (v, label, sub, ok = true) => `<button class="cc-opt${cur === v ? ' on' : ''}" data-cc="${v}"${ok ? '' : ' disabled'}>${label}${sub ? `<small>${sub}</small>` : ''}</button>`;
    menu.innerHTML = opt('off', L('Uit', 'Off')) + items.map((i) => opt(i.v, i.label, i.ok ? '' : i.why, i.ok)).join('');
    if (video.webkitCurrentPlaybackTargetIsWireless) {
      menu.innerHTML += `<p class="cc-tip">${player.ccServer
        ? L('Je tv krijgt alleen de gekozen ondertiteling, onderin beeld. Niet te zien? Zet op de tv bij de AirPlay-instellingen <b>Ondertiteling en bijschriften</b> aan.', 'Your TV only gets the chosen subtitles, at the bottom. Not visible? On the TV, switch on <b>Subtitles and Captioning</b> in the AirPlay settings.')
        : L('Kiest je tv toch een andere taal of staat de tekst te hoog? Zet bij Instellingen de <b>ondertitelserver</b> aan.', 'Does your TV pick another language or show the text too high? Switch on the <b>subtitle server</b> in Settings.')}</p>`;
    }
    menu.querySelectorAll('[data-cc]').forEach((b) => (b.onclick = (ev) => { ev.stopPropagation(); choose(b.dataset.cc); }));
    // Onder de CC-knop, over de pagina heen; past het er niet onder, dan erboven.
    menu.classList.add('float');
    menu.style.top = '0px'; menu.style.left = '0px'; menu.style.right = 'auto';
    menu.hidden = false;
    const btn = $('btn-cc').getBoundingClientRect();
    const box = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(btn.right - box.width, innerWidth - box.width - 8));
    let top = btn.bottom + 6;
    if (top + box.height > menuFloor()) top = Math.max(8, yt ? menuFloor() - box.height : btn.top - box.height - 6);
    menu.style.left = `${left}px`; menu.style.top = `${top}px`;
    menuY = scrollY;
    showOsd();
  };
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; });
  // Het menu zweeft op een vaste plek: bij scrollen of draaien dicht.
  for (const ev of ['scroll', 'resize']) addEventListener(ev, () => { if (!menu.hidden && moved(ev)) menu.hidden = true; }, { passive: true });
}

// ---------- Wat vind je leuk? ----------

async function runTaste() {
  const picked = await askTaste({
    ready: (code) => (state.lineups[code] || []).some((c) => c.urls?.length || c.external?.length),
    pickChannels: (code, n) => (state.lineups[code] || []).filter((c) => c.urls?.length || c.external?.length).slice(0, n),
  });
  store.set('tasteDone', true);
  if (!picked.length) return;
  let added = 0;
  for (const c of picked) if (!state.favorites.has(favKey(c))) { state.favorites.add(favKey(c)); added++; }
  store.set('favorites', [...state.favorites]);
  render();
  toast(L(`${added} zenders bij je favorieten gezet. Je vindt ze onder Favorieten.`, `${added} channels added to your favourites. Find them under Favourites.`));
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
  const r = P().range();
  const scrub = $('scrubber');
  const live = P().isLive();
  scrub.disabled = !r;
  if (r && !scrubbing) scrub.value = Math.round(((V().currentTime - r.start) / (r.end - r.start)) * 1000);
  const behind = P().behindLive();
  $('time-behind').textContent = live ? (r ? `-${fmt(r.end - r.start)}` : 'Live') : `-${fmt(behind)}`;
  $('time-behind').title = live ? L('Zoveel kun je terugspoelen', 'How far you can rewind') : L('Achter op live', 'Behind live');
  // Een video die niet live is: hoe ver je bent, en geen Live-knop.
  const file = !!yt && !yt.live;
  if (file) { $('time-behind').textContent = r ? `${fmt(V().currentTime)} / ${fmt(r.end)}` : ''; $('time-behind').title = ''; }
  const badge = $('osd-badge');
  badge.textContent = live ? 'LIVE' : L('UITGESTELD', 'DELAYED');
  badge.className = 'badge ' + (live ? 'live' : 'shifted');
  if (file) { badge.textContent = 'VIDEO'; badge.className = 'badge shifted'; }
  $('btn-live').hidden = file;
  $('btn-restart').hidden = !!yt && !file;
  $('btn-back').disabled = $('btn-fwd').disabled = !!yt && !r;
  $('btn-live').classList.toggle('is-live', live);
  $('btn-play').setAttribute('aria-label', V().paused ? L('Afspelen', 'Play') : L('Pauzeren', 'Pause'));
  $('btn-play').querySelector('.i-pause').style.display = V().paused ? 'none' : '';
  $('btn-play').querySelector('.i-play').style.display = V().paused ? '' : 'none';
}

let osdTimer;
function showOsd() {
  const osd = $('osd');
  osd.classList.remove('dim');
  clearTimeout(osdTimer);
  osdTimer = setTimeout(() => { if (!V().paused && !scrubbing) osd.classList.add('dim'); }, 4000);
}

let toastTimer;
// Uitleg die je maar één keer nodig hebt.
function tip(key, msg) {
  const seen = store.get('tips', []);
  if (seen.includes(key)) return;
  store.set('tips', [...seen, key]);
  toast(msg);
}
// Alleen voor wat je moet weten en niet al op het scherm ziet.
function toast(msg) {
  const t = $('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), 4500);
}

// ---------- Stemming: kies er een voor mij ----------
let moodRetry = false;
let moodRetries = 0;
function moodGo(auto = false) {
  if (!auto) moodRetries = 0;
  const pick = moodPick(moodNow(), state.current);
  if (!pick) return;
  tune(pick.c);
  moodRetry = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
video.addEventListener('playing', () => { moodRetry = false; });

// ---------- Tony zapt voor je: elke paar minuten een andere zender ----------
// Door alle categorieën heen, elke keer een andere. Gestart vanuit Stemming: binnen je stemming.
const TEMPI = [1, 3, 10, 30]; // minuten
const autoZapMin = () => (TEMPI.includes(store.get('zapTempo', 3)) ? store.get('zapTempo', 3) : 3);
const autoz = { on: false, due: 0, timer: 0, tick: 0, busy: false, fails: 0, recent: [], groups: [], mood: false, from: '', why: '' };
const autoZapOn = () => autoz.on;
function autoZapPick() {
  const ok = (c) => plays(c, true) && !storing.isDown(c) && !needsVpn(c) && (!state.current || favKey(c) !== favKey(state.current))
    && !autoz.recent.includes(favKey(c)) && kidsAllowed(c) && !smaak.blocked(favKey(c));
  if (autoz.mood && !kidsOn()) {
    const mood = MOODS(L).find((m) => m.id === state.mood) || MOODS(L)[0];
    autoz.from = `${mood.icon} ${mood.label}`;
    const top = moodNow().filter((x) => x.score > -5 && ok(x.c)).slice(0, 10);
    const pick = top[Math.floor(Math.random() * top.length)];
    if (pick) return pick;
  }
  autoz.from = kidsOn() ? L('Kinderzenders', 'Kids channels') : L('Alle categorieën', 'All categories');
  // Eerst een categorie die net niet geweest is, dan een lijst, dan een zender: zo telt een kleine
  // lijst even zwaar als een grote. Van de landen alleen de lijsten met Nederlands of Engels.
  const world = new Set(['top', 'nl', 'uk', 'us', 'ca']);
  const pools = GROUPS().map((g) => ({
    id: g.id,
    lists: g.lists.filter((l) => g.id !== 'world' || world.has(l))
      .map((l) => ({ l, list: (state.lineups[l] || []).filter((c) => !c.radio && ok(c)) })).filter((x) => x.list.length),
  })).filter((g) => g.lists.length);
  // Kent hij je smaak, dan telt die mee. Eén op de vier keer kiest hij vrij: het blijft verrassen.
  const taste = smaak.knows && !kidsOn() && Math.random() > 0.25;
  const listW = (x) => (taste ? smaak.listW(x.l) : 1);
  const fresh = pools.filter((g) => !autoz.groups.includes(g.id));
  const from = fresh.length ? fresh : pools;
  if (!from.length) return null;
  const g = smaak.any(from, (x) => { const w = x.lists.map(listW); const top = Math.max(...w); return top > 1 ? top : w.reduce((a, b) => a + b, 0) / w.length; });
  autoz.groups = [...autoz.groups, g.id].slice(-Math.max(1, Math.min(smaak.knows ? 1 : 5, pools.length - 2)));
  const { l, list } = smaak.any(g.lists, listW);
  const c = smaak.any(list, (x) => (taste ? smaak.chW(favKey(x)) : 1));
  return { c, why: kidsOn() ? '' : `${listName(c.country)}${smaak.likes(l) ? L(', want dat vind je leuk', ', because you like that') : ''}` };
}
function autoZapNext(first = false) {
  clearTimeout(autoz.timer);
  const pick = autoZapPick();
  if (!pick) { if (autoz.recent.length) { autoz.recent = []; return autoZapNext(first); } toast(L('Geen andere zender om naartoe te zappen.', 'No other channel to zap to.')); autoZap(false); return; }
  autoz.recent.push(favKey(pick.c));
  if (autoz.recent.length > 40) autoz.recent.shift();
  autoz.busy = true;
  zapFx(pick.c);
  retro?.click();
  tune(pick.c);
  autoz.busy = false;
  autoz.why = pick.why;
  autoz.due = Date.now() + autoZapMin() * 60e3;
  autoz.timer = setTimeout(() => autoZapNext(), autoZapMin() * 60e3);
  autoZapBar();
}
function autoZapBar() {
  const bar = $('autozap-bar');
  bar.hidden = !autoz.on;
  if (!autoz.on) { bar.innerHTML = ''; return; }
  const left = Math.max(0, Math.round((autoz.due - Date.now()) / 1000));
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  if (!bar.firstChild) {
    bar.innerHTML = `<span class="samen-ico" aria-hidden="true">🔀</span>
      <div class="samen-info"><p class="samen-title">${L('Tony zapt voor je', 'Tony zaps for you')}</p><p class="samen-sub"></p></div>
      <button class="icon-btn small" data-stop aria-label="${L('Stop met zappen', 'Stop zapping')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      <div class="az-acts"><button class="pill small" data-tempo></button>
        ${kidsOn() ? '' : `<button class="pill small" data-duim="1" aria-label="${L('Leuk: vaker zoiets', 'Like: more of this')}" title="${L('Vaker zoiets', 'More of this')}">👍</button><button class="pill small" data-duim="-1" aria-label="${L('Niet leuk: deze niet meer', 'Dislike: not this one again')}" title="${L('Deze niet meer', 'Not this one again')}">👎</button>`}
        <button class="pill small" data-now>${L('Volgende', 'Next')}</button></div>`;
    bar.querySelector('[data-now]').onclick = () => autoZapNext();
    bar.querySelector('[data-stop]').onclick = () => autoZap(false);
    bar.querySelector('[data-tempo]').onclick = () => {
      const min = TEMPI[(TEMPI.indexOf(autoZapMin()) + 1) % TEMPI.length];
      store.set('zapTempo', min);
      clearTimeout(autoz.timer);
      autoz.due = Date.now() + min * 60e3;
      autoz.timer = setTimeout(() => autoZapNext(), min * 60e3);
      autoZapBar();
    };
    bar.querySelectorAll('[data-duim]').forEach((b) => (b.onclick = () => {
      const c = state.current;
      if (!c) return;
      const now = smaak.thumb(favKey(c), c.country, Number(b.dataset.duim));
      if (now < 0) { autoZapNext(); toast(L(`${c.name} komt niet meer langs. Wissen kan bij Instellingen.`, `${c.name} will not come by again. You can clear this in Settings.`)); return; }
      autoZapBar();
      if (now) tip('duim', L(`👍 Vaker iets uit "${listName(c.country)}".`, `👍 More from "${listName(c.country)}".`));
    }));
  }
  const tempo = bar.querySelector('[data-tempo]');
  tempo.textContent = `⏱ ${autoZapMin()} min`;
  tempo.setAttribute('aria-label', L(`Elke ${autoZapMin()} minuten zappen. Tik voor een ander tempo.`, `Zapping every ${autoZapMin()} minutes. Tap to change.`));
  const vote = state.current ? smaak.vote(favKey(state.current)) : 0;
  bar.querySelectorAll('[data-duim]').forEach((b) => { const on = Number(b.dataset.duim) === vote; b.classList.toggle('primary', on); b.setAttribute('aria-pressed', String(on)); });
  bar.querySelector('.samen-sub').textContent = L(`Volgende over ${mmss} · ${autoz.why || autoz.from}`, `Next in ${mmss} · ${autoz.why || autoz.from}`);
}
function autoZap(on) {
  clearTimeout(autoz.timer);
  clearInterval(autoz.tick);
  autoz.on = !!on;
  autoz.fails = 0;
  if (!on) { autoZapBar(); return; }
  $('more-menu').hidden = true;
  autoz.recent = state.current ? [favKey(state.current)] : [];
  autoz.groups = [];
  autoz.mood = state.view === 'mood';
  autoZapNext(true);
  autoz.tick = setInterval(autoZapBar, 1000);
  { const m = autoZapMin(); tip('zapt', L(`Tony zapt voor je: elke ${m === 1 ? 'minuut' : `${m} minuten`} een andere zender. Zelf een zender kiezen stopt het.`, `Tony zaps for you: a different channel every ${m === 1 ? 'minute' : `${m} minutes`}. Picking a channel yourself stops it.`)); }
}

// ---------- Praat tegen Tony ----------
// Een opdracht uitvoeren, hier of (als deze telefoon een afstandsbediening is) op het scherm.
function act(c, extra = {}) {
  if (afstand?.remote) { afstand.cmd(c, extra); return; }
  remoteCmd({ c, ...extra });
}
// `alts`: wat de herkenning gehoord denkt te hebben, beste eerst. Geeft { ok } terug, of
// { text, suggest } als het niet zeker is; dan kan de kijker kiezen.
function voice(alts) {
  const cmds = (alts || []).map((a) => parseCommand(a)).filter(Boolean);
  if (!cmds.length) return { again: true };
  const remote = !!afstand?.remote;
  const all = Object.values(state.lineups).flat().filter((c) => (c.urls?.length || c.external) && kidsAllowed(c));
  // Dezelfde zender staat in meer lijsten: neem degene die hier direct speelt.
  const byName = new Map();
  const how = (c) => (storing.isDown(c) ? 0 : c.yt ? (plays(c, true) ? 2 : 1) : c.urls?.length && !needsVpn(c) ? 3 : 0);
  for (const c of all) { const o = byName.get(c.name); if (!o || how(c) > how(o)) byName.set(c.name, c); }
  const pool = [...byName.values()];
  const rank = new Map();
  for (const m of cmds) {
    if (m.act !== 'channel') continue;
    for (const r of rankChannels(m.q, pool)) if (!(rank.get(r.c)?.score >= r.score)) rank.set(r.c, r);
  }
  // "BBC twee" is er niet: bied dan wel de andere BBC-zenders aan.
  if (![...rank.values()].some((r) => r.score >= 72)) {
    for (const m of cmds) {
      const q = m.act === 'channel' && /\d/.test(m.q) ? m.q.replace(/\d+/g, '').trim() : '';
      if (q) for (const r of rankChannels(q, pool)) if (!rank.has(r.c)) rank.set(r.c, { c: r.c, score: Math.min(68, r.score) });
    }
  }
  const ranked = [...rank.values()].sort((x, y) => y.score - x.score || how(y.c) - how(x.c));
  const top = ranked[0];
  // Is het eerste alternatief geen duidelijke zender, dan telt een opdracht uit een later alternatief.
  const cmd = cmds[0].act === 'channel' && !(top?.score >= 72) ? cmds.find((m) => m.act !== 'channel') || cmds[0] : cmds[0];
  const ok = { ok: true };
  if (cmd.act === 'zap') { zap(cmd.n); return ok; }
  if (cmd.act === 'pause') { if (remote) act('play'); else V().pause(); return ok; }
  if (cmd.act === 'play') { if (remote) act('play'); else V().play().catch(() => {}); return ok; }
  if (cmd.act === 'live') { act('live'); return ok; }
  if (cmd.act === 'mute') { if (remote || !isStil()) act('mute'); return ok; }
  if (cmd.act === 'unmute') { if (remote || isStil()) act('mute'); return ok; }
  if (cmd.act === 'vol') { act('vol', { n: cmd.n }); return ok; }
  if (cmd.act === 'cc') {
    if (remote) { act('cc'); return ok; }
    const r = ccToggle(cmd.n === -1 ? undefined : !!cmd.n);
    if (r === null) toast(L('Deze zender heeft geen ondertiteling.', 'This channel has no subtitles.'));
    return ok;
  }
  if (cmd.act === 'swap') { if (!remote && !swapBack()) toast(L('Er is nog geen vorige zender.', 'There is no previous channel yet.')); return ok; }
  if (cmd.act === 'ads') {
    if (!remote && !state.current) toast(L('Er staat nu geen zender aan.', 'No channel is on right now.'));
    else if (!remote && multiview?.open) toast(L('De Reclamewacht werkt niet tijdens meerbeeld.', 'The ad break timer does not work during multiview.'));
    else if (!remote) adsOn();
    return ok;
  }
  if (cmd.act === 'fun') { openFun(cmd.q, cmd.n); return ok; }
  if (cmd.act === 'teletext') { if (!kidsOn()) teletekst(); return ok; }
  if (cmd.act === 'surprise') { surprise(); return ok; }
  if (cmd.act === 'autozap') { if (remote) act('autozap'); else autoZap(!!cmd.n); return ok; }
  if (cmd.act === 'num') { tuneNumber(cmd.n); return ok; }
  if (cmd.act === 'off') { if (!remote) stopWatching(); return ok; }
  if (cmd.act === 'view') {
    if (kidsOn() && !['tv', 'guide', 'fav'].includes(cmd.q)) return ok;
    state.view = cmd.q; render(); window.scrollTo({ top: 0 }); return ok;
  }
  if (cmd.act === 'what') {
    const c = state.current;
    const now = c && (yt ? yt.title : nowNext(state.epg[c.country], c.key, viewerTime(c))?.now?.title);
    toast(!c ? L('Er staat nu geen zender aan.', 'No channel is on right now.') : now ? `${c.name}: ${now}` : L(`Je kijkt naar ${c.name}.`, `You are watching ${c.name}.`));
    return ok;
  }
  const go = (c) => {
    if (!remote) { zapFx(c); retro?.click(); }
    tune(c);
    return ok;
  };
  // Een lijst bij naam ("zet ijshockey aan", "open films"), maar een zender die precies zo heet gaat voor.
  const list = !remote && cmds.filter((m) => m.act === 'channel').map((m) => listByName(m.q)).find(Boolean);
  if (list && !(top?.score >= 100) && (cmd.open || !cmd.mood)) {
    state.view = 'tv'; state.country = list; state.query = ''; $('search').value = '';
    render(); window.scrollTo({ top: 0 });
    const first = !cmd.open && currentList().find((c) => how(c) >= 2);
    if (first) return go(first);
    return ok;
  }
  if (cmd.mood && !kidsOn() && !(top?.score >= 95)) {
    if (remote) { act('mood', { q: cmd.mood }); return ok; }
    if (MOODS(L).some((m) => m.id === cmd.mood)) { state.mood = cmd.mood; store.set('mood', cmd.mood); }
    state.view = 'mood'; render(); moodGo(); return ok;
  }
  if (top?.score >= 72 && !cmd.search) return go(top.c);
  // Een programma dat nu bezig is ("zet Top Gear aan").
  const progs = pool.map((c) => ({ c, name: nowNext(state.epg[c.country], c.key)?.now?.title })).filter((p) => p.name);
  const onAir = cmds.filter((m) => m.act === 'channel').flatMap((m) => rankChannels(m.q, progs)).sort((x, y) => y.score - x.score);
  if (onAir[0]?.score >= 85 && !cmd.search) return go(onAir[0].c.c);
  const search = () => {
    state.query = cmd.q || cmd.text;
    $('search').value = state.query;
    if (state.view === 'settings') state.view = 'tv';
    render();
  };
  if (cmd.search) { search(); return ok; }
  const options = [...ranked.slice(0, 3).map((r) => ({ label: r.c.name, go: () => go(r.c) })),
    ...onAir.filter((r) => r.score >= 60).slice(0, 2).map((r) => ({ label: `${r.c.name} (${r.c.c.name})`, go: () => go(r.c.c) }))].slice(0, 4);
  return { text: cmd.text, suggest: [...options, ...(remote ? [] : [{ label: L(`Zoek "${cmd.q || cmd.text}"`, `Search "${cmd.q || cmd.text}"`), go: search }])] };
}
// De lijst die zo heet ("ijshockey", "films", "duitsland"), of null.
function listByName(q) {
  const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '');
  const want = plain(q.replace(/\b(leuke?|goede?|mooie?|nieuwe?|wat|iets|met|over|some|good|nice|something|about)\b/g, ''));
  if (want.length < 3) return null;
  const all = tabs().filter((t) => !kidsOn() || KIDS_LISTS.includes(t.code));
  return (all.find((t) => plain(t.label) === want)
    || all.find((t) => t.code === ({ film: 'movies', films: 'movies', movies: 'movies', nieuws: 'news', tuin: 'green', tuinieren: 'green', moestuin: 'green', ambacht: 'green', garden: 'green', gardening: 'green', filosofie: 'mind', philosophy: 'mind', news: 'news', muziek: 'music', music: 'music', sport: 'sport', sports: 'sport', kinderen: 'kids', kids: 'kids', hockey: 'sp_hockey', icehockey: 'sp_hockey', zeilen: 'sp_sail', sailing: 'sp_sail', beleef: 'fun', wintersport: 'sp_winter', wintersports: 'sp_winter', atletiek: 'sp_athl', wielrennen: 'sp_athl', cameras: 'cams', livecameras: 'cams', makers: 'make', kortefilms: 'short', shortfilms: 'short', regionaal: 'nl', formule1: 'cars' }[want])))?.code || null;
}

// Niets meer kijken (kinderprofiel: tijd is op, of een zender die er niet in hoort).
function stopWatching() {
  adsOff(); // tv uit: dan ook niet vanzelf terugkomen
  autoZap(false);
  multiview?.destroy(); multiview = null;
  ytOff(); player.stop();
  stuckOff();
  state.current = null;
  showRadio(null); showVpnHint(null);
  $('osd').hidden = true;
  $('placeholder').innerHTML = `<p>${L('Kies een zender om te kijken', 'Pick a channel to watch')}</p>`;
  $('placeholder').onclick = null;
  $('placeholder').hidden = false;
  renderList();
}

// ---------- Teletekst: de gids zoals vroeger ----------
let ttx = null;
function teletekst(start) {
  if (ttx) { ttx.close(); return; }
  $('more-menu').hidden = true;
  ttx = openTeletekst({
    L, start, groups: GROUPS, lineups: () => state.lineups, listName, nowNext, hhmm,
    epgFor: (l) => (state.epg[l] ? Promise.resolve(state.epg[l]) : loadEpg(l).then((e) => (state.epg[l] = e))),
    favorites: () => Object.values(state.lineups).flat().filter((c) => state.favorites.has(favKey(c))),
    current: () => state.current,
    usable: (c) => !!(c.urls?.length || c.external) && !storing.isDown(c) && !needsVpn(c),
    onTune: (c) => watchNow(c),
    toggleCc: () => ccToggle(),
    onClose: () => { ttx = null; },
  });
}

// ---------- Duurt het lang? Rustig de controle aanbieden ----------
let stuckTimer = 0;
function stuckOff() { clearTimeout(stuckTimer); $('stuck')?.remove(); }
function stuckWatch() {
  stuckOff();
  stuckTimer = setTimeout(() => {
    const c = state.current;
    if (!c || (c.external && !yt) || yt?.blocked || !V().paused && V().readyState > 2) return;
    const b = document.createElement('button');
    b.id = 'stuck';
    b.className = 'pill small stuck-pill';
    b.textContent = L('Duurt lang? Controleer', 'Taking long? Check');
    b.onclick = (e) => { e.stopPropagation(); stuckOff(); storing.diagnose(c); };
    // Bij YouTube onder het beeld.
    if (yt) $('yt-bar').querySelector('.yt-acts').prepend(b); else $('stage').appendChild(b);
  }, 15e3);
}

// ---------- Meer: meerbeeld, samen kijken, wat heb ik gemist, werkt niet ----------
function moreMenu() {
  const menu = $('more-menu');
  if (!menu.hidden) { menu.hidden = true; return; }
  const c = state.current;
  const wireless = !!video.webkitCurrentPlaybackTargetIsWireless || castApi?.connected || player.remoteConnected;
  const items = [
    !wireless && !c?.radio && !kidsOn() && ['mv', '⊞', L('Meerbeeld', 'Multiview'), L('Twee tot vier zenders tegelijk', 'Two to four channels at once')],
    c && !multiview?.open && !afstand?.remote && ['ads', '⏳', wacht.k ? L('Reclamewacht stoppen', 'Stop the ad break timer') : L('Reclamewacht', 'Ad break timer'), wacht.k ? L('Je blijft bij deze zender', 'You stay on this channel') : L('Zap weg, over 2 minuten ben je terug', 'Zap away, back in 2 minutes')],
    !kidsOn() && ['samen', '👥', samen?.active ? L('Samen kijken: link delen', 'Watching together: share link') : L('Samen kijken', 'Watch together'), L('Kijk op afstand met vrienden', 'Watch remotely with friends')],
    !kidsOn() && (afstand?.screen || matchMedia('(hover: hover)').matches) && ['remote', '📱', afstand?.screen ? L('Afstandsbediening: QR-code', 'Remote: QR code') : L('Bedien met je telefoon', 'Control with your phone'), L('Scan de QR-code met je telefoon', 'Scan the QR code with your phone')],
    player.captionTracks().length && !kidsOn() && ['recap', '✨', L('Wat heb ik gemist?', 'What did I miss?'), L('De laatste 5 minuten in het kort', 'The last 5 minutes in brief')],
    ['autozap', '🔀', autoz.on ? L('Stop met zappen', 'Stop zapping') : L('Tony zapt voor je', 'Tony zaps for you'), state.view === 'mood' ? L('Steeds iets anders in je stemming', 'Always something else in your mood') : L('Steeds iets anders, uit alle categorieën', 'Always something else, from all categories')],
    !kidsOn() && ['tekst', '📟', L('Teletekst', 'Teletext'), L('De gids zoals vroeger', 'The guide, old style')],
    yt && ['pip', '⧉', L('Beeld-in-beeld', 'Picture-in-picture'), L('Verder kijken in een klein beeld', 'Keep watching in a small picture')],
    ['help', '🔧', L('Werkt niet?', 'Not working?'), L('Controleer zender, internet en VPN', 'Check channel, internet and VPN')],
  ].filter(Boolean);
  menu.innerHTML = items.map(([id, ico, t, sub]) => `<button class="more-item" data-more="${id}" role="menuitem"><span class="mi" aria-hidden="true">${ico}</span><span><b>${t}</b><small>${sub}</small></span></button>`).join('');
  // Net als het CC-menu: zwevend onder de knop, of erboven als het er niet onder past.
  menu.classList.add('float');
  menu.style.top = '0px'; menu.style.left = '0px'; menu.style.right = 'auto';
  menu.hidden = false;
  const btn = $('btn-more').getBoundingClientRect();
  const box = menu.getBoundingClientRect();
  let top = btn.bottom + 6;
  if (top + box.height > menuFloor()) top = Math.max(8, yt ? menuFloor() - box.height : btn.top - box.height - 6);
  menu.style.left = `${Math.max(8, Math.min(btn.right - box.width, innerWidth - box.width - 8))}px`;
  menu.style.top = `${top}px`;
  menuY = scrollY;
  const off = (e) => { if (!menu.contains(e.target)) { menu.hidden = true; document.removeEventListener('click', off); } };
  menu.querySelectorAll('[data-more]').forEach((b) => (b.onclick = (e) => {
    e.stopPropagation();
    menu.hidden = true;
    document.removeEventListener('click', off);
    const id = b.dataset.more;
    if (['samen', 'remote', 'tekst', 'help'].includes(id)) leaveFull();
    if (id === 'mv') { if (wacht.k) adsOff(); startMultiview(); }
    else if (id === 'ads') { if (wacht.k) adsOff(); else adsOn(); }
    else if (id === 'samen') samen?.start();
    else if (id === 'recap') {
      const nn = nowNext(state.epg[c.country], c.key, viewerTime(c));
      showRecap({ stage: $('stage'), player, server: ccServer(), L, lang: getLang(), channel: c, prog: nn?.now?.title, desc: nn?.now?.desc });
    } else if (id === 'tekst') teletekst();
    else if (id === 'remote') afstand?.pair();
    else if (id === 'autozap') autoZap(!autoz.on);
    else if (id === 'pip') ytPip();
    else if (id === 'help') storing.diagnose(c);
  }));
  setTimeout(() => document.addEventListener('click', off), 0);
}
for (const ev of ['scroll', 'resize']) addEventListener(ev, () => { const m = $('more-menu'); if (m && !m.hidden && moved(ev)) m.hidden = true; }, { passive: true });

function startMultiview() {
  const c = state.current;
  if (!c) return;
  // De huidige zender, dan je favorieten, anders de buren in de lijst.
  const ok = (z) => plays(z) && !z.radio && !storing.isDown(z) && !needsVpn(z) && favKey(z) !== favKey(c);
  const favs = Object.values(state.lineups).flat().filter((z) => state.favorites.has(favKey(z)) && ok(z));
  const list = state.lineups[c.country] || [];
  const i = list.findIndex((z) => favKey(z) === favKey(c));
  const near = list.map((z, j) => [z, Math.abs(j - i)]).sort((x, y) => x[1] - y[1]).map(([z]) => z).filter(ok);
  const seen = new Set([favKey(c)]);
  // Op een telefoon past één YouTube-beeld: dat moet van YouTube minstens 200 beeldpunten hoog blijven.
  let tubes = c.yt ? 1 : 0;
  const room = roomy($('stage')) ? 4 : 1;
  const more = [...favs, ...near].filter((z) => !seen.has(favKey(z)) && seen.add(favKey(z)) && (!z.yt || ++tubes <= room)).slice(0, 3);
  if (!more.length) { toast(L('Geen andere zenders om erbij te zetten.', 'No other channels to add.')); return; }
  ytOff();
  player.stop();
  $('osd').hidden = true;
  closeRecap();
  multiview = openMultiview({ stage: $('stage'), channels: [c, ...more], L, lang: getLang(), muted: stil, onSound: () => { stil = false; video.muted = false; muteBtn(); }, onClose: (sel) => { multiview = null; if (sel) tune(sel); } });
  tip('mv', L('Meerbeeld: tik op een beeld voor het geluid. Een zender in de lijst komt in het gekozen beeld.', 'Multiview: tap a picture for its sound. A channel from the list goes into the chosen picture.'));
}

// Een zender terugvinden aan land en sleutel (samen kijken, afstandsbediening).
const findCh = (ch) => ch && ((state.lineups[ch.country] || []).find((z) => z.key === ch.key)
  || Object.values(state.lineups).flat().find((z) => z.key === ch.key));

// Afstandsbediening: wat er op dit scherm speelt, voor de telefoon.
function remoteNow() {
  const c = state.current;
  const nn = c && !c.external ? nowNext(state.epg[c.country], c.key, viewerTime(c)) : null;
  return {
    ch: c ? { country: c.country, key: c.key, name: c.name, number: c.number } : null,
    prog: yt ? yt.title : nn?.now?.title || '', next: nn?.next?.title || '', paused: V().paused, muted: isStil(), vol: V().volume,
    cc: P().captionsOn, hasCc: !!yt || ccTracks().length > 0, list: c ? listName(c.country) : '',
  };
}
// Afstandsbediening: een opdracht van de telefoon uitvoeren op dit scherm.
function remoteCmd(m) {
  const n = Number(m.n) || 0;
  if (m.c === 'tune') { const c = findCh(m.ch); if (c) { zapFx(c); retro?.click(); watchNow(c); } }
  else if (m.c === 'zap') zap(n < 0 ? -1 : 1);
  else if (m.c === 'num') { if (n > 0) tuneNumber(n); }
  else if (m.c === 'play') { if (castApi?.connected) castApi.togglePause(); else if (state.current) P().togglePlay(); }
  else if (m.c === 'mute') { const on = !isStil(); setStil(on); toast(on ? L('🔇 Geluid uit', '🔇 Muted') : L('🔈 Geluid aan', '🔈 Sound on')); }
  else if (m.c === 'vol') {
    setStil(false);
    V().volume = Math.max(0, Math.min(1, Math.round((V().volume + n / 100) * 10) / 10));
    toast(`🔊 ${Math.round(V().volume * 100)}%`);
  } else if (m.c === 'cc') { if (ccToggle() === null) toast(L('Deze zender heeft geen ondertiteling.', 'This channel has no subtitles.')); }
  else if (m.c === 'live') P().goLive();
  else if (m.c === 'back') P().seekBy(-30);
  else if (m.c === 'fwd') P().seekBy(30);
  else if (m.c === 'surprise') surprise();
  else if (m.c === 'mood') { if (MOODS(L).some((z) => z.id === m.q)) { state.mood = m.q; store.set('mood', m.q); } moodGo(); }
  else if (m.c === 'autozap') autoZap(!autoZapOn());
  if (state.current) showOsd();
}

// Samen kijken: een wissel van een kijkgenoot overnemen.
function samenApply({ ch, behind, paused }) {
  const c = findCh(ch);
  if (!c) { toast(L(`Je kijkgenoot kijkt ${ch.name}; die zender heb jij niet.`, `Your friend is watching ${ch.name}; you do not have that channel.`)); return; }
  multiview?.destroy();
  multiview = null;
  const align = () => {
    if (yt && !yt.live) { // losse video's: alleen samen pauzeren en verder kijken
      if (paused) V().pause(); else V().play();
      return;
    }
    if (paused) V().pause(); else V().play().catch(() => {});
    if (Math.abs(P().behindLive() - behind) > (yt ? 15 : 4)) { if (behind > 3) P().startOver(behind); else P().goLive(); if (paused) V().pause(); }
  };
  if (!state.current || favKey(state.current) !== favKey(c)) {
    if (state.view !== 'tv' && state.view !== 'guide') { state.view = 'tv'; render(); }
    tune(c);
    toast(L(`Samen: ${c.name}`, `Together: ${c.name}`));
    const once = () => { player.removeEventListener('playing', once); setTimeout(align, 1200); };
    player.addEventListener('playing', once);
    // Speelt de zender niet, dan ook later niet alsnog uitlijnen op een andere zender.
    setTimeout(() => player.removeEventListener('playing', once), 30e3);
  } else align();
}

// ---------- Koppelingen ----------

function bind() {
  // Kinderprofiel eerst: dat bepaalt wat er verder te zien is.
  kids = setupKids({
    L, store, toast, stopWatching,
    playing: () => !!state.current && !V().paused && (!!yt || player.mode !== 'idle'),
    onChange: (on) => {
      if (on) {
        autoZap(false); adsOff(); samen?.leave(true); afstand?.stop(true); multiview?.destroy(); multiview = null;
        if (state.current && !kidsAllowed(state.current)) stopWatching();
        state.country = 'kids';
        if (!['tv', 'guide', 'fav'].includes(state.view)) state.view = 'tv';
      } else if (!tabs().some((t) => t.code === state.country)) state.country = 'free';
      render();
      window.scrollTo({ top: 0 });
    },
  });
  kidsOn = () => !!kids?.on;
  kidsAllowed = (c) => !kids || kids.allowed(c);
  // Geen samen-kijken- of afstandsbedieningslinks in het kinderprofiel.
  if (kidsOn() && /[?&](samen|remote)=/.test(location.search)) history.replaceState(null, '', location.pathname + location.hash);
  $('btn-kids').onclick = () => kids.enable();
  document.querySelectorAll('.nav-btn').forEach((b) => (b.onclick = () => {
    // Kinderprofiel: de knop Instellingen is de knop voor ouders.
    if (kidsOn() && b.dataset.view === 'settings') { kids.disable(); return; }
    state.view = b.dataset.view; render(); window.scrollTo({ top: 0 });
  }));
  $('opt-rust').onchange = (e) => { store.set('rust', e.target.checked); setRust(e.target.checked); seizoen?.refresh(); };
  $('btn-smaak').onclick = () => { smaak.clear(); renderSettings(); };
  reis = setupReis({
    store, toast, play: (c) => funTune(c), current: () => (state.current ? favKey(state.current) : null), playing: () => !!state.current && !V().paused,
    // Per land wat hier nu speelt: zenders met een landcode en de livecamera's daar. Nederland is thuis.
    places: () => {
      const out = {};
      const seen = new Set();
      for (const c of Object.values(state.lineups).flat()) {
        const m = c.cam ? c.cam.cc : /\.([a-z]{2})(?:@|$)/.exec(c.id || '')?.[1];
        const cc = m === 'uk' ? 'gb' : m;
        if (!cc || cc === 'nl' || c.country === 'own' || seen.has(c.key) || !canPlay(c)) continue;
        seen.add(c.key);
        (out[cc] ??= []).push(c);
      }
      return out;
    },
  });
  $('search').oninput = (e) => { state.query = e.target.value; renderList(); };
  $('btn-surprise').onclick = () => surprise();
  $('btn-refresh').onclick = async () => {
    const btn = $('btn-refresh');
    if (btn.classList.contains('busy')) return;
    btn.classList.add('busy');
    try { await refreshLineups(true); await loadOwnPlaylist(); rebuildTop(); render(); } finally { btn.classList.remove('busy'); }
    toast(L('Zenderlijst bijgewerkt.', 'Channel list updated.'));
  };

  $('btn-play').onclick = () => { P().togglePlay(); showOsd(); };
  $('btn-back').onclick = () => { P().seekBy(-30); showOsd(); };
  $('btn-fwd').onclick = () => { P().seekBy(30); showOsd(); };
  $('btn-live').onclick = () => { P().goLive(); showOsd(); };
  $('btn-restart').onclick = () => { restartProgramme(); showOsd(); };
  $('btn-prev').onclick = () => zap(-1);
  $('btn-more').onclick = (e) => { e.stopPropagation(); moreMenu(); showOsd(); };
  storing = setupStoring({
    state, player, L, toast, tune, favKey, server: ccServer, needsVpn, vpnActive, inCountry, flagOf, nowNext, tvHasVpn, logoOf, initials,
    yt: () => yt,
    connectFor: (geo) => connectFor(geo, toast),
    casting: () => !!(castApi?.connected || player.remoteConnected || video.webkitCurrentPlaybackTargetIsWireless),
    onChange: () => { if (state.view !== 'settings') renderList(); },
  });
  samen = setupSamen({
    server: ccServer, L, toast, stage: $('stage'), bar: $('samen-bar'), apply: samenApply,
    current: () => state.current, behind: () => P().behindLive(), paused: () => V().paused, layer,
  });
  for (const ev of ['pause', 'play', 'seeked']) video.addEventListener(ev, samenSoon);
  // Telefoon als afstandsbediening (dit scherm wordt bediend, of deze telefoon bedient een scherm).
  afstand = setupAfstand({
    server: ccServer, L, toast, stage: $('stage'), bar: $('remote-bar'), now: remoteNow, onCmd: remoteCmd,
    numpad: (fn) => openPad(fn),
    onNow: (m) => {
      const c = findCh(m?.ch);
      if ((c || null) !== state.current) { state.current = c || null; renderList(); }
    },
    onMode: (role) => {
      const was = document.body.classList.contains('remote-mode');
      document.body.classList.toggle('remote-mode', role === 'remote');
      if (role === 'remote') {
        ytOff(); player.stop(); stuckOff(); multiview?.destroy(); multiview = null;
        $('placeholder').hidden = true; $('osd').hidden = true;
        state.current = null; renderList();
      } else if (was) { state.current = null; $('placeholder').hidden = false; renderList(); }
    },
  });
  for (const ev of ['pause', 'play', 'volumechange']) video.addEventListener(ev, () => afstand?.local());
  video.addEventListener('volumechange', () => { if (!yt) geluidAnders(); });
  $('btn-remote').onclick = () => afstand.pair();
  // Tijdens het luisteren is de tv stil: anders hoort de microfoon vooral de tv.
  setupStem({
    button: $('btn-mic'), L, lang: getLang, store, onText: voice,
    quiet: () => {
      if (afstand?.remote) return () => {};
      const muted = video.muted;
      const playing = !video.paused;
      const y = yt;
      const loud = y && !y.video.muted;
      luistert = true;
      video.muted = true;
      if (loud) y.video.muted = true;
      return () => {
        video.muted = muted;
        if (loud && y === yt) y.video.muted = false;
        // De melding over het geluid komt net iets later binnen.
        setTimeout(() => { luistert = false; muteBtn(); }, 50);
        // iOS zet het beeld soms stil zodra de microfoon aangaat.
        if (playing && video.paused && state.current && !state.current.external) video.play().catch(() => {});
      };
    },
  });
  // Vegen over het beeld om te zappen; tik op het zendernummer voor het cijferblok.
  setupSwipe($('stage'), { onZap: zap, enabled: () => !!state.current && !document.querySelector('.mv-grid') });
  $('osd-number').onclick = (e) => { e.stopPropagation(); openPad(tuneNumber); };
  $('osd-number').setAttribute('role', 'button');
  $('osd-number').title = L('Tik een zendernummer in', 'Type a channel number');
  $('btn-next').onclick = () => zap(1);
  $('btn-mute').onclick = () => { setStil(!isStil()); showOsd(); };
  $('btn-swap').onclick = () => { if (!swapBack()) toast(L('Zap gerust rond, Tony brengt je terug.', 'Zap around, Tony will bring you back.')); };
  $('btn-fav').onclick = () => state.current && toggleFav(state.current);

  const scrub = $('scrubber');
  scrub.addEventListener('input', () => { scrubbing = true; showOsd(); });
  scrub.addEventListener('change', () => {
    const r = P().range();
    if (r) P().seekTo(r.start + (scrub.value / 1000) * (r.end - r.start));
    scrubbing = false;
  });

  const stage = $('stage');
  retro = setupRetro({ stage, store });
  retro.onChange = () => { if (state.view === 'settings') renderSettings(); };
  stage.addEventListener('click', (e) => { if (e.target === video || e.target === stage || e.target.id === 'osd') showOsd(); });
  let sx = null;
  // Zijwaarts vegen zapt ook; bij YouTube op de balk onder het beeld (het beeld is van YouTube).
  for (const el of [stage, $('yt-dock')]) {
    el.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
    el.addEventListener('touchend', (e) => {
      if (sx == null || e.target.closest('.timeline, .mv-grid')) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 80) zap(dx < 0 ? 1 : -1);
    });
  }

  $('btn-full').onclick = () => {
    if (document.body.classList.contains('tv-mode')) { tvMode(false); return; }
    if (yt && !document.fullscreenEnabled) { tvMode(true); return; } // iPhone: het beeld van YouTube zo groot mogelijk
    if (video.webkitEnterFullscreen && !document.fullscreenEnabled) video.webkitEnterFullscreen();
    else if (document.fullscreenElement) document.exitFullscreen();
    // Bij YouTube draait een telefoon mee, zoals de eigen knop van YouTube dat ook deed.
    else $('player-wrap').requestFullscreen?.().then(() => { if (yt && matchMedia('(pointer: coarse)').matches) return screen.orientation?.lock?.('landscape'); }).catch(() => {});
  };

  if (document.pictureInPictureEnabled || video.webkitSupportsPresentationMode) {
    $('btn-pip').hidden = false;
    $('btn-pip').onclick = () => {
      if (yt) { ytPip(); return; }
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
    $('btn-airplay').onclick = () => {
      if (yt) { ytTvSheet(); return; }
      // VPN aan: de tv haalt de zender zelf op, buiten de VPN om. Dan eerst de keuze spiegelen of direct.
      if (vpnActive() && !tvHasVpn() && !video.webkitCurrentPlaybackTargetIsWireless) { vpnTvSheet('ios'); return; }
      player.airplay();
    };
  }

  setupCasting();
  setupBackground();
  airplayPreview = setupAirplayPreview();
  setupVpn({ toast, onCountry: () => {
    renderList();
    if (!vpnActive()) player.setMirrorOnly(false);
    // VPN net aangezet op het land van deze zender: aanwijzing weg en opnieuw afspelen.
    const c = state.current;
    if (c?.geo && !c.external && vpnWhere() === c.geo && !$('vpn-hint').hidden) { showVpnHint(null); player.play(c); }
    else if (c && !c.external) showVpnHint(c);
  } });

  player.addEventListener('loading', () => { $('spinner').hidden = false; updateCc(); stuckWatch(); });
  setupCaptions();
  player.addEventListener('playing', () => {
    $('spinner').hidden = true;
    autoz.fails = 0;
    stuckOff();
    if (!$('vpn-hint').hidden) { clearTimeout(hintTimer); hintTimer = setTimeout(() => ($('vpn-hint').hidden = true), 6000); }
  });
  player.addEventListener('waiting', () => ($('spinner').hidden = false));
  player.addEventListener('pause', () => { $('spinner').hidden = true; showOsd(); });
  for (const ev of ['timeupdate', 'progress', 'pause', 'play', 'loadedmetadata']) player.addEventListener(ev, updateTimeline);
  player.addEventListener('needs-tap', () => { $('spinner').hidden = true; toast(L('Tik op afspelen om te starten.', 'Tap play to start.')); updateTimeline(); });
  player.addEventListener('airplay', (e) => {
    $('btn-airplay').classList.toggle('on', e.detail.wireless);
    if (e.detail.wireless) $('btn-airplay').classList.remove('attn');
    rememberAirplay();
    toast(e.detail.wireless
      ? (player.captionsOn
        ? L('AirPlay: beeld, geluid en ondertiteling naar je tv.', 'AirPlay: picture, sound and subtitles to your TV.')
        : L('AirPlay: beeld en geluid op je tv. Je ziet de zender hier ook, zonder geluid.', 'AirPlay: picture and sound on your TV. You also see the channel here, without sound.'))
      : L('AirPlay gestopt.', 'AirPlay stopped.'));
  });
  player.addEventListener('remote', (e) => {
    renderCast();
    if (e.detail.state === 'connected') toast(L('Speelt nu op je tv.', 'Now playing on your TV.'));
    else if (e.detail.state === 'disconnected') toast(L('Casten gestopt. Je kijkt weer op dit scherm.', 'Casting stopped. You are watching on this screen again.'));
  });
  player.addEventListener('failed', (e) => {
    $('spinner').hidden = true;
    if (castApi?.connected && e.detail?.code !== 'yt') return; // de tv speelt; een fout van de telefoon-speler is dan niet relevant
    if (needsVpn(state.current)) { showVpnHint(state.current); return; }
    // Tony zapt: een zender die niet speelt stilletjes overslaan (maximaal 3 keer achter elkaar).
    if (autoz.on && e.detail?.code !== 'nohls' && autoz.fails < 3) { autoz.fails++; autoZapNext(true); return; }
    // Verras me: een zender die niet speelt stilletjes overslaan (maximaal 3 keer).
    if (surprising && e.detail?.code !== 'nohls' && surpriseRetries < 3) { surpriseRetries++; surprise(true); return; }
    if (moodRetry && e.detail?.code !== 'nohls' && moodRetries < 3) { moodRetries++; moodGo(true); return; }
    stuckOff();
    if (e.detail?.code === 'nohls') { toast(L('Deze browser kan geen HLS afspelen.', 'This browser cannot play HLS.')); return; }
    const c = state.current;
    if (!c || (c.external && !c.yt)) return;
    // Afleveringen die niet spelen: de andere wegen naar deze zender tonen.
    if (e.detail?.eps) { showExternal(c); return; }
    // Alleen melden als het niet aan deze kant ligt (geen internet of de VPN staat verkeerd).
    if (navigator.onLine && !needsVpn(c)) storing.report(c, false);
    $('osd').hidden = true;
    storing.failCard(c);
  });

  $('opt-timeshift').onchange = (e) => {
    player.preferBuffer = e.target.checked;
    store.set('timeshift', e.target.checked);
    if (state.current && !state.current.external) player.play(state.current);
  };
  $('btn-save-m3u').onclick = async () => {
    const v = $('opt-m3u').value.trim();
    if (v && !/^https:\/\//.test(v)) { toast(L('Gebruik een https-link.', 'Use an https link.')); return; }
    store.set('m3u', v);
    await loadOwnPlaylist();
    rebuildTop();
    if (state.lineups.own?.length) { toast(L(`${state.lineups.own.length} eigen zenders geladen.`, `${state.lineups.own.length} own channels loaded.`)); state.view = 'tv'; state.country = 'own'; }
    else if (!v) toast(L('Eigen playlist verwijderd.', 'Own playlist removed.'));
    render();
  };

  document.querySelectorAll('#opt-lang [data-lang]').forEach((b) => { b.onclick = () => setLang(b.dataset.lang); });
  document.querySelectorAll('#opt-retro [data-retro]').forEach((b) => { b.onclick = () => retro.set(b.dataset.retro); });
  $('opt-zapsound').onchange = (e) => { store.set('zapSound', e.target.checked); if (e.target.checked) retro.click(); };

  $('opt-tvvpn').onchange = (e) => {
    store.set('tvVpn', e.target.checked);
    toast(e.target.checked
      ? L('AirPlay en casten gaan nu direct: je tv kijkt via zijn eigen VPN.', 'AirPlay and casting now go straight: your TV uses its own VPN.')
      : L('Uit: met VPN op je telefoon vraagt Tony TV weer hoe je op tv wilt kijken.', 'Off: with VPN on your phone, Tony TV asks again how to watch on TV.'));
  };
  $('btn-save-ccserver').onclick = async () => {
    let v = $('opt-ccserver').value.trim().replace(/\/+$/, '');
    if (v && !/^https?:\/\//i.test(v)) v = 'https://' + v;
    if (v && !/^https:\/\//i.test(v)) { toast(L('Gebruik een https-adres.', 'Use an https address.')); return; }
    if (v) {
      const ok = await fetch(v + '/', { cache: 'no-store' }).then((r) => r.text()).then((t) => /Tony TV/.test(t)).catch(() => false);
      if (!ok) { toast(L('Dit adres antwoordt niet als ondertitelserver. Controleer het adres en of je op Deploy hebt getikt.', 'This address does not answer as a subtitle server. Check the address and that you tapped Deploy.')); return; }
    }
    // Leeg opslaan zet de server uit, ook de ingebouwde.
    store.set('ccServer', v || 'off');
    player.ccServer = ccServer();
    $('opt-ccserver').value = v;
    toast(player.ccServer
      ? L('Ondertitelserver werkt. Bij AirPlay krijgt je tv nu de gekozen taal, onderin beeld.', 'Subtitle server works. With AirPlay your TV now gets the chosen language, at the bottom.')
      : L('Ondertitelserver uit.', 'Subtitle server off.'));
  };
  $('btn-copy-worker').onclick = async () => {
    // Safari wil het kopiëren direct bij de tik; het bestand komt daarna binnen.
    // De compacte versie: half zo groot, zodat plakken in de editor van Cloudflare in één keer lukt.
    const code = fetch('worker/ondertitels.min.js', { cache: 'no-store' }).then((r) => r.text())
      .then((t) => { if (!t.trim().endsWith('// EINDE')) throw new Error('onvolledig'); return t; });
    try {
      if (window.ClipboardItem && navigator.clipboard?.write) {
        await navigator.clipboard.write([new ClipboardItem({ 'text/plain': code.then((t) => new Blob([t], { type: 'text/plain' })) })]);
      } else {
        await navigator.clipboard.writeText(await code);
      }
      toast(L('Code gekopieerd. Plak hem in Cloudflare bij Edit code; de laatste regel is // EINDE. Tik dan op Deploy.', 'Code copied. Paste it in Cloudflare at Edit code; the last line is // EINDE. Then tap Deploy.'));
    } catch {
      window.open('worker/ondertitels.min.js', '_blank');
    }
  };

  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (document.querySelector('.ttx, .kids-lock')) return;
    if (document.querySelector('.lang-pick')) return;
    if (document.body.classList.contains('touring') || document.querySelector('.sheet-backdrop:not([hidden])')) return;
    if (castApi?.connected && e.key === ' ') { e.preventDefault(); castApi.togglePause(); return; }
    if (/^[0-9]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { keyNumber.type(e.key); return; }
    if (e.key === 'Enter' && keyNumber.text) { e.preventDefault(); keyNumber.commit(); return; }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); zap(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); zap(1); }
    else if (e.key === 'Backspace') { e.preventDefault(); swapBack(); }
    else if (e.key === ' ') { e.preventDefault(); P().togglePlay(); }
    else if (e.key === 'ArrowLeft') P().seekBy(-10);
    else if (e.key === 'ArrowRight') P().seekBy(10);
    else if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (afstand?.remote) afstand.cmd('mute');
      else if (state.current && !multiview?.open) { setStil(!isStil()); showOsd(); }
    }
    else if ((e.key === 'o' || e.key === 'O') && !e.ctrlKey && !e.metaKey && !e.altKey) retro?.cycle();
    else if ((e.key === 't' || e.key === 'T') && !e.ctrlKey && !e.metaKey && !e.altKey && !kidsOn()) teletekst();
  });

  if ('mediaSession' in navigator) {
    navigator.mediaSession.setActionHandler('previoustrack', () => zap(-1));
    navigator.mediaSession.setActionHandler('nexttrack', () => zap(1));
    navigator.mediaSession.setActionHandler('seekbackward', () => P().seekBy(-30));
    navigator.mediaSession.setActionHandler('seekforward', () => P().seekBy(30));
    navigator.mediaSession.setActionHandler('play', () => V().play().catch(() => {}));
    navigator.mediaSession.setActionHandler('pause', () => V().pause());
  }
}

// ---------- Start ----------

// Opstartscherm: verdwijnt vanzelf (CSS-animatie) of als je erop tikt.
function splashDone() {
  const el = $('splash');
  if (!el) return Promise.resolve();
  if (rust() || document.documentElement.classList.contains('nosplash')) { el.remove(); return Promise.resolve(); }
  try { localStorage.setItem('zapp.seenSplash', '1'); } catch { /* genegeerd */ }
  return new Promise((resolve) => {
    let done = false;
    const end = () => { if (done) return; done = true; el.remove(); resolve(); };
    el.addEventListener('animationend', (e) => { if (e.target === el && e.animationName === 'splash-out') end(); });
    el.addEventListener('click', () => el.classList.add('skip'));
    setTimeout(end, 3500);
  });
}

// Taal gewisseld: alles wat de app zelf tekent opnieuw tekenen.
function relabel() {
  render();
  updateTimeline();
  renderCast();
  lastProgKey = '';
  swapBtn();
  muteBtn();
  if (state.current?.external && !state.current.yt && !$('placeholder').hidden) showExternal(state.current);
  else if (!state.current || player.mode === 'idle') {
    const ph = $('placeholder');
    if (!ph.hidden && !ph.querySelector('.ext-card')) {
      const name = ph.querySelector('strong')?.textContent;
      ph.innerHTML = name ? `<p>${L('Tik op een zender. Laatst bekeken:', 'Tap a channel. Last watched:')} <strong></strong></p>` : `<p>${L('Kies een zender om te kijken', 'Pick a channel to watch')}</p>`;
      if (name) ph.querySelector('strong').textContent = name;
    }
  }
  updateLive();
}

// ---------- Logo: iets leuks ----------

const QUIPS = [
  ['Zap! 📺 Antennes uit, ontvangst perfect.', 'Zap! 📺 Antennas out, reception perfect.'],
  ['Nog één aflevering. Echt de laatste. 🍿', 'One more episode. Really the last one. 🍿'],
  ['Wist je dat? De eerste Nederlandse tv-uitzending was op 2 oktober 1951.', 'Fun fact: the first Dutch TV broadcast was on 2 October 1951.'],
  ['Tony TV: 0 euro, eindeloos zappen.', 'Tony TV: zero euros, endless zapping.'],
  ['Wist je dat? De eerste afstandsbediening (1950) zat nog met een snoer aan de tv vast.', 'Fun fact: the first TV remote (1950) was still wired to the TV.'],
  ['Bank, dekentje, Tony TV. Perfect. 🛋️', 'Couch, blanket, Tony TV. Perfect. 🛋️'],
  ['Tip: tik eens vijf keer snel op het logo. 😉', 'Tip: tap the logo five times quickly. 😉'],
];
let quipAt = Math.floor(Math.random() * QUIPS.length);
// Rond de feestdagen: om en om een seizoensgrapje.
let seasonAt = 0;
let quipTaps = 0;
const nextQuip = () => {
  const extra = seasonQuips();
  if (extra && quipTaps++ % 2 === 0) return L(...extra[seasonAt++ % extra.length]);
  return L(...QUIPS[quipAt++ % QUIPS.length]);
};

// Kleine tv-dingetjes die uit het logo springen.
function logoBurst(from) {
  if (!from || calm()) return;
  const r = from.getBoundingClientRect();
  const icons = seasonIcons() || ['📺', '✨', '📡', '🍿', '⭐', '🎬', '📻', '🛋️', '🎉'];
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'logo-pop';
    s.textContent = icons[Math.floor(Math.random() * icons.length)];
    // Het logo staat linksboven: naar rechts en naar beneden waaieren.
    const a = (-15 + Math.random() * 120) * Math.PI / 180;
    const d = 55 + Math.random() * 75;
    s.style.left = `${r.left + r.width / 2}px`;
    s.style.top = `${r.top + r.height / 2}px`;
    s.style.setProperty('--dx', `${Math.round(Math.cos(a) * d)}px`);
    s.style.setProperty('--dy', `${Math.round(Math.sin(a) * d)}px`);
    s.style.setProperty('--rot', `${Math.round(Math.random() * 140 - 70)}deg`);
    s.style.animationDelay = `${i * 18}ms`;
    s.addEventListener('animationend', () => s.remove());
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 1600);
  }
}

// Het testbeeld van vroeger, met de klok. Tik om weg te halen; na 5 seconden gaat het vanzelf uit.
function testCard() {
  const stage = $('stage');
  stage.querySelector('.testcard')?.remove();
  const bars = (list) => list.map((c) => `<i style="background:${c}"></i>`).join('');
  const el = document.createElement('div');
  el.className = 'testcard';
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', L('Testbeeld van Tony TV', 'Tony TV test card'));
  el.innerHTML = `<div class="tc-bars">${bars(['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'])}</div>
    <div class="tc-bars tc-strip">${bars(['#0000c0', '#131313', '#c000c0', '#131313', '#00c0c0', '#131313', '#c0c0c0'])}</div>
    <div class="tc-circle"><b>TONY TV</b><span class="tc-clock"></span></div>`;
  stage.appendChild(el);
  const clock = el.querySelector('.tc-clock');
  const tick = () => { clock.textContent = new Date().toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', second: '2-digit' }); };
  tick();
  const timer = setInterval(tick, 250);
  let gone = false;
  const close = () => {
    if (gone) return;
    gone = true;
    clearInterval(timer);
    if (calm()) { el.remove(); return; }
    el.classList.add('off');
    setTimeout(() => el.remove(), 420);
  };
  el.onclick = (e) => { e.stopPropagation(); close(); };
  setTimeout(close, 5000);
  toast(L('Testbeeld! Geen storing, wel plezier. 📺', 'Test card! No fault, just fun. 📺'));
}

// `early`: meteen bij het openen, uit de ingebouwde lijst; daarna nog eens met de verse lijst.
function lastReady(early = false) {
  // Laatst bekeken zender klaarzetten (iOS staat automatisch afspelen met geluid niet toe).
  if (tunedAt) return; // je kijkt al
  const last = store.get('last', null);
  const c = last && (state.lineups[last.country] || []).find((x) => x.key === last.key && kidsAllowed(x));
  if (c?.external && !c.yt) {
    if (early) return;
    state.current = c;
    showExternal(c);
    renderList();
  } else if (c) {
    state.current = c;
    // Keek je via AirPlay en had iOS de app intussen afgesloten: één tik om verder te kijken,
    // daarna wijst het AirPlay-icoon de weg terug naar de tv.
    const ap = store.get('airplayLast', null);
    const again = !!ap && ap.country === c.country && ap.key === c.key && Date.now() - ap.at < 30 * 60 * 1000 && !!video.webkitShowPlaybackTargetPicker;
    $('placeholder').innerHTML = again
      ? `<p>${L('Je keek via AirPlay naar', 'You were watching on AirPlay:')} <strong></strong><br><small>${L('Tik om verder te kijken en daarna op AirPlay om weer naar je tv te sturen.', 'Tap to continue, then tap AirPlay to send it to your TV again.')}</small></p>`
      : `<p>${L('Tik op een zender. Laatst bekeken:', 'Tap a channel. Last watched:')} <strong></strong></p>`;
    $('placeholder').querySelector('strong').textContent = c.name;
    $('placeholder').onclick = () => { tune(chByFav(favKey(c)) || c); if (again) airplayAgain(); };
    renderList();
  }
}

async function start() {
  applyStatic();
  onLangChange(relabel);
  bind();
  const wantsInstall = new URLSearchParams(location.search).has('install');
  let tour = null;
  const install = setupInstall({ toast, canNudge: () => !!tour && tour.isDone() && !tour.isRunning() });
  tour = createTour({ isStandalone: install.isStandalone, openInstall: install.open });
  $('btn-tour').onclick = () => tour.start();
  const brand = $('brand');
  // Taal wisselen met één tik in de kopbalk.
  $('btn-lang').onclick = () => {
    setLang(getLang() === 'en' ? 'nl' : 'en');
  };
  // Logo: terug naar boven, naar de categorieën (met het tv-aan-effect), en iets leuks.
  // Vijf keer snel tikken: het testbeeld.
  let logoTaps = [];
  brand.onclick = () => {
    const mark = brand.querySelector('.brand-mark');
    zapLogo(mark);
    logoBurst(mark);
    const now = Date.now();
    logoTaps = logoTaps.filter((t) => now - t < 2500);
    logoTaps.push(now);
    if (logoTaps.length >= 5) { logoTaps = []; testCard(); }
    else if (logoTaps.length === 1) toast(nextQuip());
    if (state.view !== 'tv' && state.view !== 'guide') { state.view = 'tv'; render(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  brand.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brand.onclick(); } };
  splashDone().then(async () => {
    // Eerste keer: Nederlands of English? Daarna de rondleiding in die taal.
    if (!hasChosen() && !wantsInstall) await askLanguage();
    if (!wantsInstall && !store.get('tasteDone', false)) await runTaste();
    if (wantsInstall || tour.isDone()) return;
    // Wachten tot de zenderlijst er staat, dan de rondleiding starten.
    for (let i = 0; i < 40 && !document.querySelector('#channel-list .channel'); i++) await new Promise((r) => setTimeout(r, 100));
    setTimeout(() => tour.start(), 250);
  });
  rebuildTop();
  loadPlace();
  if (!tabs().some((t) => t.code === state.country)) state.country = kidsOn() ? 'kids' : 'free';
  terugNaarPlek();
  render();
  setupStickyTabs();
  addEventListener('scroll', savePlace, { passive: true });
  addEventListener('pagehide', savePlaceNow);
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePlaceNow(); });
  seizoen = setupSeason({ L, toast, burst: () => logoBurst($('brand').querySelector('.brand-mark')) });
  $('btn-taste').onclick = () => runTaste();
  scrollNaarPlek();
  lastReady(true);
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
  if (!tabs().some((t) => t.code === state.country)) state.country = kidsOn() ? 'kids' : 'free';
  terugNaarPlek();
  render();
  lastReady();
  scrollNaarPlek();
  setTimeout(() => { plek.ready = true; }, 300);

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Nieuwe versie actief: eenmalig herladen zodat de nieuwe code draait. Nooit tijdens het
    // kijken, AirPlay of casten: herladen verbreekt de verbinding met de tv. Dan wacht het tot
    // er niets speelt en de app op de achtergrond staat, of tot de volgende keer dat de app start.
    let reloaded = false;
    let pending = false;
    const busy = () => !!yt || !!multiview || player.mode !== 'idle' || !!video.webkitCurrentPlaybackTargetIsWireless || !!castApi?.connected || player.remoteConnected;
    const reloadNow = () => {
      reloaded = true;
      try { sessionStorage.setItem('zapp.reloaded', '1'); } catch { /* genegeerd */ }
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      if (busy()) pending = true; else reloadNow();
    });
    document.addEventListener('visibilitychange', () => { if (pending && !reloaded && document.hidden && !busy()) reloadNow(); });
  }
}

start();
