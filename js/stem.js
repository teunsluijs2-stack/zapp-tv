// Praat tegen Tony: "Hé Tony, zet MTV aan", "iets grappigs", "volgende", "ondertiteling aan".
// Gebruikt de spraakherkenning van de browser (Chrome, Edge, Safari). Tony TV zelf stuurt geen
// geluid ergens heen; de browser doet de herkenning (bij Chrome via Google, bij Safari via Apple).

const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Rec;

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/&/g, ' and ').replace(/[^a-z0-9+]+/g, ' ').trim();

const WAKE = /^(h[eé]+ ?|hey |hi |oke? |okay |ok |hallo )?tony[,!.]?\s*/i;
const FILLER = /\b(zet|zetten|doe|aan|op|naar|kijk|kijken|wil|ik|graag|even|eens|de|het|een|maar|mag|kan|je|jij|alsjeblieft|aub|svp|tv|put|on|turn|switch|to|play|watch|i|want|please|the|a|show|me|let s|lets|go)\b/g;
const NUMS = {
  een: 1, één: 1, twee: 2, drie: 3, vier: 4, vijf: 5, zes: 6, zeven: 7, acht: 8, negen: 9, tien: 10, elf: 11, twaalf: 12,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
};
// Stemmingen herkennen aan gewone woorden.
const MOOD_WORDS = [
  ['xmas', /kerst|christmas|xmas/], ['spooky', /griezel|halloween|spooky|eng\b|scary/],
  ['laugh', /grappig|lachen|lollig|humor|comedy|funny|laugh/], ['relax', /rustig|ontspan|chill|relax|calm|kalm/],
  ['learn', /leren|leerzaam|docu|wetenschap|learn|science|interesting|interessant/], ['thrill', /spannend|thrill|exciting|misdaad|crime|actie\b|action/],
  ['love', /liefde|romantisch|romantic|romance|\blove\b/], ['music', /muziek|music/], ['kids', /kinder|kids|tekenfilm|cartoon/],
  ['sport', /sport|voetbal|football|soccer/],
];

/**
 * Zet gesproken tekst om in een opdracht: { act, n?, q?, text }.
 * act: zap, play, pause, live, mute, unmute, vol, cc, teletext, surprise, autozap, num, mood, channel.
 */
export function parseCommand(raw) {
  const said = String(raw || '').trim().replace(WAKE, '');
  const t = norm(said);
  const has = (re) => re.test(t);
  if (!t) return null;
  if (has(/^(volgende|next)( zender| channel)?$|^(zap|zappen) (verder|door)$/)) return { act: 'zap', n: 1 };
  if (has(/^(vorige|previous|terug)( zender| channel)?$/)) return { act: 'zap', n: -1 };
  if (has(/(stop|hou op|stop met) (met )?zappen|stop zapping/)) return { act: 'autozap', n: 0 };
  if (has(/zap (jij|maar|voor me|voor mij|for me)|tony zapt|blijf zappen|keep zapping|zapmodus/)) return { act: 'autozap', n: 1 };
  if (has(/^(pauze|pauzeer|pause|stop|wacht)$/)) return { act: 'pause' };
  if (has(/^(verder|doorgaan|ga door|play|resume|afspelen|speel af|start)$/)) return { act: 'play' };
  if (has(/^(naar )?live$|^(go )?live$/)) return { act: 'live' };
  if (has(/geluid uit|^mute$|^stil$|zet het geluid uit/)) return { act: 'mute' };
  if (has(/geluid aan|^unmute$/)) return { act: 'unmute' };
  if (has(/harder|louder|volume (omhoog|up)|meer geluid/)) return { act: 'vol', n: 20 };
  if (has(/zachter|quieter|softer|volume (omlaag|down)|minder geluid/)) return { act: 'vol', n: -20 };
  if (has(/ondertitel|subtitle|caption|\bcc\b/)) return { act: 'cc', n: has(/\b(uit|off)\b/) ? 0 : has(/\b(aan|on)\b/) ? 1 : -1 };
  if (has(/teletekst|teletext|tekst tv/)) return { act: 'teletext' };
  if (has(/verras|surprise|iets anders|something else|maakt niet uit|whatever/)) return { act: 'surprise' };
  const num = t.match(/\b(?:zender|kanaal|channel|nummer|number|nr)\s+(\d{1,4}|[a-z]+)\b/) || t.match(/^(\d{1,4})$/);
  if (num) { const n = /^\d+$/.test(num[1]) ? Number(num[1]) : NUMS[num[1]]; if (n) return { act: 'num', n }; }
  return { act: 'channel', q: t.replace(FILLER, ' ').replace(/\s+/g, ' ').trim(), text: said, mood: MOOD_WORDS.find(([, re]) => re.test(t))?.[0] || null };
}

/** De zender die het best past bij wat er gezegd is: { c, score } of null. */
export function bestChannel(q, channels) {
  const want = norm(q);
  if (want.length < 2) return null;
  const tight = want.replace(/ /g, '');
  let best = null;
  let top = 0;
  for (const c of channels) {
    const name = norm(c.name);
    const nameT = name.replace(/ /g, '');
    let s = 0;
    // Ook de andere schrijfwijzen: "BBC 2" is BBC Two.
    if (name === want || nameT === tight || c.aliases?.some((a) => norm(a).replace(/ /g, '') === tight)) s = 100;
    else if (tight.length >= 3 && nameT.startsWith(tight)) s = 85 - Math.min(20, nameT.length - tight.length);
    else if (tight.length >= 3 && nameT.includes(tight)) s = 72 - Math.min(20, nameT.length - tight.length);
    else if (nameT.length >= 3 && tight.includes(nameT)) s = 60 + Math.min(20, nameT.length);
    else {
      const a = new Set(want.split(' ').filter((w) => w.length > 2));
      const b = name.split(' ').filter((w) => w.length > 2);
      const hit = b.filter((w) => a.has(w)).length;
      if (hit) s = 40 + 15 * hit - 3 * (b.length - hit);
    }
    if (s > top) { top = s; best = c; }
  }
  return top >= 55 ? { c: best, score: top } : null;
}

/** Luistert één zin; `onText(alternatieven)` krijgt wat er gezegd is. */
export function setupStem({ button, input, L, lang, toast, store, onText }) {
  if (!Rec || !button) { if (button) button.hidden = true; return null; }
  button.hidden = false;
  let rec = null;
  let placeholder = '';
  const stop = () => { try { rec?.stop(); } catch { /* al gestopt */ } };
  function reset() {
    button.classList.remove('on');
    button.setAttribute('aria-pressed', 'false');
    if (placeholder) { input.placeholder = placeholder; placeholder = ''; }
    rec = null;
  }
  function listen() {
    if (rec) { stop(); return; }
    if (!store.get('voiceNote', false)) {
      store.set('voiceNote', true);
      toast(L('Praat tegen Tony: je browser herkent wat je zegt (bij Chrome via Google, bij Safari via Apple).', 'Talk to Tony: your browser recognises what you say (Chrome via Google, Safari via Apple).'));
    }
    rec = new Rec();
    rec.lang = lang() === 'en' ? 'en-GB' : 'nl-NL';
    rec.interimResults = true;
    rec.maxAlternatives = 3;
    rec.continuous = false;
    placeholder = input.placeholder;
    input.placeholder = L('Zeg bijvoorbeeld "zet MTV aan" of "iets grappigs"', 'Say for example "put on MTV" or "something funny"');
    button.classList.add('on');
    button.setAttribute('aria-pressed', 'true');
    let done = false;
    rec.onresult = (e) => {
      const r = e.results[e.results.length - 1];
      input.placeholder = `"${r[0].transcript}"`;
      if (r.isFinal && !done) { done = true; onText([...r].map((a) => a.transcript)); }
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast(L('Geef je browser toegang tot de microfoon om tegen Tony te praten.', 'Allow microphone access in your browser to talk to Tony.'));
      else if (e.error === 'no-speech') toast(L('Ik hoorde niets. Tik op de microfoon en praat maar.', 'I did not hear anything. Tap the microphone and talk.'));
      else if (e.error !== 'aborted') toast(L('Spraak werkt nu even niet.', 'Speech is not working right now.'));
    };
    rec.onend = reset;
    try { rec.start(); } catch { reset(); }
  }
  button.onclick = listen;
  return { listen, stop };
}
