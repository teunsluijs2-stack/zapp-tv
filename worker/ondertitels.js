// Tony TV ondertitels: een kleine, gratis Cloudflare Worker.
//
// Waarom: via AirPlay haalt de tv de zender zelf op en tekent hij de ondertiteling zelf. Veel
// gratis zenders sturen alleen ouderwetse bijschriften (CEA-608) mee: die staan waar de omroep
// ze neerzet en rollen over drie regels. Ook kiest de tv soms zelf een taal. Deze worker:
//   1. herschrijft alleen de hoofdplaylist (de lijst met kwaliteiten): de tv krijgt precies één
//      ondertitelspoor, in de taal die je in Tony TV kiest, en geen bijschriften meer;
//   2. zet CEA-608-bijschriften om naar gewone ondertitels (WebVTT): midden onderin, 1 of 2 regels;
//   3. zet bestaande ondertitels (WebVTT) iets lager in beeld.
// Beeld en geluid gaan niet via de worker: de tv haalt die rechtstreeks bij de omroep op.
//
// Installeren (gratis, eigen Cloudflare-account): Workers & Pages > Create > Start with Hello World
// > Deploy > Edit code > alles vervangen door dit bestand > Deploy. Het adres (https://....workers.dev)
// vul je in bij Tony TV > Instellingen > Ondertiteling op de tv.
//
// Adressen:
//   /                    werkt de worker? (voor de test in de app)
//   /m3u8?u=URL&l=nl     hoofdplaylist met één ondertitelspoor in taal l
//   /sub.m3u8?u=URL      ondertitel-playlist (WebVTT) van de omroep, segmenten via /sub.vtt
//   /sub.vtt?u=URL       WebVTT-segment, iets lager gezet
//   /cc.m3u8?u=URL&c=1   ondertitel-playlist die hoort bij een videokwaliteit, segmenten via /cc.vtt
//   /cc.vtt?u=SEG&b=VORIG&d=DUUR&c=1   bijschriften (CC1 t/m CC4) uit een TS-segment als WebVTT
//   /vertaal (POST)      ondertitelregels naar het Nederlands, voor de telefoon
//   t=nl&s=en            bij /m3u8: heeft de zender geen Nederlands, dan Engels automatisch vertaald
//
// Vertalen gebruikt Workers AI via de binding AI: het taalmodel Gemma 4, met m2m100 als aanvulling.
// Gratis: 10.000 neurons per dag; is dat op, dan blijft de tekst die dag in de oorspronkelijke taal.

const VERSION = 10;
const LOW = 95; // onderkant van de tekst op 95% van de beeldhoogte (standaard ligt hij hoger)
const MAX_CUE = 8; // langer dan 8 seconden blijft een regel niet staan
const SCAN = 3000; // zoveel bytes per beeldje doorzoeken; de bijschriften staan vooraan

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, HEAD, POST, OPTIONS',
  'access-control-allow-headers': '*',
};

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const url = new URL(req.url);
    const route = ROUTES[url.pathname];
    if (url.pathname === '/') return reply(`Tony TV ondertitels werkt (versie ${VERSION}${env?.AI ? ', met vertalen' : ''}).`, 'text/plain; charset=utf-8');
    if (url.pathname === '/vertaal') return vertaal(req, env);
    if (url.pathname === '/samenvatting') return samenvatting(req, env);
    if (url.pathname === '/status') return status(req, env);
    if (url.pathname === '/samen') return samen(req, env, url);
    if (!route) return reply('Niet gevonden', 'text/plain; charset=utf-8', 404);
    const src = url.searchParams.get('u') || '';
    if (!/^https?:\/\//i.test(src)) return reply('Geen geldig adres', 'text/plain; charset=utf-8', 400);
    try {
      return await route(url, req, src, env);
    } catch (e) {
      // Hoofdplaylist en ondertitel-playlist: liever de tv rechtstreeks laten kijken dan niets.
      // Ondertitels: een leeg bestand. De omgezette bijschriften-playlist: even later opnieuw.
      if (url.pathname.endsWith('.vtt')) return vtt(emptyVtt());
      if (url.pathname === '/cc.m3u8') return reply('Even niet bereikbaar', 'text/plain; charset=utf-8', 503, { 'cache-control': 'no-store', 'retry-after': '2' });
      return go(src);
    }
  },
};

const ROUTES = {
  '/m3u8': master,
  '/sub.m3u8': subList,
  '/sub.vtt': subVtt,
  '/cc.m3u8': ccList,
  '/cc.vtt': ccVtt,
  '/info': info,
};

// Wat zit er in een TS-segment? Voor het zoeken naar fouten: /info?u=SEGMENT
async function info(url, req, src) {
  const buf = await segment(src, req, url.searchParams.get('k'), url.searchParams.get('iv') || '');
  const stats = { bytes: buf.length, sync: buf[0] === 0x47, ...newStats() };
  const r = extract(buf, 0, stats);
  stats.pairs = r.pairs.length / 3;
  stats.seconds = r.min == null ? 0 : (r.max - r.min) / 90000;
  return reply(JSON.stringify(stats), 'application/json');
}

// ---------- Hulpjes ----------

const newStats = () => ({ pes: 0, nal: {}, sei: {}, t35: 0, ga94: 0, cc: [0, 0, 0, 0], streams: [] });

// Zitten er bijschriften in deze kwaliteit? We proeven het nieuwste segment. Zonder bijschriften
// hoeft de worker niets te doen en krijgt de tv gewoon de originele stream.
async function hasCaptions({ text, base }, req) {
  if (/#EXT-X-MAP/.test(text)) return false; // fMP4: die leest de worker niet
  if (/#EXT-X-KEY:METHOD=(?!NONE)/.test(text)) return true; // versleuteld: niet proeven, wel proberen
  const segs = text.split(/\r?\n/).filter((l) => l && !l.startsWith('#'));
  if (!segs.length) return true;
  try {
    const S = newStats();
    extract(await segment(abs(segs[segs.length - 1], base), req, null, ''), 0, S);
    return S.ga94 > 0;
  } catch {
    return true;
  }
}

function reply(body, type, status = 200, extra = {}) {
  return new Response(body, { status, headers: { ...CORS, 'content-type': type, ...extra } });
}
// Doorsturen naar de originele stream. Met CORS, anders volgt een browser (hls.js) het niet.
const go = (to) => new Response(null, { status: 302, headers: { ...CORS, location: to, 'cache-control': 'no-store' } });
const playlist = (text) => reply(text, 'application/vnd.apple.mpegurl', 200, { 'cache-control': 'no-store' });
const vtt = (text) => reply(text, 'text/vtt; charset=utf-8', 200, { 'cache-control': 'public, max-age=120' });
const emptyVtt = () => 'WEBVTT\n\n';

async function get(src, req, cache = 0) {
  const res = await fetch(src, {
    headers: { 'user-agent': req.headers.get('user-agent') || 'AppleCoreMedia/1.0', accept: '*/*' },
    redirect: 'follow',
    ...(cache ? { cf: { cacheTtl: cache, cacheEverything: true } } : {}),
  });
  if (!res.ok) throw new Error(`bron gaf ${res.status}`);
  return res;
}

async function getText(src, req) {
  const res = await get(src, req);
  return { text: (await res.text()).replace(/^\uFEFF/, ''), base: res.url || src };
}

const abs = (u, base) => { try { return new URL(u, base).href; } catch { return u; } };
const absUris = (line, base) => line.replace(/URI="([^"]*)"/g, (_, u) => `URI="${abs(u, base)}"`);

function attrs(line) {
  const out = {};
  const re = /([A-Z0-9-]+)=("[^"]*"|[^,]*)/g;
  const s = line.slice(line.indexOf(':') + 1);
  let m;
  while ((m = re.exec(s))) out[m[1]] = m[2].replace(/^"|"$/g, '');
  return out;
}

function setAttr(line, key, value) {
  const re = new RegExp(`([:,])${key}=("[^"]*"|[^,]*)`);
  return re.test(line) ? line.replace(re, `$1${key}=${value}`) : `${line},${key}=${value}`;
}

const THREE = { dut: 'nl', nld: 'nl', eng: 'en', spa: 'es', ger: 'de', deu: 'de', fre: 'fr', fra: 'fr', ita: 'it', por: 'pt' };
const langOf = (a) => { const l = (a.LANGUAGE || '').toLowerCase(); return THREE[l.slice(0, 3)] || l.slice(0, 2); };
const TNAME = { nl: 'Nederlands (vertaald)', en: 'English (translated)' };
const NAMES = { nl: 'Nederlands', en: 'English', es: 'Español', de: 'Deutsch', fr: 'Français' };
const pos = (url) => Math.min(98, Math.max(60, parseInt(url.searchParams.get('p'), 10) || LOW));
const settings = (p) => `line:${p}%,end align:center`;

function link(url, path, params) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== '' && v != null) q.set(k, String(v));
  return `${url.origin}${path}?${q}`;
}

// ---------- Vertalen (Workers AI) ----------

// Taalmodel voor natuurlijke vertalingen; m2m100 vult aan als het taalmodel een regel mist of niet werkt.
const LLM = '@cf/google/gemma-4-26b-a4b-it';
const MT = '@cf/meta/m2m100-1.2b';
const LANG_NAME = { nl: 'Dutch', en: 'English', es: 'Spanish', de: 'German', fr: 'French', it: 'Italian', pt: 'Portuguese' };
const memo = new Map(); // blijft bewaard zolang deze worker warm is: dezelfde regel niet twee keer vertalen
let pausedUntil = 0; // gratis hoeveelheid van vandaag op
let llmOffUntil = 0; // taalmodel tijdelijk niet beschikbaar: alleen m2m100

const plain = (t) => String(t || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

// Bijschriften staan vaak in hoofdletters; vertalen gaat beter (en leest prettiger) in gewone zinnen.
function sentenceCase(t) {
  if (/[a-z]/.test(t) || !/[A-Z]{2}/.test(t)) return t;
  return t.toLowerCase()
    .replace(/(^|[.!?]\s+|>>\s*|-\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\bi\b/g, 'I').replace(/\bi'(m|ll|ve|d)\b/g, "I'$1");
}

// Alle regels in één verzoek, genummerd. Geeft per regel de vertaling, of null als die ontbreekt.
async function llmTranslate(env, lines, from, to) {
  const src = LANG_NAME[from] || 'English';
  const dst = LANG_NAME[to] || 'Dutch';
  const system = `Translate the numbered live TV subtitle lines from ${src} into natural, everyday ${dst}, like a professional subtitler. Lines can be sentence fragments: translate them as fragments. Keep names and numbers. Reply with only the numbered translations, one per line.`;
  const r = await env.AI.run(LLM, {
    messages: [{ role: 'system', content: system }, { role: 'user', content: lines.map((l, i) => `${i + 1}. ${l}`).join('\n') }],
    temperature: 0.1,
    max_tokens: Math.min(2500, 40 + lines.length * 60),
    chat_template_kwargs: { enable_thinking: false },
  });
  const text = (typeof r?.response === 'string' && r.response) || r?.choices?.[0]?.message?.content || '';
  const out = new Array(lines.length).fill(null);
  for (const line of String(text).split('\n')) {
    const m = line.match(/^\s*(\d+)[.)]\s*(.+)$/);
    if (!m) continue;
    const i = +m[1] - 1;
    const v = plain(m[2]);
    // Een "vertaling" die veel langer is dan de regel is waarschijnlijk uitleg: dan liever m2m100.
    if (i >= 0 && i < lines.length && out[i] == null && v && v.length <= lines[i].length * 3 + 20) out[i] = v;
  }
  return out;
}

async function translate(env, texts, from = 'en', to = 'nl') {
  const out = texts.map(plain);
  if (!env?.AI || Date.now() < pausedUntil) return { out, ok: false };
  const key = (t) => `${from}>${to}:${t}`;
  const todo = [...new Set(out.filter((t) => t && !memo.has(key(t))))].slice(0, 40);
  const save = (t, v) => {
    // Na een punt, vraag- of uitroepteken een hoofdletter.
    v = plain(v).replace(/([.!?]\s+)(\p{Ll})/gu, (_, a, b) => a + b.toUpperCase());
    if (!v) return;
    memo.set(key(t), v);
    if (memo.size > 4000) memo.delete(memo.keys().next().value);
  };
  const failed = (e) => {
    const msg = String(e?.message || e);
    if (/4006|daily|allocation|neuron|quota/i.test(msg)) {
      // De gratis hoeveelheid van vandaag is op: tot de volgende ochtend (00:00 UTC) niet meer proberen.
      const d = new Date();
      pausedUntil = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      return true;
    }
    return false;
  };

  if (todo.length && Date.now() >= llmOffUntil) {
    const chunks = [];
    for (let i = 0; i < todo.length; i += 20) chunks.push(todo.slice(i, i + 20));
    await Promise.all(chunks.map(async (chunk) => {
      try {
        const res = await llmTranslate(env, chunk.map(sentenceCase), from, to);
        res.forEach((v, j) => v && save(chunk[j], v));
      } catch (e) {
        // Model weg of niet toegestaan: een uur lang alleen m2m100.
        if (!failed(e) && /5018|5028|4003|not allowed|deprecated|not found|no such model/i.test(String(e?.message || e))) llmOffUntil = Date.now() + 3600e3;
      }
    }));
  }

  const one = async (t, retry = true) => {
    try {
      const r = await env.AI.run(MT, { text: sentenceCase(t), source_lang: from, target_lang: to });
      save(t, r?.translated_text);
    } catch (e) {
      if (!failed(e) && retry) await one(t, false);
    }
  };
  if (Date.now() >= pausedUntil) await Promise.all(todo.filter((t) => !memo.has(key(t))).map((t) => one(t)));

  let ok = true;
  const res = out.map((t) => {
    if (!t) return t;
    const v = memo.get(key(t));
    if (v == null) ok = false;
    return v ?? t;
  });
  return { out: res, ok };
}

// Alleen vanuit de app (een browser stuurt bij een POST altijd een Origin mee); zonder Origin kan
// iedereen met een script de gratis hoeveelheid van vandaag opmaken.
const fromApp = (req) => /^https:\/\/[\w-]+\.(github\.io|netlify\.app)$|^https:\/\/(www\.)?tonytv\.eu\.org$|^https:\/\/tony-tv\.pages\.dev$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.get('origin') || '');

// Voor de telefoon: POST {"q": ["regel", ...], "s": "en", "d": "nl"} geeft {"t": ["vertaling", ...], "ok": true}.
async function vertaal(req, env) {
  if (!fromApp(req)) return reply('{}', 'application/json', 403);
  if (req.method !== 'POST') return reply('{"ok":false}', 'application/json', 405);
  let body = {};
  try { body = JSON.parse(await req.text()); } catch { /* leeg */ }
  const q = (Array.isArray(body.q) ? body.q : []).slice(0, 40).map((x) => String(x).slice(0, 400));
  const from = /^[a-z]{2}$/.test(body.s) ? body.s : 'en';
  const to = body.d === 'en' ? 'en' : 'nl';
  const { out, ok } = await translate(env, q, from === to ? 'en' : from, to);
  return reply(JSON.stringify({ t: out, ok }), 'application/json', 200, { 'cache-control': 'no-store' });
}

// ---------- Wat heb ik gemist? ----------
// POST {"lines": [...], "d": "nl", "ch": "zender", "prog": "programma", "desc": "omschrijving"}
// geeft {"s": ["punt", ...], "ok": true}. Een korte samenvatting van de ondertiteling van de laatste minuten.
async function samenvatting(req, env) {
  if (!fromApp(req)) return reply('{}', 'application/json', 403);
  if (req.method !== 'POST') return reply('{"ok":false}', 'application/json', 405);
  const json = (o) => reply(JSON.stringify(o), 'application/json', 200, { 'cache-control': 'no-store' });
  if (!env?.AI || Date.now() < pausedUntil) return json({ ok: false, quota: Date.now() < pausedUntil });
  let body = {};
  try { body = JSON.parse(await req.text()); } catch { /* leeg */ }
  // Hooguit zo'n 6000 tekens: de laatste regels tellen het zwaarst.
  let lines = (Array.isArray(body.lines) ? body.lines : []).map((x) => sentenceCase(plain(String(x)).slice(0, 300))).filter(Boolean);
  // Net ingeschakeld? Dan de ondertitels van de laatste minuten zelf uit de stream halen (alleen WebVTT).
  if (lines.length < 6 && /^https:\/\//.test(String(body.url || ''))) {
    try { const more = await recentSubs(String(body.url), req, body.d === 'en' ? 'en' : 'nl'); if (more.length > lines.length) lines = more.map((x) => sentenceCase(plain(x).slice(0, 300))).filter(Boolean); } catch { /* geen ondertitelspoor */ }
  }
  while (lines.join(' ').length > 6000) lines = lines.slice(1);
  if (lines.length < 3) return json({ ok: true, s: [], none: true });
  const dst = body.d === 'en' ? 'English' : 'Dutch';
  const clip = (x, n) => plain(String(x || '')).slice(0, n);
  const system = `You help a TV viewer who looked away for a few minutes. Using only the subtitle lines below (they can be in another language, messy or in capitals), write in ${dst} at most 3 short bullet points (at most 20 words each) about what happened or what is being discussed. Plain, natural ${dst}. Do not invent facts. If the lines are too fragmentary to say anything useful, reply exactly: NONE. No introduction, no closing line.`;
  const user = `Channel: ${clip(body.ch, 80)}\nProgramme: ${clip(body.prog, 120)}\n${body.desc ? `About the programme: ${clip(body.desc, 300)}\n` : ''}Subtitles:\n${lines.join('\n')}`;
  try {
    const r = await env.AI.run(LLM, {
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
      temperature: 0.3, max_tokens: 320, chat_template_kwargs: { enable_thinking: false },
    });
    const text = String((typeof r?.response === 'string' && r.response) || r?.choices?.[0]?.message?.content || '').trim();
    if (!text || /^NONE\b/i.test(text)) return json({ ok: true, s: [], none: true });
    const s = text.split('\n').map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 3);
    return json({ ok: true, s });
  } catch (e) {
    const msg = String(e?.message || e);
    if (/4006|daily|allocation|neuron|quota/i.test(msg)) {
      const d = new Date();
      pausedUntil = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
      return json({ ok: false, quota: true });
    }
    return json({ ok: false });
  }
}

// De ondertitelregels van de laatste vijf minuten uit de WebVTT-sporen van een HLS-stream.
async function recentSubs(src, req, want) {
  let { text, base } = await getText(src, req);
  if (!text.startsWith('#EXTM3U')) return [];
  if (/#EXT-X-STREAM-INF/.test(text)) {
    const subs = text.split(/\r?\n/).filter((l) => l.startsWith('#EXT-X-MEDIA:') && /TYPE=SUBTITLES/.test(l)).map(attrs).filter((a) => a.URI);
    if (!subs.length) return [];
    const pick = subs.find((a) => langOf(a) === want) || subs.find((a) => langOf(a) === 'en') || subs[0];
    ({ text, base } = await getText(abs(pick.URI, base), req));
  }
  if (/#EXT-X-MAP/.test(text)) return []; // ondertitels in mp4: niet te lezen
  const segs = [];
  let dur = 0;
  for (const l of text.split(/\r?\n/)) {
    const m = l.match(/^#EXTINF:([\d.]+)/);
    if (m) dur = parseFloat(m[1]) || 0;
    else if (l && !l.startsWith('#')) segs.push([abs(l, base), dur]);
  }
  const pickSegs = [];
  let total = 0;
  for (let i = segs.length - 1; i >= 0 && total < 300 && pickSegs.length < 40; i--) { pickSegs.unshift(segs[i][0]); total += segs[i][1] || 6; }
  const texts = await Promise.all(pickSegs.map((u) => get(u, req, 60).then((r) => r.text()).catch(() => '')));
  const out = [];
  for (const t of texts) {
    if (!t.replace(/^\uFEFF/, '').startsWith('WEBVTT')) continue;
    for (const block of t.split(/\r?\n\r?\n/)) {
      const ls = block.split(/\r?\n/);
      const at = ls.findIndex((l) => l.includes('-->'));
      if (at < 0) continue;
      const line = plain(ls.slice(at + 1).join(' '));
      if (line && line !== out[out.length - 1]) out.push(line);
    }
  }
  return out.slice(-200);
}

// ---------- Storingen: wat andere kijkers melden ----------
// GET /status geeft {"down": ["zender-key", ...]}. POST {"id": "zender-key", "ok": false} meldt dat
// een zender niet speelt; {"ok": true} dat hij weer speelt. Kijkers worden alleen geteld met een
// dagelijks wisselende, niet terug te rekenen code van hun IP-adres; het adres zelf wordt nergens bewaard.
async function status(req, env) {
  if (!env?.STATUS) return reply('{"down":[]}', 'application/json', 200, { 'cache-control': 'no-store' });
  const stub = env.STATUS.get(env.STATUS.idFromName('tony'));
  if (req.method === 'POST') {
    if (!fromApp(req)) return reply('{}', 'application/json', 403);
    let body = {};
    try { body = JSON.parse(await req.text()); } catch { /* leeg */ }
    const id = String(body.id || '').slice(0, 120);
    if (!id) return reply('{"ok":false}', 'application/json', 400);
    const day = new Date().toISOString().slice(0, 10);
    const raw = new TextEncoder().encode(`${req.headers.get('cf-connecting-ip') || ''}|${day}|tony-tv`);
    const who = [...new Uint8Array(await crypto.subtle.digest('SHA-256', raw))].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
    await stub.fetch('https://status/', { method: 'POST', body: JSON.stringify({ id, ok: !!body.ok, who }) });
    return reply('{"ok":true}', 'application/json', 200, { 'cache-control': 'no-store' });
  }
  // De lijst een minuut bewaren, zodat niet elke kijker het Durable Object wakker maakt.
  const cache = caches.default;
  const key = new Request('https://status.tony/list');
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { ...CORS, 'content-type': 'application/json', 'cache-control': 'no-store' } });
  const text = await (await stub.fetch('https://status/')).text();
  await cache.put(key, new Response(text, { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=60' } }));
  return reply(text, 'application/json', 200, { 'cache-control': 'no-store' });
}

const HOURS3 = 3 * 3600e3;
// Storing: minstens twee verschillende kijkers, of één kijker bij wie het na 5 minuten nog steeds niet speelt.
function isDown(e, now) {
  const recent = Object.values(e.f || {}).map((ts) => ts.filter((t) => now - t < HOURS3)).filter((ts) => ts.length);
  return recent.length >= 2 || recent.some((ts) => ts.length >= 2 && ts[ts.length - 1] - ts[0] >= 5 * 60e3);
}

export class Storingen {
  constructor(ctx) { this.ctx = ctx; this.data = null; }

  async fetch(req) {
    if (!this.data) this.data = (await this.ctx.storage.get('d')) || {};
    const d = this.data;
    const now = Date.now();
    if (req.method === 'POST') {
      const { id, ok, who } = await req.json();
      const e = d[id] || (d[id] = { f: {}, ok: 0 });
      if (ok) { e.ok = now; e.f = {}; } // speelt weer: oude meldingen vervallen
      else e.f[who] = [...(e.f[who] || []).filter((t) => now - t < HOURS3), now].slice(-4);
      // Opruimen: niets ouder dan 3 uur bewaren, en nooit meer dan 3000 zenders.
      for (const [k, v] of Object.entries(d)) {
        for (const [w, ts] of Object.entries(v.f)) { const keep = ts.filter((t) => now - t < HOURS3); if (keep.length) v.f[w] = keep; else delete v.f[w]; }
        if (!Object.keys(v.f).length && now - (v.ok || 0) > HOURS3) delete d[k];
      }
      const keys = Object.keys(d);
      if (keys.length > 3000) for (const k of keys.slice(0, keys.length - 3000)) delete d[k];
      await this.ctx.storage.put('d', d);
      return new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
    }
    const down = Object.entries(d).filter(([, e]) => isDown(e, now)).map(([k]) => k);
    return new Response(JSON.stringify({ down, at: now }), { headers: { 'content-type': 'application/json' } });
  }
}

// ---------- Hoofdplaylist ----------

async function master(url, req, src) {
  const lang = (url.searchParams.get('l') || 'en').toLowerCase().slice(0, 2);
  // t=1: automatisch vertaald naar taal l (Nederlands of Engels), uit een spoor in een andere taal.
  // t=a: alleen vertalen als de zender taal l zelf niet levert.
  const tParam = url.searchParams.get('t') || '';
  let tr = (tParam === '1' || tParam === 'a') && (lang === 'nl' || lang === 'en');
  const p = pos(url);
  const { text, base } = await getText(src, req);
  if (!text.startsWith('#EXTM3U')) return go(src);
  const lines = text.split(/\r?\n/);

  // Een losse mediaplaylist (één kwaliteit): verpak hem in een hoofdplaylist met ons spoor.
  if (!lines.some((l) => l.startsWith('#EXT-X-STREAM-INF'))) {
    if (!(await hasCaptions({ text, base }, req))) return go(src);
    return playlist([
      '#EXTM3U',
      tr && lang !== 'en'
        ? mediaLine('tony', lang, link(url, '/cc.m3u8', { u: base, c: 1, p, t: lang, s: 'en' }), TNAME[lang])
        : mediaLine('tony', 'en', link(url, '/cc.m3u8', { u: base, c: 1, p })),
      '#EXT-X-STREAM-INF:BANDWIDTH=2000000,SUBTITLES="tony",CLOSED-CAPTIONS=NONE',
      base,
      '',
    ].join('\n'));
  }

  const subs = [];
  const ccs = [];
  const variants = [];
  lines.forEach((l, i) => {
    if (l.startsWith('#EXT-X-MEDIA:')) {
      const a = attrs(l);
      if (a.TYPE === 'SUBTITLES') subs.push({ i, a });
      else if (a.TYPE === 'CLOSED-CAPTIONS') ccs.push({ i, a });
    } else if (l.startsWith('#EXT-X-STREAM-INF')) {
      const uri = lines.slice(i + 1).find((x) => x && !x.startsWith('#'));
      if (uri) variants.push({ a: attrs(l), uri: abs(uri, base) });
    }
  });

  // Welk spoor krijgt de tv? 1) ondertitels in de gekozen taal, 2) bijschriften in die taal,
  // 3) Engelse ondertitels, 4) bijschriften (CC1), 5) de eerste ondertitels die er zijn.
  const usable = subs.filter((s) => s.a.FORCED !== 'YES' && s.a.URI);
  const byLang = (l) => usable.filter((s) => langOf(s.a) === l);
  const ccIn = (l) => ccs.find((c) => langOf(c.a) === l);
  let keep = null; // per groep het gekozen ondertitelspoor
  let cc = null; // of: bijschriften omzetten, met dit kanaal en deze taal
  if (tr && tParam === 'a' && (byLang(lang).length || ccIn(lang))) tr = false;
  if (tr) {
    // Vertalen: een bron in een andere taal. Voor Nederlands bij voorkeur Engels, voor Engels
    // bij voorkeur Nederlands; anders wat er is. Echte ondertitels gaan voor bijschriften.
    const pref = lang === 'en' ? 'nl' : 'en';
    const others = usable.filter((x) => langOf(x.a) !== lang);
    const ccOther = ccs.filter((c) => langOf(c.a) !== lang);
    if (others.some((x) => langOf(x.a) === pref)) keep = pref;
    else if (ccOther.some((c) => langOf(c.a) === pref)) cc = ccOther.find((c) => langOf(c.a) === pref);
    else if (others.length) keep = langOf(others[0].a);
    else if (ccOther.length) cc = ccOther[0];
    else if (!usable.length && !ccs.length && lang !== 'en') cc = { a: { LANGUAGE: 'en', 'INSTREAM-ID': 'CC1' } };
  }
  if (keep != null || cc) { /* gekozen voor vertalen */ }
  else if (byLang(lang).length) keep = lang;
  else if (ccIn(lang)) cc = ccIn(lang);
  else if (byLang('en').length) keep = 'en';
  else if (ccs.length || !usable.length) cc = ccs.find((c) => c.a['INSTREAM-ID'] === 'CC1') || ccs[0] || { a: { LANGUAGE: 'en', 'INSTREAM-ID': 'CC1' } };
  else keep = langOf(usable[0].a);

  const chosen = new Set();
  if (keep) {
    const groups = new Map();
    for (const s of usable) {
      const g = s.a['GROUP-ID'];
      const best = groups.get(g);
      if (langOf(s.a) === keep && (!best || langOf(best.a) !== keep)) groups.set(g, s);
      else if (!best) groups.set(g, s);
    }
    for (const s of groups.values()) chosen.add(s.i);
  }

  // Bijschriften omzetten: de laagste kwaliteit met beeld is genoeg (zelfde bijschriften, minder bytes).
  let ccTrack = '';
  if (cc) {
    const video = variants.filter((v) => !v.a.CODECS || /avc|hvc|hev|vp0|av01/i.test(v.a.CODECS));
    const pool = video.length ? video : variants;
    const lowest = pool.reduce((a, b) => (+(b.a.BANDWIDTH || 0) < +(a.a.BANDWIDTH || 0) ? b : a), pool[0]);
    const n = Math.max(1, Math.min(4, parseInt(String(cc.a['INSTREAM-ID'] || 'CC1').replace(/\D/g, ''), 10) || 1));
    // Kan de worker deze kwaliteit niet ophalen (bijvoorbeeld alleen in de VS te zien)? Dan ook de
    // beeldjes niet: de tv krijgt dan gewoon de originele playlist.
    let media;
    try { media = await getText(lowest.uri, req); } catch { return go(src); }
    if (!ccs.length && !(await hasCaptions(media, req))) return go(src);
    const from = langOf(cc.a) || 'en';
    if (tr && from !== lang) ccTrack = mediaLine('tony', lang, link(url, '/cc.m3u8', { u: lowest.uri, c: n, p, t: lang, s: from }), TNAME[lang]);
    else ccTrack = mediaLine('tony', from, link(url, '/cc.m3u8', { u: lowest.uri, c: n, p }));
  }

  const out = [];
  let added = false;
  lines.forEach((l, i) => {
    if (!l) return;
    if (l.startsWith('#EXT-X-MEDIA:')) {
      const a = attrs(l);
      if (a.TYPE === 'CLOSED-CAPTIONS') return; // geen bijschriften meer naar de tv
      if (a.TYPE === 'SUBTITLES') {
        if (!chosen.has(i)) return;
        let line = setAttr(setAttr(l, 'DEFAULT', 'YES'), 'AUTOSELECT', 'YES');
        const from = langOf(a) || 'en';
        const trl = tr && from !== lang;
        line = line.replace(/URI="([^"]*)"/, (_, u) => `URI="${link(url, '/sub.m3u8', { u: abs(u, base), p, ...(trl ? { t: lang, s: from } : {}) })}"`);
        if (trl) line = setAttr(setAttr(line, 'LANGUAGE', `"${lang}"`), 'NAME', `"${TNAME[lang]}"`);
        out.push(line);
        return;
      }
      out.push(absUris(l, base));
      return;
    }
    if (l.startsWith('#EXT-X-STREAM-INF')) {
      if (ccTrack && !added) { out.push(ccTrack); added = true; }
      let line = setAttr(l, 'CLOSED-CAPTIONS', 'NONE');
      if (ccTrack) line = setAttr(line, 'SUBTITLES', '"tony"');
      else if (!keep) line = line.replace(/,SUBTITLES="[^"]*"/, '');
      out.push(line);
      return;
    }
    if (l.startsWith('#')) { out.push(absUris(l, base)); return; }
    out.push(abs(l, base));
  });
  // Het nieuwe spoor moet vóór de kwaliteiten staan die ernaar verwijzen.
  return playlist(out.join('\n') + '\n');
}

function mediaLine(group, lang, uri, name = NAMES[lang] || lang) {
  return `#EXT-X-MEDIA:TYPE=SUBTITLES,GROUP-ID="${group}",NAME="${name}",LANGUAGE="${lang}",DEFAULT=YES,AUTOSELECT=YES,FORCED=NO,URI="${uri}"`;
}

// ---------- Bestaande ondertitels (WebVTT) iets lager ----------

async function subList(url, req, src) {
  const p = pos(url);
  const { text, base } = await getText(src, req);
  if (!text.startsWith('#EXTM3U')) return go(src);
  const mp4 = /#EXT-X-MAP/.test(text); // ondertitels in mp4: laten zoals ze zijn
  const out = text.split(/\r?\n/).map((l) => {
    if (!l || l.startsWith('#')) return absUris(l, base);
    return mp4 ? abs(l, base) : link(url, '/sub.vtt', { u: abs(l, base), p, t: url.searchParams.get('t'), s: url.searchParams.get('s') });
  });
  return playlist(out.join('\n'));
}

async function subVtt(url, req, src, env) {
  const p = pos(url);
  const res = await get(src, req, 60);
  const text = (await res.text()).replace(/^\uFEFF/, '');
  // Geen WebVTT: niets doorgeven, anders is de worker een open doorgeefluik voor willekeurige pagina's.
  if (!text.startsWith('WEBVTT')) return vtt(emptyVtt());
  const to = url.searchParams.get('t');
  if (to === 'nl' || to === 'en') return vtt(await translatedVtt(text, p, env, url.searchParams.get('s') || 'en', to));
  // De tijdregel van elke cue krijgt onze plaats; eigen plaatsing van de omroep vervalt.
  // Opvulspaties (vaak van omgezette bijschriften) gaan weg, anders staat de tekst scheef.
  // Een regel met alleen spaties verdwijnt helemaal: leeg gemaakt zou hij de cue afbreken.
  const timing = /^((?:\d+:)?\d{2}:\d{2}[.,]\d{3}[ \t]+-->[ \t]+(?:\d+:)?\d{2}:\d{2}[.,]\d{3})/;
  const out = [];
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(timing);
    if (m) { out.push(`${m[1]} ${settings(p)}`); continue; }
    if (/^[ \t]+$/.test(line)) continue;
    out.push(line.replace(/<c(\.[\w-]+)*>[ \t]*<\/c>/g, '').replace(/[ \t]+$/, ''));
  }
  return vtt(out.join('\n'));
}

// Vertaalde WebVTT: opeenvolgende cues waarin de tekst alleen aangroeit (woord voor woord
// getypte bijschriften) worden één cue met de volledige tekst; die vertalen we in één keer.
async function translatedVtt(text, p, env, from, to) {
  const blocks = text.split(/\r?\n\r?\n/);
  const head = blocks[0].split(/\r?\n/).filter((l) => l.startsWith('WEBVTT') || l.startsWith('X-TIMESTAMP-MAP')).join('\n');
  const cues = [];
  for (const b of blocks.slice(1)) {
    const lines = b.split(/\r?\n/);
    const k = lines.findIndex((l) => l.includes('-->'));
    if (k < 0) continue;
    const m = lines[k].match(/^\s*(\S+)\s+-->\s+(\S+)/);
    if (!m) continue;
    const t = plain(lines.slice(k + 1).join(' '));
    if (t) cues.push({ start: m[1], end: m[2], text: t });
  }
  const merged = [];
  for (const c of cues) {
    const last = merged[merged.length - 1];
    if (last && last.end === c.start && c.text.startsWith(last.text)) { last.end = c.end; last.text = c.text; }
    else merged.push({ ...c });
  }
  const { out } = await translate(env, merged.map((c) => c.text), from, to);
  return `${head}\n\n` + merged.map((c, i) => `${c.start} --> ${c.end} ${settings(p)}\n${escape(layout([out[i]]))}`).join('\n\n') + '\n';
}

// ---------- Bijschriften (CEA-608) omzetten ----------

async function ccList(url, req, src) {
  const p = pos(url);
  const c = url.searchParams.get('c') || '1';
  const { text, base } = await getText(src, req);
  if (!text.startsWith('#EXTM3U')) throw new Error('geen playlist');
  const lines = text.split(/\r?\n/);
  const out = ['#EXTM3U', '#EXT-X-VERSION:3'];
  const fmp4 = lines.some((l) => l.startsWith('#EXT-X-MAP'));
  let dur = 0;
  let prev = '';
  let seq = 0;
  let key = null;
  for (const l of lines) {
    if (l.startsWith('#EXT-X-MEDIA-SEQUENCE:')) { seq = parseInt(l.slice(22), 10) || 0; out.push(l); }
    else if (/^#EXT-X-(TARGETDURATION|DISCONTINUITY-SEQUENCE|PLAYLIST-TYPE|PROGRAM-DATE-TIME)/.test(l) || l === '#EXT-X-ENDLIST') out.push(l);
    else if (l === '#EXT-X-DISCONTINUITY') { out.push(l); prev = ''; }
    else if (l.startsWith('#EXT-X-KEY')) {
      const a = attrs(l);
      key = a.METHOD === 'NONE' ? null : a.METHOD === 'AES-128' ? { uri: abs(a.URI, base), iv: a.IV || '' } : { bad: true };
    } else if (l.startsWith('#EXTINF:')) { dur = parseFloat(l.slice(8)) || 0; out.push(`#EXTINF:${dur.toFixed(3)},`); }
    else if (l && !l.startsWith('#')) {
      const seg = abs(l, base);
      const skip = fmp4 || key?.bad;
      out.push(link(url, '/cc.vtt', skip ? { u: seg, x: 1 } : {
        u: seg, b: prev, d: dur.toFixed(3), c, p, t: url.searchParams.get('t'), s: url.searchParams.get('s'),
        k: key?.uri, iv: key ? (key.iv || '0x' + seq.toString(16).padStart(32, '0')) : '',
        bk: key?.uri, biv: key && prev ? (key.iv || '0x' + (seq - 1).toString(16).padStart(32, '0')) : '',
      }));
      prev = seg;
      seq++;
    }
  }
  return playlist(out.join('\n') + '\n');
}

async function segment(src, req, key, iv) {
  const res = await get(src, req, 60);
  let buf = await res.arrayBuffer();
  if (key) {
    const raw = await (await get(key, req, 300)).arrayBuffer();
    const k = await crypto.subtle.importKey('raw', raw, 'AES-CBC', false, ['decrypt']);
    const hex = iv.replace(/^0x/i, '').padStart(32, '0');
    const ivb = new Uint8Array(16);
    for (let i = 0; i < 16; i++) ivb[i] = parseInt(hex.substr(i * 2, 2), 16);
    buf = await crypto.subtle.decrypt({ name: 'AES-CBC', iv: ivb }, k, buf);
  }
  return new Uint8Array(buf);
}

async function ccVtt(url, req, src, env) {
  if (url.searchParams.get('x')) return vtt(emptyVtt());
  const q = url.searchParams;
  const p = pos(url);
  const n = Math.max(1, Math.min(4, parseInt(q.get('c'), 10) || 1));
  const field = n <= 2 ? 0 : 1;
  const chan = (n - 1) % 2;
  const [cur, before] = await Promise.all([
    segment(src, req, q.get('k'), q.get('iv') || ''),
    q.get('b') ? segment(q.get('b'), req, q.get('bk'), q.get('biv') || '').catch(() => null) : null,
  ]);
  const now = extract(cur, field);
  if (now.min == null) return vtt(emptyVtt());
  const prev = before ? extract(before, field) : { pairs: [] };
  const base = now.min;
  const rel = (pts) => {
    let d = pts - base;
    if (d > 4294967296) d -= 8589934592;
    else if (d < -4294967296) d += 8589934592;
    return d / 90000;
  };
  // Einde van dit segment: liever een paar milliseconden te vroeg dan overlap met het volgende.
  const end = Math.min(parseFloat(q.get('d')) || Infinity, rel(now.max) + now.frame);
  // Alle paren op volgorde van weergave (B-beelden staan in de stream in een andere volgorde).
  const events = [];
  for (const list of [prev.pairs, now.pairs]) {
    for (let i = 0; i < list.length; i += 3) events.push([rel(list[i]), list[i + 1], list[i + 2], events.length]);
  }
  events.sort((a, b) => a[0] - b[0] || a[3] - b[3]);
  const changes = decode608(events, chan);

  const cues = [];
  for (let i = 0; i < changes.length; i++) {
    const { t, text } = changes[i];
    if (!text) continue;
    const to = Math.min(i + 1 < changes.length ? changes[i + 1].t : Infinity, t + MAX_CUE, end);
    const from = Math.max(t, 0);
    if (to - from < 0.05) continue;
    cues.push({ from, to, text });
  }
  const to = q.get('t');
  if ((to === 'nl' || to === 'en') && cues.length) {
    const { out } = await translate(env, cues.map((c) => c.text.replace(/\n/g, ' ')), q.get('s') || 'en', to);
    cues.forEach((c, i) => { if (out[i] && out[i] !== plain(c.text)) c.text = layout([out[i]]); });
  }
  let body = `WEBVTT\nX-TIMESTAMP-MAP=MPEGTS:${base},LOCAL:00:00:00.000\n\n`;
  for (const c of cues) body += `${stamp(c.from)} --> ${stamp(c.to)} ${settings(p)}\n${escape(c.text)}\n\n`;
  return vtt(body);
}

const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};
const escape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ---------- MPEG-TS: de bijschriften uit de video halen ----------
// Bijschriften zitten in de SEI van elk beeldje (ATSC A/53: 'GA94', cc_data). We lezen alleen het
// begin van elk beeldje, tot het eerste stukje echte beelddata.

function extract(buf, field, S = null) {
  const pairs = [];
  const frames = [];
  let min = null, max = null;
  let off = 0;
  while (off < 188 && off + 188 < buf.length && !(buf[off] === 0x47 && buf[off + 188] === 0x47)) off++;
  let pmt = -1, vid = -1, hevc = false;
  const data = new Uint8Array(SCAN);
  let len = 0, pts = null, active = false;
  const flush = () => {
    if (active && pts != null) {
      if (min == null || pts < min) min = pts;
      if (max == null || pts > max) max = pts;
      frames.push(pts);
      if (S) S.pes++;
      nals(data, len, hevc, pts, field, pairs, S);
    }
    active = false; len = 0; pts = null;
  };
  for (let i = off; i + 188 <= buf.length; i += 188) {
    if (buf[i] !== 0x47) continue;
    const pusi = buf[i + 1] & 0x40;
    const pid = ((buf[i + 1] & 0x1f) << 8) | buf[i + 2];
    const afc = (buf[i + 3] >> 4) & 3;
    if (!(afc & 1)) continue;
    let p = i + 4;
    if (afc === 3) p += 1 + buf[i + 4];
    if (p >= i + 188) continue;
    if (pid === 0 || (pid === pmt && vid < 0)) {
      if (!pusi) continue;
      p += 1 + buf[p];
      const secLen = ((buf[p + 1] & 0x0f) << 8) | buf[p + 2];
      const stop = Math.min(p + 3 + secLen - 4, i + 188);
      if (pid === 0) {
        for (let q = p + 8; q + 4 <= stop; q += 4) {
          if (((buf[q] << 8) | buf[q + 1]) !== 0) { pmt = ((buf[q + 2] & 0x1f) << 8) | buf[q + 3]; break; }
        }
      } else {
        const info = ((buf[p + 10] & 0x0f) << 8) | buf[p + 11];
        for (let q = p + 12 + info; q + 5 <= stop;) {
          const type = buf[q];
          if (S) S.streams.push(type);
          if (type === 0x1b || type === 0x24) { vid = ((buf[q + 1] & 0x1f) << 8) | buf[q + 2]; hevc = type === 0x24; break; }
          q += 5 + (((buf[q + 3] & 0x0f) << 8) | buf[q + 4]);
        }
      }
      continue;
    }
    if (pid !== vid) continue;
    if (pusi) {
      flush();
      if (buf[p] !== 0 || buf[p + 1] !== 0 || buf[p + 2] !== 1) continue;
      const hdr = buf[p + 8];
      if (buf[p + 7] & 0x80) {
        pts = (buf[p + 9] & 0x0e) * 536870912 + buf[p + 10] * 4194304 + (buf[p + 11] & 0xfe) * 16384 + buf[p + 12] * 128 + (buf[p + 13] >> 1);
      }
      active = true;
      p += 9 + hdr;
    }
    if (!active || len >= SCAN) continue;
    const n = Math.min(i + 188 - p, SCAN - len);
    if (n > 0) { data.set(buf.subarray(p, p + n), len); len += n; }
  }
  flush();
  frames.sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < frames.length; i++) if (frames[i] > frames[i - 1]) gaps.push(frames[i] - frames[i - 1]);
  gaps.sort((a, b) => a - b);
  const frame = gaps.length ? Math.min(0.1, gaps[gaps.length >> 1] / 90000) : 0.04;
  return { pairs, min, max, frame };
}

function nals(d, len, hevc, pts, field, out, S) {
  let start = -1;
  for (let i = 0; i + 2 < len; i++) {
    if (d[i] !== 0 || d[i + 1] !== 0 || d[i + 2] !== 1) continue;
    if (start >= 0 && handle(d, start, i, hevc, pts, field, out, S)) return;
    start = i + 3;
    i += 2;
  }
  if (start >= 0) handle(d, start, len, hevc, pts, field, out, S);
}

// Geeft true terug zodra de beelddata begint (dan zijn we klaar met dit beeldje).
function handle(d, s, e, hevc, pts, field, out, S) {
  if (s >= e) return false;
  const type = hevc ? (d[s] >> 1) & 0x3f : d[s] & 0x1f;
  if (S) S.nal[type] = (S.nal[type] || 0) + 1;
  if (hevc ? type === 39 : type === 6) sei(unescape(d.subarray(s + (hevc ? 2 : 1), e)), pts, field, out, S);
  return hevc ? type < 32 : type >= 1 && type <= 5;
}

function unescape(src) {
  const o = new Uint8Array(src.length);
  let n = 0, z = 0;
  for (let i = 0; i < src.length; i++) {
    const b = src[i];
    if (z >= 2 && b === 3) { z = 0; continue; }
    o[n++] = b;
    z = b === 0 ? z + 1 : 0;
  }
  return o.subarray(0, n);
}

function sei(d, pts, field, out, S) {
  let i = 0;
  while (i + 1 < d.length) {
    let type = 0, size = 0;
    while (i < d.length && d[i] === 0xff) { type += 255; i++; }
    if (i >= d.length) return;
    type += d[i++];
    while (i < d.length && d[i] === 0xff) { size += 255; i++; }
    if (i >= d.length) return;
    size += d[i++];
    if (S) S.sei[type] = (S.sei[type] || 0) + 1;
    if (type === 4) t35(d.subarray(i, Math.min(d.length, i + size)), pts, field, out, S);
    i += size;
    if (d[i] === 0x80) return;
  }
}

const ODD = new Uint8Array(256).map((_, b) => { let n = 0; for (let x = b; x; x >>= 1) n += x & 1; return n & 1; });

function t35(d, pts, field, out, S) {
  // country 0xB5 (VS), provider 0x0031 (ATSC), 'GA94', type 3 (cc_data)
  if (S) S.t35++;
  if (d.length < 10 || d[0] !== 0xb5 || d[1] !== 0x00 || d[2] !== 0x31) return;
  if (d[3] !== 0x47 || d[4] !== 0x41 || d[5] !== 0x39 || d[6] !== 0x34 || d[7] !== 0x03) return;
  if (S) S.ga94++;
  if (!(d[8] & 0x40)) return;
  const count = d[8] & 0x1f;
  for (let k = 0, j = 10; k < count && j + 3 <= d.length; k++, j += 3) {
    if (S && (d[j] & 4)) S.cc[d[j] & 3]++;
    if (!(d[j] & 4) || (d[j] & 3) !== field) continue;
    const a = d[j + 1], b = d[j + 2];
    if (!ODD[a] || !ODD[b]) continue;
    if ((a & 0x7f) === 0 && (b & 0x7f) === 0) continue;
    out.push(pts, a & 0x7f, b & 0x7f);
  }
}

// ---------- CEA-608: van codes naar tekst ----------

const BASIC = (() => {
  const t = [];
  for (let c = 0x20; c < 0x80; c++) t[c] = String.fromCharCode(c);
  Object.assign(t, { 0x2a: 'á', 0x5c: 'é', 0x5e: 'í', 0x5f: 'ó', 0x60: 'ú', 0x7b: 'ç', 0x7c: '÷', 0x7d: 'Ñ', 0x7e: 'ñ', 0x7f: '█' });
  return t;
})();
const SPECIAL = ['®', '°', '½', '¿', '™', '¢', '£', '♪', 'à', ' ', 'è', 'â', 'ê', 'î', 'ô', 'û'];
const EXT_A = ['Á', 'É', 'Ó', 'Ú', 'Ü', 'ü', '‘', '¡', '*', '\'', '-', '©', '℠', '•', '“', '”', 'À', 'Â', 'Ç', 'È', 'Ê', 'Ë', 'ë', 'Î', 'Ï', 'ï', 'Ô', 'Ù', 'ù', 'Û', '«', '»'];
const EXT_B = ['Ã', 'ã', 'Í', 'Ì', 'ì', 'Ò', 'ò', 'Õ', 'õ', '{', '}', '\\', '^', '_', '|', '~', 'Ä', 'ä', 'Ö', 'ö', 'ß', '¥', '¤', '|', 'Å', 'å', 'Ø', 'ø', '+', '+', '+', '+'];
const ROWS = { 1: [1, 2], 2: [3, 4], 5: [5, 6], 6: [7, 8], 7: [9, 10], 0: [11, 11], 3: [12, 13], 4: [14, 15] };

const blank = () => Array.from({ length: 16 }, () => new Array(32).fill(''));

/** events: [[tijd, b1, b2], ...] op volgorde. Geeft [{ t, text }] terug: wat er vanaf t in beeld staat. */
function decode608(events, want) {
  let shown = blank(), hidden = blank();
  let mode = 'pop', rollRows = 2, row = 15, col = 0, chan = -1, textMode = false;
  let lastCtl = -1;
  let rollDone = [], rollLine = new Array(32).fill('');
  let last = '';
  const changes = [];
  const emit = (t, text) => { if (text !== last) { last = text; changes.push({ t, text }); } };
  const target = () => (mode === 'pop' ? hidden : shown);
  const put = (ch) => {
    if (mode === 'roll') { if (col < 32) rollLine[col++] = ch; return; }
    if (col < 32) target()[row][col++] = ch;
  };
  const back = () => {
    if (col <= 0) return;
    col--;
    if (mode === 'roll') rollLine[col] = ''; else target()[row][col] = '';
  };
  const lineText = (cells) => cells.map((c) => c || ' ').join('').replace(/\s+/g, ' ').trim();
  const snapshot = (mem) => layout(mem.map(lineText).filter(Boolean));
  const rollText = () => rollDone.slice(-Math.min(2, rollRows)).join('\n');

  for (const [t, b1, b2] of events) {
    if (b1 >= 0x10 && b1 <= 0x1f) {
      const code = (b1 << 8) | b2;
      if (code === lastCtl) { lastCtl = -1; continue; } // codes komen dubbel
      lastCtl = code;
      chan = (b1 & 0x08) ? 1 : 0;
      if (chan !== want) continue;
      const base = b1 & 0xf7; // kanaalbit weg
      if ((base === 0x14 || base === 0x15) && b2 >= 0x20 && b2 <= 0x2f) {
        switch (b2) {
          case 0x20: mode = 'pop'; textMode = false; break; // RCL
          case 0x21: back(); break; // BS
          case 0x24: // DER
            if (mode === 'roll') rollLine.fill('', col); else target()[row].fill('', col);
            break;
          case 0x25: case 0x26: case 0x27: // RU2-4
            if (mode !== 'roll') { shown = blank(); hidden = blank(); emit(t, ''); rollDone = []; rollLine = new Array(32).fill(''); }
            mode = 'roll'; rollRows = b2 - 0x23; textMode = false; col = 0;
            break;
          case 0x29: mode = 'paint'; textMode = false; break; // RDC
          case 0x2a: case 0x2b: textMode = true; break; // TR, RTD: teksttaken, geen bijschrift
          case 0x2c: // EDM
            shown = blank();
            if (mode === 'roll') rollDone = [];
            emit(t, '');
            break;
          case 0x2d: // CR
            if (mode === 'roll') {
              const line = lineText(rollLine);
              if (line) rollDone.push(line);
              if (rollDone.length > 4) rollDone.shift();
              rollLine = new Array(32).fill('');
              col = 0;
              emit(t, rollText());
            } else if (row < 15) { row++; col = 0; }
            break;
          case 0x2e: hidden = blank(); break; // ENM
          case 0x2f: // EOC
            [shown, hidden] = [hidden, shown];
            mode = 'pop';
            emit(t, snapshot(shown));
            break;
          default: break;
        }
        if (mode === 'paint' && b2 !== 0x2f) emit(t, snapshot(shown));
        continue;
      }
      if (textMode) continue;
      if (base === 0x17 && b2 >= 0x21 && b2 <= 0x23) { col = Math.min(31, col + (b2 - 0x20)); continue; } // tab
      if (b2 >= 0x40) { // PAC: nieuwe regel en inspringing
        if (mode === 'paint') emit(t, snapshot(shown));
        const r = ROWS[b1 & 0x07][(b2 & 0x20) ? 1 : 0];
        // Bij oprollende bijschriften telt alleen de inspringing; de regels houden we zelf bij.
        if (mode !== 'roll') row = r;
        col = (b2 & 0x10) ? ((b2 & 0x0e) >> 1) * 4 : 0;
        continue;
      }
      if (base === 0x11 && b2 >= 0x20 && b2 <= 0x2f) { put(' '); continue; } // midden-regel: spatie
      if (base === 0x11 && b2 >= 0x30 && b2 <= 0x3f) { put(SPECIAL[b2 - 0x30]); continue; }
      if ((base === 0x12 || base === 0x13) && b2 >= 0x20 && b2 <= 0x3f) {
        back();
        put((base === 0x12 ? EXT_A : EXT_B)[b2 - 0x20]);
        continue;
      }
      continue;
    }
    lastCtl = -1;
    if (b1 < 0x10) continue; // XDS en opvulling
    if (chan !== want || textMode) continue;
    put(BASIC[b1] || '');
    if (b2 >= 0x20) put(BASIC[b2] || '');
  }
  return changes;
}

// Hooguit twee regels, netjes verdeeld. Twee korte regels van de omroep blijven zoals ze zijn.
function layout(lines) {
  if (!lines.length) return '';
  if (lines.length <= 2 && lines.every((l) => l.length <= 42)) return lines.join('\n');
  const all = lines.join(' ').replace(/\s+/g, ' ').trim();
  if (all.length <= 42) return all;
  const mid = all.length / 2;
  let cut = -1;
  for (let i = 0; i < all.length; i++) if (all[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
  return cut < 0 ? all : `${all.slice(0, cut)}\n${all.slice(cut + 1)}`;
}

// EINDE

// ---------- Samen kijken ----------
// Een kamer per code. De kamer geeft alleen door welke zender er speelt, hoe ver achter live,
// pauze, en emoji. Ook de afstandsbediening (telefoon bedient een ander scherm) loopt via een kamer:
// alleen korte opdrachten. Het beeld haalt ieder zelf bij de omroep: hier gaat geen video doorheen.
function samen(req, env, url) {
  const k = url.searchParams.get('k') || '';
  if (!env?.ROOMS || !/^[a-z0-9]{6,12}$/.test(k)) return reply('Onbekende kamer', 'text/plain; charset=utf-8', 404);
  if (!fromApp(req)) return reply('Niet toegestaan', 'text/plain; charset=utf-8', 403);
  if ((req.headers.get('upgrade') || '').toLowerCase() !== 'websocket') return reply('WebSocket verwacht', 'text/plain; charset=utf-8', 426);
  return env.ROOMS.get(env.ROOMS.idFromName(k)).fetch(req);
}

const EMOJI = ['😂', '😮', '❤️', '👏', '😱', '🔥', '👀', '😴'];
const CMDS = ['tune', 'zap', 'num', 'play', 'mute', 'vol', 'cc', 'live', 'back', 'fwd', 'surprise', 'mood', 'autozap', 'sync'];

export class Kamer {
  constructor(ctx) {
    this.ctx = ctx;
    // Houd-wakker-berichten beantwoordt Cloudflare zelf, zonder de kamer te wekken.
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"t":"ping"}', '{"t":"pong"}'));
  }

  async fetch() {
    if (this.ctx.getWebSockets().length >= 12) return new Response('De kamer is vol', { status: 429 });
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    const last = await this.ctx.storage.get('s');
    if (last) server.send(JSON.stringify(last));
    this.count();
    await this.ctx.storage.setAlarm(Date.now() + 24 * 3600e3);
    return new Response(null, { status: 101, webSocket: client });
  }

  send(m, except = null) {
    const text = JSON.stringify(m);
    for (const ws of this.ctx.getWebSockets()) if (ws !== except) { try { ws.send(text); } catch { /* al dicht */ } }
  }

  count(gone = null) {
    const n = this.ctx.getWebSockets().filter((ws) => ws !== gone).length;
    this.send({ t: 'n', n }, gone);
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 800) return;
    let m;
    try { m = JSON.parse(msg); } catch { return; }
    const str = (x, n) => String(x ?? '').slice(0, n);
    const ch = (c) => (c && typeof c === 'object' ? { country: str(c.country, 24), key: str(c.key, 160), name: str(c.name, 80), number: Math.max(0, Math.min(9999, Math.trunc(Number(c.number) || 0))) } : null);
    if (m.t === 'state') {
      const s = { t: 'state', ch: ch(m.ch), behind: Math.max(0, Math.min(4 * 3600, Number(m.behind) || 0)), paused: !!m.paused, at: Date.now() };
      await this.ctx.storage.put('s', s);
      this.send(s, ws);
    } else if (m.t === 'emoji' && EMOJI.includes(m.e)) {
      this.send({ t: 'emoji', e: m.e }, ws);
    } else if (m.t === 'cmd' && CMDS.includes(m.c)) {
      // Afstandsbediening: de telefoon geeft een opdracht aan het scherm.
      const n = Math.max(-9999, Math.min(9999, Math.trunc(Number(m.n) || 0)));
      this.send({ t: 'cmd', c: m.c, n, ch: ch(m.ch), q: str(m.q, 40) }, ws);
    } else if (m.t === 'now') {
      // Het scherm meldt wat er speelt, zodat de telefoon het kan tonen.
      this.send({ t: 'now', ch: ch(m.ch), prog: str(m.prog, 120), next: str(m.next, 120), paused: !!m.paused, muted: !!m.muted,
        vol: Math.max(0, Math.min(1, Number(m.vol) || 0)), cc: !!m.cc, hasCc: !!m.hasCc, list: str(m.list, 40) }, ws);
    } else if (m.t === 'hello') {
      this.send({ t: 'hello', role: m.role === 'screen' ? 'screen' : 'remote' }, ws);
    }
  }

  webSocketClose(ws, code) {
    try { ws.close(code === 1005 ? 1000 : code, 'dag'); } catch { /* al dicht */ }
    this.count(ws);
  }

  webSocketError(ws) { this.count(ws); }

  // Een dag niemand meer: de kamer opruimen.
  async alarm() {
    if (this.ctx.getWebSockets().length) await this.ctx.storage.setAlarm(Date.now() + 24 * 3600e3);
    else await this.ctx.storage.deleteAll();
  }
}
