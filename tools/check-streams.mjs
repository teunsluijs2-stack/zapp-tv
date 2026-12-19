// Controleert of de streams in de zenderlijsten echt werken en schrijft js/health.js.
// Draait in de GitHub Action (elke 6 uur). Gebruik: node tools/check-streams.mjs
//
// Per stream: de playlist ophalen, bij een master-playlist de eerste variant, en
// daarna het eerste videosegment. Een stream is "dood" bij een 404, serverfout,
// time-out, onbekende host of een lege of ongeldige playlist (twee keer getest).
// Een 401/403/451 is meestal een regioblokkade vanaf de Amerikaanse GitHub-server;
// die streams blijven staan, want in Nederland werken ze vaak wel.
// Valt een zender af, dan probeert de selectie een alternatieve URL van dezelfde
// zender, en anders schuift de volgende kandidaat door.
import { writeFileSync } from 'node:fs';
import { buildLineups } from '../js/lineup.js';

const ORIGIN = 'https://teunsluijs2-stack.github.io';
const UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const TIMEOUT = 12000;
const CONCURRENCY = 24;

const memo = new Map();
const get = (u) => { if (!memo.has(u)) memo.set(u, fetch(u, { signal: AbortSignal.timeout(120000) }).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); })); return memo.get(u); };

class Dead extends Error {}
class Geo extends Error {}

async function fetchStep(url, range) {
  let r;
  try {
    r = await fetch(url, {
      headers: { Origin: ORIGIN, Referer: ORIGIN + '/', 'User-Agent': UA, ...(range ? { Range: 'bytes=0-4095' } : {}) },
      redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT),
    });
  } catch (e) { throw new Dead(e.cause?.code || e.name || 'netwerkfout'); }
  if ([401, 403, 451].includes(r.status)) { r.body?.cancel(); throw new Geo(String(r.status)); }
  if (!r.ok) { r.body?.cancel(); throw new Dead('HTTP ' + r.status); }
  return r;
}

const firstUri = (text, after) => {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const start = after ? lines.findIndex((l) => l.startsWith(after)) : 0;
  if (start < 0) return null;
  return lines.slice(start + (after ? 1 : 0)).find((l) => l && !l.startsWith('#')) || null;
};

async function probeOnce(url) {
  let r = await fetchStep(url);
  const cors = !!r.headers.get('access-control-allow-origin');
  // Radio (mp3/aac): een audiostream die direct geluid levert is goed genoeg.
  if (/^audio\/|mpeg|aacp?$|ogg/i.test(r.headers.get('content-type') || '')) {
    const reader = r.body?.getReader();
    const first = reader ? await reader.read() : { value: null };
    await reader?.cancel();
    if (!first.value?.length) throw new Dead('lege audiostream');
    return { state: 'ok', cors };
  }
  let text = await r.text();
  if (!text.includes('#EXTM3U')) throw new Dead('geen HLS-playlist');
  let base = r.url;
  if (text.includes('#EXT-X-STREAM-INF')) {
    const v = firstUri(text, '#EXT-X-STREAM-INF');
    if (!v) throw new Dead('lege master-playlist');
    base = new URL(v, base).href;
    r = await fetchStep(base);
    text = await r.text();
    if (!text.includes('#EXTM3U')) throw new Dead('ongeldige variant-playlist');
    base = r.url;
  }
  const seg = firstUri(text);
  if (!seg || !text.includes('#EXTINF')) throw new Dead('geen segmenten');
  const s = await fetchStep(new URL(seg, base).href, true);
  await s.body?.cancel();
  return { state: 'ok', cors };
}

async function probe(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try { return await probeOnce(url); } catch (e) {
      if (e instanceof Geo) return { state: 'geo', why: e.message };
      if (attempt === 1) return { state: 'dead', why: e.message };
      await new Promise((res) => setTimeout(res, 2000));
    }
  }
}

async function pool(items, fn) {
  const out = new Map();
  let i = 0;
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (i < items.length) { const it = items[i++]; out.set(it, await fn(it)); }
  }));
  return out;
}

const health = { dead: new Set(), nocors: new Set() };
const checked = new Map();
const report = [];

let all = {};
for (let round = 0; round < 6; round++) {
  all = await buildLineups(get, health, undefined, console.log);
  const todo = [...new Set(Object.values(all).flatMap(({ lineup }) => lineup.flatMap((c) => c.urls)))].filter((u) => !checked.has(u));
  if (!todo.length) break;
  const res = await pool(todo, probe);
  for (const [u, r] of res) {
    checked.set(u, r);
    if (r.state === 'dead') health.dead.add(u);
    else if (r.state === 'ok' && !r.cors) health.nocors.add(u);
  }
}
for (const [code, { lineup, entries }] of Object.entries(all)) {
  const names = new Map(entries.map((e) => [e.url, e.title]));
  const gone = [...checked].filter(([u, r]) => r.state === 'dead' && names.has(u));
  console.log(`${code}: ${lineup.length} zenders, ${gone.length} dode streams vervangen of verwijderd`);
  for (const [u, r] of gone) report.push(`  ${code} | ${names.get(u)} | ${r.why}`);
}

console.log(report.join('\n'));
const total = checked.size;
const deadCount = [...checked.values()].filter((r) => r.state === 'dead').length;
const geoCount = [...checked.values()].filter((r) => r.state === 'geo').length;
console.log(`Getest: ${total}, werkt: ${total - deadCount - geoCount}, regio-beperkt: ${geoCount}, dood: ${deadCount}, zonder CORS: ${health.nocors.size}`);

// Veiligheidsklep: valt meer dan de helft uit, dan ligt het aan het netwerk van de server.
if (!total || deadCount / total > 0.5) {
  console.log('Te veel uitval; js/health.js blijft ongewijzigd.');
  process.exit(0);
}
writeFileSync(new URL('../js/health.js', import.meta.url),
  '// Gegenereerd door tools/check-streams.mjs: streams die niet werken (dead) of geen CORS sturen (nocors).\n' +
  'export default ' + JSON.stringify({ checkedAt: new Date().toISOString(), dead: [...health.dead].sort(), nocors: [...health.nocors].sort() }, null, 1) + ';\n');
