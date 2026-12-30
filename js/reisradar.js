// Reisradar: een wereldkaart met livecamera's (js/cams.js). Tik op een stip om mee te kijken.
// De donkere kant van de kaart is waar het nu nacht is.
import KAART from './kaart.js';
import { L } from './i18n.js';
import { openVenster, esc, flag } from './venster.js';

// Beeldvak per regio: x, y, breedte, hoogte (x = lengtegraad + 180, y = 84 - breedtegraad).
const REGIONS = () => [
  ['wereld', L('Wereld', 'World'), 0, 0, 360, 144],
  ['europa', L('Europa', 'Europe'), 155, 10, 62, 42],
  ['afrika', L('Afrika', 'Africa'), 160, 45, 78, 78],
  ['namerika', L('Noord-Amerika', 'North America'), 20, 10, 115, 72],
  ['zamerika', L('Zuid-Amerika', 'South America'), 88, 70, 64, 74],
  ['azie', L('Azië', 'Asia'), 210, 20, 115, 72],
  ['oceanie', L('Oceanië', 'Oceania'), 285, 85, 75, 50],
];

/** Waar de zon nu recht boven staat: [breedte, lengte] in graden. */
export function sunAt(ms = Date.now()) {
  const d = new Date(ms);
  const day = (ms - Date.UTC(d.getUTCFullYear(), 0, 1)) / 864e5;
  const dec = -23.44 * Math.cos((2 * Math.PI * (day + 10)) / 365.25);
  const h = d.getUTCHours() + d.getUTCMinutes() / 60;
  return [dec, 180 - h * 15];
}
export function isDay(lat, lon, ms) {
  const [dec, sl] = sunAt(ms);
  const r = Math.PI / 180;
  return Math.sin(lat * r) * Math.sin(dec * r) + Math.cos(lat * r) * Math.cos(dec * r) * Math.cos((lon - sl) * r) > -0.05;
}
function nightPath() {
  const [dec, sl] = sunAt();
  const r = Math.PI / 180;
  const d = Math.abs(dec) < 0.5 ? 0.5 * Math.sign(dec || 1) : dec;
  let p = '';
  for (let lon = -180; lon <= 180; lon += 4) {
    const lat = Math.atan(-Math.cos((lon - sl) * r) / Math.tan(d * r)) / r;
    p += `${p ? 'L' : 'M'}${lon + 180} ${Math.max(0, Math.min(144, 84 - lat)).toFixed(1)}`;
  }
  // In de noordelijke winter ligt de nacht aan de bovenkant.
  return d < 0 ? `${p}L360 0L0 0Z` : `${p}L360 144L0 144Z`;
}

/** `cams`: [{ c, name, cc, lat, lon, icon }]; `play(c)` speelt de camera. */
export function openRadar({ cams, play }) {
  const w = openVenster({ cls: 'radar', icon: '🗺️', title: L('Reisradar', 'Travel radar'),
    sub: L(`${cams.length} livecamera's. Tik op een stip en kijk mee.`, `${cams.length} live cams. Tap a dot and watch.`) });
  const regs = REGIONS();
  w.body.innerHTML = `<div class="radar-map"><svg viewBox="0 0 360 144" role="group" aria-label="${esc(L('Wereldkaart', 'World map'))}">
      <path class="land" d="${KAART}"/><path class="night" d="${nightPath()}"/><g class="dots"></g></svg></div>
    <div class="chips" role="group">${regs.map((r, i) => `<button class="pill small" data-r="${i}">${esc(r[1])}</button>`).join('')}</div>
    <ul class="radar-list"></ul>`;
  const svg = w.body.querySelector('svg');
  const dots = svg.querySelector('.dots');
  const go = (cam) => { w.close(); play(cam.c); };
  let box = null;
  const inBox = (cam) => cam.lon + 180 >= box[0] && cam.lon + 180 <= box[0] + box[2] && 84 - cam.lat >= box[1] && 84 - cam.lat <= box[1] + box[3];
  function show(i) {
    box = regs[i].slice(2);
    svg.setAttribute('viewBox', box.join(' '));
    w.body.querySelectorAll('[data-r]').forEach((b, j) => { b.classList.toggle('primary', i === j); b.setAttribute('aria-pressed', String(i === j)); });
    const unit = Math.max(box[2] / (svg.clientWidth || 360), box[3] / (svg.clientHeight || 144)); // kaartgraden per beeldpunt
    const here = cams.filter(inBox);
    dots.innerHTML = here.map((cam) => `<circle class="${isDay(cam.lat, cam.lon) ? 'day' : 'dark'}" cx="${cam.lon + 180}" cy="${84 - cam.lat}" r="${(5 * unit).toFixed(2)}" stroke-width="${(1.5 * unit).toFixed(2)}"><title>${esc(cam.name)}</title></circle>`).join('');
    w.body.querySelector('.radar-list').innerHTML = here.map((cam) => `<li><button data-cam="${cams.indexOf(cam)}"><span aria-hidden="true">${cam.icon}</span><b>${esc(cam.name)}</b><span aria-hidden="true">${flag(cam.cc)}</span><small>${isDay(cam.lat, cam.lon) ? `☀️ ${L('dag', 'day')}` : `🌙 ${L('nacht', 'night')}`}</small></button></li>`).join('');
  }
  w.body.querySelector('.chips').onclick = (e) => { const b = e.target.closest('[data-r]'); if (b) show(Number(b.dataset.r)); };
  w.body.querySelector('.radar-list').onclick = (e) => { const b = e.target.closest('[data-cam]'); if (b) go(cams[Number(b.dataset.cam)]); };
  // Op een telefoon zijn de stippen klein: de dichtstbijzijnde binnen een vinger telt. Staan er op de
  // wereldkaart meer vlak bij elkaar, dan eerst inzoomen op dat werelddeel.
  svg.onclick = (e) => {
    const m = svg.getScreenCTM();
    if (!m) return;
    const near = cams.filter(inBox).map((cam) => ({ cam, d: Math.hypot((cam.lon + 180) * m.a + m.e - e.clientX, (84 - cam.lat) * m.d + m.f - e.clientY) }))
      .filter((x) => x.d < 24).sort((a, b) => a.d - b.d);
    if (!near.length) return;
    if (box[2] === 360 && near.length > 1) {
      const cam = near[0].cam;
      const i = regs.findIndex((r, j) => j && cam.lon + 180 >= r[2] && cam.lon + 180 <= r[2] + r[4] && 84 - cam.lat >= r[3] && 84 - cam.lat <= r[3] + r[5]);
      if (i > 0) { show(i); return; }
    }
    go(near[0].cam);
  };
  show(0);
}
