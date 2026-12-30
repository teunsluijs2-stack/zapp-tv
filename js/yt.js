// Officiële livestreams en afleveringen op YouTube in het beeld van Tony TV, in de gewone
// YouTube-speler (met de knoppen, reclame en voorwaarden van YouTube). Lukt een video niet,
// bijvoorbeeld omdat hij gestopt is of hier niet mag, dan volgt de volgende.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const HOST = 'https://www.youtube-nocookie.com';

/** De zenders voor lijst `code`; `from` is het eerste zendernummer. */
export function ytChannels(data, code, from, L) {
  return data.filter((y) => y.videos.length && y.lists.includes(code)).map((y, i) => ({
    key: `yt:${y.id}`, id: '', name: y.name, quality: '', part247: true, logo: '', number: from + i, country: code,
    aliases: y.aliases, ...(y.maker ? ytLink(null, L, { ...y, from: y.name }) : ytLink(y, L)),
  }));
}

/**
 * De velden die van een zender een YouTube-zender maken. `live`: een livestream uit js/ytlive.js,
 * `eps`: de afleveringen van een Nederlandse zender, `apps`: andere gratis manieren (NPO Start, KIJK).
 */
export function ytLink(live, L, eps = null, apps = []) {
  const first = (live || eps).videos[0];
  return {
    yt: { live: live?.videos || [], eps: eps?.videos || [], from: eps?.from || '', maker: !!eps?.maker }, urls: [],
    external: [{
      label: 'YouTube', url: `https://www.youtube.com/watch?v=${first.v}`,
      get button() { return L('Open op YouTube', 'Open on YouTube'); },
      get sub() { return live ? L('Live via YouTube', 'Live via YouTube') + (first.t ? `: ${esc(first.t)}` : '') : eps.maker ? L('Nieuwste', 'Latest') + `: ${esc(first.t)}` : L('Niet live: afleveringen', 'Not live: episodes'); },
    }, ...apps],
  };
}

/**
 * Speelt `videos` ({ v, t }) achter elkaar in de gewone YouTube-speler. Het resultaat heeft dezelfde
 * functies als js/player.js (spoelen, live, ondertiteling) en in `video` de velden van een
 * video-element, zodat alle knoppen van Tony TV er ook op werken. De speler zelf blijft van YouTube:
 * de app legt er niets overheen en stuurt hem alleen aan met de opdrachten die YouTube daarvoor heeft.
 *
 * on(soort): 'state' (speelt, pauze, laadt), 'time', 'volume', 'captions', 'video' (volgende video),
 * 'blocked' (de browser wil eerst een tik in het beeld).
 */
export function openYt({ stage, videos, live = false, title, lang, cc = '', muted = false, soft = false, on = () => {}, onFail }) {
  const box = document.createElement('div');
  box.className = 'yt-box';
  stage.appendChild(box);
  const frame = document.createElement('iframe');
  let n = 0;
  let failed = 0;
  let dead = false;
  let changed = 0; // even geen einde of fout van de vorige video meer aannemen
  let started = Date.now();
  let told = 0; // laatste eigen opdracht voor het geluid
  // Wat de speler over zichzelf vertelt.
  const S = { state: -1, t: 0, at: Date.now(), dur: 0, muted, vol: 100, ps: null, tracks: [], trans: [], blocked: false, error: 0 };
  const C = { on: false, lang: '', to: '', mod: false, shown: null };
  const post = (m) => frame.contentWindow?.postMessage(JSON.stringify(m), HOST);
  const send = (func, args = []) => post({ event: 'command', func, args, id: 1, channel: 'widget' });

  const q = new URLSearchParams({ autoplay: 1, playsinline: 1, rel: 0, enablejsapi: 1, hl: lang, origin: location.origin });
  // Volledig scherm via de knop van Tony TV, dan blijven alle knoppen erbij. Op de iPhone kan alleen
  // YouTube zelf het echte volledige scherm openen (met AirPlay), dus daar blijft zijn knop staan.
  if (document.fullscreenEnabled) q.set('fs', 0);
  if (videos[0].s) q.set('start', Math.floor(videos[0].s)); // verder waar je was
  if (muted) q.set('mute', 1);
  if (cc) { q.set('cc_load_policy', 1); q.set('cc_lang_pref', cc); }
  frame.title = title;
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  frame.src = `${HOST}/embed/${encodeURIComponent(videos[0].v)}?${q}`;
  videos = videos.map((x) => ({ ...x })); // eigen kopie; de startplek geldt één keer
  videos[0].s = 0;
  box.appendChild(frame);
  // Aanmelden bij de speler, zodat hij vertelt wat hij doet.
  let tries = 0;
  const hello = setInterval(() => { if (++tries > 40) clearInterval(hello); post({ event: 'listening', id: 1, channel: 'widget' }); }, 500);

  function go(i) {
    n = i;
    changed = started = Date.now();
    Object.assign(S, { state: -1, t: 0, at: Date.now(), dur: 0, ps: null, tracks: [], trans: [], error: 0 });
    C.mod = false;
    C.shown = null;
    // `s` geldt één keer: komt de video later weer langs, dan vanaf het begin.
    const from = videos[n].s;
    if (from) videos = videos.map((x, j) => (j === n ? { ...x, s: 0 } : x));
    send('loadVideoById', from ? [videos[n].v, from] : [videos[n].v]);
    on('video');
  }
  const next = () => { if (!dead) go((n + 1) % videos.length); };

  function take(i) {
    const loud = `${S.muted}|${S.vol}`;
    // Vlak na een eigen opdracht kan er nog een oude stand binnenkomen.
    if (Date.now() - told > 1000) {
      if (typeof i.muted === 'boolean') S.muted = i.muted;
      if (typeof i.volume === 'number') S.vol = i.volume;
    }
    if (typeof i.duration === 'number') S.dur = i.duration;
    if (i.progressState) { S.ps = i.progressState; S.at = Date.now(); }
    if (typeof i.currentTime === 'number') { S.t = i.currentTime; S.at = Date.now(); on('time'); }
    if (`${S.muted}|${S.vol}` !== loud) on('volume');
    if (i.captions) {
      const was = JSON.stringify([S.tracks, S.trans.length]);
      if (Array.isArray(i.captions.tracklist)) S.tracks = i.captions.tracklist.filter((t) => t?.languageCode);
      if (Array.isArray(i.captions.translationLanguages)) S.trans = i.captions.translationLanguages;
      if (JSON.stringify([S.tracks, S.trans.length]) !== was) on('captions');
    }
  }

  function setState(s) {
    if (s === S.state || typeof s !== 'number') return;
    S.state = s;
    S.at = Date.now();
    if (s === 1) {
      failed = 0;
      S.blocked = false;
      // De lijst met ondertitels komt pas als de ondertitelmodule geladen is.
      if (C.on && !C.mod) loadCaptions();
    }
    on('state');
  }

  let known = false;
  function onMessage(e) {
    if (dead || e.source !== frame.contentWindow || e.origin !== HOST) return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (!known) {
      known = true;
      clearInterval(hello);
      for (const ev of ['onStateChange', 'onError', 'onAutoplayBlocked']) send('addEventListener', [ev]);
    }
    const fresh = Date.now() - changed < 1500;
    const info = m.info && typeof m.info === 'object' ? m.info : null;
    if (info) take(info);
    const state = m.event === 'onStateChange' ? m.info : info?.playerState;
    if (m.event === 'onAutoplayBlocked') {
      // Kiest Tony zelf een zender, dan liever zonder geluid beginnen dan stilstaan.
      if (soft && !S.muted) { S.muted = true; told = Date.now(); send('mute'); send('playVideo'); on('blocked', true); return; }
      S.blocked = true;
      on('blocked', false);
      return;
    }
    if (m.event === 'onError') {
      if (fresh) return;
      S.error = Number(m.info) || 1;
      if ([100, 101, 150].includes(S.error)) on('gone', videos[n].v); // verwijderd of niet te bekijken
      if (++failed >= videos.length) { destroy(); onFail(); } else next();
      return;
    }
    if (state === 0) {
      if (fresh) return;
      if (videos.length > 1) next(); else { destroy(); onFail(); }
      return;
    }
    setState(state);
  }

  function destroy() {
    dead = true;
    clearInterval(hello);
    window.removeEventListener('message', onMessage);
    box.remove();
  }
  window.addEventListener('message', onMessage);

  // ---------- Ondertiteling ----------
  function loadCaptions() { C.mod = true; send('loadModule', ['captions']); }
  const code = (t) => (t.languageCode || '').toLowerCase();
  function captions() {
    if (!C.on) { C.shown = null; if (C.mod) send('setOption', ['captions', 'track', {}]); return null; }
    if (!C.mod) { if (S.state === 1 || S.state === 2) loadCaptions(); }
    if (!S.tracks.length) return null;
    // Getypte ondertitels gaan voor automatisch herkende spraak.
    const list = [...S.tracks].sort((a, b) => (a.kind === 'asr' ? 1 : 0) - (b.kind === 'asr' ? 1 : 0));
    const t = list.find((x) => code(x).startsWith(C.lang)) || list.find((x) => code(x).startsWith('en')) || list[0];
    const to = C.to && !code(t).startsWith(C.to) && S.trans.find((l) => (l.languageCode || '').toLowerCase().startsWith(C.to));
    C.shown = t;
    send('setOption', ['captions', 'track', to ? { ...t, translationLanguage: to } : t]);
    return { label: t.displayName || t.languageName || '', lang: code(t) };
  }

  // ---------- Tijd en live ----------
  const paused = () => !(S.state === 1 || S.state === 3) && !(S.state === -1 && !S.blocked && Date.now() - started < 8000);
  const stood = () => (paused() ? (Date.now() - S.at) / 1000 : 0); // live loopt door terwijl het beeld stilstaat
  const here = () => S.ps?.current ?? S.t;
  function range() {
    if (!live) return S.dur > 1 ? { start: 0, end: S.dur } : null;
    const p = S.ps;
    if (!p?.allowSeeking || !(p.seekableEnd - p.seekableStart > 60)) return null;
    return { start: p.seekableStart, end: p.seekableEnd + stood() };
  }
  function behindLive() {
    if (!live) return 0;
    const lag = S.ps && !S.ps.isAtLiveHead ? Math.max(0, S.ps.seekableEnd - S.ps.current) : 0;
    return lag + stood();
  }
  function seekTo(t) {
    const r = range();
    if (!r) return;
    const to = Math.min(Math.max(t, r.start), r.end - (live ? 0 : 1));
    S.t = to;
    if (S.ps) S.ps = { ...S.ps, current: to, isAtLiveHead: live && r.end - to < 5 };
    S.at = Date.now();
    send('seekTo', [to, true]);
    on('seek');
  }
  const video = {
    get paused() { return paused(); },
    get readyState() { return S.state === 1 ? 4 : 0; },
    get currentTime() { return here(); },
    get muted() { return S.muted; },
    set muted(m) { S.muted = !!m; told = Date.now(); send(m ? 'mute' : 'unMute'); on('volume'); },
    get volume() { return S.vol / 100; },
    set volume(v) { told = Date.now(); S.vol = Math.round(v * 100); send('setVolume', [S.vol]); on('volume'); },
    play() { send('playVideo'); return Promise.resolve(); },
    pause() { send('pauseVideo'); },
  };

  return {
    video, destroy, next, range, behindLive, seekTo, frame,
    get many() { return videos.length > 1; },
    get index() { return n; },
    get live() { return live; },
    get title() { return videos[n].t || title; },
    get id() { return videos[n].v; },
    get duration() { return S.dur; },
    // Vlak na een wissel kan YouTube nog de tijd van de vorige video sturen.
    get settled() { return Date.now() - changed > 3000; },
    get link() {
      const s = live ? 0 : Math.floor(here());
      return `https://www.youtube.com/watch?v=${videos[n].v}${s > 5 ? `&t=${s}s` : ''}`;
    },
    get playing() { return S.state === 1; },
    get blocked() { return S.blocked; },
    get known() { return known; },
    get canSeek() { return !!range(); },
    /** Andere video's in dezelfde speler: na een tik in het beeld mag de volgende zender dan meteen met geluid. */
    load(o) {
      videos = o.videos; live = !!o.live; title = o.title; soft = !!o.soft; on = o.on; onFail = o.onFail;
      failed = 0;
      frame.title = title;
      go(0);
    },
    isLive: () => behindLive() < 15,
    seekBy: (d) => seekTo(here() + d),
    togglePlay() { if (paused()) video.play(); else video.pause(); },
    goLive() { const r = live && range(); if (r) seekTo(r.end); video.play(); },
    startOver(ago) {
      const r = range();
      if (!r) return null;
      const target = live ? r.end - ago : 0;
      seekTo(Math.max(target, r.start));
      video.play();
      return { ok: target >= r.start, short: Math.max(0, r.start - target) };
    },
    // Ondertiteling: van de zender, of door YouTube vertaald (`to`).
    get captionsOn() { return C.on; },
    get captionLang() { return C.on && C.shown ? code(C.shown) : null; },
    captionTracks: () => S.tracks.map((t) => ({ label: t.displayName || t.languageName || '', lang: code(t), auto: t.kind === 'asr' })),
    canTranslate: (l) => S.tracks.some((t) => !code(t).startsWith(l)) && S.trans.some((x) => (x.languageCode || '').toLowerCase().startsWith(l)),
    askCaptions() { if (!C.mod) loadCaptions(); },
    setCaptions(yes, from = '', to = '') { C.on = !!yes; C.lang = from; C.to = to; return captions(); },
  };
}
