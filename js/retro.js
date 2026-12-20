// Oude tv: het beeld als een bolle beeldbuis met beeldlijnen, of in zwart-wit. Alleen het beeld
// verandert; knoppen en tekst blijven scherp. Aan te zetten in Instellingen, met de toets O,
// door lang op het zendernummer te drukken, of met een geheime code: tik 1980 (oude tv) of
// 1950 (zwart-wit) in. Dezelfde code nog eens zet het beeld weer normaal.
// Daarnaast een klik-geluidje bij het zappen, zoals de draaiknop van vroeger (standaard uit).

export const RETRO_MODES = ['off', 'crt', 'bw'];
export const RETRO_CODES = { 1980: 'crt', 1950: 'bw' };

export function setupRetro({ stage, store, L, toast }) {
  let mode = RETRO_MODES.includes(store.get('retro', 'off')) ? store.get('retro', 'off') : 'off';
  const fx = document.createElement('div');
  fx.className = 'crt-fx';
  fx.setAttribute('aria-hidden', 'true');
  // Boven het beeld, onder de knoppen en de ondertiteling.
  stage.insertBefore(fx, stage.querySelector('#placeholder'));

  const names = () => ({ off: L('Normaal beeld', 'Normal picture'), crt: L('Oude tv', 'Old TV'), bw: L('Zwart-wit', 'Black and white') });
  function apply() {
    stage.classList.toggle('retro-crt', mode === 'crt');
    stage.classList.toggle('retro-bw', mode === 'bw');
  }
  function set(m, say = true) {
    mode = RETRO_MODES.includes(m) ? m : 'off';
    store.set('retro', mode);
    apply();
    if (say) toast(mode === 'off' ? L('Beeld weer normaal.', 'Picture back to normal.') : `📺 ${names()[mode]}`);
    onChange?.();
  }
  let onChange = null;
  apply();

  // Lang drukken op het zendernummer: het volgende beeld (normaal, oude tv, zwart-wit).
  const num = stage.querySelector('#osd-number');
  let hold = 0;
  let held = false;
  const down = () => { held = false; clearTimeout(hold); hold = setTimeout(() => { held = true; cycle(); navigator.vibrate?.(15); }, 650); };
  const up = () => clearTimeout(hold);
  num?.addEventListener('pointerdown', down);
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) num?.addEventListener(ev, up);
  // Na lang drukken niet ook nog het cijferblok openen.
  num?.addEventListener('click', (e) => { if (held) { held = false; e.stopImmediatePropagation(); } }, true);
  num?.addEventListener('contextmenu', (e) => e.preventDefault());

  function cycle() { set(RETRO_MODES[(RETRO_MODES.indexOf(mode) + 1) % RETRO_MODES.length]); }

  /** Geheime code ingetikt? Dan geeft dit true en zapt de app niet. */
  function code(n) {
    const m = RETRO_CODES[n];
    if (!m) return false;
    set(mode === m ? 'off' : m);
    return true;
  }

  // ---------- Klik bij het zappen ----------
  let ctx = null;
  let noise = null;
  function click() {
    if (!store.get('zapSound', false)) return;
    try {
      ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const t = ctx.currentTime + 0.01;
      // De klik van de knop: een korte tik die snel wegsterft.
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(1400, t);
      o.frequency.exponentialRampToValueAtTime(180, t + 0.035);
      g.gain.setValueAtTime(0.12, t);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.06);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.07);
      // Daarna heel even ruis, zoals tussen twee zenders.
      if (!noise) {
        const len = Math.floor(ctx.sampleRate * 0.35);
        noise = ctx.createBuffer(1, len, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      }
      const n = ctx.createBufferSource();
      n.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2600;
      f.Q.value = 0.6;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.05, t + 0.07);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      n.connect(f).connect(ng).connect(ctx.destination);
      n.start(t + 0.04);
      n.stop(t + 0.36);
    } catch { /* geen geluid mogelijk: niets aan de hand */ }
  }

  return {
    get mode() { return mode; }, set, cycle, code, click, names,
    set onChange(fn) { onChange = fn; },
  };
}
