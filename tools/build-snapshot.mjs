// Bouwt js/snapshot.js: een ingebouwde zenderlijst die de app gebruikt als
// GitHub tijdelijk niet bereikbaar is. Gebruik: node tools/build-snapshot.mjs
import { writeFileSync } from 'node:fs';
import { COUNTRIES, fetchEntries, selectLineup } from '../js/lineup.js';

const LOGOS = 'https://raw.githubusercontent.com/iptv-org/database/master/data/logos.csv';
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(120000) }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.text(); };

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
for (const country of COUNTRIES) {
  const { code } = country;
  const lineup = selectLineup(code, await fetchEntries(country, get));
  for (const ch of lineup) {
    const base = ch.id.split('@')[0];
    ch.logo = ch.logo || logos.get(ch.id) || logos.get(base) || '';
  }
  snapshot.countries[code] = lineup;
  console.log(code, lineup.length, lineup.map((c) => c.name).join(', '));
}
writeFileSync(new URL('../js/snapshot.js', import.meta.url),
  '// Gegenereerd door tools/build-snapshot.mjs\nexport default ' + JSON.stringify(snapshot, null, 1) + ';\n');
