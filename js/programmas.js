// Zoeken op programma: wat er nu of de komende 24 uur in de gids staat.
import { noGuide } from './epg.js';

// Wie op voetbal zoekt, bedoelt geen American football.
const NOT = { voetbal: /college football|fantasy|\bnfl\b|american football/ };
const flat = (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Een onderwerp heet per zender anders. Alleen onderwerpen waar je vaak op zoekt.
const TOPICS = [
  ['voetbal', 'football', 'soccer', 'fussball', 'eredivisie', 'champions league', 'bundesliga'],
  ['koken', 'cooking', 'kochen', 'keuken', 'kitchen', 'bakken', 'baking', 'chef', 'masterchef'],
  ['nieuws', 'news', 'journaal', 'nachrichten', 'tagesschau'],
  ['natuur', 'nature', 'wildlife', 'natur'],
  ['misdaad', 'crime', 'detective', 'murder', 'krimi'],
  ['geschiedenis', 'history', 'geschichte'],
  ['reizen', 'travel', 'reis', 'reise'],
  ['weer', 'weather', 'wetter', 'weerbericht'],
  ['muziek', 'music', 'musik', 'concert'],
  ['tennis'], ['darts'], ['schaatsen', 'skating', 'eisschnelllauf'], ['wielrennen', 'cycling', 'radsport'],
];

/** { now: [...], later: [...] } met { c, start, stop, title }. Zenders die hier spelen gaan voor. */
export function searchProgrammes(q, lineups, epg, { allowed, how, at = Date.now() / 1000 }) {
  const want = flat(q.trim());
  const out = { now: [], later: [] };
  if (want.length < 3 || /^\d+$/.test(want)) return out;
  const topic = TOPICS.find((t) => t.includes(want)) || [want];
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`(^|[^a-z0-9])(${topic.map(esc).join('|')})`);
  const until = at + 24 * 3600;
  const best = new Map();
  for (const [code, list] of Object.entries(lineups)) {
    const guide = epg[code]?.channels;
    if (!guide) continue;
    for (const c of list) {
      const progs = guide[c.key];
      if (!progs || c.radio || noGuide.has(c.key) || !allowed(c)) continue;
      const h = how(c);
      for (const [start, stop, title] of progs) {
        if (stop <= at) continue;
        if (start > until) break;
        const t = flat(title);
        if (!re.test(t) || NOT[topic[0]]?.test(t)) continue;
        const live = start <= at;
        // Dezelfde zender staat in meer lijsten; en van een herhaald programma alleen het eerste.
        const k = live ? `nu:${flat(c.name)}` : `${flat(c.name)}:${t}`;
        const o = best.get(k);
        if (!o || h > o.h || (h === o.h && start < o.start)) best.set(k, { c, start, stop, title, h, live });
      }
    }
  }
  const all = [...best.values()];
  out.now = all.filter((x) => x.live).sort((a, b) => b.h - a.h || b.start - a.start).slice(0, 8);
  out.later = all.filter((x) => !x.live).sort((a, b) => Math.min(1, b.h) - Math.min(1, a.h) || a.start - b.start).slice(0, 8)
    .sort((a, b) => a.start - b.start);
  return out;
}
