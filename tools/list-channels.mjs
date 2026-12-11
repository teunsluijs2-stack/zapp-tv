// Schrijft alle zenders (alle lijsten plus Top 30) als JSON naar stdout, voor tools/build-logos.py.
import snapshot from '../js/snapshot.js';
import { NL_TOP30, topKey } from '../js/top30.js';

const out = [];
for (const [list, chans] of Object.entries(snapshot.countries)) {
  for (const c of chans) out.push({ list, key: c.key, id: c.id, name: c.name, aliases: [] });
}
for (const t of NL_TOP30) out.push({ list: 'top', key: topKey(t.name), id: '', name: t.name, aliases: t.aliases });
process.stdout.write(JSON.stringify(out));
