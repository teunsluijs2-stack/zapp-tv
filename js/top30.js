// De 30 belangrijkste Nederlandse zenders (volgorde van de gebruiker).
//
// Op AT5 na zijn dit betaalzenders of zenders met kopieerbeveiliging (DRM).
// Er bestaan geen openbare, legale streamlinks voor. De app speelt een zender
// daarom op een van deze manieren af:
//  1. Staat de zender in je eigen M3U-playlist (van een legaal IPTV-abonnement),
//     dan speelt hij direct in Tony TV.
//  2. Heeft de omroep zelf een gratis open stream (AT5), dan speelt die direct.
//  3. NPO-zenders openen hun live-pagina in NPO Start (gratis). Talpa-zenders:
//     gratis terugkijken in KIJK, of live in NLZiet met een proefperiode.
//  4. Zet de zender zelf een livestream of hele afleveringen op YouTube (js/ytlive.js),
//     dan spelen die direct in Tony TV, met erbij dat het niet de tv-uitzending is.
//  5. Anders toont de app wel de programmering, maar kan hij de zender niet afspelen.

import { L } from './i18n.js';
import { ytLink } from './yt.js';

// Gratis, legale manieren om te kijken.
// button en sub zijn getters, zodat ze de gekozen taal volgen.
export const APPS = {
  npo: {
    label: 'NPO Start', url: 'https://npo.nl/start',
    get button() { return L('Live in NPO Start', 'Live on NPO Start'); },
    get sub() { return L('Gratis live via NPO Start', 'Free live via NPO Start'); },
  },
  // KIJK heeft geen livestream per zender, wel gratis terugkijken.
  kijk: {
    label: 'KIJK', url: 'https://www.kijk.nl/',
    get button() { return L('Terugkijken in KIJK', 'Catch up on KIJK'); },
    get sub() { return L('Terugkijken via KIJK', 'Catch-up via KIJK'); },
  },
  // NLZiet heeft de Talpa-zenders live; gratis proefperiode, daarna betaald als je niet opzegt.
  nlziet: {
    label: 'NLZiet', url: 'https://www.nlziet.nl/nl/',
    get button() { return L('Live in NLZiet (proef)', 'Live on NLZiet (trial)'); },
    get sub() { return L('NLZiet (proef)', 'NLZiet (trial)'); },
  },
};
// Een kopie met een andere URL die de getters behoudt.
const withUrl = (app, url) => Object.create(app, { url: { value: url, enumerable: true } });

// RTL-zenders en themazenders hebben geen gratis legale livestream.
const ROUTES = { npo: ['npo'], talpa: ['kijk', 'nlziet'], rtl: [], pakket: [] };

// tips: gratis zenders in Tony TV die erop lijken (de eerste die het doen, worden getoond).
const DISCO = ['Mythbusters', 'Curiosity Now', 'Wonder', 'InWonder', 'Cosmic Frontiers'];

// aliases: namen waaronder de zender in een M3U-playlist kan staan.
export const NL_TOP30 = [
  { name: 'NPO 1', app: 'npo', live: 'npo1', aliases: ['NPO1', 'Nederland 1'] },
  { name: 'RTL 4', app: 'rtl', aliases: ['RTL4'] },
  { name: 'SBS6', app: 'talpa', slug: 'sbs6', aliases: ['SBS 6'] },
  { name: 'NPO 2', app: 'npo', live: 'npo2', aliases: ['NPO2', 'Nederland 2'] },
  { name: 'NPO 3', app: 'npo', live: 'npo3', aliases: ['NPO3', 'Nederland 3', 'NPO Zapp'] },
  { name: 'RTL 5', app: 'rtl', aliases: ['RTL5'] },
  { name: 'RTL 7', app: 'rtl', aliases: ['RTL7'] },
  { name: 'Veronica', app: 'talpa', slug: 'veronica', aliases: ['Veronica TV', 'Veronica/Disney XD', 'Veronica / Disney Jr.'] },
  { name: 'Net5', app: 'talpa', slug: 'net5', aliases: ['Net 5', 'NET5'] },
  { name: 'RTL 8', app: 'rtl', aliases: ['RTL8'] },
  { name: 'SBS9', app: 'talpa', slug: 'sbs9', aliases: ['SBS 9'] },
  { name: 'RTL Z', app: 'rtl', aliases: ['RTLZ'] },
  { name: 'Viaplay TV', app: 'talpa', aliases: ['ViaplayTV'] },
  { name: 'STAR Channel', app: 'pakket', aliases: ['Star Channel NL', 'Fox'] },
  { name: 'Comedy Central', app: 'pakket', aliases: ['Comedy Central NL'] },
  { name: 'Paramount Network', app: 'pakket', aliases: ['Paramount Network NL', 'Spike'] },
  { name: 'TLC', app: 'pakket', aliases: ['TLC NL'] },
  { name: 'Discovery Channel', app: 'pakket', aliases: ['Discovery', 'Discovery NL'], yt: 'discovery', tips: DISCO },
  { name: 'National Geographic', app: 'pakket', aliases: ['National Geographic Channel', 'Nat Geo', 'NatGeo'], yt: 'natgeo', tips: ['National Geographic Abu Dhabi', 'Love Nature', 'BBC Earth', 'INWILD', 'WaterBear', 'Real Wild'] },
  { name: '24Kitchen', app: 'pakket', aliases: ['24 Kitchen'] },
  { name: 'Nickelodeon', app: 'pakket', aliases: ['Nickelodeon NL', 'Nick'] },
  { name: 'Disney Channel', app: 'pakket', aliases: ['Disney Channel NL', 'Disney'], yt: 'disneychannel' },
  { name: 'MTV', app: 'pakket', aliases: ['MTV NL', 'MTV Nederland'] },
  { name: 'NPO 1 Extra', app: 'npo', live: 'npo1-extra', aliases: ['NPO1 Extra'] },
  { name: 'NPO 2 Extra', app: 'npo', live: 'npo2-extra', aliases: ['NPO2 Extra'] },
  { name: 'NPO Politiek en Nieuws', app: 'npo', live: 'npo-politiek', aliases: ['NPO Politiek', 'NPO Nieuws'] },
  { name: 'ESPN 1', app: 'pakket', aliases: ['ESPN', 'ESPN NL'] },
  { name: 'Ziggo Sport', app: 'pakket', aliases: ['Ziggo Sport 1', 'Ziggo Sport Select'] },
  { name: 'Eurosport 1', app: 'pakket', aliases: ['Eurosport', 'Eurosport 1 NL'] },
  { name: 'AT5', app: 'pakket', aliases: [], freeId: 'AT5' },
  // yt: het officiële YouTube-kanaal met een livestream (js/ytlive.js); die speelt als de zender
  // niet in je eigen playlist staat. Zonder livestream (ownOnly) alleen zichtbaar uit je eigen playlist.
  { name: 'BBC One', app: 'pakket', aliases: ['BBC 1', 'BBC1', 'BBC One London'], ownOnly: true },
  { name: 'BBC Two', app: 'pakket', aliases: ['BBC 2', 'BBC2'], ownOnly: true },
  { name: 'Cartoon Network', app: 'pakket', aliases: ['Cartoon Network NL', 'CN'], yt: 'cartoonnetwork', ownOnly: true },
  { name: 'Discovery Science', app: 'pakket', aliases: ['Discovery Science NL', 'Science Channel'], yt: 'sciencechannel', ownOnly: true },
  // ZDF: de eigen livestream van de omroep, alleen in Duitsland te zien.
  { name: 'ZDF', app: 'pakket', aliases: ['ZDF DE'], freeId: 'ZDF', freeList: 'de' },
];

const norm = (s) => s.toLowerCase()
  .replace(/\[[^\]]*\]|\([^)]*\)/g, '')
  .replace(/\b(hd|fhd|uhd|4k|sd|nl|nederland|netherlands)\b/g, '')
  .replace(/[^a-z0-9]/g, '');

export const topKey = (name) => 'top:' + norm(name);

/**
 * Bouwt de Top 30-lijst. `own` is je eigen playlist, `regional` de gratis
 * NL-lijst (voor AT5), `german` de Duitse lijst (voor ZDF), `live` en `episodes` de
 * livestreams en afleveringen op YouTube.
 */
export function buildTop30(own = [], regional = [], german = [], live = [], episodes = []) {
  const ownByName = new Map();
  for (const c of own) {
    const k = norm(c.name);
    if (k && !ownByName.has(k)) ownByName.set(k, c);
  }
  return NL_TOP30.map((t, i) => {
    const base = {
      key: topKey(t.name), id: '', name: t.name, quality: '', part247: true,
      logo: '', number: i + 1, country: 'top', aliases: t.aliases, ...(t.tips ? { tips: t.tips } : {}),
    };
    for (const n of [t.name, ...t.aliases]) {
      const hit = ownByName.get(norm(n));
      if (hit) return { ...base, logo: hit.logo, urls: hit.urls, via: 'own' };
    }
    if (t.freeId) {
      const free = (t.freeList === 'de' ? german : regional).find((c) => c.id.split('.')[0] === t.freeId);
      if (free) return { ...base, logo: free.logo, urls: free.urls, via: 'free', ...(free.geo ? { geo: free.geo } : {}) };
    }
    // NPO: direct naar de live-pagina van deze zender (npo.nl/start/live/<zender>),
    // zodat je alleen nog op afspelen hoeft te tikken.
    const apps = ROUTES[t.app].map((r) => {
      if (r === 'npo' && t.live) return withUrl(APPS.npo, `https://npo.nl/start/live/${t.live}`);
      if (r === 'kijk' && t.slug) return withUrl(APPS.kijk, `https://www.kijk.nl/${t.slug}`);
      if (r === 'nlziet' && t.slug) return withUrl(APPS.nlziet, `https://www.nlziet.nl/nl/zender/${t.slug}/`);
      return APPS[r];
    });
    const y = t.yt && live.find((x) => x.id === t.yt && x.videos.length);
    const eps = episodes.find((x) => x.id === t.name && x.videos.length);
    // Discovery Science heet op YouTube Science Channel.
    if (y || eps) return { ...base, name: t.yt === 'sciencechannel' ? y.name : t.name, aliases: [...t.aliases, t.name], ...ytLink(y, L, eps, apps) };
    if (t.ownOnly) return null;
    return { ...base, urls: [], external: apps };
  }).filter(Boolean).map((c, i) => ({ ...c, number: i + 1 }));
}
