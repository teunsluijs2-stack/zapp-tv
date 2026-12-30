// Praat tegen Tony: "Hé Tony, zet MTV aan", "iets grappigs", "volgende", "ondertiteling aan".
// Gebruikt de spraakherkenning van de browser (Chrome, Edge, Safari). Tony TV zelf stuurt geen
// geluid ergens heen; de browser doet de herkenning (bij Chrome via Google, bij Safari via Apple).
// Werkt die niet (zoals soms in de app op het beginscherm van een iPhone), dan kan het met de
// microfoon op het toetsenbord.

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
const touch = !!window.matchMedia?.('(pointer: coarse)').matches;
export const canListen = !!Rec || touch;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9+]+/g, ' ').trim();

const WAKE = /^(?:(?:he+y?|hee|hi|hai|hoi|oke?|okay|ok|hallo|hello|dag)\s+)?(?:tony|toni|tonny|tonnie|tonie|antoni)(?:\s+tv)?\b\s*/;
// Beleefdheid en opvulling aan het begin en eind; voor opdrachten zoals "ga maar naar de volgende zender".
const POLITE = /\b(kun|kan|wil|zou|je|jij|alsjeblieft|aub|svp|even|eens|maar|nu|graag|ga|naar|de|het|een|mij|me|voor|dan|please|can|could|would|you|now|the|to|go|a)\b/g;
const FILLER = /\b(zet|zetten|aanzetten|opzetten|doe|aan|op|naar|kijk|kijken|wil|ik|graag|even|eens|de|het|een|maar|mag|kan|kun|je|jij|we|wij|ga|nu|alsjeblieft|aub|svp|tv|zender|kanaal|open|toon|laat|zien|zoek|zoeken|vind|put|on|turn|switch|to|play|watch|i|want|please|the|a|show|me|let s|lets|go|channel|find|search|for|can|you)\b/g;

const UNITS = { een: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const NUMS = { ...UNITS, tien: 10, elf: 11, twaalf: 12, dertien: 13, veertien: 14, vijftien: 15, zestien: 16, zeventien: 17, achttien: 18, negentien: 19, ten: 10, eleven: 11, twelve: 12 };
const TENS = { twintig: 20, dertig: 30, veertig: 40, vijftig: 50, zestig: 60, zeventig: 70, tachtig: 80, negentig: 90 };
function number(w) {
  if (/^\d+$/.test(w)) return Number(w);
  if (NUMS[w] || TENS[w]) return NUMS[w] || TENS[w];
  const m = w.match(/^(een|twee|drie|vier|vijf|zes|zeven|acht|negen)en(\w+)$/);
  return m && TENS[m[2]] ? UNITS[m[1]] + TENS[m[2]] : 0;
}

// Hoe de herkenning afkortingen soms opschrijft, en "npo een", "rtl vier" als cijfer.
const SOUNDS = [
  [/\b(en ?pee ?(oo?|o)|n p o|mpo)\b/g, 'npo'], [/\b(er ?tee? ?el|r t l)\b/g, 'rtl'], [/\b(es ?bee ?es|s b s)\b/g, 'sbs'],
  [/\b(bee ?bee ?(cee|see|c)|b b c|bibisi)\b/g, 'bbc'], [/\b(em ?tee ?vee|m t v)\b/g, 'mtv'], [/\b(cee|see) ?en ?en\b/g, 'cnn'],
  [/\b(set|zet) ?(dee? ?ef|df)\b/g, 'zdf'], [/\b(tee ?el ?(cee|see)|t l c)\b/g, 'tlc'], [/\bnet (vijf|five)\b/g, 'net 5'], [/\ba ?t (vijf|five|5)\b/g, 'at5'],
];
const BRAND_NUM = /\b(npo|nederland|rtl|sbs|net|bbc|espn|eurosport|sport|canvas|itv|swr|wdr) (een|twee|drie|vier|vijf|zes|zeven|acht|negen|one|two|three|four|five|six|seven|eight|nine)\b/g;
function tidy(raw) {
  let t = norm(raw).replace(WAKE, '');
  for (const [re, to] of SOUNDS) t = t.replace(re, to);
  return t.replace(BRAND_NUM, (_, b, n) => `${b} ${UNITS[n]}`).trim();
}

// Stemmingen herkennen aan gewone woorden.
const MOOD_WORDS = [
  ['xmas', /kerst|christmas|xmas/], ['spooky', /griezel|halloween|spooky|eng\b|scary/],
  ['laugh', /grappig|lachen|lollig|humor|comedy|funny|laugh/], ['relax', /rustig|ontspan|chill|relax|calm|kalm/],
  ['learn', /\bleren\b|leerzaam|docu|wetenschap|\blearn|science|interesting|interessant/], ['thrill', /spannend|thrill|exciting|misdaad|crime|actie\b|\baction/],
  ['love', /liefde|romantisch|romantic|romance|\blove\b/], ['music', /muziek|music/], ['kids', /kinder|\bkids\b|tekenfilm|cartoon/],
  ['sport', /sport|voetbal|football|soccer/],
];

/**
 * Zet gesproken tekst om in een opdracht: { act, n?, q?, text }.
 * act: zap, play, pause, live, mute, unmute, vol, cc, teletext, fun, surprise, autozap, num, view, off, what, channel.
 */
export function parseCommand(raw) {
  const t = tidy(raw);
  if (!t) return null;
  const has = (re) => re.test(t);
  const k = t.replace(POLITE, ' ').replace(/\s+/g, ' ').trim();
  const is = (re) => re.test(k);
  if (is(/^(volgende|next|verder zappen|zap verder|zap door|zap|zappen)( zender| kanaal| channel| een)?$/)) return { act: 'zap', n: 1 };
  if (is(/^(terug vorige|vorige terug|wissel( terug)?|zap terug|laatste|switch back|back previous|(back )?last)( zender| kanaal| channel)?$/)) return { act: 'swap' };
  if (has(/reclame ?wacht|reclame|commercials?\b|ad break/)) return { act: 'ads' };
  if (is(/^(vorige|previous|terug|back)( zender| kanaal| channel)?$/)) return { act: 'zap', n: -1 };
  if (has(/(stop|hou op|stop met) (met )?zappen|stop zapping/)) return { act: 'autozap', n: 0 };
  if (has(/zap (jij|maar|voor me|voor mij|for me)|tony zapt|blijf zappen|keep zapping|zapmodus/)) return { act: 'autozap', n: 1 };
  if (is(/^(zet )?(tv|televisie|alles|tony|turn tv|turn off tv)( (uit|off))$|^turn off( tv)?$|^stop( met)? (kijken|watching)$|^zet uit$/)) return { act: 'off' };
  if (is(/^((zet )?(op )?pauze|pauzeer|pause|stop|wacht)$/)) return { act: 'pause' };
  if (is(/^(verder|verder kijken|kijk verder|doorgaan|door|play|resume|continue|afspelen|speel af|speel verder|start)$/)) return { act: 'play' };
  if (is(/^(terug )?live( kijken)?$/)) return { act: 'live' };
  if (has(/geluid (uit|weg)|^mute$|^stil$|^dempen$|^demp\b|sound off|^be quiet$/)) return { act: 'mute' };
  if (has(/geluid (weer )?aan|^unmute$|sound on/)) return { act: 'unmute' };
  if (has(/\bharder\b|\blouder\b|volume (omhoog|up)|meer geluid|turn it up/)) return { act: 'vol', n: 20 };
  if (has(/\bzachter\b|\bstiller\b|quieter|\bsofter\b|volume (omlaag|down)|minder geluid|turn it down/)) return { act: 'vol', n: -20 };
  if (has(/ondertitel|subtitle|caption|\bcc\b/)) return { act: 'cc', n: has(/\b(uit|off)\b/) ? 0 : has(/\b(aan|on)\b/) ? 1 : -1 };
  if (has(/bingo/)) return { act: 'fun', q: 'bingo' };
  if (has(/quiz/)) return { act: 'fun', q: 'quiz' };
  if (has(/wereldreis|world trip|paspoort/)) return { act: 'fun', q: 'reis' };
  if (has(/reisradar|travel radar|wereldkaart|world map/)) return { act: 'fun', q: 'radar' };
  if (has(/tijdmachine|time machine/)) return { act: 'fun', q: 'tijd', n: Number(/\b(19[5-9]\d|20\d\d)\b/.exec(t)?.[1]) || 0 };
  if (has(/teletekst|teletext|tekst tv/)) return { act: 'teletext' };
  if (has(/^verras|\bverras me|^surprise|iets anders|something else|maakt niet uit|whatever/)) return { act: 'surprise' };
  if (is(/^(wat (is dit|kijk ik|is dit voor (zender|programma)|is er op|is op)|what (is this|s this|am i watching))\b/)) return { act: 'what' };
  const view = k.replace(/^(open|toon|laat|show)\s+/, '').replace(/\s+(zien|openen)$/, '').match(/^(mijn |my )?(tv gids|gids|guide|favorieten|favourites|favorites|instellingen|settings)$/);
  if (view) return { act: 'view', q: /gids|guide/.test(view[2]) ? 'guide' : /^fav/.test(view[2]) ? 'fav' : 'settings' };
  const num = t.match(/\b(?:zender|kanaal|channel|nummer|number|nr)\s+(\d{1,4}|[a-z]+)\b/) || k.match(/^(?:zet )?(\d{1,4})(?: aan)?$/) || k.match(/^([a-z]+)$/);
  const n = num && number(num[1]);
  if (n) return { act: 'num', n };
  return {
    act: 'channel', q: t.replace(FILLER, ' ').replace(/\s+/g, ' ').trim() || t, text: String(raw || '').trim(),
    mood: MOOD_WORDS.find(([, re]) => re.test(t))?.[0] || null,
    open: /^(open|toon|laat|show|ga naar|go to)\b/.test(t), search: /^(zoek|search|find|vind)\b/.test(t),
  };
}

// Zo klinkt het ongeveer: "nesjonal djiografik" en "national geographic" komen dicht bij elkaar.
const sound = (s) => s.replace(/tional/g, 'sjonal').replace(/tion/g, 'sjon').replace(/ph/g, 'f').replace(/geo|djio|dzjio/g, 'zjio')
  .replace(/sch|sh|ch/g, 'sj').replace(/ck|qu|q|c(?![eiy])/g, 'k').replace(/c/g, 's').replace(/x/g, 'ks').replace(/z/g, 's').replace(/th/g, 't')
  .replace(/oo|ou|oe/g, 'u').replace(/ee|ea|ie|y|ij|ei/g, 'i').replace(/w/g, 'v').replace(/h/g, '').replace(/d\b/g, 't').replace(/(.)\1+/g, '$1');

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
const alike = (a, b) => 1 - distance(a, b) / Math.max(a.length, b.length, 1);
const words = (s) => s.split(' ').filter((w) => w && !/^(tv|hd|the|de|het|channel|network)$/.test(w));

// Cijfers moeten kloppen: "RTL 5" mag nooit RTL 4 worden.
const digits = (s) => (s.match(/\d+/g) || []).join();
function scoreName(want, wantS, name) {
  const a = want.replace(/ /g, '');
  const b = name.replace(/ /g, '');
  if (!b) return 0;
  if (a === b) return 100;
  const dig = digits(want);
  if (dig && dig !== digits(name)) return 0;
  const wa = words(want);
  const wb = words(name);
  if (wa.length && wa.join('') === wb.join('')) return 96;
  let s = 0;
  if (a.length >= 3 && b.startsWith(a)) s = 88 - Math.min(24, 2 * (b.length - a.length));
  // Een hele zendernaam in een langere zin: "doe BBC News maar vanavond".
  if (b.length >= 3 && ` ${want} `.includes(` ${name} `)) s = Math.max(s, 78 + Math.min(12, b.length));
  if (a.length >= 4) {
    const close = Math.max(alike(a, b), alike(wantS, sound(b)) - 0.04);
    if (close >= 0.62) s = Math.max(s, Math.round(close * 100) - 4);
  }
  if (wa.length && wb.length) {
    const hit = wb.filter((w) => wa.some((v) => v === w || (w.length > 3 && v.length > 3 && alike(sound(v), sound(w)) >= 0.75))).length;
    s = Math.max(s, Math.round((88 * 2 * hit) / (wa.length + wb.length)));
  }
  return s;
}

/** De zenders die op `q` lijken, beste eerst: [{ c, score }]. 100 is precies, vanaf 72 vrij zeker. */
export function rankChannels(q, channels) {
  const want = norm(q);
  if (want.length < 2) return [];
  const wantS = sound(want.replace(/ /g, ''));
  const out = [];
  for (const c of channels) {
    let score = scoreName(want, wantS, norm(c.name));
    // Ook de andere schrijfwijzen: "BBC 2" is BBC Two.
    for (const a of c.aliases || []) score = Math.max(score, scoreName(want, wantS, norm(a)) - 1);
    if (score >= 45) out.push({ c, score });
  }
  return out.sort((x, y) => y.score - x.score || x.c.name.length - y.c.name.length);
}

const MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';

/**
 * De microfoonknop met een klein paneel: laat zien wat Tony hoort, en bij twijfel een paar keuzes.
 * `onText(alternatieven)` voert uit en geeft { ok }, { again } of { text, suggest } terug.
 * `quiet()` zet het tv-geluid uit en geeft een functie terug die het weer aanzet.
 */
export function setupStem({ button, L, lang, store, onText, quiet }) {
  if (!canListen || !button) { if (button) button.hidden = true; return null; }
  button.hidden = false;
  let panel = null;
  let session = null;
  let keyboard = !Rec; // spraakherkenning werkt hier niet: dicteren via het toetsenbord

  function open() {
    if (panel) return;
    panel = document.createElement('div');
    panel.className = 'stem-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', L('Praat tegen Tony', 'Talk to Tony'));
    panel.innerHTML = `<div class="stem-top"><span class="stem-dot">${MIC}</span><p class="stem-text" aria-live="polite"></p>
      <button class="icon-btn stem-close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <p class="stem-hint"></p><form class="stem-form" hidden><input type="text" autocomplete="off" enterkeyhint="go"></form><div class="stem-picks"></div>`;
    panel.querySelector('.stem-close').setAttribute('aria-label', L('Sluiten', 'Close'));
    panel.querySelector('.stem-close').onclick = close;
    panel.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      const said = panel.querySelector('input').value.trim();
      if (said) result([said]);
    };
    document.body.appendChild(panel);
  }
  function show(text, hint = '', picks = []) {
    if (!panel) return;
    panel.querySelector('.stem-text').textContent = text;
    panel.querySelector('.stem-hint').textContent = hint;
    panel.querySelector('.stem-hint').hidden = !hint;
    panel.querySelector('.stem-picks').replaceChildren(...picks.map((p) => {
      const b = document.createElement('button');
      b.className = `pill${p.main ? ' primary' : ''}`;
      b.textContent = p.label;
      b.onclick = p.go;
      return b;
    }));
  }
  const again = () => ({ label: L('Nog eens', 'Try again'), main: true, go: listen });
  const typing = () => ({ label: L('Typ of dicteer', 'Type or dictate'), go: type });

  function close() {
    session?.abort();
    session = null;
    panel?.remove();
    panel = null;
    button.classList.remove('on');
    button.setAttribute('aria-pressed', 'false');
  }
  function result(alts) {
    const r = onText(alts) || { ok: true };
    if (r.ok) { close(); return; }
    // Alleen "Hé Tony": gewoon doorluisteren.
    if (r.again) { if (keyboard) type(); else listen(); return; }
    show(L(`Ik verstond "${r.text}".`, `I heard "${r.text}".`), r.suggest.length > 1 ? L('Bedoel je een van deze?', 'Did you mean one of these?') : '',
      [...r.suggest.map((s) => ({ label: s.label, go: () => { close(); s.go(); } })), ...(keyboard ? [] : [{ ...again(), main: false }])]);
  }

  // Dicteren of typen: de microfoon op het toetsenbord werkt overal.
  function type() {
    session?.abort();
    session = null;
    open();
    panel.classList.remove('listening');
    show(L('Zeg of typ wat je wilt zien', 'Say or type what you want to watch'), touch ? L('Tik op de microfoon van je toetsenbord en praat.', 'Tap the microphone on your keyboard and talk.') : '');
    const form = panel.querySelector('form');
    form.hidden = false;
    panel.classList.add('typing'); // bovenaan, zodat het toetsenbord er niet overheen valt
    const inp = form.querySelector('input');
    inp.value = '';
    inp.placeholder = L('zet MTV aan', 'put on MTV');
    inp.focus();
  }

  function listen(retry = false) {
    if (keyboard) { type(); return; }
    session?.abort();
    open();
    panel.querySelector('form').hidden = true;
    panel.classList.remove('typing');
    panel.classList.add('listening');
    button.classList.add('on');
    button.setAttribute('aria-pressed', 'true');
    const first = !store.get('voiceNote', false);
    if (first) store.set('voiceNote', true);
    show(L('Ik luister...', 'Listening...'), first
      ? L('Je browser herkent wat je zegt (Chrome via Google, Safari via Apple).', 'Your browser recognises what you say (Chrome via Google, Safari via Apple).')
      : L('Bijvoorbeeld: "zet MTV aan", "iets grappigs" of "volgende"', 'For example: "put on MTV", "something funny" or "next"'));

    const rec = new Rec();
    const loud = quiet?.() || (() => {});
    let heard = [];
    let over = false;
    let error = '';
    let pauseT = 0;
    let endT = 0;
    rec.lang = lang() === 'en' ? 'en-GB' : 'nl-NL';
    rec.interimResults = true;
    rec.maxAlternatives = 5;
    rec.continuous = false;
    const stop = () => {
      try { rec.stop(); } catch { /* al gestopt */ }
      // Safari meldt het einde niet altijd.
      clearTimeout(endT); endT = setTimeout(finish, 1200);
    };
    const maxT = setTimeout(stop, 12e3);
    const clean = () => { over = true; clearTimeout(pauseT); clearTimeout(endT); clearTimeout(maxT); loud(); };
    session = { abort() { if (over) return; clean(); try { rec.abort(); } catch { /* al gestopt */ } } };

    function finish() {
      if (over) return;
      clean();
      session = null;
      panel?.classList.remove('listening');
      button.classList.remove('on');
      button.setAttribute('aria-pressed', 'false');
      if (heard.length) { result(heard); return; }
      if (error === 'not-allowed') {
        show(L('Tony mag de microfoon niet gebruiken.', 'Tony may not use the microphone.'), L('Sta de microfoon toe in de instellingen van je browser voor deze site.', 'Allow the microphone for this site in your browser settings.'), [typing(), { ...again(), main: false }]);
      } else if (error === 'service-not-allowed' || error === 'language-not-supported') {
        keyboard = true; // in deze app of browser bestaat de herkenning niet echt
        type();
      } else if (error && error !== 'no-speech' && error !== 'aborted') {
        show(L('Spraakherkenning werkt nu niet.', 'Speech recognition is not working right now.'), error === 'network' ? L('Controleer je internetverbinding.', 'Check your internet connection.') : '', [again(), typing()]);
      } else if (retry !== true) listen(true); // niets gehoord: één keer vanzelf opnieuw
      else show(L('Ik hoorde niets.', 'I did not hear anything.'), L('Praat vlak bij je microfoon.', 'Speak close to your microphone.'), [again(), typing()]);
    }

    rec.onresult = (e) => {
      if (over) return;
      // De hele zin: sommige browsers knippen hem in stukken. De laatste stukken bepalen de alternatieven.
      const parts = [...e.results];
      const tail = parts[parts.length - 1];
      const head = parts.slice(0, -1).map((r) => r[0].transcript).join(' ');
      // Chrome op Android herhaalt in elk stuk de hele zin.
      const join = (x) => (norm(x).startsWith(norm(head)) ? x : `${head} ${x}`).trim();
      heard = [...new Set([...tail].map((a) => join(a.transcript)).filter(Boolean))];
      if (heard[0] && panel) show(`"${heard[0]}"`);
      clearTimeout(pauseT);
      // Even stil na het praten: klaar, ook als de browser zelf blijft wachten.
      if (heard.length) pauseT = setTimeout(stop, tail.isFinal ? 250 : 1600);
    };
    rec.onerror = (e) => { error = e.error; };
    rec.onend = finish;
    try { rec.start(); } catch { error = 'start'; finish(); }
  }

  button.onclick = () => { if (panel) close(); else listen(); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel) close(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && session) close(); });
  return { listen, stop: close };
}
