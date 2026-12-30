// Reserve-adres van Tony TV (https://tony-tv.pages.dev), voor als GitHub Pages niet werkt.
// Alle bestanden van de app zitten ingepakt (gzip) in app.bin; tools/reserve.mjs maakt en plaatst dat.
// Alleen de tv-gids komt vers uit de openbare repository, met de ingepakte gids als terugval.
import pack from './app.bin';
import index from './app-index.js'; // { pad: [begin, lengte, type, etag] }

const RAW = 'https://raw.githubusercontent.com/teunsluijs2-stack/zapp-tv/main/';

export default {
  async fetch(req) {
    const url = new URL(req.url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Niet toegestaan', { status: 405, headers: { allow: 'GET, HEAD' } });
    const path = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
    const file = Object.hasOwn(index, path) ? index[path] : null;
    if (!file) return new Response('Niet gevonden', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const [from, size, type, tag] = file;
    const headers = { 'content-type': type, 'cache-control': 'public, max-age=0, must-revalidate', 'x-content-type-options': 'nosniff' };

    if (/^epg\/[\w-]+\.json$/.test(path)) {
      try {
        const r = await fetch(RAW + path, { signal: AbortSignal.timeout(2500), cf: { cacheEverything: true, cacheTtlByStatus: { '200-299': 1800, '300-599': 0 } } });
        if (r.ok) return new Response(req.method === 'HEAD' ? null : r.body, { headers });
      } catch { /* dan de ingepakte gids */ }
    }

    headers.etag = `W/"${tag}"`;
    headers.vary = 'accept-encoding';
    if ((req.headers.get('if-none-match') || '').includes(tag)) return new Response(null, { status: 304, headers });
    if (req.method === 'HEAD') return new Response(null, { headers });
    const gz = new Uint8Array(pack, from, size);
    // Cloudflare overschrijft accept-encoding; wat de browser zelf aankan staat in cf.
    if (/\bgzip\b/.test(req.cf?.clientAcceptEncoding ?? req.headers.get('accept-encoding') ?? '')) return new Response(gz, { headers: { ...headers, 'content-encoding': 'gzip' }, encodeBody: 'manual' });
    return new Response(new Response(gz).body.pipeThrough(new DecompressionStream('gzip')), { headers });
  },
};
