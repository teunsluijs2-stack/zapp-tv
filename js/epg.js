// Tv-gids. Leest epg/<lijst>.json, gemaakt door tools/build-epg.mjs.
// Formaat: { builtAt, channels: { <zender-key>: [[start, stop, titel, omschrijving], ...] } }
// met start/stop in seconden (Unix-tijd).

import { L, locale } from './i18n.js';

const cache = new Map();

export async function loadEpg(list, { force = false } = {}) {
  if (cache.has(list) && !force) return cache.get(list);
  const p = fetch(`epg/${list}.json`, { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : { channels: {} }))
    .catch(() => ({ channels: {} }));
  cache.set(list, p);
  return p;
}

export function clearEpg() { cache.clear(); }

const nowSec = () => Date.now() / 1000;

// Zenders die nu via YouTube spelen: de gids van de tv-zender klopt daar niet bij.
export const noGuide = new Set();

export function programmes(epg, key) {
  if (noGuide.has(key)) return [];
  return (epg?.channels?.[key] || []).map(([start, stop, title, desc]) => ({ start, stop, title, desc: desc || '' }));
}

// `at`: het moment (Unix-seconden) waarvoor je het programma wilt weten.
// Standaard nu; bij uitgesteld kijken het moment dat je op dat moment ziet.
export function nowNext(epg, key, at = nowSec()) {
  const list = programmes(epg, key);
  const t = at;
  const i = list.findIndex((p) => p.start <= t && p.stop > t);
  if (i < 0) {
    const next = list.find((p) => p.start > t);
    return next ? { now: null, next, progress: 0 } : null;
  }
  const now = list[i];
  return { now, next: list[i + 1] || null, progress: (t - now.start) / (now.stop - now.start), remaining: now.stop - t };
}

export const hhmm = (sec) => new Date(sec * 1000).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

export function dayLabel(sec) {
  const d = new Date(sec * 1000);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const diff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today) / 86400000);
  if (diff === 0) return L('Vandaag', 'Today');
  if (diff === 1) return L('Morgen', 'Tomorrow');
  if (diff === -1) return L('Gisteren', 'Yesterday');
  return d.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
}
