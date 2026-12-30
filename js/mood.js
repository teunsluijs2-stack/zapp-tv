// Stemming: kies hoe je je voelt, Tony zoekt in de gids wat daar nu bij past.
// Programma's die net begonnen zijn of zo beginnen gaan voor; zenders met een storing achteraan.

import { season } from './seizoen.js';

// Seizoensstemmingen, alleen in hun periode (zie seizoen.js): alleen wat nu echt in die sfeer is.
const XMAS = (L) => ({ id: 'xmas', icon: '🎄', label: L('Kerst', 'Xmas'), strict: true, why: L('kerstzender', 'Christmas channel'),
  lists: ['xmas', 'm_family', 'm_romance', 'movies', 'kids', 'k_toons', 'k_small', 'mu_pop', 'music', 'mu_retro', 'comedy', 'series', 'oneshow', 'free', 'food', 'reality', 'games'],
  words: /christmas|xmas|hallmark|kerst|holiday|santa|noel|navidad|weihnacht|natale|reindeer|snowman|jingle|\belf\b|grinch|scrooge|nutcracker|mistletoe|sleigh|yule/i });
const SPOOKY = (L) => ({ id: 'spooky', icon: '🎃', label: L('Griezel', 'Spooky'), strict: true, why: L('griezelzender', 'horror channel'),
  lists: ['m_action', 'movies', 'crime', 'odd', 'series', 'oneshow', 'free', 'adultswim', 'kids', 'k_toons', 'comedy', 'reality', 'history'],
  words: /hallowe.?en|horror|haunt|ghost|zombie|vampire|witch|monster|scary|scream|fright|terror|spook|pumpkin|paranormal|exorcis|demon|werewolf|chiller|shudder|slasher|dracula|frankenstein|addams|goosebumps|scooby|creepy|nightmare|undead|possess/i });
const SEASONAL = { kerst: XMAS, halloween: SPOOKY };

export const MOODS = (L) => {
  const list = [
  { id: 'laugh', icon: '😂', label: L('Lachen', 'Laugh'), lists: ['comedy', 'adultswim', 'games', 'reality'], words: /comed|funny|laugh|sitcom|stand.?up|prank|fail|gags|bloopers|parody/i },
  { id: 'relax', icon: '🛋️', label: L('Rustig', 'Relax'), lists: ['chill', 'cams', 'blue', 'nature', 'travel', 'food', 'home', 'green', 'mu_calm'], words: /nature|travel|cook|bak|garden|relax|ocean|wild|island|journey|kitchen|home/i },
  { id: 'learn', icon: '🧠', label: L('Leren', 'Learn'), lists: ['history', 'space', 'make', 'blue', 'nature', 'cars'], words: /histor|scien|documentar|how |secret|ancient|planet|space|war|universe|engineer|discover|invent/i },
  { id: 'thrill', icon: '🔥', label: L('Thrill', 'Thrills'), lists: ['crime', 'm_action', 'odd', 'sp_fight'], words: /murder|crime|killer|detective|horror|thrill|myster|ghost|haunt|fight|case|investigat/i },
  { id: 'love', icon: '💕', label: L('Liefde', 'Love'), lists: ['m_romance', 'series'], words: /love|romance|romantic|wedding|heart|kiss|christmas|bride/i },
  { id: 'music', icon: '🎵', label: L('Muziek', 'Music'), lists: ['mu_live', 'mu_pop', 'mu_dance', 'mu_retro', 'mu_urban', 'mu_rock'], words: /live|concert|festival|hits|session/i },
  { id: 'kids', icon: '🧸', label: 'Kids', lists: ['k_nl', 'k_small', 'k_toons', 'k_learn', 'k_anime', 'kids'], words: null },
  { id: 'sport', icon: '⚽', label: 'Sport', lists: ['sp_foot', 'sp_winter', 'sp_hockey', 'sport', 'sp_ball', 'sp_athl', 'sp_sail', 'sp_odd', 'sp_action'], words: /\blive\b|vs\.?|match|final|highlights|game/i },
  ];
  const s = season();
  if (SEASONAL[s]) list.unshift(SEASONAL[s](L));
  // Rond Valentijn staat Liefde vooraan.
  if (s === 'valentijn') list.unshift(...list.splice(list.findIndex((m) => m.id === 'love'), 1));
  return list;
};

/**
 * Zenders voor een stemming, gesorteerd op hoe goed ze nu passen.
 * Geeft [{ c, score, why }] terug; `why` is een korte reden (of '').
 */
export function moodList(mood, { lineups, epg, nowNext, hhmm, isDown, needsVpn, L, at = Date.now() / 1000, max = 40 }) {
  const seen = new Set();
  const out = [];
  for (const code of mood.lists) {
    for (const c of lineups[code] || []) {
      if (!(c.yt?.live.length || c.yt?.maker || (c.urls?.length && !c.external)) || c.radio || seen.has(c.key)) continue;
      seen.add(c.key);
      const nn = nowNext(epg[c.country], c.key, at);
      let score = 0;
      let why = '';
      const fits = (p) => !!(mood.words && p && mood.words.test(`${p.title} ${p.desc || ''}`));
      if (nn?.now) {
        const started = at - nn.now.start;
        if (started < 10 * 60) { score += 3; why = L(`begon ${Math.max(1, Math.round(started / 60))} min geleden`, `started ${Math.max(1, Math.round(started / 60))} min ago`); }
        else if (nn.progress < 0.3) score += 1;
        if (fits(nn.now)) score += 2;
        score += 0.5; // er staat iets in de gids
      }
      if (nn?.next && nn.next.start - at < 5 * 60 && nn.next.start > at) {
        score += 2 + (fits(nn.next) ? 1 : 0);
        if (!why) why = L(`${nn.next.title} begint om ${hhmm(nn.next.start)}`, `${nn.next.title} starts at ${hhmm(nn.next.start)}`);
      }
      // Seizoensstemming: telt alleen wat nu of zo in die sfeer is (of een zender in die sfeer is).
      if (mood.strict) {
        const name = mood.words.test(c.name);
        const now = !!nn?.now && fits(nn.now);
        const soon = !!nn?.next && nn.next.start > at && nn.next.start - at < 30 * 60 && fits(nn.next);
        score = (now ? 6 : 0) + (soon ? 3 : 0) + (name ? 4 : 0);
        why = now ? L(`nu: ${nn.now.title}`, `now: ${nn.now.title}`)
          : soon ? L(`om ${hhmm(nn.next.start)}: ${nn.next.title}`, `at ${hhmm(nn.next.start)}: ${nn.next.title}`)
            : name ? mood.why : '';
      }
      // Een lijst eerder in de stemming past net iets beter.
      score -= mood.lists.indexOf(code) * 0.05;
      if (isDown(c)) score -= 20;
      if (needsVpn(c)) score -= 10;
      out.push({ c, score, why });
    }
  }
  out.sort((a, b) => b.score - a.score);
  // Strenge stemming: alleen de treffers, als dat er genoeg zijn.
  if (mood.strict) { const hits = out.filter((x) => x.score >= 3); if (hits.length >= 4) return hits.slice(0, max); }
  return out.slice(0, max);
}

/** Een willekeurige keuze uit de vijf die het best passen (en die het nu doen). */
export function moodPick(list, exclude = null) {
  const ok = list.filter((x) => x.score > -5 && x.c !== exclude);
  const top = (ok.length ? ok : list).slice(0, 5);
  return top[Math.floor(Math.random() * top.length)] || null;
}
