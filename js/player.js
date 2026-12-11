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
  }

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
    const useBuffer = !forceNative && this.preferBuffer && this.canBuffer;
    this.#emit('loading', { url });
    if (useBuffer) this.#loadHls(url);
    else if (this.canNative) this.#loadNative(url);
    else if (this.canBuffer) this.#loadHls(url);
    else this.#emit('failed', { reason: 'Deze browser kan geen HLS afspelen.' });
  }

  #loadNative(url, startAt) {
    this.mode = 'native';
    const v = this.video;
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
    hls.attachMedia(this.video);
    hls.loadSource(url);
    this.video.play().catch((e) => e?.name === 'NotAllowedError' && this.#emit('needs-tap'));
    this.#emit('mode', this.mode);
  }

  #onNativeError() {
    if (this.mode === 'native') this.#next();
  }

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
    const v = this.video;
    // hls.js zet op iOS (ManagedMediaSource) <source>-elementen en
    // disableRemotePlayback; ruim dat op zodat AirPlay weer kan.
    v.querySelectorAll('source').forEach((s) => s.remove());
    v.disableRemotePlayback = false;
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

  goLive() {
    const r = this.range();
    if (this.mode === 'buffer' && this.hls?.liveSyncPosition != null) this.video.currentTime = this.hls.liveSyncPosition;
    else if (r) this.video.currentTime = Math.max(r.start, r.end - Math.max(3, this.liveOffset));
    this.video.play().catch(() => {});
  }

  togglePlay() {
    if (this.video.paused) this.video.play().catch(() => {}); else this.video.pause();
  }

  // AirPlay werkt alleen met de systeemspeler (hls.js schakelt het uit).
  // Schakel direct over en open de keuzelijst nog binnen dezelfde tik:
  // Safari weigert de keuzelijst na een await.
  airplay() {
    const v = this.video;
    if (!v.webkitShowPlaybackTargetPicker || !this.channel) return false;
    if (this.mode !== 'native') {
      this.#teardown();
      this.#loadNative(this.url);
      this.#emit('fallback', { reason: 'airplay' });
    }
    v.webkitShowPlaybackTargetPicker();
    return true;
  }
}

// Chromecast via de Google Cast Web Sender SDK. Die werkt in Chrome (Android,
// desktop), niet in Safari op iPhone. Daar gebruik je AirPlay.
export function setupCast(onReady) {
  const isChrome = /Chrome|CriOS/.test(navigator.userAgent) && !/iPhone|iPad|iPod/.test(navigator.userAgent);
  if (!isChrome) return;
  window.__onGCastApiAvailable = (ok) => {
    if (!ok) return;
    const ctx = cast.framework.CastContext.getInstance();
    ctx.setOptions({
      receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
      autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED,
    });
    onReady({
      cast(channel) {
        const session = ctx.getCurrentSession();
        if (!session || !channel?.urls?.length) return;
        const info = new chrome.cast.media.MediaInfo(channel.urls[0], 'application/x-mpegURL');
        info.streamType = chrome.cast.media.StreamType.LIVE;
        info.metadata = new chrome.cast.media.GenericMediaMetadata();
        info.metadata.title = channel.name;
        if (channel.logo) info.metadata.images = [new chrome.cast.Image(channel.logo)];
        session.loadMedia(new chrome.cast.media.LoadRequest(info)).catch(() => {});
      },
      onSession(cb) {
        ctx.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, (e) => {
          if (e.sessionState === cast.framework.SessionState.SESSION_STARTED ||
              e.sessionState === cast.framework.SessionState.SESSION_RESUMED) cb();
        });
      },
    });
  };
  const s = document.createElement('script');
  s.src = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';
  document.head.appendChild(s);
}
