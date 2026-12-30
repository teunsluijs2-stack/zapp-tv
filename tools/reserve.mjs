// Zet de app op het reserve-adres (Cloudflare Pages, project tony-tv).
//   node tools/reserve.mjs map      alleen inpakken in die map, om lokaal te testen
//   node tools/reserve.mjs map op   inpakken en publiceren (CLOUDFLARE_API_TOKEN, of een proxy die hem toevoegt)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const [out, go] = process.argv.slice(2);
if (!out) { console.error('Geef een map op.'); process.exit(1); }
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.LICENSE': 'text/plain; charset=utf-8' };
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter((f) => f && !/^(tools|worker)\/|^\.|^README|^package/.test(f));

const index = {}; const parts = []; let at = 0;
for (const f of files) {
  const type = TYPES[extname(f)];
  if (!type) throw new Error(`Onbekend bestandstype: ${f}`);
  const raw = readFileSync(f); const gz = gzipSync(raw, { level: 9 });
  index[f] = [at, gz.length, type, createHash('sha256').update(raw).digest('hex').slice(0, 16)];
  parts.push(gz); at += gz.length;
}
mkdirSync(out, { recursive: true });
const mods = [
  ['_worker.js', 'application/javascript+module', readFileSync('worker/reserve.js')],
  ['app-index.js', 'application/javascript+module', Buffer.from(`export default ${JSON.stringify(index)};\n`)],
  ['app.bin', 'application/octet-stream', Buffer.concat(parts)],
];
for (const [name, , body] of mods) writeFileSync(join(out, name), body);
const total = gzipSync(Buffer.concat(mods.map((m) => m[2]))).length;
console.log(`${files.length} bestanden, ${(total / 1048576).toFixed(2)} MB ingepakt (gratis limiet 3 MB)`);
if (total > 3 * 1048576) process.exit(1);
if (go !== 'op') process.exit(0);

const API = 'https://api.cloudflare.com/client/v4';
const auth = process.env.CLOUDFLARE_API_TOKEN ? { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` } : {};
const call = async (path, init = {}) => {
  const d = await (await fetch(API + path, { ...init, headers: auth })).json();
  if (!d.success) throw new Error(JSON.stringify(d.errors));
  return d.result;
};
const bundle = new FormData();
bundle.set('metadata', JSON.stringify({ main_module: '_worker.js', compatibility_date: '2026-12-01' }));
for (const [name, type, body] of mods) bundle.set(name, new File([body], name, { type }));
const packed = new Response(bundle);
const form = new FormData();
form.set('manifest', '{}');
form.set('branch', 'main');
form.set('_worker.bundle', new File([await packed.arrayBuffer()], '_worker.bundle', { type: packed.headers.get('content-type') }));
const [account] = await call('/accounts');
const base = `/accounts/${account.id}/pages/projects/tony-tv/deployments`;
const { id } = await call(base, { method: 'POST', body: form });
let s;
for (let i = 0; i < 25; i++) {
  s = (await call(`${base}/${id}`)).latest_stage;
  if (s.status === 'failure' || (s.name === 'deploy' && s.status === 'success')) break;
  await new Promise((r) => setTimeout(r, 2000));
}
console.log(`publicatie ${id}: ${s.name} ${s.status}`);
process.exit(s.status === 'success' ? 0 : 1);
