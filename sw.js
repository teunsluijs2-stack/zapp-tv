// App-shell cache: de app opent ook zonder verbinding. Streams en playlists
// gaan altijd via het netwerk.
const CACHE = 'tony-v63';
const SHELL = [
  './', 'index.html', 'css/app.css', 'js/app.js', 'js/player.js', 'js/lineup.js', 'js/health.js',
  'js/snapshot.js', 'js/top30.js', 'js/yt.js', 'js/ytlive.js', 'js/epg.js', 'js/install.js', 'js/tour.js', 'js/i18n.js', 'js/taste.js', 'js/radio.js', 'js/vpn.js', 'js/logos.js', 'js/zap.js', 'js/storing.js', 'js/mood.js', 'js/gemist.js', 'js/multiview.js', 'js/samen.js', 'js/seizoen.js', 'js/retro.js', 'js/teletekst.js', 'js/afstand.js', 'js/stem.js', 'js/kids.js', 'js/verder.js', 'js/rust.js', 'js/bingo.js', 'js/smaak.js', 'js/programmas.js', 'js/venster.js', 'js/wereldreis.js', 'js/tijdmachine.js', 'js/quiz.js', 'js/reisradar.js', 'js/kaart.js', 'js/cams.js', 'js/vendor/hls.min.js', 'js/vendor/qrcode.js', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/app-180.png', 'icons/app-192.png', 'icons/app-512.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Netwerk eerst (altijd de nieuwste versie), cache als fallback.
  e.respondWith(
    // no-cache: altijd bij de server checken, zodat een update direct doorkomt
    // (GitHub Pages laat bestanden anders 10 minuten in de browsercache staan).
    fetch(new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' }))
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      // De pagina zelf altijd via './': een host als Cloudflare stuurt index.html door, en zo'n
      // doorgestuurd antwoord weigert de browser. Zo openen ook deellinks (?...) offline.
      .catch(() => (e.request.mode === 'navigate' ? caches.match('./') : caches.match(e.request).then((r) => r || caches.match('./'))))
  );
});
