// Zoekt op YouTube de officiële livestreams en hele afleveringen van zenders die geen eigen open
// stream hebben, en schrijft ze naar js/ytlive.js. Alleen de kanalen van de rechthebbenden zelf,
// en alleen video's die ingebed mogen worden. De app speelt ze in de gewone YouTube-speler.
// Lukt een kanaal niet, dan blijft de vorige stand staan.

import { writeFile } from 'node:fs/promises';

// lists: de lijsten in de app. De NL-lijst (js/top30.js) verwijst met `yt` naar de id.
export const CHANNELS = [
  { id: 'cartoonnetwork', handle: 'cartoonnetworkuk', name: 'Cartoon Network', lists: ['kids', 'k_toons'], aliases: ['CN', 'Cartoon Network UK'] },
  { id: 'wbkids', handle: 'wbkids', name: 'WB Kids', lists: ['kids', 'k_toons'], aliases: ['Warner Bros Kids', 'Tom and Jerry', 'Looney Tunes'] },
  { id: 'cartoonito', handle: 'cartoonito', name: 'Cartoonito', lists: ['kids', 'k_small'], aliases: [] },
  { id: 'natgeokids', handle: 'natgeokids', name: 'Nat Geo Kids', lists: ['kids'], aliases: ['National Geographic Kids'] },
  { id: 'natgeo', handle: 'natgeo', name: 'National Geographic', lists: ['nature'], aliases: ['Nat Geo', 'NatGeo'] },
  { id: 'natgeoanimals', handle: 'natgeoanimals', name: 'Nat Geo Animals', lists: ['nature'], aliases: ['National Geographic Animals', 'Nat Geo Wild'] },
  { id: 'discovery', handle: 'discovery', name: 'Discovery', lists: ['space'], aliases: ['Discovery Channel'] },
  { id: 'sciencechannel', handle: 'sciencechannel', name: 'Science Channel', lists: ['space'], aliases: ['Discovery Science'] },
  { id: 'bbcearthscience', handle: 'bbcearthscience', name: 'BBC Earth Science', lists: ['bbc', 'space'], aliases: [] },
  { id: 'bbctimestamp', handle: 'bbctimestamp', name: 'BBC Timestamp', lists: ['bbc', 'history'], aliases: ['BBC History'] },
  { id: 'bbccomedygreats', handle: 'bbccomedygreats', name: 'BBC Comedy Greats', lists: ['bbc', 'comedy'], aliases: [] },
  { id: 'sailgp', handle: 'sailgp', name: 'SailGP', lists: ['sp_sail'], aliases: ['Sail GP'] },
  { id: 'goldengloberace', handle: 'goldengloberace', name: 'Golden Globe Race', lists: ['sp_sail'], aliases: [] },
  { id: 'disneychannel', handle: 'disneychannel', name: 'Disney Channel', lists: ['kids'], aliases: ['Disney'] },
  { id: 'disneyjr', handle: 'disneyjr', name: 'Disney Jr.', lists: ['kids', 'k_small'], aliases: ['Disney Junior'] },
  { id: 'nickjr', handle: 'nickjr', name: 'Nick Jr.', lists: ['kids', 'k_small'], aliases: ['Nick Junior', 'Paw Patrol'] },
  { id: 'boomerang', handle: 'boomeranguk', name: 'Boomerang', lists: ['kids', 'k_toons'], aliases: ['Tom en Jerry', 'Scooby Doo'] },
  { id: 'blueynl', handle: 'bluey-officieelnederland', name: 'Bluey (NL)', lists: ['kids', 'k_small'], aliases: ['Bluey'] },
  { id: 'nijntje', handle: 'nijntje', name: 'Nijntje (NL)', lists: ['kids', 'k_small'], aliases: ['Nijntje', 'Miffy'] },
  { id: 'mashanl', handle: 'mashabeardutch', name: 'Masha en de Beer (NL)', lists: ['kids', 'k_small'], aliases: ['Masha en de Beer'] },
  { id: 'teletubbiesnl', handle: 'teletubbiesnederlands', name: 'Teletubbies (NL)', lists: ['kids', 'k_small'], aliases: ['Teletubbies'] },
  { id: 'pocoyonl', handle: 'pocoyonederland', name: 'Pocoyo (NL)', lists: ['kids', 'k_small'], aliases: ['Pocoyo'] },
  { id: 'tlc', handle: 'tlc', name: 'TLC (US)', lists: ['reality'], aliases: [] },
  { id: 'hgtv', handle: 'hgtv', name: 'HGTV', lists: ['home'], aliases: [] },
  { id: 'foodnetwork', handle: 'foodnetwork', name: 'Food Network', lists: ['food'], aliases: [] },
  { id: 'topgearclassic', handle: 'topgearclassic', name: 'Top Gear Classic', lists: ['bbc', 'cars'], aliases: [] },
];

// Nederlandse zenders zonder open stream: de nieuwste lange video's van hun eigen kanaal (of van de
// omroepen die op die zender uitzenden). `id` is de naam in js/top30.js, `from` staat in de app.
export const EPISODES = [
  { id: 'NPO 1', from: 'KRO-NCRV, AVROTROS en MAX', handles: ['kro-ncrv', 'avrotros', 'omroepmax'] },
  { id: 'NPO 2', from: 'Nieuwsuur, NTR en VPRO', handles: ['nieuwsuur', 'ntr', 'vpro'] },
  { id: 'NPO 3', from: 'NPO Zapp', handles: ['npozapp'] },
  { id: 'NPO Politiek en Nieuws', from: 'Nieuwsuur en NOS', handles: ['nos', 'nieuwsuur'], min: 90 },
  { id: 'RTL 4', from: 'RTL en RTL Boulevard', handles: ['rtl', 'rtlboulevard'] },
  { id: 'RTL 5', from: 'Videoland', handles: ['videoland'] },
  { id: 'RTL 7', from: 'RTL', handles: ['rtl'], start: 5 },
  { id: 'RTL 8', from: 'RTL', handles: ['rtl'], start: 10 },
  { id: 'RTL Z', from: 'RTL Nieuws', handles: ['rtlnieuws'], min: 60 },
  { id: 'SBS6', from: 'SBS6', handles: ['sbs6'] },
  { id: 'Net5', from: 'NET5', handles: ['net5'] },
  { id: 'Comedy Central', from: 'Comedy Central NL', handles: ['comedycentralnl'], min: 120 },
  { id: 'TLC', from: 'TLC Nederland', handles: ['tlcnederland'] },
  { id: 'Discovery Channel', from: 'Discovery Nederland', handles: ['discoverynederland'] },
  { id: 'National Geographic', from: 'National Geographic Nederland', handles: ['natgeonl'] },
  { id: '24Kitchen', from: '24Kitchen', handles: ['24kitchen'], min: 120 },
  { id: 'Nickelodeon', from: 'Nickelodeon Nederlands', handles: ['nickelodeonnederlands'] },
  { id: 'MTV', from: 'MTV Nederland', handles: ['mtvnederland'] },
  { id: 'ESPN 1', from: 'ESPN NL', handles: ['espnnl'] },
  { id: 'Eurosport 1', from: 'Eurosport Nederland', handles: ['eurosport_nl'] },
];

// Makers met een eigen kanaal: niet live, wel altijd iets te zien. Hun nieuwste video's spelen achter elkaar.
export const MAKERS = [
  { id: 'notillgrowers', handles: ['notillgrowers'], name: 'No-Till Growers', lists: ['green'], aliases: ['No Till Growers'] },
  { id: 'huwrichards', handles: ['huwrichards'], name: 'Huw Richards', lists: ['green'], aliases: ['Hugh Richards'] },
  { id: 'selfsufficientme', handles: ['selfsufficientme'], name: 'Self Sufficient Me', lists: ['green'], aliases: ['Selfsufficientme'] },
  { id: 'mossybottom', handles: ['mossybottom'], name: 'Mossy Bottom', lists: ['green'], aliases: [] },
  { id: 'paulsellers', handles: ['paul.sellers'], name: 'Paul Sellers', lists: ['green'], aliases: ['Woodworking'] },
  { id: 'erikgrankvist', handles: ['erikgrankvist'], name: 'Erik Grankvist', lists: ['green', 'chill'], aliases: ['Erik Grandqvist'] },
  { id: 'primitivetechnology', handles: ['primitivetechnology9550'], name: 'Primitive Technology', lists: ['green', 'chill'], aliases: [] },
  { id: 'weltgeist', handles: ['weltgeistyt'], name: 'Weltgeist', lists: ['mind'], aliases: [] },
  { id: 'academyofideas', handles: ['academyofideas'], name: 'Academy of Ideas', lists: ['mind'], aliases: [] },
  { id: 'einzelganger', handles: ['einzelgänger'], name: 'Einzelgänger', lists: ['mind'], aliases: ['Einzelganger'] },
].map((m) => ({ ...m, lang: 'en', old: true, min: 240 }));

const FILE = new URL('../js/ytlive.js', import.meta.url);
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  'Accept-Language': 'en', Cookie: 'SOCS=CAI; CONSENT=YES+1',
};
const get = (url, lang = 'en') => fetch(url, { headers: { ...HEADERS, 'Accept-Language': lang }, signal: AbortSignal.timeout(20e3) });

/** Alle video's in de paginagegevens die nu live zijn: [id, titel]. */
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

// "🔴 LIVE: Predator Battles | Savage Kingdom | #live" wordt "Predator Battles".
const clean = (t) => t.normalize('NFKC').replace(/#\S+|@\S+/g, '').replace(/\p{Extended_Pictographic}|\uFE0F|\u200D/gu, '')
  .split(/\s*[|\u2014]\s*/).map((p) => p.replace(/^\W*(live(stream)?( now)?|watch now)\b[\s:!–—-]*(24\/7\b[\s:!]*)?/i, '').trim()).filter(Boolean)[0]?.replace(/^from the /i, '').replace(/\s+([!?])/g, '$1').replace(/\s+/g, ' ').slice(0, 70) || '';

async function page(handle, tab, lang) {
  const res = await get(`https://www.youtube.com/@${encodeURIComponent(handle)}/${tab}`, lang);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = (await res.text()).match(/var ytInitialData = (\{.*?\});<\/script>/s);
  const data = m && JSON.parse(m[1]);
  const channelId = data?.metadata?.channelMetadataRenderer?.externalId;
  if (!channelId) throw new Error('geen kanaalgegevens');
  return data;
}

// oEmbed geeft 401 als inbedden uitstaat, en noemt het kanaal waar de video van is.
async function embeddable(v, handle) {
  const o = await get(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${v}`);
  if (!o.ok) return false;
  const { author_url: by = '' } = await o.json();
  return decodeURIComponent(by).toLowerCase().endsWith(`/@${handle}`);
}

/** Gewone video's op een kanaalpagina: { v, title, sec, age }. */
function videosIn(node, out = []) {
  if (!node || typeof node !== 'object') return out;
  const l = node.lockupViewModel;
  const r = node.videoRenderer || node.gridVideoRenderer;
  const secs = (t) => (t || '').split(':').reduce((s, x) => s * 60 + Number(x), 0);
  if (l) {
    const m = l.metadata?.lockupMetadataViewModel;
    out.push({ v: l.contentId, title: m?.title?.content || '', sec: secs(JSON.stringify(l.contentImage || '').match(/"text":"(\d+:[\d:]+)"/)?.[1]), age: JSON.stringify(m?.metadata || '').match(/"content":"([^"]* (?:ago|geleden))"/)?.[1] || '' });
  } else if (r) out.push({ v: r.videoId, title: r.title?.runs?.[0]?.text || '', sec: secs(r.lengthText?.simpleText), age: r.publishedTimeText?.simpleText || '' });
  else for (const k of Object.keys(node)) videosIn(node[k], out);
  return out;
}

async function episodes(ch) {
  const perHandle = await Promise.all(ch.handles.map(async (h) => {
    const all = videosIn(await page(h, 'videos', ch.lang || 'nl'))
      .filter((x) => x.sec >= (ch.min || 480) && (ch.old || !/\b([3-9]|\d\d) (years|jaar) /.test(x.age)) && !/trailer|teaser/i.test(x.title));
    const good = [];
    for (const x of all.slice(0, 14)) if (await embeddable(x.v, h)) good.push({ v: x.v, t: clean(x.title) });
    return good;
  }));
  // Om en om van elk kanaal, nieuwste eerst.
  const videos = [];
  for (let i = 0; i < 14; i++) for (const l of perHandle) if (l[i] && videos.length < 18) videos.push(l[i]);
  // Dezelfde bron voor meer zenders: elk begint op een andere plek.
  const from = (ch.start || 0) % (videos.length || 1);
  return { ...ch, videos: [...videos.slice(from), ...videos.slice(0, from)] };
}

async function check(ch) {
  const data = await page(ch.handle, 'streams');
  const found = [...new Map(livesIn(data)).entries()].slice(0, 4);
  const videos = [];
  for (const [v, title] of found) if (await embeddable(v, ch.handle)) videos.push({ v, t: clean(title) });
  return { ...ch, videos };
}

const old = await import(FILE).catch(() => null);
async function run(list, fn, before, word) {
  const prev = new Map((before || []).map((c) => [c.id, c]));
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < list.length) {
      const i = next++;
      const ch = list[i];
      for (let attempt = 0; !out[i]; attempt++) {
        try {
          out[i] = await fn(ch);
          console.log(`${ch.name || ch.id}: ${out[i].videos.length} ${word}${out[i].videos[0] ? ` (${out[i].videos[0].t})` : ''}`);
        } catch (e) {
          if (attempt < 1) { await new Promise((r) => setTimeout(r, 2000)); continue; }
          console.log(`${ch.name || ch.id}: niet gecontroleerd (${e.message}), vorige stand blijft`);
          out[i] = { ...ch, videos: prev.get(ch.id)?.videos || [] };
        }
      }
    }
  }));
  return out;
}
const live = await run(CHANNELS, check, old?.default, 'live');
const eps = await run(EPISODES, episodes, old?.episodes, "video's");
const makers = await run(MAKERS, episodes, old?.makers, "video's");
const slim = (l) => `[\n${l.map(({ handle, handles, min, start, lang, old: _, ...c }) => JSON.stringify(c)).join(',\n')}\n]`;
await writeFile(FILE, `// Gegenereerd door tools/check-youtube.mjs: officiële livestreams en afleveringen op YouTube.\nexport default ${slim(live)};\nexport const episodes = ${slim(eps)};\nexport const makers = ${slim(makers)};\n`);
console.log(`YouTube: ${live.filter((c) => c.videos.length).length}/${live.length} kanalen live, ${eps.filter((c) => c.videos.length).length}/${eps.length} zenders met afleveringen, ${makers.filter((c) => c.videos.length).length}/${makers.length} makers`);
