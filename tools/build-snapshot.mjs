// Bouwt js/snapshot.js: een ingebouwde zenderlijst die de app gebruikt als
// GitHub tijdelijk niet bereikbaar is. Gebruik: node tools/build-snapshot.mjs
import { writeFileSync } from 'node:fs';
import { buildLineups } from '../js/lineup.js';

const LOGOS = 'https://raw.githubusercontent.com/iptv-org/database/master/data/logos.csv';
const memo = new Map();
const get = (u) => { if (!memo.has(u)) memo.set(u, fetch(u, { signal: AbortSignal.timeout(120000) }).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); })); return memo.get(u); };

// De URL is de laatste kolom; eerdere kolommen kunnen komma's tussen aanhalingstekens bevatten.
const logoRows = (await get(LOGOS)).split('\n').slice(1).map((l) => l.split(','));
const logos = new Map();
for (const row of logoRows) {
  const [ch, feed] = row;
  const url = row[row.length - 1];
  if (!/^https:\/\//.test(url?.trim() || '')) continue;
  const k = feed ? `${ch}@${feed}` : ch;
  if (!logos.has(k)) logos.set(k, url.trim());
}

const snapshot = { builtAt: new Date().toISOString(), countries: {} };
const all = await buildLineups(get, undefined, undefined, console.log);
for (const [code, { lineup }] of Object.entries(all)) {
  for (const ch of lineup) {
    const base = ch.id.split('@')[0];
    // Een zender met een seizoensnaam (GREAT! christmas) krijgt niet het logo van zijn gewone naam.
    ch.logo = ch.logo || (ch.retitled ? '' : logos.get(ch.id) || logos.get(base)) || '';
  }
  snapshot.countries[code] = lineup;
  console.log(code, lineup.length, lineup.map((c) => c.name).join(', '));
}
// Compact (zonder inspringen): de lijst is groot geworden en wordt bij elke start geladen.
writeFileSync(new URL('../js/snapshot.js', import.meta.url),
  '// Gegenereerd door tools/build-snapshot.mjs\nexport default ' + JSON.stringify(snapshot).replace(/\},\{/g, '},\n{') + ';\n');
