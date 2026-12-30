// Zoekt voor de Reisradar de livecamera's die nu uitzenden en schrijft ze naar js/cams.js.
// Alleen kanalen van de beheerder van de camera zelf (haven, gemeente, park, hotel, omroep), en
// alleen streams die ingebed mogen worden. Lukt een kanaal niet, dan blijft de vorige stand staan.
import { writeFile } from 'node:fs/promises';

// [kanaal, titel, naam NL, naam EN, land, breedte, lengte, soort]
const SPOTS = [
  ['rotterdammakeithappen', /./, 'Rotterdam, Erasmusbrug', 'Rotterdam, Erasmus Bridge', 'nl', 51.91, 4.49, '🏙️'],
  ['port-of-rotterdam', /nieuwe waterweg/i, 'Hoek van Holland, Nieuwe Waterweg', 'Hook of Holland, Nieuwe Waterweg', 'nl', 51.98, 4.12, '⛴️'],
  ['shipm8', /ijmuiden/i, 'IJmuiden, zeesluis en haven', 'IJmuiden, port', 'nl', 52.46, 4.58, '⛴️'],
  ['texel-informatie', /zeehond/i, 'Texel, zeehonden van Ecomare', 'Texel, seals at Ecomare', 'nl', 53.08, 4.74, '🦭'],
  ['texelinformatie', /strand|paal/i, 'Texel, strand', 'Texel, beach', 'nl', 53.1, 4.75, '🏖️'],
  ['prorail', /amsterdam centraal/i, 'Amsterdam Centraal, treinen', 'Amsterdam Central, trains', 'nl', 52.38, 4.9, '🚆'],
  ['iloveyouvenice', /san marco|st\.? mark/i, 'Venetië, San Marco', 'Venice, St Mark\'s', 'it', 45.43, 12.34, '🛶'],
  ['iloveyouvenice', /rialto/i, 'Venetië, Rialtobrug', 'Venice, Rialto Bridge', 'it', 45.44, 12.33, '🛶'],
  ['earthcam', /abbey road/i, 'Londen, Abbey Road', 'London, Abbey Road', 'gb', 51.53, -0.18, '🏙️'],
  ['earthcam', /dublin/i, 'Dublin', 'Dublin', 'ie', 53.35, -6.26, '🏙️'],
  ['earthcam', /tamariu/i, 'Tamariu, Costa Brava', 'Tamariu, Costa Brava', 'es', 41.92, 3.21, '🏖️'],
  ['paris75webcam', /./, 'Parijs, Eiffeltoren', 'Paris, Eiffel Tower', 'fr', 48.86, 2.29, '🏙️'],
  ['scotventure', /fort william/i, 'Fort William, Schotland', 'Fort William, Scotland', 'gb', 56.82, -5.11, '⛰️'],
  ['slowtvlive', /main station|hlavn/i, 'Praag, centraal station', 'Prague, main station', 'cz', 50.08, 14.44, '🚆'],
  ['grimentzlive', /./, 'Grimentz, Alpen', 'Grimentz, Alps', 'ch', 46.18, 7.57, '⛷️'],
  ['hvarlive', /./, 'Hvar', 'Hvar', 'hr', 43.17, 16.44, '🏖️'],
  ['arillascorfulivestreaming7536', /./, 'Corfu, Arillas', 'Corfu, Arillas', 'gr', 39.74, 19.65, '🏖️'],
  ['igairport', /camera|live/i, 'Istanbul, luchthaven', 'Istanbul, airport', 'tr', 41.26, 28.74, '✈️'],
  ['hoteluniongeiranger', /./, 'Geiranger, fjord', 'Geiranger, fjord', 'no', 62.1, 7.2, '⛰️'],
  ['norwaylive2', /lofoten/i, 'Lofoten', 'Lofoten', 'no', 68.2, 14.5, '⛰️'],
  ['auroraholidays', /./, 'Utsjoki, noorderlicht', 'Utsjoki, northern lights', 'fi', 69.9, 27.03, '🌌'],
  ['starlapland', /levi/i, 'Levi, noorderlicht', 'Levi, northern lights', 'fi', 67.8, 24.81, '🌌'],
  ['afartv', /iceland volcano/i, 'IJsland, vulkaan', 'Iceland, volcano', 'is', 63.89, -22.27, '🌋'],
  ['afartv', /ilulissat|greenland/i, 'Ilulissat, ijsbergen', 'Ilulissat, icebergs', 'gl', 69.22, -51.1, '🧊'],
  ['afartv', /popocat/i, 'Popocatépetl, vulkaan', 'Popocatépetl, volcano', 'mx', 19.02, -98.62, '🌋'],
  ['usgs', /k.lauea|v1cam/i, 'Hawaï, Kīlauea', 'Hawaii, Kīlauea', 'us', 19.42, -155.29, '🌋'],
  ['africamvideos', /tarangire/i, 'Tarangire, safari', 'Tarangire, safari', 'tz', -3.9, 36.0, '🐘'],
  ['africamvideos', /serengeti/i, 'Serengeti, safari', 'Serengeti, safari', 'tz', -2.33, 34.83, '🦓'],
  ['africamvideos', /mara river|maasai mara|masai mara/i, 'Masai Mara, safari', 'Maasai Mara, safari', 'ke', -1.5, 35.1, '🦁'],
  ['africamvideos', /amboseli|kilimanjaro/i, 'Amboseli, bij de Kilimanjaro', 'Amboseli, by Kilimanjaro', 'ke', -2.65, 37.25, '🐘'],
  ['africamvideos', /ol pejeta/i, 'Ol Pejeta, neushoorns', 'Ol Pejeta, rhinos', 'ke', 0.0, 36.9, '🦏'],
  ['africamvideos', /hwange/i, 'Hwange, drinkplaats', 'Hwange, waterhole', 'zw', -18.7, 26.9, '🐘'],
  ['africamvideos', /chobe|senyati/i, 'Chobe, olifanten', 'Chobe, elephants', 'bw', -18.0, 25.2, '🐘'],
  ['africamvideos', /selinda|zarafa/i, 'Selinda, Okavango', 'Selinda, Okavango', 'bw', -18.6, 23.5, '🦛'],
  ['africamvideos', /kruger|skukuza/i, 'Krugerpark', 'Kruger Park', 'za', -24.99, 31.6, '🦁'],
  ['africamvideos', /tembe/i, 'Tembe, olifanten', 'Tembe, elephants', 'za', -27.03, 32.42, '🐘'],
  ['earthcam', /times square (crossroads|north|south|sky)/i, 'New York, Times Square', 'New York, Times Square', 'us', 40.76, -73.99, '🏙️'],
  ['earthcam', /statue of liberty/i, 'New York, Vrijheidsbeeld', 'New York, Statue of Liberty', 'us', 40.69, -74.04, '🗽'],
  ['earthcam', /new orleans/i, 'New Orleans', 'New Orleans', 'us', 29.96, -90.07, '🎷'],
  ['earthcam', /washington monument/i, 'Washington', 'Washington', 'us', 38.89, -77.04, '🏛️'],
  ['earthcam', /chicago skydeck/i, 'Chicago, Skydeck', 'Chicago, Skydeck', 'us', 41.88, -87.64, '🏙️'],
  ['earthcam', /cayman/i, 'Kaaimaneilanden', 'Cayman Islands', 'ky', 19.31, -81.25, '🏖️'],
  ['earthcam', /jerusalem/i, 'Jeruzalem, Westelijke Muur', 'Jerusalem, Western Wall', 'il', 31.78, 35.23, '🕍'],
  ['streamtimelive', /anchorage/i, 'Anchorage, watervliegtuigen', 'Anchorage, seaplanes', 'us', 61.18, -149.97, '🛩️'],
  ['streamtimelive', /san francisco/i, 'San Francisco, baai', 'San Francisco, bay', 'us', 37.8, -122.4, '⛴️'],
  ['streamtimelive', /port colborne/i, 'Welland Canal', 'Welland Canal', 'ca', 42.89, -79.25, '⛴️'],
  ['virtualrailfan', /salt lake city/i, 'Salt Lake City, treinen', 'Salt Lake City, trains', 'us', 40.77, -111.9, '🚂'],
  ['virtualrailfan', /quanah/i, 'Quanah, Texas, treinen', 'Quanah, Texas, trains', 'us', 34.3, -99.74, '🚂'],
  ['virtualrailfan', /folkston/i, 'Folkston, Georgia, treinen', 'Folkston, Georgia, trains', 'us', 30.83, -82.01, '🚂'],
  ['montereybayaquarium', /otter/i, 'Monterey, zeeotters', 'Monterey, sea otters', 'us', 36.62, -121.9, '🦦'],
  ['coralmorphologic', /./, 'Miami, koraalrif', 'Miami, coral reef', 'us', 25.77, -80.17, '🐠'],
  ['exploreoceans', /utopia/i, 'Utila, koraalrif', 'Utila, coral reef', 'hn', 16.09, -86.92, '🐠'],
  ['cornellbirdcams', /panama/i, 'Panama, tropische vogels', 'Panama, tropical birds', 'pa', 8.62, -80.13, '🦜'],
  ['homesinrio3840', /copacabana/i, 'Rio de Janeiro, Copacabana', 'Rio de Janeiro, Copacabana', 'br', -22.98, -43.19, '🏖️'],
  ['ushuaialive', /./, 'Ushuaia, einde van de wereld', 'Ushuaia, end of the world', 'ar', -54.81, -68.3, '🏔️'],
  ['tbsnewsdig', /shinjuku|新宿/i, 'Tokio, Shinjuku', 'Tokyo, Shinjuku', 'jp', 35.69, 139.7, '🏙️'],
  ['annnewsch', /haneda/i, 'Tokio, luchthaven Haneda', 'Tokyo, Haneda Airport', 'jp', 35.55, 139.78, '✈️'],
  ['kawaguchikotv', /./, 'Fuji, Kawaguchimeer', 'Mount Fuji, Lake Kawaguchi', 'jp', 35.52, 138.75, '🗻'],
  ['live_hangang', /./, 'Seoul, Han-rivier', 'Seoul, Han River', 'kr', 37.53, 126.93, '🌉'],
  ['ipandachannel', /panda/i, 'Chengdu, panda\'s', 'Chengdu, pandas', 'cn', 30.73, 104.14, '🐼'],
  ['hk360vr', /./, 'Hongkong, The Peak', 'Hong Kong, The Peak', 'hk', 22.27, 114.15, '🏙️'],
  ['therealsamuiwebcam', /beach|chaweng|lamai/i, 'Koh Samui', 'Koh Samui', 'th', 9.53, 100.06, '🏖️'],
  ['explorelivenaturecams', /philippine eagle/i, 'Filipijnse arend', 'Philippine eagle', 'ph', 7.18, 125.4, '🦅'],
  ['webcamsydney', /sydney/i, 'Sydney, haven', 'Sydney, harbour', 'au', -33.85, 151.21, '🌉'],
  ['aucklandviaduct', /./, 'Auckland, haven', 'Auckland, harbour', 'nz', -36.84, 174.76, '⛵'],
  ['castlepointlighthouse', /./, 'Castlepoint, vuurtoren', 'Castlepoint, lighthouse', 'nz', -40.9, 176.23, '🌊'],
  ['cornellbirdcams', /albatross/i, 'Dunedin, albatros', 'Dunedin, albatross', 'nz', -45.77, 170.73, '🐦'],
];

const FILE = new URL('../js/cams.js', import.meta.url);
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en', Cookie: 'SOCS=CAI; CONSENT=YES+1',
};
const get = (url) => fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(20e3) });
function livesIn(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  const v = node.videoRenderer || node.gridVideoRenderer;
  const l = node.lockupViewModel;
  if (v) {
    if (/"style":"LIVE"|BADGE_STYLE_TYPE_LIVE_NOW/.test(JSON.stringify(v))) out.push([v.videoId, v.title?.runs?.[0]?.text || '']);
  } else if (l) {
    if (/BADGE_STYLE_LIVE|"text":"LIVE"/.test(JSON.stringify(l.contentImage || ''))) out.push([l.contentId, l.metadata?.lockupMetadataViewModel?.title?.content || '']);
  } else for (const k of Object.keys(node)) livesIn(node[k], out);
  return out;
}
const memo = new Map();
const lives = (h) => { if (!memo.has(h)) memo.set(h, (async () => {
  const res = await get(`https://www.youtube.com/@${encodeURIComponent(h)}/streams`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = (await res.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error('geen kanaalgegevens');
  return [...new Map(livesIn(JSON.parse(m[1])))];
})()); return memo.get(h); };
async function embeddable(v, handle) {
  const o = await get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v}`);
  return o.ok && decodeURIComponent((await o.json()).author_url || '').toLowerCase().endsWith(`/@${handle}`);
}

const old = (await import(FILE).catch(() => null))?.default || [];
const out = [];
let next = 0;
await Promise.all(Array.from({ length: 10 }, async () => {
  while (next < SPOTS.length) {
    const i = next++;
    const [handle, match, nl, en, cc, lat, lon, icon] = SPOTS[i];
    try {
      for (const [v, title] of (await lives(handle)).filter((x) => match.test(x[1])).slice(0, 3)) {
        if (await embeddable(v, handle)) { out[i] = { v, nl, en, cc, lat, lon, icon }; break; }
      }
      if (!out[i]) console.log(`${nl}: nu niet live`);
    } catch (e) {
      console.log(`${nl}: niet gecontroleerd (${e.message}), vorige stand blijft`);
      out[i] = old.find((c) => c.nl === nl);
    }
  }
}));
const list = out.filter(Boolean);
if (list.length < 10 && old.length > list.length) console.log('Te weinig camera\'s gevonden: vorige stand blijft.');
else await writeFile(FILE, `// Gegenereerd door tools/check-cams.mjs: livecamera's voor de Reisradar.\nexport default [\n${list.map((c) => JSON.stringify(c)).join(',\n')}\n];\n`);
console.log(`Reisradar: ${list.length}/${SPOTS.length} camera's live`);
