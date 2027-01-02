// Meerbeeld: twee tot vier zenders tegelijk in het beeld. Alleen de gekozen tegel heeft geluid;
// tik op een tegel om het geluid daarheen te halen. Tik in de lijst op een zender om de gekozen
// tegel te vervangen. Sluiten speelt de gekozen zender gewoon verder.
//
// Een livestream op YouTube staat in zijn eigen speler, met de naam eronder (er mag niets overheen
// liggen). YouTube wil minstens 200 x 200 beeldpunten per speler, en dat er maar één vanzelf start:
// op een klein scherm staat er dus één YouTube-beeld, groot, en verdere spelers starten na een tik.
import { openYt } from './yt.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** Is er plek voor meer dan één YouTube-beeld (2 bij 2 tegels van minstens 200 beeldpunten hoog)? */
export const roomy = (stage) => stage.clientWidth >= 800 && innerHeight >= 600;

export function openMultiview({ stage, channels, L, lang = 'nl', muted = false, onSound, onClose }) {
  const Hls = window.Hls;
  const useHls = !!(Hls && Hls.isSupported());
  const wide = roomy(stage);
  const grid = document.createElement('div');
  grid.className = 'mv-grid';
  grid.dataset.n = String(Math.min(4, Math.max(2, channels.length)));
  grid.innerHTML = `<button class="icon-btn mv-close" aria-label="${esc(L('Meerbeeld sluiten', 'Close multiview'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  stage.appendChild(grid);
  const tiles = [];
  let selected = 0;
  let stil = !!muted; // geluid stond al uit: dan begint meerbeeld ook stil, tot je een beeld kiest
  const loud = () => { if (stil) { stil = false; grid.classList.remove('stil'); onSound?.(); } };
  grid.classList.toggle('stil', stil);

  function empty(tile) {
    tile.hls?.destroy();
    tile.hls = null;
    tile.yt?.destroy();
    tile.yt = null;
    if (tile.video.hasAttribute('src') || tile.video.src) { tile.video.onerror = null; tile.video.removeAttribute('src'); tile.video.load(); }
  }

  function load(tile, c, byHand) {
    empty(tile);
    tile.c = c;
    tile.el.classList.remove('bad', 'wait');
    tile.el.classList.toggle('yt', !!c.yt);
    tile.el.querySelector('.mv-name').textContent = c.name;
    tile.video.hidden = !!c.yt;
    layout();
    if (c.yt) {
      if (byHand || !tiles.some((t) => t !== tile && t.yt)) startYt(tile);
      else tile.el.classList.add('wait');
      return;
    }
    const v = tile.video;
    const url = c.urls[0];
    const bad = () => tile.el.classList.add('bad');
    v.onerror = bad;
    if (useHls) {
      const hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 8, maxMaxBufferLength: 12, backBufferLength: 0, enableWorker: true, renderTextTracksNatively: false });
      hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) bad(); });
      hls.attachMedia(v);
      hls.loadSource(url);
      tile.hls = hls;
    } else {
      v.src = url;
    }
    v.play().catch(() => {});
  }

  function startYt(tile) {
    const { c } = tile;
    const isLive = c.yt.live.length > 0;
    tile.el.classList.remove('wait');
    tile.yt = openYt({
      stage: tile.el.querySelector('.mv-yt'), videos: isLive ? c.yt.live : c.yt.eps, live: isLive, title: c.name, lang,
      muted: stil || tiles.indexOf(tile) !== selected, soft: true,
      on: (kind) => {
        // Geluid aangezet in het beeld van YouTube zelf: dan is dat de gekozen tegel.
        if (kind === 'volume' && tile.yt && !tile.yt.video.muted && (stil || tiles[selected] !== tile)) { loud(); select(tiles.indexOf(tile)); }
        if (kind === 'state' && tile.yt?.video.paused && Date.now() - tile.tapped < 700) { tile.tapped = 0; tile.yt.video.play(); }
      },
      onFail: () => { tile.yt = null; tile.el.classList.add('bad'); },
    });
  }

  // Met een YouTube-beeld erbij krijgt dat op een klein scherm de volle breedte.
  function layout() {
    const tube = tiles.some((t) => t.c?.yt);
    stage.classList.toggle('mv-tall', tube && !wide);
    stage.classList.toggle('mv-wide', tube && wide);
    grid.style.setProperty('--rest', String(Math.max(1, tiles.length - 1)));
  }

  function select(i) {
    selected = i;
    tiles.forEach((t, j) => {
      const m = t.yt ? t.yt.video : t.video;
      const quiet = stil || j !== i;
      if (m.muted !== quiet) m.muted = quiet;
      t.el.classList.toggle('on', j === i);
      t.el.setAttribute('aria-pressed', String(j === i));
    });
    const t = tiles[i];
    if (t.c?.yt) { if (!t.yt && t.el.classList.contains('wait')) startYt(t); else if (t.yt?.video.paused) t.yt.video.play(); } else t.video.play().catch(() => {});
  }

  channels.slice(0, 4).forEach(() => {
    const el = document.createElement('div');
    el.className = 'mv-tile';
    el.tabIndex = 0;
    el.setAttribute('role', 'button');
    el.innerHTML = `<video playsinline webkit-playsinline muted x-webkit-airplay="deny" preload="none"></video><div class="mv-yt"></div>
      <span class="mv-wait">▶ ${esc(L('Tik om te starten', 'Tap to start'))}</span>
      <span class="mv-label"><span class="mv-name"></span><span class="mv-sound" aria-hidden="true">🔊</span></span>
      <span class="mv-bad">${esc(L('Speelt niet', 'Not playing'))}</span>`;
    grid.appendChild(el);
    const tile = { el, video: el.querySelector('video'), hls: null, yt: null, c: null, tapped: 0 };
    tile.video.muted = true;
    const i = tiles.push(tile) - 1;
    el.onclick = (e) => { e.stopPropagation(); loud(); select(i); };
    el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); loud(); select(i); } };
  });
  tiles.forEach((t, i) => load(t, channels[i]));
  select(0);

  // Een tik in het beeld van YouTube ziet de app alleen doordat dat beeld de aandacht krijgt.
  // Dan komt het geluid daarheen; de pauze die zo'n tik geeft, wordt meteen weer opgeheven.
  const onBlur = () => setTimeout(() => {
    const i = tiles.findIndex((t) => t.yt?.frame === document.activeElement);
    if (i >= 0 && i !== selected) { tiles[i].tapped = Date.now(); loud(); select(i); }
  }, 0);
  window.addEventListener('blur', onBlur);

  function close() {
    if (!grid.isConnected) return;
    const c = tiles[selected]?.c;
    window.removeEventListener('blur', onBlur);
    tiles.forEach(empty);
    grid.remove();
    stage.classList.remove('mv-tall', 'mv-wide');
    onClose?.(c);
  }
  grid.querySelector('.mv-close').onclick = (e) => { e.stopPropagation(); close(); };

  return {
    get open() { return grid.isConnected; },
    /** Vervangt de gekozen tegel (met geluid) door zender c. */
    replace(c) {
      if (!tiles[selected]) return;
      // Eén YouTube-beeld op een klein scherm: het nieuwe komt dan daar.
      const tube = c.yt && !wide ? tiles.findIndex((t) => t.c?.yt) : -1;
      if (tube >= 0) selected = tube;
      load(tiles[selected], c, true);
      select(selected);
    },
    close,
    /** Sluiten zonder de gekozen zender te spelen (bijvoorbeeld bij casten). */
    destroy() { const cb = onClose; onClose = null; close(); onClose = cb; },
  };
}
