// Officiële livestreams en afleveringen op YouTube in het beeld van Tony TV, in de gewone
// YouTube-speler (met de knoppen, reclame en voorwaarden van YouTube). Lukt een video niet,
// bijvoorbeeld omdat hij gestopt is of hier niet mag, dan volgt de volgende.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const HOST = 'https://www.youtube-nocookie.com';

/** De zenders voor lijst `code`; `from` is het eerste zendernummer. */
export function ytChannels(data, code, from, L) {
  return data.filter((y) => y.videos.length && y.lists.includes(code)).map((y, i) => ({
    key: `yt:${y.id}`, id: '', name: y.name, quality: '', part247: true, logo: '', number: from + i, country: code,
    aliases: y.aliases, ...ytLink(y, L),
  }));
}

/**
 * De velden die van een zender een YouTube-zender maken. `live`: een livestream uit js/ytlive.js,
 * `eps`: de afleveringen van een Nederlandse zender, `apps`: andere gratis manieren (NPO Start, KIJK).
 */
export function ytLink(live, L, eps = null, apps = []) {
  const first = (live || eps).videos[0];
  return {
    yt: { live: live?.videos || [], eps: eps?.videos || [], from: eps?.from || '' }, urls: [],
    external: [{
      label: 'YouTube', url: `https://www.youtube.com/watch?v=${first.v}`,
      get button() { return L('Open op YouTube', 'Open on YouTube'); },
      get sub() { return live ? L('Live via YouTube', 'Live via YouTube') + (first.t ? `: ${esc(first.t)}` : '') : L('Niet live: afleveringen', 'Not live: episodes'); },
    }, ...apps],
  };
}

/** Speelt `videos` ({ v, t }) achter elkaar; `onFail` als geen enkele het doet. */
export function openYt({ stage, videos, title, lang, onVideo, onFail }) {
  const box = document.createElement('div');
  box.className = 'yt-box';
  stage.appendChild(box);
  const frame = document.createElement('iframe');
  let n = 0;
  let failed = 0;
  let dead = false;
  let changed = 0; // even geen meldingen van de vorige video meer aannemen
  const post = (m) => frame.contentWindow?.postMessage(JSON.stringify(m), HOST);
  const send = (func, args = []) => post({ event: 'command', func, args, id: 1, channel: 'widget' });

  const q = new URLSearchParams({ autoplay: 1, playsinline: 1, rel: 0, enablejsapi: 1, hl: lang, origin: location.origin });
  frame.title = title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.src = `${HOST}/embed/${encodeURIComponent(videos[0].v)}?${q}`;
  box.appendChild(frame);
  // Aanmelden bij de speler, zodat hij fouten en het einde van een video meldt.
  let tries = 0;
  const hello = setInterval(() => { if (++tries > 40) clearInterval(hello); post({ event: 'listening', id: 1, channel: 'widget' }); }, 500);

  function next() {
    if (dead) return;
    n = (n + 1) % videos.length;
    changed = Date.now();
    send('loadVideoById', [videos[n].v]);
    onVideo?.(videos[n]);
  }
  let known = false;
  function onMessage(e) {
    if (dead || e.source !== frame.contentWindow || e.origin !== HOST) return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (!known) { known = true; clearInterval(hello); for (const ev of ['onStateChange', 'onError']) send('addEventListener', [ev]); }
    const state = m.event === 'onStateChange' ? m.info : m.event === 'infoDelivery' ? m.info?.playerState : undefined;
    if (state === 1) failed = 0;
    if (Date.now() - changed < 1500) return;
    if (m.event === 'onError') {
      if (++failed >= videos.length) { destroy(); onFail(); } else next();
    } else if (state === 0) {
      if (videos.length > 1) next(); else { destroy(); onFail(); }
    }
  }
  function destroy() {
    dead = true;
    clearInterval(hello);
    window.removeEventListener('message', onMessage);
    box.remove();
  }
  window.addEventListener('message', onMessage);
  return { destroy, next, many: videos.length > 1, mute: (on) => send(on ? 'mute' : 'unMute'), pause: () => send('pauseVideo'), play: () => send('playVideo') };
}
