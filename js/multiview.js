// Meerbeeld: twee tot vier zenders tegelijk in het beeld. Alleen de gekozen tegel heeft geluid;
// tik op een tegel om het geluid daarheen te halen. Tik in de lijst op een zender om de gekozen
// tegel te vervangen. Sluiten speelt de gekozen zender gewoon verder.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function openMultiview({ stage, channels, L, onClose }) {
  const Hls = window.Hls;
  const useHls = !!(Hls && Hls.isSupported());
  const grid = document.createElement('div');
  grid.className = 'mv-grid';
  grid.dataset.n = String(Math.min(4, Math.max(2, channels.length)));
  grid.innerHTML = `<button class="icon-btn mv-close" aria-label="${esc(L('Meerbeeld sluiten', 'Close multiview'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
  stage.appendChild(grid);
  const tiles = [];
  let selected = 0;

  function load(tile, c) {
    tile.hls?.destroy();
    tile.hls = null;
    tile.c = c;
    tile.el.classList.remove('bad');
    tile.el.querySelector('.mv-name').textContent = c.name;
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

  function select(i) {
    selected = i;
    tiles.forEach((t, j) => {
      t.video.muted = j !== i;
      t.el.classList.toggle('on', j === i);
      t.el.setAttribute('aria-pressed', String(j === i));
    });
    tiles[i].video.play().catch(() => {});
  }

  channels.slice(0, 4).forEach((c, i) => {
    const el = document.createElement('button');
    el.className = 'mv-tile';
    el.innerHTML = `<video playsinline webkit-playsinline muted x-webkit-airplay="deny" preload="none"></video>
      <span class="mv-name"></span><span class="mv-sound" aria-hidden="true">🔊</span>
      <span class="mv-bad">${esc(L('Speelt niet', 'Not playing'))}</span>`;
    grid.appendChild(el);
    const tile = { el, video: el.querySelector('video'), hls: null, c: null };
    tiles.push(tile);
    el.onclick = (e) => { e.stopPropagation(); select(i); };
    load(tile, c);
  });
  select(0);

  function close() {
    if (!grid.isConnected) return;
    const c = tiles[selected]?.c;
    for (const t of tiles) { t.hls?.destroy(); t.video.removeAttribute('src'); t.video.load(); }
    grid.remove();
    onClose?.(c);
  }
  grid.querySelector('.mv-close').onclick = (e) => { e.stopPropagation(); close(); };

  return {
    get open() { return grid.isConnected; },
    /** Vervangt de gekozen tegel (met geluid) door zender c. */
    replace(c) { if (tiles[selected]) { load(tiles[selected], c); select(selected); } },
    close,
    /** Sluiten zonder de gekozen zender te spelen (bijvoorbeeld bij casten). */
    destroy() { const cb = onClose; onClose = null; close(); onClose = cb; },
  };
}
