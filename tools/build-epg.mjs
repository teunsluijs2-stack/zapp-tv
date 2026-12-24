// Bouwt epg/<lijst>.json (top, nl, uk, us, free, news, movies) uit gratis
// XMLTV-gidsbestanden. Draait automatisch via .github/workflows/update.yml.
//
// Gebruik: node tools/build-epg.mjs
// Andere bronnen (ook lokale bestanden): EPG_SOURCES='{"nl":["pad/of/url.xml.gz"]}'
import { mkdirSync, writeFileSync, readFileSync, createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { createGunzip } from 'node:zlib';
import snapshot from '../js/snapshot.js';
import { NL_TOP30, topKey } from '../js/top30.js';

const DEFAULT_SOURCES = {
  nl: ['https://epgshare01.online/epgshare01/epg_ripper_NL1.xml.gz'],
  uk: ['https://epgshare01.online/epgshare01/epg_ripper_UK1.xml.gz'],
  us: ['https://epgshare01.online/epgshare01/epg_ripper_US2.xml.gz'],
  de: ['https://epgshare01.online/epgshare01/epg_ripper_DE1.xml.gz'],
  be: ['https://epgshare01.online/epgshare01/epg_ripper_BE2.xml.gz', 'https://epgshare01.online/epgshare01/epg_ripper_BE1.xml.gz'],
  es: ['https://epgshare01.online/epgshare01/epg_ripper_ES1.xml.gz'],
};
const SOURCES = process.env.EPG_SOURCES ? JSON.parse(process.env.EPG_SOURCES) : DEFAULT_SOURCES;
// Welke bronnen per zenderlijst gebruikt worden.
const LIST_SOURCES = { top: ['nl'], nl: ['nl'], uk: ['uk'], us: ['us'], free: ['nl', 'uk', 'us'], news: ['uk', 'us'], movies: ['uk', 'us'], ca: ['us'], de: ['de'], be: ['be', 'nl'], es: ['es'], mu_radio: [] };
// Thema's, films, muziek en nieuws per subcategorie: gids uit de Britse en Amerikaanse bronnen.
for (const c of Object.keys(snapshot.countries)) if (!LIST_SOURCES[c] && !['in', 'af', 'me'].includes(c)) LIST_SOURCES[c] = ['uk', 'us'];
const LISTS = Object.keys(LIST_SOURCES);

const PAST = 3 * 3600;          // 3 uur terug
const FUTURE = 2 * 24 * 3600;   // 2 dagen vooruit
const DESC_MAX = 240;

const norm = (s) => String(s).toLowerCase()
  .replace(/&amp;/g, '&')
  .replace(/\[[^\]]*\]|\([^)]*\)/g, '')
  .replace(/\.(nl|uk|us)\b.*$/, '')        // tvg-id "AT5.nl@SD" -> "at5"
  .replace(/\b(hd|fhd|uhd|4k|sd|nl|nederland|netherlands|uk|us|usa|east|west)\b/g, '')
  .replace(/[^a-z0-9]/g, '');

const decode = (s) => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();

// "20261211193000 +0100" -> Unix-seconden
function xmltvTime(v) {
  const m = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?\s*([+-]\d{4})?/.exec(v || '');
  if (!m) return NaN;
  const [, Y, M, D, h, mi, se = '00', tz = '+0000'] = m;
  const off = (tz[0] === '-' ? -1 : 1) * (+tz.slice(1, 3) * 60 + +tz.slice(3, 5));
  return Date.UTC(+Y, +M - 1, +D, +h, +mi, +se) / 1000 - off * 60;
}

async function openStream(src) {
  let stream;
  if (/^https?:/.test(src)) {
    const res = await fetch(src, { headers: { 'user-agent': 'tony-tv-epg/1.0' }, signal: AbortSignal.timeout(5 * 60 * 1000) });
    if (!res.ok) throw new Error(`${src}: HTTP ${res.status}`);
    stream = Readable.fromWeb(res.body);
  } else {
    stream = createReadStream(src);
  }
  const out = src.endsWith('.gz') ? stream.pipe(createGunzip()) : stream;
  out.setEncoding('utf8'); // voorkomt kapotte é/ë op de grens van twee blokken
  return out;
}

// Het gratis NHL-kanaal heeft in de playlist het id van de betaalzender NHL Network: andere programma's.
const NO_ID = new Set(['NHLNetwork.us@SD']);

// Doelzenders per lijst: key -> namen om op te matchen.
function targets() {
  const t = Object.fromEntries(LISTS.map((l) => [l, new Map()]));
  for (const l of LISTS) {
    for (const c of snapshot.countries[l] || []) t[l].set(c.key, NO_ID.has(c.id) ? [c.name] : [c.name, c.id]);
  }
  for (const c of NL_TOP30) t.top.set(topKey(c.name), [c.name, ...c.aliases]);
  return t;
}

const sourceNames = new Set(); // alle zendernamen in de bronnen, voor de diagnose

async function parseSource(src, wanted, out) {
  // wanted: Map(normName -> [keys])
  const idToKeys = new Map();
  const now = Date.now() / 1000;
  let buf = '';
  let channels = 0, progs = 0;
  const stream = await openStream(src);
  for await (const chunk of stream) {
    buf += chunk;
    let m;
    const re = /<channel\b[^>]*\bid="([^"]*)"[^>]*>([\s\S]*?)<\/channel>|<programme\b([^>]*)>([\s\S]*?)<\/programme>/g;
    let last = 0;
    while ((m = re.exec(buf))) {
      last = re.lastIndex;
      if (m[1] !== undefined) {
        channels++;
        const names = [m[1], ...[...m[2].matchAll(/<display-name[^>]*>([\s\S]*?)<\/display-name>/g)].map((x) => decode(x[1]))];
        for (const n of names) {
          sourceNames.add(n);
          const keys = wanted.get(norm(n));
          if (keys) idToKeys.set(m[1], [...new Set([...(idToKeys.get(m[1]) || []), ...keys])]);
        }
      } else {
        const attrs = m[3];
        const ch = (/channel="([^"]*)"/.exec(attrs) || [])[1];
        const keys = idToKeys.get(ch);
        if (!keys) continue;
        const start = xmltvTime((/start="([^"]*)"/.exec(attrs) || [])[1]);
        let stop = xmltvTime((/stop="([^"]*)"/.exec(attrs) || [])[1]);
        if (Number.isNaN(start)) continue;
        if (Number.isNaN(stop)) stop = null; // later aangevuld met de start van het volgende programma
        if (!((stop ?? start + 6 * 3600) > now - PAST && start < now + FUTURE)) continue;
        const title = decode((/<title[^>]*>([\s\S]*?)<\/title>/.exec(m[4]) || [])[1] || '');
        const sub = decode((/<sub-title[^>]*>([\s\S]*?)<\/sub-title>/.exec(m[4]) || [])[1] || '');
        let desc = decode((/<desc[^>]*>([\s\S]*?)<\/desc>/.exec(m[4]) || [])[1] || '');
        if (sub && !desc.startsWith(sub)) desc = sub + (desc ? '. ' + desc : '');
        if (desc.length > DESC_MAX) desc = desc.slice(0, DESC_MAX - 1).trimEnd() + '…';
        progs++;
        for (const k of keys) {
          if (!out.has(k)) out.set(k, new Map());
          out.get(k).set(start, [start, stop, title, desc]);
        }
      }
    }
    buf = buf.slice(last);
    if (buf.length > 4e6) buf = buf.slice(-1e6); // beschermt tegen kapotte XML
  }
  console.log(`  ${src}: ${channels} zenders gelezen, ${idToKeys.size} gekoppeld, ${progs} programma's`);
}

const t = targets();
mkdirSync(new URL('../epg/', import.meta.url), { recursive: true });
const builtAt = new Date().toISOString();
const results = Object.fromEntries(LISTS.map((l) => [l, new Map()]));
let failed = 0;

// Elke bron één keer lezen en aan alle lijsten koppelen die hem gebruiken.
for (const [region, urls] of Object.entries(SOURCES)) {
  const wanted = new Map(); // genormaliseerde naam -> ["lijst|key"]
  for (const l of LISTS.filter((x) => LIST_SOURCES[x].includes(region))) {
    for (const [key, names] of t[l]) {
      for (const n of names) {
        const k = norm(n);
        if (k) wanted.set(k, [...new Set([...(wanted.get(k) || []), `${l}|${key}`])]);
      }
    }
  }
  const out = new Map();
  console.log(region);
  for (const src of urls) {
    try { await parseSource(src, wanted, out); } catch (e) { failed++; console.warn('  overgeslagen:', e.message); }
  }
  for (const [lk, progs] of out) {
    const i = lk.indexOf('|');
    const [l, key] = [lk.slice(0, i), lk.slice(i + 1)];
    if (!results[l].has(key)) results[l].set(key, progs); // eerste bron wint
  }
}

for (const l of LISTS) {
  const channels = {};
  for (const [k, progs] of results[l]) {
    const list = [...progs.values()].sort((a, b) => a[0] - b[0]);
    // Ontbrekende eindtijd: tot het volgende programma (of 30 minuten).
    list.forEach((p, i) => { if (p[1] == null) p[1] = list[i + 1]?.[0] ?? p[0] + 1800; });
    channels[k] = list.filter((p) => p[1] > p[0]);
  }
  const file = new URL(`../epg/${l}.json`, import.meta.url);
  // Bij een mislukte download de vorige gids houden in plaats van leeg maken.
  if (!Object.keys(channels).length) {
    try { JSON.parse(readFileSync(file, 'utf8')); console.log(`${l}: geen data, vorige gids blijft staan`); continue; } catch {}
  }
  writeFileSync(file, JSON.stringify({ builtAt, channels }));
  console.log(`${l}: ${Object.keys(channels).length}/${t[l].size} zenders met programmering`);
  // Diagnose: welke bronnamen lijken op zenders zonder gids? Helpt aliassen toevoegen.
  for (const [key, names] of t[l]) {
    if (channels[key]) continue;
    const word = norm(names[0]).slice(0, 5);
    const similar = word.length >= 3 ? [...sourceNames].filter((n) => norm(n).includes(word)).slice(0, 6) : [];
    console.log(`  geen gids: ${names[0]}${similar.length ? ` (lijkt op: ${similar.join(' | ')})` : ''}`);
  }
}
if (failed) console.warn(`${failed} bron(nen) mislukt`);
