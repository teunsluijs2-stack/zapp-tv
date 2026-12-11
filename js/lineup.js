// Zenderselectie op basis van de publieke playlists van iptv-org
// (https://github.com/iptv-org/iptv). Die playlists bevatten zowel officiële,
// gratis streams als herdistributies van betaalzenders door derden. Deze module
// kiest per land maximaal 30 zenders en laat alleen streams door die door de
// omroep zelf of door een officieel gratis platform (FAST) worden aangeboden.

export const PLAYLIST_URL = (file) =>
  `https://raw.githubusercontent.com/iptv-org/iptv/master/streams/${file}.m3u`;

export const MAX_PER_COUNTRY = 30;

export const COUNTRIES = [
  { code: 'nl', label: 'Nederland', flag: '🇳🇱' },
  { code: 'uk', label: 'Verenigd Koninkrijk', flag: '🇬🇧' },
  { code: 'us', label: 'Verenigde Staten', flag: '🇺🇸' },
  // Gratis kanalen met reclame (Samsung TV Plus, Rakuten TV e.d.) voor Nederland.
  { code: 'free', label: 'Gratis kanalen', flag: '🆓', files: ['nl_samsung', 'be_samsung', 'nl'] },
];

export const playlistFiles = (country) => country.files || [country.code];

/** Haalt en combineert alle playlists van een lijst. `getText(url)` levert tekst. */
export async function fetchEntries(country, getText) {
  const parts = await Promise.all(playlistFiles(country).map((f) => getText(PLAYLIST_URL(f))));
  return parts.flatMap(parseM3U);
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
  ],
};

// Hosts van officiële gratis platforms. Alleen deze worden gebruikt om een
// land aan te vullen tot 30 zenders.
const PLATFORM_HOSTS = [
  /\.amagi\.tv$/, /\.wurl\.com$/, /\.wurl\.tv$/, /\.transmit\.live$/, /\.lls\.pbs\.org$/,
  /(^|\.)pbskids\.org$/, /\.delivery\.roku\.com$/, /\.fast\.nbcuni\.com$/,
  /\.fast\.rakuten\.tv$/, /(^|\.)bloomberg\.com$/,
];

// Hosts die bekend staan als herdistributie door derden. Nooit gebruiken.
const BLOCKED_HOSTS = [
  /workers\.dev$/, /onrender\.com$/, /aynaott\.com$/, /aynascope\.net$/,
  /smartplaytv\.in$/, /stmify\.com$/, /cdn-redge\.media$/, /tvnow247/,
  /usnlive\.com$/, /cammonitorplus\.net$/, /protv\.ro$/, /\.lol$/, /rundle\.tv$/,
  /antik\.sk$/, /bhtelecom\.ba$/,
];

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

export function hostOf(url) {
  try { return new URL(url).hostname.toLowerCase(); } catch { return ''; }
}

export function isAllowedUrl(url) {
  if (!url.startsWith('https://')) return false; // http faalt op een https-pagina
  const host = hostOf(url);
  if (!host || IPV4.test(host)) return false;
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
export function selectLineup(cc, entries, max = MAX_PER_COUNTRY) {
  const usable = entries
    .filter((e) => !e.needsHeaders && isAllowedUrl(e.url))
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
      urls: alternatives.map((a) => a.url),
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
