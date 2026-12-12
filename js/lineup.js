// Zenderselectie op basis van de publieke playlists van iptv-org
// (https://github.com/iptv-org/iptv). Die playlists bevatten zowel officiële,
// gratis streams als herdistributies van betaalzenders door derden. Deze module
// kiest per land maximaal 30 zenders en laat alleen streams door die door de
// omroep zelf of door een officieel gratis platform (FAST) worden aangeboden.
// js/health.js (elke 6 uur bijgewerkt door tools/check-streams.mjs) zegt welke
// streams niet werken; die worden overgeslagen.
import HEALTH from './health.js';

const asSets = (h) => ({ dead: new Set(h?.dead || []), nocors: new Set(h?.nocors || []) });
const DEFAULT_HEALTH = asSets(HEALTH);

export const PLAYLIST_URL = (file) => (file.startsWith('https://') ? file
  : `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${file}.m3u`);
const MOVIE_WORDS = /movie|film|cinema|kino|western|horror|thriller|cine\b|ciné/i;
const CATEGORY = (c) => `https://raw.githubusercontent.com/iptv-org/iptv/gh-pages/categories/${c}.m3u`;

export const MAX_PER_COUNTRY = 30;

export const COUNTRIES = [
  { code: 'nl', label: 'Nederland', flag: '🇳🇱' },
  { code: 'uk', label: 'Verenigd Koninkrijk', flag: '🇬🇧' },
  { code: 'us', label: 'Verenigde Staten', flag: '🇺🇸' },
  // Ontdek: gratis kanalen met reclame (Samsung TV Plus, Rakuten TV e.d.).
  { code: 'free', label: 'Ontdek', flag: '✨', max: 90,
    files: ['nl_samsung', 'be_samsung', 'nl', 'de_samsung', 'uk_samsung', 'uk_rakuten', 'us_samsung', 'us_xumo', 'us_roku', 'us_plex', 'ca_samsung'] },
  // Nieuwszenders van over de hele wereld en gratis filmzenders.
  { code: 'news', label: 'Nieuws', flag: '📰', max: 70, files: [CATEGORY('news')] },
  { code: 'movies', label: 'Films', flag: '🎬', max: 70,
    files: [CATEGORY('movies'), ...['us_samsung', 'us_vizio', 'us_tubi', 'us_roku', 'us_xumo',
      'uk_samsung', 'au_samsung', 'de_rakuten'].map((file) => ({ file, match: MOVIE_WORDS }))] },
];

// Een bron is een bestandsnaam, een volledige URL, of { file, match } om alleen
// zenders met een passende naam te nemen.
export const playlistFiles = (country) => (country.files || [country.code]).map((f) => (typeof f === 'string' ? { file: f } : f));

/** Haalt en combineert alle playlists van een lijst. `getText(url)` levert tekst. */
export async function fetchEntries(country, getText) {
  const parts = await Promise.allSettled(playlistFiles(country).map(async ({ file, match }) => {
    const entries = parseM3U(await getText(PLAYLIST_URL(file)));
    return match ? entries.filter((e) => match.test(e.title)) : entries;
  }));
  if (parts.every((p) => p.status === 'rejected')) throw parts[0].reason;
  return parts.flatMap((p) => (p.status === 'fulfilled' ? p.value : []));
}

// Redactionele volgorde per land. Een item is een tvg-id zonder feed
// ("NH") of met feed ("BloombergTV.us@Europe").
export const PRIORITY = {
  nl: [
    'NH', 'AT5', 'RTVRijnmond', 'RTVUtrecht', 'OmroepBrabant', 'OmroepGelderland',
    'RTVOost', 'RTVNoord', 'RTVDrenthe', 'OmroepWest', 'OmroepZeeland',
    'OmroepFlevoland', 'OmropFryslan', 'L1TV', 'BVN', 'TweedeKamerActualiteitenkanaal',
    'TweedeKamerPlenairezaal', 'TMF', 'Qmusic', 'INFAST', 'Salto1', 'Salto2', 'UStad',
    'Studio040TV', 'Haarlem105TV', 'OmroepVenlo', 'DTVDenBosch', 'WOS', '1TwenteTV',
    'RTVNoordExtra', 'FomixTV', 'DanceTelevision',
  ],
  uk: [
    'GBNews', 'SkyNewsWeather', 'TalkTV', 'talkSPORT', 'BloombergTV.us@Europe',
    'EurovisionSport', 'FIFAPlus.uk@English', 'FIFAPlusWomen', 'GREATmovies',
    'GREATromance', 'TheGrahamNortonShow', 'MrBeanLiveAction', 'TinyPop', 'Pop',
    'Now80s', 'Now90s00s', 'HorseCountryTV', 'QVC', 'QVCBeauty', 'QVCExtra', 'QVCStyle',
    'GemsTV', 'TJC', 'ZeeOne', 'TBNUK', 'GODTV',
  ],
  us: [
    'NBCNewsNOW', 'LiveNOWfromFOX', 'ScrippsNews', 'CBSNewsNewYork', 'CBSNewsLosAngeles',
    'BloombergTV.us@US', 'YahooFinance', 'FoxWeather', 'TheWeatherChannel',
    'WeatherNation', 'CourtTV', 'NewsmaxTV', 'Dateline247', 'NBCLX', 'PBSKids',
    'WorldChannel.us@SD', 'Create', 'CBSSportsGolazoNetwork', 'NBCSportsNOW',
    'TennisChannel', 'beINSPORTSXTRA', 'SNLVault', 'ScaresbyShudder', 'IONPlus',
    'GritXtra', 'BounceXL', 'TheCountryNetwork', 'BloombergOriginals', 'SalemNewsChannel',
    'AspireTVLife', 'VevoPop',
  ],
  free: [
    'TMF', 'INFAST', 'Qmusic', 'DanceTelevision', 'JustforLaughsGags', 'FailArmy',
    'HomesUnderHammer', 'StrongmanChampionsLeague', 'TennisChannel',
    // Natuur, reizen, eten, wetenschap, humor en muziek
    'BBCEarth', 'TopGear', 'TheBobRossChannel', 'PBSNature', 'LoveNature', 'SamsungWildlife', 'WildEarth',
    'HistoryHit', 'TastemadeTravel', 'PBSTravel', 'BBCFood', 'AmericasTestKitchen', 'HellsKitchen',
    'Docurama', 'DocumentaryPlus', 'MysteryScienceTheater3000', 'DoctorWhoClassic', 'DryBarComedyPlus',
    'NBCComedyVault', 'GameShowCentral', 'AntiquesRoadshowUK', 'TinyHouseNation', 'LovePets', 'Vevo80s', 'VevoPop',
  ],
  // Officiële nieuwszenders, verspreid over de wereld.
  news: [
    'HLNLive', 'DW.de@English', 'AlJazeera.qa@English', 'EuronewsFrench', 'EuronewsItalian',
    'EuronewsGreek', 'EuronewsHungarian', 'AfricanewsEnglish', 'AfricanewsFrench',
    'France24.fr@Spanish', 'France24.fr@Arabic', 'ReutersTV', 'CNNInternational.us@Europe',
    'GBNews', 'CNBCUK', 'BloombergTV.us@Europe', 'NBCNewsNOW', 'ABCNewsLive1', 'CBSNewsNewYork',
    'LiveNOWfromFOX', 'ScrippsNews', 'NewsmaxTV', 'News12NewYork', 'CBCNewsNetwork', 'IciRDI',
    'CityNewsToronto', 'ABCNews.au@Sydney', 'CGTN', 'ArirangUN', 'KTV', 'i24NEWSEnglishWorld',
    'AlArabiyaEnglish', 'SkyNewsArabia.ae@HD', 'AsharqNews', 'RaiNews24.it@SD', 'RTSInfo',
    '24Horas.es', 'ERTNews', 'Digi24', 'ExpressenTV', 'MTVUutiset', 'DW.de@Espanol',
    'DW.de@Arabic', 'CGTNFrench', 'CGTNSpanish', 'AlJazeera.qa@Arabic', 'CNNenEspanol',
    'EstrellaNews', 'NewsmaxSpanish', 'Newsmax2', 'SalemNewsChannel', 'YahooFinance',
  ],
  movies: [
    'GREATmovies', 'MovieSphere', 'ScaresbyShudder', 'AMCThrillers', 'GravitasMovies',
    'MyTimeMovieNetwork', 'FilmRise', 'FilmRiseClassicTV', 'Cinevault', 'RakutenTVActionMovies',
    'RakutenTVComedyMovies', 'RakutenTVDramaMovies', 'RakutenTVFamilyMovies',
  ],
};

// Hosts van officiële gratis platforms. Alleen deze worden gebruikt om een
// land aan te vullen tot 30 zenders.
const PLATFORM_HOSTS = [
  /\.amagi\.tv$/, /\.mediatailor\.[a-z0-9-]+\.amazonaws\.com$/, /\.wurl\.com$/, /\.wurl\.tv$/, /\.transmit\.live$/, /\.lls\.pbs\.org$/,
  /(^|\.)pbskids\.org$/, /\.delivery\.roku\.com$/, /\.fast\.nbcuni\.com$/,
  /\.fast\.rakuten\.tv$/, /(^|\.)bloomberg\.com$/,
];

// Hosts die bekend staan als herdistributie door derden. Nooit gebruiken.
const BLOCKED_HOSTS = [
  /workers\.dev$/, /onrender\.com$/, /aynaott\.com$/, /aynascope\.net$/,
  /smartplaytv\.in$/, /stmify\.com$/, /cdn-redge\.media$/, /tvnow247/,
  /usnlive\.com$/, /cammonitorplus\.net$/, /protv\.ro$/, /\.lol$/, /rundle\.tv$/,
  /antik\.sk$/, /bhtelecom\.ba$/,
  // Doorgeefluiken en herstreams van derden (ook in de nieuws- en filmlijsten).
  /(^|\.)jmp2\.uk$/, /(^|\.)freem3u\.xyz$/, /pishow\.tv$/, /protokolldns\.xyz$/,
  /duckdns\.org$/, /bozztv\.com$/, /mjunoon\.tv$/, /tamashaweb\.com$/, /ottlive\.co\.in$/,
  /legitpro\.co\.in$/, /livelegitpro\.in$/, /tangotv\.in$/, /free\.hr$/, /bitred\.cl$/,
  /^raw\.githubusercontent\.com$/, /^github\.com$/, /rumble\.com$/, /playontv\.in$/,
];

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

export function isAllowedUrl(url) {
  if (!url.startsWith('https://')) return false; // http faalt op een https-pagina
  const host = hostOf(url);
  if (!host || IPV4.test(host)) return false;
  if (/\.mpd(\?|$)/.test(url)) return false; // DASH speelt niet via hls.js
  return !BLOCKED_HOSTS.some((r) => r.test(host));
}

export const isPlatformUrl = (url) => PLATFORM_HOSTS.some((r) => r.test(hostOf(url)));

export function parseM3U(text) {
  const out = [];
  const lines = text.split(/\r?\n/);
  let cur = null;
  for (const raw of lines) {
    const line = raw.trim();
    if (line.startsWith('#EXTINF')) {
      const id = (line.match(/tvg-id="([^"]*)"/) || [])[1] || '';
      const logo = (line.match(/tvg-logo="([^"]*)"/) || [])[1] || '';
      // Titel staat na de eerste komma buiten aanhalingstekens (titels kunnen zelf komma's bevatten).
      const title = ((line.match(/^#EXTINF:[^,"]*(?:"[^"]*"[^,"]*)*,(.*)$/) || [])[1] || '').trim();
      cur = { id, logo, title, needsHeaders: false };
    } else if (line.startsWith('#EXTVLCOPT') && cur) {
      // Referer of user-agent vereist: kan een browser niet meesturen.
      cur.needsHeaders = true;
    } else if (line && !line.startsWith('#') && cur) {
      out.push({ ...cur, url: line });
      cur = null;
    }
  }
  return out;
}

const NAME_FIXES = { 'NH Niews': 'NH Nieuws', 'L1mburg TV': 'L1 Limburg' };

function cleanName(title) {
  const tags = [];
  const name = title
    .replace(/\[([^\]]+)\]/g, (_, t) => { tags.push(...t.split(';').map((s) => s.trim())); return ''; })
    .replace(/\((\d{3,4}[pi])\)/, (_, q) => { tags.push(q); return ''; })
    .replace(/\s+/g, ' ')
    .trim();
  return { name: NAME_FIXES[name] || name, quality: tags.find((t) => /^\d+[pi]$/.test(t)) || '', tags };
}

function matchesKey(id, key) {
  if (key.includes('@')) return id === key;
  return id.split('.')[0] === key;
}

/**
 * Kiest maximaal `max` zenders: eerst de redactionele lijst (elke officieel
 * ogende host), daarna aanvulling uitsluitend van officiële FAST-platforms.
 */
export function selectLineup(cc, entries, max = COUNTRIES.find((c) => c.code === cc)?.max || MAX_PER_COUNTRY, health = DEFAULT_HEALTH) {
  const { dead, nocors } = health.dead instanceof Set ? health : asSets(health);
  const usable = entries
    .filter((e) => !e.needsHeaders && isAllowedUrl(e.url) && !dead.has(e.url))
    .map((e) => ({ ...e, ...cleanName(e.title) }))
    .filter((e) => !e.tags.includes('Geo-blocked'));

  const chosen = [];
  const seen = new Set();
  const add = (e, alternatives) => {
    const key = e.id || e.name;
    if (seen.has(key) || chosen.length >= max) return;
    seen.add(key);
    chosen.push({
      key,
      id: e.id,
      name: e.name,
      quality: e.quality,
      part247: !e.tags.includes('Not 24/7'),
      logo: e.logo,
      // Streams met CORS eerst: die spelen in elke browser, ook met terugspoelen.
      urls: [...new Set(alternatives.map((a) => a.url))].sort((a, b) => nocors.has(a) - nocors.has(b)),
    });
  };

  for (const key of PRIORITY[cc] || []) {
    const hits = usable.filter((e) => matchesKey(e.id, key));
    if (!hits.length) continue;
    // Bij twijfel liever een stream van een bekend platform vooraan.
    hits.sort((a, b) => isPlatformUrl(b.url) - isPlatformUrl(a.url));
    const firstId = hits[0].id;
    add(hits[0], hits.filter((h) => h.id === firstId));
  }

  for (const e of usable) {
    if (chosen.length >= max) break;
    if (!isPlatformUrl(e.url) || e.tags.includes('Not 24/7')) continue;
    const alts = usable.filter((h) => h.id && h.id === e.id && isPlatformUrl(h.url));
    add(e, alts.length ? alts : [e]);
  }

  return chosen.map((c, i) => ({ ...c, number: i + 1, country: cc }));
}
