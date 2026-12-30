// Zapbingo: een kaart met negen dingen om op tv te spotten. De kaart staat in de lijst onder het
// beeld (tab Beleef), zodat er niets over het beeld heen ligt en je gewoon kunt blijven zappen.
import { L } from './i18n.js';

// [teken, Nederlands, Engels]. Eerst wat je bijna overal ziet, dan wat meer geluk vraagt.
const EASY = [
  ['🎤', 'Microfoon', 'Microphone'], ['🚗', 'Auto', 'Car'], ['👓', 'Bril', 'Glasses'], ['🌳', 'Boom', 'Tree'], ['🧔', 'Baard', 'Beard'], ['👔', 'Stropdas', 'Tie'],
  ['🎩', 'Hoed of pet', 'Hat or cap'], ['📱', 'Telefoon', 'Phone'], ['🪑', 'Lege stoel', 'Empty chair'], ['🚪', 'Deur gaat open', 'Door opens'], ['😂', 'Iemand lacht', 'Someone laughs'],
  ['💻', 'Computer', 'Computer'], ['☕', 'Kop of glas', 'Cup or glass'], ['🌊', 'Water', 'Water'], ['👏', 'Applaus', 'Applause'], ['🏙️', 'Hoog gebouw', 'Tall building'],
];
const HARD = [
  ['🐕', 'Hond', 'Dog'], ['🐈', 'Kat', 'Cat'], ['🐎', 'Paard', 'Horse'], ['🐦', 'Vogel', 'Bird'], ['🌦️', 'Weerkaart', 'Weather map'], ['🍳', 'Kookpan', 'Cooking pan'], ['⚽', 'Bal', 'Ball'],
  ['🚲', 'Fiets', 'Bicycle'], ['🎸', 'Gitaar', 'Guitar'], ['✈️', 'Vliegtuig', 'Plane'], ['🚂', 'Trein', 'Train'], ['⛵', 'Boot', 'Boat'], ['🌉', 'Brug', 'Bridge'], ['❄️', 'Sneeuw', 'Snow'],
  ['🍰', 'Taart', 'Cake'], ['💐', 'Bloemen', 'Flowers'], ['🏆', 'Beker of medaille', 'Cup or medal'], ['🔥', 'Vuur', 'Fire'], ['🚓', 'Politie', 'Police'], ['👨‍🍳', 'Kok', 'Chef'],
  ['🕶️', 'Zonnebril', 'Sunglasses'], ['☂️', 'Paraplu', 'Umbrella'], ['🗺️', 'Landkaart', 'Map'], ['💃', 'Iemand danst', 'Someone dances'],
];
const ALL = [...EASY, ...HARD];
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const some = (list, n) => { const l = [...list]; return Array.from({ length: n }, () => l.splice(Math.floor(Math.random() * l.length), 1)[0]); };

export function setupBingo(store) {
  let d = { on: false, items: [], hit: [], ...store.get('bingo', {}) };
  const save = () => store.set('bingo', d);
  const valid = () => d.items.length === 9 && d.items.every((i) => ALL[i]);
  const fresh = () => {
    const items = [...some(EASY, 4), ...some(HARD, 5)].map((x) => ALL.indexOf(x));
    d = { ...d, items: some(items, 9), hit: Array(9).fill(false) };
  };
  return {
    get on() { return d.on; },
    start() { if (!valid() || d.hit.every(Boolean)) fresh(); d.on = true; save(); },
    get line() { const n = d.hit.filter(Boolean).length; return valid() && n && n < 9 ? L(`Je kaart ligt klaar: ${n} van 9`, `Your card is waiting: ${n} of 9`) : L('Spot negen dingen terwijl je zapt', 'Spot nine things while you zap'); },
    /** De kaart als rij in de lijst. `zap()` gaat naar een andere zender, `close()` naar Beleef. */
    card({ zap, close }) {
      const li = document.createElement('li');
      li.className = 'bingo';
      const show = () => {
        const rows = LINES.filter((r) => r.every((i) => d.hit[i]));
        const inRow = new Set(rows.flat());
        const n = d.hit.filter(Boolean).length;
        const text = n === 9 ? L('🏆 Volle kaart! Goed gekeken.', '🏆 Full card! Well spotted.')
          : rows.length ? `${rows.length === 1 ? L('🎯 Bingo!', '🎯 Bingo!') : L(`🎯 Bingo! ${rows.length} rijen.`, `🎯 Bingo! ${rows.length} rows.`)} ${L('Nu de volle kaart?', 'Now the full card?')}`
            : L('Zie je het op tv? Tik het aan. Drie op een rij is bingo.', 'See it on TV? Tap it. Three in a row is bingo.');
        li.innerHTML = `<div class="bingo-kop"><b>🎯 Zapbingo</b><button class="icon-btn small" data-dicht aria-label="${L('Terug naar Beleef', 'Back to Play')}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
          <p aria-live="polite">${text}</p>
          <div class="bingo-vak">${d.items.map((x, i) => `<button data-b="${i}" aria-pressed="${!!d.hit[i]}" class="${inRow.has(i) ? 'rij' : ''}"><span aria-hidden="true">${ALL[x][0]}</span>${L(ALL[x][1], ALL[x][2])}</button>`).join('')}</div>
          <div class="bingo-knop"><button class="pill primary" data-zap>${L('Andere zender', 'Another channel')}</button><button class="pill" data-nieuw>${L('Nieuwe kaart', 'New card')}</button></div>`;
      };
      li.onclick = (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.b) { const i = Number(b.dataset.b); d.hit[i] = !d.hit[i]; save(); show(); li.querySelector(`[data-b="${i}"]`).focus({ preventScroll: true }); }
        else if ('zap' in b.dataset) zap();
        else if ('nieuw' in b.dataset) { fresh(); save(); show(); li.querySelector('[data-nieuw]').focus({ preventScroll: true }); }
        else { d.on = false; save(); close(); }
      };
      show();
      return li;
    },
  };
}
