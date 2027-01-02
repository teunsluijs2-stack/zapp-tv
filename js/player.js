// Speler met twee standen:
//  - "buffer": hls.js (MSE of ManagedMediaSource op iOS 17.1+) met een grote
//    terugbuffer, zodat je vanaf het inschakelen tot 60 minuten kunt pauzeren
//    en terugspoelen, ook als de omroep zelf geen terugkijkvenster aanbiedt.
//  - "native": de stream gaat direct naar de videospeler van het systeem.
//    Nodig voor AirPlay en als fallback als hls.js de stream niet kan laden
//    (bijvoorbeeld door CORS). Terugspoelen kan dan binnen het DVR-venster van
//    de omroep, als dat er is.

const Hls = window.Hls;
const BACK_BUFFER_SECONDS = 60 * 60;
const LIVE_THRESHOLD = 5; // seconden achter het live-nulpunt die nog als "live" gelden

/**
 * AirPlay: op welke positie de telefoon (local) moet staan om hetzelfde moment te tonen als de
 * tv (tv = het video-element dat naar de tv speelt; Safari geeft daar de positie van de tv).
 * Met tijdstempels in de stream (PROGRAM-DATE-TIME) precies; anders even ver achter het
 * live-punt als de tv. Geeft null als er nog niets te meten valt.
 */
export function previewTarget(tv, local) {
  const span = (r) => (r && r.length ? [r.start(0), r.end(r.length - 1)] : null);
  const ls = span(local.seekable);
  if (!ls || !Number.isFinite(tv.currentTime)) return null;
  const clamp = (t) => Math.min(Math.max(t, ls[0] + 0.5), ls[1] - 1);
  const date = (v) => { try { const d = v.getStartDate?.(); return d ? d.getTime() : NaN; } catch { return NaN; } };
  const a = date(tv), b = date(local);
  if (Number.isFinite(a) && Number.isFinite(b) && a > 0 && b > 0) {
    const want = (a - b) / 1000 + tv.currentTime;
    // Klopt de koppeling niet (andere klok in de varianten), dan liever de andere manier.
    if (want > ls[0] - 30 && want < ls[1] + 30) return clamp(want);
  }
  const ts = span(tv.seekable);
  if (!ts) return null;
  return clamp(ls[1] - Math.max(0, ts[1] - tv.currentTime));
}

/** Ondertiteling zoals normaal: elke regel één keer, zonder opmaak, hoogstens de laatste twee regels. */
export function tidyCaptions(texts) {
  const lines = [];
  for (const text of texts) {
    for (const raw of String(text || '').replace(/<[^>]+>/g, '').split('\n')) {
      const line = raw.replace(/\s+/g, ' ').trim();
      if (!line) continue;
      const i = lines.indexOf(line);
      if (i !== -1) lines.splice(i, 1);
      lines.push(line);
    }
  }
  return lines.slice(-2).join('\n');
}

export class Player extends EventTarget {
  constructor(video) {
    super();
    this.video = video;
    this.hls = null;
    this.mode = 'idle';
    this.channel = null;
    this.urlIndex = 0;
    this.preferBuffer = true;
    // Afstand tot het live-punt waarop de stream van nature speelt (Safari start
    // enkele segmenten achter het einde). Wordt gemeten bij het starten.
    this.liveOffset = 0;
    this.needBaseline = true;
    this.canNative = !!video.canPlayType('application/vnd.apple.mpegurl');
    this.canBuffer = !!(Hls && Hls.isSupported());

    video.addEventListener('error', () => this.#onNativeError());
    // AirPlay gekozen terwijl de terugspoelstand (hls.js) actief is: iOS stuurt
    // dan alleen geluid. Schakel direct naar de directe HLS-stream, zodat de tv
    // beeld én geluid krijgt.
    video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', () => {
      const wireless = !!video.webkitCurrentPlaybackTargetIsWireless;
      this.#emit('airplay', { wireless });
      if (wireless && this.mode === 'buffer' && this.channel) {
        this.#teardown();
        this.#loadNative(this.#tvSrc(this.url));
      } else if (wireless && this.mode === 'native' && this.channel && this.#tvSrc(this.url) !== this.#src) {
        // Ondertitelserver: de tv krijgt de playlist met alleen de gekozen taal, onderin beeld.
        this.#loadNative(this.#tvSrc(this.url));
      } else if (this.mode === 'native') { this.#ccApply(); this.#emit('captions'); }
    });
    // Volledig scherm van iOS zelf: daar is de tekst van de app niet te zien, dus Safari laat tekenen.
    video.addEventListener('webkitbeginfullscreen', () => { this.#fs = true; if (this.mode === 'native') this.#ccApply(); });
    video.addEventListener('webkitendfullscreen', () => { this.#fs = false; if (this.mode === 'native') this.#ccApply(); });
    video.addEventListener('playing', () => {
      if (!this.needBaseline) return;
      // Even wachten tot de positie stabiel is, dan het nulpunt vastleggen.
      setTimeout(() => {
        if (!this.needBaseline || this.video.paused) return;
        this.liveOffset = this.#rawBehind();
        this.needBaseline = false;
      }, 1500);
    });
    for (const ev of ['waiting', 'playing', 'pause', 'play', 'timeupdate', 'progress', 'loadedmetadata']) {
      video.addEventListener(ev, () => this.#emit(ev));
    }
    // Remote Playback API: casten vanuit Samsung Internet, Chrome en andere
    // Android-browsers via het eigen cast-menu van de browser.
    // Safari: sporen in de stream verschijnen pas tijdens het laden.
    video.textTracks.addEventListener?.('addtrack', () => { if (this.mode === 'native') { this.#ccApply(); this.#emit('captions'); } });
    if (video.remote) {
      for (const ev of ['connecting', 'connect', 'disconnect']) {
        video.remote.addEventListener(ev, () => this.#emit('remote', { state: video.remote.state }));
      }
    }
  }

  canRemote() { return !!this.video.remote && !this.video.webkitShowPlaybackTargetPicker; }

  // Opent het cast-menu van de browser. Moet direct binnen de tik gebeuren.
  // Een stream via hls.js (MediaSource) kan niet naar een tv; daarom eerst
  // naar de directe stream, die de tv zelf kan ophalen.
  remotePrompt() {
    const v = this.video;
    if (!v.remote) return Promise.reject(new DOMException('remote', 'NotSupportedError'));
    if (this.mode === 'buffer' && this.channel && this.canNative) {
      const url = this.url;
      this.#teardown();
      this.#loadNative(url);
    }
    this.setMirrorOnly(false);
    return v.remote.prompt();
  }

  // Casten via de browser stoppen. Volgens de standaard verbreekt disableRemotePlayback
  // de verbinding; daarna weer toestaan en hier verder kijken. Lukt dat niet, dan het
  // cast-menu van de browser (met de knop om te stoppen).
  stopRemote() {
    const v = this.video;
    if (!v.remote || v.remote.state === 'disconnected') return;
    v.disableRemotePlayback = true;
    setTimeout(() => {
      v.disableRemotePlayback = !!this.mirrorOnly;
      if (v.remote.state !== 'disconnected') { v.remote.prompt().catch(() => {}); return; }
      v.play().catch(() => {});
    }, 400);
  }

  // Spiegelstand (VPN aan): de tv mag de stream niet zelf ophalen, want de tv kijkt niet
  // via de VPN van je telefoon. Zo blijft iOS bij scherm synchroniseren het beeld van de
  // telefoon tonen, ook op volledig scherm, in plaats van de stream aan de tv door te geven.
  setMirrorOnly(on) {
    this.mirrorOnly = !!on;
    this.video.disableRemotePlayback = !!on;
    this.video.setAttribute('x-webkit-airplay', on ? 'deny' : 'allow');
  }

  get remoteConnected() { return this.video.remote?.state === 'connected'; }

  #emit(type, detail) { this.dispatchEvent(new CustomEvent(type, { detail })); }

  play(channel, { forceNative = false } = {}) {
    this.channel = channel;
    this.urlIndex = 0;
    this.#load(forceNative);
  }

  get url() { return this.channel?.urls[this.urlIndex]; }

  #load(forceNative) {
    this.#teardown();
    const url = this.url;
    if (!url) { this.#emit('failed'); return; }
    // Radio (mp3/aac): direct als audio afspelen; hls.js is alleen voor HLS.
    if (this.channel?.radio && !/\.m3u8(\?|$)/i.test(url)) { this.#emit('loading', { url }); this.#loadNative(url); return; }
    const airplaying = !!this.video.webkitCurrentPlaybackTargetIsWireless || this.remoteConnected;
    const useBuffer = !forceNative && !airplaying && this.preferBuffer && this.canBuffer;
    this.#emit('loading', { url });
    if (useBuffer) this.#loadHls(url);
    else if (this.canNative) this.#loadNative(airplaying ? this.#tvSrc(url) : url);
    else if (this.canBuffer) this.#loadHls(url);
    else this.#emit('failed', { code: 'nohls' });
  }

  #loadNative(url, startAt) {
    this.mode = 'native';
    const v = this.video;
    this.#src = url;
    v.src = url;
    if (startAt != null) {
      v.addEventListener('loadedmetadata', () => { try { v.currentTime = startAt; } catch {} }, { once: true });
    }
    v.play().catch((e) => e?.name === 'NotAllowedError' && this.#emit('needs-tap'));
    this.#emit('mode', this.mode);
  }

  #loadHls(url) {
    this.mode = 'buffer';
    const hls = new Hls({
      backBufferLength: BACK_BUFFER_SECONDS,
      liveDurationInfinity: true,
      liveSyncDurationCount: 3,
      liveMaxLatencyDurationCount: Infinity, // niet terugspringen naar live na pauze
      maxBufferLength: 30,
      maxMaxBufferLength: 60,
      enableWorker: true,
      lowLatencyMode: false,
      // Ondertiteling (WebVTT of CEA-608 in de stream) tekent de app zelf, met eigen opmaak.
      renderTextTracksNatively: false,
      enableCEA708Captions: true,
      subtitleDisplay: false,
    });
    this.hls = hls;
    let recovered = false;
    hls.on(Hls.Events.ERROR, (_, data) => {
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
        recovered = true; hls.recoverMediaError(); return;
      }
      // Netwerk/CORS-fout: probeer de systeemspeler, daarna een alternatieve URL.
      if (this.canNative) { this.#teardown(); this.#loadNative(url); this.#emit('fallback'); }
      else this.#next();
    });
    hls.on(Hls.Events.MEDIA_ATTACHED, () => {
      // iOS (ManagedMediaSource): hls.js zet disableRemotePlayback aan. Met een
      // HLS-bron als AirPlay-alternatief mag het weer uit: Safari geeft dan bij
      // AirPlay de stream zelf door aan de tv (beeld en geluid).
      const v = this.video;
      if (window.ManagedMediaSource && this.canNative) {
        const alt = document.createElement('source');
        alt.type = 'application/x-mpegURL';
        alt.src = url;
        v.appendChild(alt);
        v.disableRemotePlayback = !!this.mirrorOnly;
      }
    });
    hls.on(Hls.Events.NON_NATIVE_TEXT_TRACKS_FOUND, (_, { tracks }) => {
      // Ingebakken captions (CEA-608) hebben een _id; ondertitel-sporen herken je aan hun subtitleTrack.
      for (const t of tracks) {
        const sub = t.subtitleTrack || null;
        if (this.#cc.tracks.some((x) => (t._id && x.id === t._id) || (sub && x.sub === sub))) continue;
        // CEA-608 in de stream: CC1 is (bijna altijd) Engels, CC2 Spaans; CC3/CC4 onbekend.
        const lang = (sub?.lang || { textTrack1: 'en', textTrack2: 'es' }[t._id] || '').toLowerCase();
        this.#cc.tracks.push({ id: t._id || `sub:${t.label}:${sub?.lang || ''}`, sub, label: t.label || '', lang, kind: t.kind, cues: [] });
      }
      this.#ccApply();
      this.#emit('captions');
    });
    hls.on(Hls.Events.CUES_PARSED, (_, { track, cues, subtitleTrack }) => {
      const t = this.#cc.tracks.find((x) => (subtitleTrack ? x.sub === subtitleTrack : x.id === track));
      if (!t) return;
      for (const c of cues) {
        // Opschonen: opmaakcodes en dubbele spaties weg; dezelfde regel (bij het opnieuw laden
        // van een live-stuk) niet nog eens opnemen, anders staat de tekst dubbel in beeld.
        const text = String(c.text || '').replace(/<[^>]+>/g, '').replace(/[\u0000-\u0008\u000b-\u001f]/g, '').replace(/[ \t]+/g, ' ').trim();
        if (!text) continue;
        if (t.cues.some((x) => x.text === text && Math.abs(x.start - c.startTime) < 1.5)) continue;
        t.cues.push({ start: c.startTime, end: c.endTime, text });
      }
      if (t.cues.length > 600) t.cues.splice(0, t.cues.length - 600); // alleen het laatste uur of zo bewaren
    });
    // Na de eigen keuze van hls.js (standaardspoor) onze voorkeur toepassen.
    const later = () => setTimeout(() => { if (this.hls === hls) { this.#ccApply(); this.#emit('captions'); } }, 0);
    hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, later);
    hls.on(Hls.Events.MANIFEST_PARSED, later);
    hls.attachMedia(this.video);
    hls.loadSource(url);
    this.video.play().catch((e) => e?.name === 'NotAllowedError' && this.#emit('needs-tap'));
    this.#emit('mode', this.mode);
  }

  // ---------- Ondertiteling ----------
  // Buffer-stand: sporen en tekst komen van hls.js, de app tekent ze (zie captionText).
  // Systeemspeler (Safari): de sporen van de video zelf; Safari tekent ze.
  #cc = { on: false, prefer: 'nl', tracks: [] };
  #fs = false;
  #shown = null;

  #nativeTracks() {
    return [...this.video.textTracks].filter((t) => t.kind === 'captions' || t.kind === 'subtitles');
  }

  /** Welke sporen heeft deze zender? [{ label, lang }] */
  captionTracks() {
    if (this.mode === 'buffer') return this.#cc.tracks.map((t) => ({ label: t.label, lang: t.lang }));
    if (this.mode === 'native') return this.#nativeTracks().map((t) => ({ label: t.label, lang: (t.language || '').toLowerCase() }));
    return [];
  }

  get captionsOn() { return this.#cc.on; }

  /** Ondertiteling aan/uit; `prefer` is de taal die voorgaat (nl of en). Geeft het gekozen spoor terug. */
  setCaptions(on, prefer = this.#cc.prefer) {
    this.#cc.on = on;
    this.#cc.prefer = prefer;
    // Tijdens AirPlay met ondertitelserver: een andere taal betekent een andere playlist voor de tv.
    if (on && this.mode === 'native' && this.video.webkitCurrentPlaybackTargetIsWireless && this.channel) {
      const want = this.#tvSrc(this.url);
      if (want !== this.#src) { this.#loadNative(want); return { reload: true, lang: prefer }; }
    }
    return this.#ccApply();
  }

  #pick(all, langOf) {
    const p = this.#cc.prefer;
    // Echte ondertitels (WebVTT, netjes gecentreerd) gaan voor bijschriften (CEA-608, staan
    // waar de omroep ze neerzet en rollen vaak over drie regels).
    const list = [...all].sort((a, b) => (a.kind === 'subtitles' ? 0 : 1) - (b.kind === 'subtitles' ? 0 : 1));
    return list.find((t) => langOf(t).startsWith(p)) || list.find((t) => langOf(t).startsWith('en'))
      || list.find((t) => !langOf(t)) || list[0] || null;
  }

  /** De taal van het spoor dat nu getoond wordt ('' als onbekend), of null als uit. */
  get captionLang() {
    if (!this.#cc.on) return null;
    if (this.mode === 'native') {
      const t = this.#nativeTracks().find((x) => x.mode === 'showing' || x.mode === 'hidden');
      return t ? (t.language || '').toLowerCase() : null;
    }
    const t = this.#cc.tracks.find((x) => x.id === this.#cc.active);
    return t ? t.lang : null;
  }

  #ccApply() {
    const on = this.#cc.on;
    if (this.mode === 'native') {
      const list = this.#nativeTracks();
      const chosen = on ? this.#pick(list, (t) => (t.language || '').toLowerCase()) : null;
      // Uit: het voorkeurspoor stil meelezen (niet tonen), voor "Wat heb ik gemist?". Niet tijdens AirPlay.
      const quiet = !on && !this.video.webkitCurrentPlaybackTargetIsWireless ? this.#pick(list, (t) => (t.language || '').toLowerCase()) : null;
      // Normaal tekent de app de tekst (midden onderin, 1 of 2 regels): het spoor staat dan op
      // 'hidden'. Bij AirPlay en in het volledige scherm van iOS op 'showing': dan gaat het spoor
      // mee naar de tv of tekent Safari het zelf.
      const wireless = !!this.video.webkitCurrentPlaybackTargetIsWireless;
      const show = wireless || this.#fs;
      if (wireless && chosen && chosen !== this.#shown) {
        // Andere taal tijdens AirPlay: eerst alles uit en dan de nieuwe aan, zodat de tv de wissel ziet.
        for (const t of list) t.mode = 'disabled';
        setTimeout(() => { if (this.#cc.on && chosen.mode === 'disabled') chosen.mode = 'showing'; }, 120);
      } else {
        for (const t of list) t.mode = t === chosen ? (show ? 'showing' : 'hidden') : t === quiet ? 'hidden' : 'disabled';
      }
      this.#shown = wireless ? chosen : null;
      return chosen ? { label: chosen.label, lang: chosen.language } : null;
    }
    const chosen = on ? this.#pick(this.#cc.tracks, (t) => t.lang) : null;
    this.#cc.active = chosen?.id || null;
    // Ondertitel-playlists laadt hls.js alleen als er een spoor gekozen is.
    if (this.hls?.subtitleTracks?.length) {
      const subs = this.hls.subtitleTracks;
      const by = (l) => subs.findIndex((t) => (t.lang || '').toLowerCase().startsWith(l));
      // Ook als de ondertiteling uit staat laden we het spoor (zonder te tonen): dan kan
      // "Wat heb ik gemist?" de laatste minuten samenvatten.
      const i = [by(this.#cc.prefer), by('en'), 0].find((x) => x >= 0);
      this.hls.subtitleDisplay = on;
      this.hls.subtitleTrack = i;
    }
    return chosen ? { label: chosen.label, lang: chosen.lang } : null;
  }

  /** De tekst die nu in beeld hoort, of ''. `map` past elke regel aan (bijvoorbeeld vertalen). */
  captionText(map = (x) => x) {
    if (!this.#cc.on) return '';
    if (this.mode === 'native') {
      const t = this.#nativeTracks().find((x) => x.mode === 'hidden');
      return t ? tidyCaptions([...(t.activeCues || [])].sort((a, b) => a.startTime - b.startTime).map((c) => map(c.text))) : '';
    }
    if (this.mode !== 'buffer') return '';
    const t = this.#cc.tracks.find((x) => x.id === this.#cc.active);
    if (!t) return '';
    const now = this.video.currentTime;
    return tidyCaptions(t.cues.filter((x) => x.start <= now && now < x.end).sort((a, b) => a.start - b.start).map((c) => map(c.text)));
  }

  /** De regels van nu tot `ahead` seconden verder (om alvast te vertalen). */
  upcomingCaptions(ahead = 30) {
    if (!this.#cc.on) return [];
    const now = this.video.currentTime;
    if (this.mode === 'native') {
      const t = this.#nativeTracks().find((x) => x.mode === 'hidden' || x.mode === 'showing');
      return t ? [...(t.cues || [])].filter((c) => c.endTime >= now && c.startTime <= now + ahead).map((c) => c.text) : [];
    }
    const t = this.#cc.tracks.find((x) => x.id === this.#cc.active);
    return t ? t.cues.filter((c) => c.end >= now && c.start <= now + ahead).map((c) => c.text) : [];
  }

  /** De ondertitelregels van de laatste `sec` seconden (ook als de ondertiteling uit staat). */
  recentCaptions(sec = 300) {
    const now = this.video.currentTime;
    const keep = (start) => start >= now - sec && start <= now + 1;
    const dedupe = (lines) => lines.map((x) => String(x || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()).filter((x, i, a) => x && x !== a[i - 1]);
    if (this.mode === 'native') {
      const t = this.#nativeTracks().find((x) => x.mode === 'hidden' || x.mode === 'showing');
      return t ? dedupe([...(t.cues || [])].filter((c) => keep(c.startTime)).sort((a, b) => a.startTime - b.startTime).map((c) => c.text)) : [];
    }
    if (this.mode !== 'buffer') return [];
    const withCues = this.#cc.tracks.filter((t) => t.cues.length);
    const t = withCues.find((x) => x.id === this.#cc.active) || this.#pick(withCues, (x) => x.lang);
    return t ? dedupe(t.cues.filter((c) => keep(c.start)).sort((a, b) => a.start - b.start).map((c) => c.text)) : [];
  }

  #onNativeError() {
    if (this.mode !== 'native') return;
    // Lukt het niet via de ondertitelserver? Dan de zender rechtstreeks, zonder die server.
    if (this.ccServer && this.#src && this.#src !== this.url && this.#src.startsWith(this.ccServer)) {
      this.#tvFailed = this.url;
      this.#loadNative(this.url);
      return;
    }
    this.#next();
  }

  // ---------- Ondertitelserver (eigen Cloudflare Worker, zie worker/ondertitels.js) ----------
  // Bij AirPlay tekent de tv de ondertiteling zelf. Via de server krijgt de tv één spoor in de
  // gekozen taal, onderin beeld; CEA-608-bijschriften worden daar gewone ondertitels.
  ccServer = '';
  tvChoice = null;
  #src = '';
  #tvFailed = '';

  #tvSrc(url) {
    const s = (this.ccServer || '').replace(/\/+$/, '');
    if (!s || !url || !this.#cc.on || this.channel?.radio || this.#tvFailed === url) return url;
    if (!/^https?:\/\//i.test(url) || /\.(mp3|aac|m4a|ogg)(\?|$)/i.test(url)) return url;
    // tvChoice (van de app): taal en of de server vertaalt (t=1 altijd, t=a als de zender de taal niet heeft).
    const c = this.tvChoice || { lang: (this.#cc.prefer || 'en').slice(0, 2), t: '' };
    return `${s}/m3u8?l=${encodeURIComponent(c.lang)}${c.t ? `&t=${c.t}` : ''}&u=${encodeURIComponent(url)}`;
  }

  /** Gaat de tv nu via de ondertitelserver? */
  get viaCcServer() { return !!this.ccServer && this.#src.startsWith(this.ccServer.replace(/\/+$/, '')); }


  #next() {
    if (this.channel && this.urlIndex < this.channel.urls.length - 1) {
      this.urlIndex++;
      this.#load(false);
    } else {
      this.#teardown();
      this.#emit('failed');
    }
  }

  #teardown() {
    if (this.hls) { this.hls.destroy(); this.hls = null; }
    this.#cc.tracks = []; this.#cc.active = null;
    this.#src = ''; this.#shown = null;
    const v = this.video;
    // hls.js zet op iOS (ManagedMediaSource) <source>-elementen en
    // disableRemotePlayback; ruim dat op zodat AirPlay weer kan.
    v.querySelectorAll('source').forEach((s) => s.remove());
    v.disableRemotePlayback = !!this.mirrorOnly;
    v.removeAttribute('src');
    v.load();
    this.mode = 'idle';
    this.liveOffset = 0; // elke nieuwe bron (ook fallback/AirPlay) opnieuw meten
    this.needBaseline = true;
  }

  stop() { this.#teardown(); this.channel = null; }

  // Bereik waarin gespoeld kan worden: [start, liveEdge].
  range() {
    const v = this.video;
    let start = Infinity, end = -Infinity;
    const take = (r) => { for (let i = 0; i < r.length; i++) { start = Math.min(start, r.start(i)); end = Math.max(end, r.end(i)); } };
    if (this.mode === 'buffer') {
      take(v.buffered);
      // Biedt de omroep zelf een terugkijkvenster, dan kan hls.js ook daarin spoelen.
      const frags = (this.hls?.latestLevelDetails || this.hls?.levels?.[this.hls.currentLevel]?.details)?.fragments;
      if (frags?.length && isFinite(frags[0].start) && isFinite(end)) start = Math.min(start, frags[0].start);
      const live = this.hls?.liveSyncPosition;
      if (live != null) end = Math.max(end, live);
    } else {
      take(v.seekable);
    }
    if (!isFinite(start) || !isFinite(end) || end - start < 1) return null;
    return { start, end };
  }

  // Seconden achter het live-punt. In de bufferstand is dat hls.js'
  // liveSyncPosition (waar "Live" naartoe springt), niet het einde van de
  // buffer: die loopt tijdens pauze een paar segmenten verder vooruit.
  #rawBehind() {
    const r = this.range();
    if (!r) return 0;
    const live = this.mode === 'buffer' && this.hls?.liveSyncPosition != null ? this.hls.liveSyncPosition : r.end;
    return Math.max(0, live - this.video.currentTime);
  }

  behindLive() { return Math.max(0, this.#rawBehind() - this.liveOffset); }

  isLive() { return this.behindLive() < LIVE_THRESHOLD; }

  seekTo(t) {
    const r = this.range();
    if (!r) return;
    this.video.currentTime = Math.min(Math.max(t, r.start), r.end - 1);
  }

  seekBy(delta) { this.seekTo(this.video.currentTime + delta); }

  // Programma vanaf het begin: `ago` seconden terug vanaf live (zoals de kijker
  // live ziet). Kan het niet zo ver terug, dan naar het vroegste punt.
  // Geeft { ok, short } terug: short = hoeveel seconden er ontbreken.
  startOver(ago) {
    const r = this.range();
    if (!r) return null;
    const live = this.mode === 'buffer' && this.hls?.liveSyncPosition != null ? this.hls.liveSyncPosition : r.end;
    const target = live - this.liveOffset - ago;
    const earliest = r.start + 2;
    this.video.currentTime = Math.min(Math.max(target, earliest), r.end - 1);
    this.video.play().catch(() => {});
    return { ok: target >= earliest, short: Math.max(0, earliest - target) };
  }

  goLive() {
    const r = this.range();
    if (this.mode === 'buffer' && this.hls?.liveSyncPosition != null) this.video.currentTime = this.hls.liveSyncPosition;
    else if (r) this.video.currentTime = Math.max(r.start, r.end - Math.max(3, this.liveOffset));
    this.video.play().catch(() => {});
  }

  togglePlay() {
    if (this.video.paused) this.video.play().catch(() => {}); else this.video.pause();
  }

  // Open de AirPlay-keuzelijst direct binnen de tik (Safari weigert hem na een
  // await). De bron wordt hier niet gewisseld: dat gaf een leeg video-element,
  // waarop iOS alleen geluid koos. De wissel naar de directe stream gebeurt
  // zodra AirPlay actief is (zie de listener in de constructor).
  airplay() {
    const v = this.video;
    if (!v.webkitShowPlaybackTargetPicker) return false;
    this.setMirrorOnly(false);
    v.webkitShowPlaybackTargetPicker();
    return true;
  }
}

// Google Cast: de Android-tegenhanger van AirPlay (Chromecast, Google TV, Android TV
// en tv's met ingebouwde Chromecast). Werkt in Chrome en Edge op Android en de computer.
// Geeft direct een object terug; `status` wordt 'ready' zodra de Cast-bibliotheek geladen is,
// of 'unsupported' als deze browser geen Cast kent.
export function setupCast() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const listeners = new Set();
  const api = {
    status: ios ? 'ios' : 'loading',
    connected: false,
    deviceName: '',
    hasDevices: false, // Chrome ziet een Chromecast of Google TV op het wifi-netwerk
    onChange(cb) { listeners.add(cb); },
    request() { return Promise.reject(new Error('unsupported')); },
    stop() {},
    cast() {},
    togglePause() {},
    mute() {},
    isMuted: () => false,
  };
  const emit = () => listeners.forEach((cb) => cb(api));
  if (ios) return api;
  // Alleen Chromium-browsers ondersteunen de Cast-bibliotheek (Samsung Internet, Firefox en Opera niet).
  const chromium = /Chrome\//.test(ua) && !/SamsungBrowser|Firefox|OPR\/|YaBrowser/.test(ua);
  if (!chromium) { api.status = 'unsupported'; return api; }

  const fail = setTimeout(() => { if (api.status === 'loading') { api.status = 'unsupported'; emit(); } }, 10000);
  window.__onGCastApiAvailable = (ok) => {
    clearTimeout(fail);
    if (!ok) { api.status = 'unsupported'; emit(); return; }
    const ctx = cast.framework.CastContext.getInstance();
    ctx.setOptions({
      receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
      autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
    });
    const player = new cast.framework.RemotePlayer();
    const controller = new cast.framework.RemotePlayerController(player);
    const update = () => {
      const session = ctx.getCurrentSession();
      const connected = !!session && ctx.getCastState() === cast.framework.CastState.CONNECTED;
      const name = connected ? (session.getCastDevice()?.friendlyName || '') : '';
      const seen = ctx.getCastState() !== cast.framework.CastState.NO_DEVICES_AVAILABLE;
      if (connected !== api.connected || name !== api.deviceName || seen !== api.hasDevices) {
        api.connected = connected;
        api.deviceName = name;
        api.hasDevices = seen;
        emit();
      }
    };
    Object.assign(api, {
      status: 'ready',
      request: () => ctx.requestSession(),
      stop: () => ctx.endCurrentSession(true),
      togglePause: () => controller.playOrPause(),
      // Ondertiteling op de tv: de tekstsporen die de ontvanger in de stream vindt.
      setCaptions(on, lang = 'nl') {
        const media = ctx.getCurrentSession()?.getMediaSession?.();
        const tracks = (media?.media?.tracks || []).filter((t) => t.type === chrome.cast.media.TrackType.TEXT);
        if (!media || !tracks.length) return false;
        const pick = tracks.find((t) => (t.language || '').toLowerCase().startsWith(lang))
          || tracks.find((t) => (t.language || '').toLowerCase().startsWith('en')) || tracks[0];
        media.editTracksInfo(new chrome.cast.media.EditTracksInfoRequest(on ? [pick.trackId] : []), () => {}, () => {});
        return true;
      },
      isPaused: () => player.isPaused,
      // Het geluid van de tv zelf.
      isMuted: () => !!player.isMuted,
      mute(on) { if (!!player.isMuted !== !!on) controller.muteOrUnmute(); },
      cast(channel, url = channel?.urls?.[0]) {
        const session = ctx.getCurrentSession();
        if (!session || !url) return Promise.resolve(false);
        const type = /\.m3u8(\?|$)/i.test(url) || !channel.radio ? 'application/x-mpegURL' : /aac/i.test(url) ? 'audio/aac' : 'audio/mpeg';
        const info = new chrome.cast.media.MediaInfo(url, type);
        info.streamType = chrome.cast.media.StreamType.LIVE;
        info.metadata = new chrome.cast.media.GenericMediaMetadata();
        info.metadata.title = channel.name;
        if (channel.logo) info.metadata.images = [new chrome.cast.Image(channel.logo)];
        return session.loadMedia(new chrome.cast.media.LoadRequest(info)).then(() => true, () => false);
      },
    });
    ctx.addEventListener(cast.framework.CastContextEventType.CAST_STATE_CHANGED, update);
    ctx.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, update);
    controller.addEventListener(cast.framework.RemotePlayerEventType.IS_PAUSED_CHANGED, emit);
    controller.addEventListener(cast.framework.RemotePlayerEventType.IS_MUTED_CHANGED, emit);
    emit();
    update();
  };
  const s = document.createElement('script');
  s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
  s.onerror = () => { clearTimeout(fail); api.status = 'unsupported'; emit(); };
  document.head.appendChild(s);
  return api;
}
