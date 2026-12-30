// Seizoensverrassingen. Rustig: niets dat in de weg zit, alles verdwijnt vanzelf.
// Welke periode het is, bepaalt het inlinescript in index.html (klasse season-... op <html>, al vóór
// de eerste weergave; op de feestdag zelf ook de klasse feestdag). Per periode: iets op het logo
// (css/app.css), emoji en grapjes bij een tik op het logo, een decor in de lege speler, iets dat
// dwarrelt op het startscherm, en op de feestdag zelf één keer een groet.
//
//  nieuw       1 t/m 6 januari                gouden antennes, gouden lampjes, skyline
//  valentijn   1 t/m 14 februari              hartjes op de antennes, hartjesslinger
//  carnaval    zaterdag een week ervoor t/m carnavalsdinsdag   narrenkap, vlaggetjes, confetti
//  pasen       twee weken t/m tweede paasdag  paashaasoren, tulpen en eieren
//  koningsdag  de week ervoor t/m Koningsdag  kroon, oranje vlaggetjes en confetti
//  jarig       9 mei                          de maker van Tony TV is jarig: feesthoedje, ballonnen, taart
//  zomer       21 juni t/m 5 juli             zonnebril, zon en golven
//  halloween   18 t/m 31 oktober              heksenhoed, spinnenweb, maan, pompoenen
//  sint        21 november t/m 5 december     mijter, pepernoten, cadeautjes
//  kerst       6 t/m 27 december              kerstmuts, kerstlampjes, sneeuwlandschap, stemming 🎄 Kerst
//  oud         28 t/m 31 december             gouden antennes; om 23:59:50 aftellen met vuurwerk
// Voorproefje: voeg ?seizoen=<naam> aan de link toe (en ?seizoen=aftellen voor het aftellen).

import { calm, rust } from './rust.js';

export const season = () => document.documentElement.dataset.season || '';
const feestdag = () => document.documentElement.classList.contains('feestdag');
const preview = () => new URLSearchParams(location.search).get('seizoen') || '';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Vaste "willekeur": het decor ziet er bij elke breedte hetzelfde uit.
const rr = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };

const PARTY = ['#ff3c86', '#ffc93c', '#4ea1ff', '#3ddc84', '#c084fc', '#ff7b3a'];
const GOLD = ['#ffd27a', '#fff3dc', '#ffb347'];
const CARNAVAL = ['#e63946', '#ffc93c', '#2a9d4b'];
const ORANJE = ['#ff7a00', '#ff9a2e', '#ffb347'];

// Per periode: emoji uit het logo, grapjes ([nl, en]), de groet op de feestdag, wat er dwarrelt
// (n: [startscherm, lege speler]) en het decor in de lege speler.
const SEASONS = {
  nieuw: {
    icons: ['🎆', '🎇', '🥂', '✨', '🎉', '🍾', '⭐'],
    quips: (y) => [[`Gelukkig ${y}! 🥂`, `Happy ${y}! 🥂`], ['Goed voornemen: meer zappen. 📺', 'Resolution: zap more. 📺']],
    hi: (y) => [`Gelukkig nieuwjaar! Veel kijkplezier in ${y}. 🥂`, `Happy New Year! Enjoy watching in ${y}. 🥂`],
    fall: [{ kind: 'glyph', glyphs: ['✦', '✧'], colors: GOLD, n: [20, 12], size: [7, 13] }],
    scene: { garland: ['bulbs', GOLD], ground: 'city' },
  },
  valentijn: {
    icons: ['❤️', '💕', '💘', '🌹', '💌', '😍', '🍫'],
    quips: () => [['Tip: bij Stemming 💕 Liefde staan de romantische zenders. 💘', 'Tip: Mood 💕 Love has the romantic channels. 💘'], ['Samen kijken op de bank? Tony vindt het prima. 🛋️', 'Watching together on the couch? Tony approves. 🛋️']],
    hi: () => ['Fijne Valentijnsdag! 💘', 'Happy Valentine’s Day! 💘'],
    fall: [{ kind: 'glyph', up: true, glyphs: ['♥', '❤'], colors: ['#ff3c86', '#ff6b9a', '#e63946', '#ffb3c7'], n: [18, 10], size: [9, 16] }],
    scene: { garland: ['hearts', ['#ff3c86', '#e63946', '#ff6b9a', '#ffb3c7']] },
  },
  carnaval: {
    icons: ['🎭', '🎉', '🥳', '🎊', '🤡', '🎺', '🍺'],
    quips: () => [['Alaaf! 🎭', 'Alaaf! 🎭'], ['Tony is verkleed als tv. Origineel, hè? 📺', 'Tony is dressed up as a TV. Original, right? 📺'], ['Rood, geel, groen: ook Tony doet mee. 🎉', 'Red, yellow, green: Tony joins in. 🎉']],
    hi: () => ['Alaaf! Fijne carnaval! 🎭', 'Alaaf! Happy carnival! 🎭'],
    confetti: CARNAVAL,
    fall: [{ kind: 'chip', colors: CARNAVAL, n: [26, 16] }],
    scene: { garland: ['flags', CARNAVAL] },
  },
  pasen: {
    icons: ['🐣', '🥚', '🐰', '🌷', '🐥', '🌼', '🍫'],
    quips: () => [['Tony heeft er alvast oren voor gezet. 🐰', 'Tony is all ears. 🐰'], ['Ergens in deze app ligt een paasei. Of niet. 🥚', 'There is an Easter egg in this app. Or is there? 🥚'], ['Vrolijk Pasen! 🐣', 'Happy Easter! 🐣']],
    hi: () => ['Vrolijk Pasen! 🐣', 'Happy Easter! 🐣'],
    fall: [{ kind: 'glyph', glyphs: ['✿', '❀'], colors: ['#ffd6e0', '#fff1a8', '#e5d4ff', '#ffffff'], n: [18, 10], size: [9, 14] }],
    scene: { garland: ['flags', ['#ffb3c7', '#fff1a8', '#b8ecc9', '#bcd7ff', '#e0ccff']], ground: 'spring' },
  },
  koningsdag: {
    icons: ['👑', '🧡', '🇳🇱', '🎈', '🎉', '🍊', '🎺'],
    quips: () => [['Tony is ook helemaal oranje. 🧡', 'Tony is all orange too. 🧡'], ['Vrijmarkt? Tony geeft alles gratis weg. 📺', 'Flea market? Tony gives everything away for free. 📺'], ['Leve de koning! 👑', 'Long live the king! 👑']],
    hi: () => ['Fijne Koningsdag! 🧡👑', 'Happy King’s Day! 🧡👑'],
    confetti: ['#ff7a00', '#ff9a2e', '#ffffff', '#e63946', '#2b5cd6'],
    fall: [{ kind: 'chip', colors: ORANJE, n: [26, 16] }],
    scene: { garland: ['flags', ['#ff7a00', '#e63946', '#ffffff', '#2b5cd6']] },
  },
  jarig: {
    icons: ['🎂', '🎈', '🎉', '🎁', '🥳', '🍰', '🎊'],
    quips: () => [['Hiep hiep hoera! De maker van Tony TV is vandaag jarig. 🎉', 'Hip hip hooray! The maker of Tony TV has a birthday today. 🎉'], ['Lang zal ze leven, in de gloria! 🎶', 'Happy birthday to you! 🎶'], ['Taart voor iedereen. Helaas alleen op tv. 🎂', 'Cake for everyone. Sadly only on TV. 🎂']],
    hi: () => ['Hiep hiep hoera! Vandaag is de maker van Tony TV jarig. 🎂', 'Hip hip hooray! Today is the birthday of the maker of Tony TV. 🎂'],
    tag: () => ['Vandaag is de maker van Tony TV jarig! 🎂', 'Today the maker of Tony TV has a birthday! 🎂'],
    confetti: PARTY,
    fall: [{ kind: 'balloon', up: true, colors: PARTY, n: [12, 7] }, { kind: 'chip', colors: PARTY, n: [20, 12] }],
    scene: { garland: ['flags', PARTY], ground: 'party' },
  },
  zomer: {
    icons: ['☀️', '🕶️', '🍦', '🏖️', '🍉', '🌴', '🩴'],
    quips: () => [['Tony heeft zijn zonnebril al op. 😎', 'Tony has his shades on. 😎'], ['Te warm buiten? Binnen is het altijd Tony TV. 🍦', 'Too hot outside? Inside it is always Tony TV. 🍦'], ['Tip: Stemming 🛋️ Rustig voor reizen en natuur. 🌴', 'Tip: Mood 🛋️ Relax for travel and nature. 🌴']],
    hi: () => ['De zomer is begonnen! ☀️', 'Summer has started! ☀️'],
    fall: [],
    scene: { corner: ['sun'], ground: 'sea' },
  },
  halloween: {
    icons: ['🎃', '👻', '🦇', '🕷️', '🍬', '💀', '🕸️'],
    quips: () => [['Boe! 👻', 'Boo! 👻'], ['Tip: bij Stemming 🎃 Griezel staat nu iets engs. 😱', 'Tip: Mood 🎃 Spooky has something scary on now. 😱'], ['Snoep of je krijgt een storing! 🍬', 'Trick or treat! 🍬']],
    hi: () => ['Fijne Halloween! 🎃', 'Happy Halloween! 🎃'],
    fall: [{ kind: 'glyph', glyphs: ['🍂', '🍁'], colors: ['#fff'], n: [14, 8], size: [10, 15], dim: true }],
    scene: { corner: ['web', 'moon'], ground: 'pumpkins' },
  },
  sint: {
    icons: ['🎁', '🍫', '🐴', '📜', '⭐', '🎶', '🥕'],
    quips: () => [['Heb jij je schoen al gezet? 👞', 'Put out your shoe yet? 👞'], ['Tony heeft de mijter even geleend. 🎁', 'Tony borrowed the mitre for a bit. 🎁'], ['Pepernoten erbij, en dan zappen. 🍪', 'Grab some pepernoten and start zapping. 🍪']],
    hi: () => ['Fijne pakjesavond! 🎁', 'Happy Sinterklaas! 🎁'],
    fall: [{ kind: 'dot', n: [22, 14] }],
    scene: { ground: 'gifts' },
  },
  kerst: {
    icons: ['❄️', '🎄', '🎁', '⭐', '🦌', '🔔', '☃️', '❄️'],
    quips: () => [
      ['Fijne feestdagen van Tony! 🎄', 'Happy holidays from Tony! 🎄'],
      ['Tip: kies bij Stemming 🎄 Kerst voor kerstfilms en kerstmuziek.', 'Tip: pick 🎄 Xmas under Mood for Christmas films and music.'],
      ['Dekentje, warme chocomel, Tony TV. ☕', 'Blanket, hot chocolate, Tony TV. ☕'],
      ['Ho ho ho! Tony heeft zijn muts al op. 🎅', 'Ho ho ho! Tony is already wearing his hat. 🎅'],
    ],
    hi: () => ['Vrolijk kerstfeest! 🎄', 'Merry Christmas! 🎄'],
    fall: [{ kind: 'glyph', glyphs: ['❄'], colors: ['rgba(255,255,255,.6)'], n: [26, 16], size: [8, 18] }],
    scene: { garland: ['bulbs', ['#ff4d5e', '#ffd166', '#3ddc84', '#4ea1ff', '#ff7bd0']], ground: 'snow' },
  },
  oud: {
    icons: ['🎆', '🎇', '🥂', '✨', '🎉', '🍾', '⭐'],
    quips: (y) => [
      [`Nog even en dan is het ${y}! 🥂`, `Almost ${y}! 🥂`],
      ['Om 23:59:50 telt Tony met je af. 🎆', 'At 23:59:50 Tony counts down with you. 🎆'],
      ['Oliebollen erbij? Tony zorgt voor de tv. 📺', 'Grab a doughnut, Tony brings the TV. 📺'],
    ],
    fall: [{ kind: 'glyph', glyphs: ['✦', '✧'], colors: GOLD, n: [20, 12], size: [7, 13] }],
    scene: { garland: ['bulbs', GOLD], ground: 'city' },
  },
};

/** Emoji die uit het logo springen (of null buiten de feestdagen). */
export function seasonIcons() {
  return SEASONS[season()]?.icons || null;
}

/** Grapjes bij een tik op het logo in deze periode ([nl, en]). */
export function seasonQuips(year = nextYear()) {
  return SEASONS[season()]?.quips(year) || null;
}

/** De stemming die in deze periode voorop staat (of null). */
export function seasonMood() {
  return { kerst: 'xmas', halloween: 'spooky', valentijn: 'love' }[season()] || null;
}

// Het jaar waar we naartoe aftellen (in januari: het jaar dat net begonnen is).
function nextYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
}

// ---------- Wat er dwarrelt (sneeuw, confetti, hartjes, ballonnen, pepernoten) ----------
function drift(box, n, o) {
  if (!box || !n || calm()) return;
  const layer = document.createElement('div');
  layer.className = `drift${o.up ? ' up' : ''}${o.dim ? ' dim' : ''}`;
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    const c = o.colors ? pick(o.colors) : '';
    if (o.kind === 'chip') {
      f.className = 'chip';
      f.style.background = c;
      f.style.width = `${rnd(3, 6)}px`;
      f.style.height = `${rnd(6, 10)}px`;
    } else if (o.kind === 'dot') {
      f.className = 'dot';
      f.style.width = f.style.height = `${rnd(5, 9)}px`;
    } else if (o.kind === 'balloon') {
      f.className = 'balloon';
      f.style.setProperty('--c', c);
      const w = rnd(13, 20);
      f.style.width = `${w}px`;
      f.style.height = `${w * 1.22}px`;
    } else {
      f.textContent = pick(o.glyphs);
      f.style.color = c;
      f.style.fontSize = `${rnd(o.size[0], o.size[1])}px`;
    }
    f.style.left = `${rnd(0, 100)}%`;
    f.style.animationDuration = `${o.kind === 'balloon' ? rnd(9, 14) : rnd(5, 11)}s`;
    f.style.animationDelay = `${-rnd(0, 10)}s`;
    f.style.setProperty('--drift', `${Math.round(rnd(-20, 20))}px`);
    f.style.setProperty('--spin', `${Math.round(rnd(-1, 1) * (o.kind === 'chip' ? 540 : 160))}deg`);
    layer.appendChild(f);
  }
  box.appendChild(layer);
}

// ---------- Decor in de lege speler ----------
const svg = (cls, w, h, body, defs = '') => `<svg class="${cls}" style="width:${w}px;height:${h}px" viewBox="0 0 ${w} ${h}">${defs}${body}</svg>`;
const f1 = (n) => Math.round(n * 10) / 10;

// Slinger over de bovenrand: lampjes, vlaggetjes of hartjes.
function garland(w, [kind, colors]) {
  const swags = Math.max(2, Math.round(w / 170));
  const sw = w / swags;
  const sag = Math.min(16, 6 + sw * 0.05);
  const h = Math.ceil(sag * 2 + 22);
  let wire = '';
  let items = '';
  let k = 0;
  const gap = kind === 'flags' ? 19 : kind === 'hearts' ? 30 : 26;
  for (let s = 0; s < swags; s++) {
    const x0 = s * sw;
    const x1 = x0 + sw;
    const y0 = 2;
    const cx = (x0 + x1) / 2;
    const cy = y0 + 2 * sag;
    wire += `M${f1(x0)} ${y0}Q${f1(cx)} ${f1(cy)} ${f1(x1)} ${y0}`;
    const n = Math.max(3, Math.round(sw / gap));
    for (let i = 1; i < n; i++) {
      const t = i / n;
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x1;
      const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y0;
      const ang = Math.atan2(2 * (1 - t) * (cy - y0) + 2 * t * (y0 - cy), 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx)) * 180 / Math.PI;
      const c = colors[k % colors.length];
      const at = `transform="translate(${f1(x)} ${f1(y)}) rotate(${f1(kind === 'flags' ? ang : ang * 0.5)})"`;
      const delay = `style="animation-delay:${f1(-rr(k + 3) * 3)}s"`;
      if (kind === 'flags') items += `<path ${at} d="M-7 0H7L0 13z" fill="${c}"/>`;
      else if (kind === 'hearts') items += `<g ${at}><path d="M0 0v3" stroke="rgba(255,255,255,.3)"/><path class="tw" ${delay} d="M0 13C-5.5 9-6 6-6 4.6a3 3 0 0 1 6-.6 3 3 0 0 1 6 .6C6 6 5.5 9 0 13z" fill="${c}"/></g>`;
      else items += `<g ${at}><rect x="-1.7" y="0" width="3.4" height="3" rx=".6" fill="#3a404c"/><g class="tw" ${delay}><circle cy="7.5" r="7" fill="${c}" opacity=".28" filter="url(#tv-glow)"/><ellipse cy="7.2" rx="3" ry="4.4" fill="${c}"/><ellipse cx="-1" cy="5.8" rx=".9" ry="1.5" fill="#fff" opacity=".55"/></g></g>`;
      k++;
    }
  }
  return svg(`garland ${kind}`, w, h, `<path class="wire" d="${wire}" fill="none"/>${items}`,
    '<defs><filter id="tv-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="2.6"/></filter></defs>');
}

// Heuveltjes over de hele breedte.
function hills(w, h, base, amp, step, seed) {
  const pts = [];
  for (let x = -step, i = 0; x <= w + step * 2; x += step, i++) pts.push([x, base - amp * rr(seed + i)]);
  let d = `M${pts[0][0]} ${h}L${pts[0][0]} ${f1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += `Q${f1(x)} ${f1(y)} ${f1((x + nx) / 2)} ${f1((y + ny) / 2)}`;
  }
  const last = pts[pts.length - 1];
  return `${d}L${last[0]} ${h}Z`;
}
function waves(w, h, base, amp, len, phase) {
  let d = `M${-len} ${h}L${-len} ${base}`;
  for (let x = -len, i = 0; x < w + len * 2; x += len / 2, i++) d += `Q${f1(x + len / 4)} ${f1(base + (i % 2 ? amp : -amp) * (phase ? -1 : 1))} ${f1(x + len / 2)} ${base}`;
  return `${d}L${w + len * 2} ${h}Z`;
}
const star = (r) => { let d = ''; for (let i = 0; i < 10; i++) { const a = (i * 36 - 90) * Math.PI / 180; const q = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`; } return `${d}Z`; };
const tree = (x, y, h, top) => {
  const w = h * 0.72;
  return `<g transform="translate(${f1(x)} ${y})"><rect x="${f1(-h * 0.06)}" y="${f1(-h * 0.14)}" width="${f1(h * 0.12)}" height="${f1(h * 0.16)}" fill="#4a3426"/>
    <path d="M0 ${-h}L${f1(w * 0.34)} ${f1(-h * 0.56)}H${f1(w * 0.18)}L${f1(w * 0.5)} ${f1(-h * 0.12)}H${f1(-w * 0.5)}L${f1(-w * 0.18)} ${f1(-h * 0.56)}H${f1(-w * 0.34)}Z" fill="#1f5a3c"/>
    <path d="M0 ${-h}L${f1(w * 0.2)} ${f1(-h * 0.74)}Q0 ${f1(-h * 0.68)} ${f1(-w * 0.2)} ${f1(-h * 0.74)}Z" fill="#eef3ff" opacity=".85"/>
    <path d="M${f1(-w * 0.5)} ${f1(-h * 0.12)}Q0 ${f1(-h * 0.2)} ${f1(w * 0.5)} ${f1(-h * 0.12)}" stroke="#eef3ff" stroke-width="1.4" fill="none" opacity=".7"/>
    <circle class="tw" cx="${f1(-w * 0.14)}" cy="${f1(-h * 0.32)}" r="1.4" fill="#ff4d5e"/><circle class="tw" style="animation-delay:-1.2s" cx="${f1(w * 0.18)}" cy="${f1(-h * 0.26)}" r="1.4" fill="#ffd166"/><circle class="tw" style="animation-delay:-.6s" cx="${f1(w * 0.04)}" cy="${f1(-h * 0.6)}" r="1.2" fill="#4ea1ff"/>
    ${top ? `<path class="tw" transform="translate(0 ${-h - 1})" d="${star(4.2)}" fill="#ffd166"/>` : ''}</g>`;
};
const snowman = (x, y) => `<g transform="translate(${f1(x)} ${y})"><circle cy="-8" r="8.5" fill="#eef3ff"/><circle cy="-21.5" r="6" fill="#eef3ff"/>
  <rect x="-4.5" y="-33" width="9" height="6" rx="1" fill="#1b1e27"/><rect x="-7" y="-28.4" width="14" height="2.2" rx="1" fill="#1b1e27"/><rect x="-4.5" y="-29.6" width="9" height="1.4" fill="#e63946"/>
  <path d="M0-21l5.5 1.3-5.5 1.1z" fill="#ff8a2a"/><circle cx="-2.2" cy="-23.6" r=".9" fill="#1b1e27"/><circle cx="2.2" cy="-23.6" r=".9" fill="#1b1e27"/>
  <path d="M-6-15.6q6 3.4 12 0" stroke="#e63946" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M4-15l1.5 6" stroke="#e63946" stroke-width="2.4" stroke-linecap="round"/>
  <circle cy="-10" r=".9" fill="#1b1e27"/><circle cy="-6" r=".9" fill="#1b1e27"/><path d="M-8-12l-7-5M8-12l7-5" stroke="#6b4a33" stroke-width="1.2" stroke-linecap="round"/></g>`;
const tulip = (x, y, h, c) => `<g transform="translate(${f1(x)} ${y})"><path d="M0 0V${-h}" stroke="#3f9a4f" stroke-width="1.6"/><path d="M0-3Q-6-8-5-14Q-1-9 0-5" fill="#4fae5c"/>
  <path d="M-4.6 ${-h}C-5 ${-h - 8}-1.4 ${-h - 9}0 ${-h - 6}C1.4 ${-h - 9} 5 ${-h - 8} 4.6 ${-h}C2.4 ${-h + 3}-2.4 ${-h + 3}-4.6 ${-h}Z" fill="${c}"/></g>`;
const egg = (x, y, c, r = 0) => `<g transform="translate(${f1(x)} ${y}) rotate(${r})"><ellipse cy="-6" rx="4.8" ry="6.3" fill="${c}"/><path d="M-4.6-6.5l2.3 1.6 2.3-1.6 2.3 1.6 2.3-1.6" stroke="#fff" stroke-width="1.1" fill="none" opacity=".85"/></g>`;
const pumpkin = (x, y, r) => `<g transform="translate(${f1(x)} ${y})"><ellipse cx="${f1(-r * 0.45)}" cy="${-r}" rx="${f1(r * 0.62)}" ry="${r}" fill="#d9661a"/><ellipse cx="${f1(r * 0.45)}" cy="${-r}" rx="${f1(r * 0.62)}" ry="${r}" fill="#d9661a"/>
  <ellipse cy="${f1(-r * 1.01)}" rx="${f1(r * 0.6)}" ry="${f1(r * 1.02)}" fill="#f08a2c"/><path d="M${f1(-r * 0.08)} ${f1(-r * 1.95)}q${f1(r * 0.1)} ${f1(-r * 0.4)} ${f1(r * 0.4)} ${f1(-r * 0.45)}" stroke="#3f7d3a" stroke-width="${f1(r * 0.2)}" fill="none" stroke-linecap="round"/>
  <g class="flicker" fill="#ffd166"><path d="M${f1(-r * 0.62)} ${f1(-r * 1.05)}l${f1(r * 0.2)} ${f1(-r * 0.34)} ${f1(r * 0.2)} ${f1(r * 0.34)}zM${f1(r * 0.22)} ${f1(-r * 1.05)}l${f1(r * 0.2)} ${f1(-r * 0.34)} ${f1(r * 0.2)} ${f1(r * 0.34)}z"/>
  <path d="M${f1(-r * 0.55)} ${f1(-r * 0.72)}q${f1(r * 0.55)} ${f1(r * 0.5)} ${f1(r * 1.1)} 0l${f1(-r * 0.2)} ${f1(r * 0.1)}-${f1(r * 0.17)} ${f1(-r * 0.08)}-${f1(r * 0.18)} ${f1(r * 0.12)}-${f1(r * 0.18)} ${f1(-r * 0.12)}-${f1(r * 0.17)} ${f1(r * 0.08)}z"/></g></g>`;
const gift = (x, y, w, h, c, rib) => `<g transform="translate(${f1(x)} ${y})"><rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" rx="1.5" fill="${c}"/><rect x="${-w / 2 - 1}" y="${-h - 1}" width="${w + 2}" height="${Math.min(5, h * 0.28)}" rx="1.2" fill="${c}" opacity=".85"/>
  <rect x="-1.4" y="${-h - 1}" width="2.8" height="${h + 1}" fill="${rib}"/><path d="M0 ${-h - 1}c-5-6-9-1-5 1zM0 ${-h - 1}c5-6 9-1 5 1z" fill="${rib}"/></g>`;
const cake = (x, y) => `<g transform="translate(${f1(x)} ${y})"><ellipse cy="0" rx="21" ry="2.6" fill="#e8e3ee" opacity=".6"/>
  <rect x="-17" y="-15" width="34" height="15" rx="2.5" fill="#ff8fb1"/><path d="M-17-12.5q2.8 4 5.6 0t5.7 0 5.7 0 5.7 0 5.7 0 5.6 0v-2.5h-34z" fill="#fff3f7"/>
  <rect x="-12" y="-26" width="24" height="11" rx="2.5" fill="#ffd6e0"/><path d="M-12-23.5q2 3.6 4 0t4 0 4 0 4 0 4 0 4 0v-2.5h-24z" fill="#fff"/>
  <circle cx="-9" cy="-7" r="1.3" fill="#ffd166"/><circle cx="0" cy="-6" r="1.3" fill="#4ea1ff"/><circle cx="9" cy="-7" r="1.3" fill="#3ddc84"/>
  ${[-7, 0, 7].map((cx, i) => `<rect x="${cx - 1.2}" y="-33" width="2.4" height="7" rx="1" fill="${['#4ea1ff', '#ff3c86', '#ffd166'][i]}"/><ellipse class="flicker" style="animation-delay:-${i * 0.4}s" cx="${cx}" cy="-36" rx="1.8" ry="2.9" fill="#ffd166"/>`).join('')}</g>`;
const boat = (x, y) => `<g class="bob" transform="translate(${f1(x)} ${y})"><path d="M-11 0h22l-4 5h-14z" fill="#e9eef6"/><path d="M0-1V-22L10-3z" fill="#fff"/><path d="M-1.5-3V-18L-9-3z" fill="#ff7b3a"/></g>`;

function ground(w, kind) {
  const H = 60;
  const at = (f) => w * f;
  let body = '';
  if (kind === 'snow') {
    body = `<path d="${hills(w, H, 44, 12, 95, 3)}" fill="rgba(190,210,245,.10)"/>
      ${tree(at(0.05), 50, 34, true)}${tree(at(0.05) + 22, 52, 22)}${tree(at(0.95), 50, 28)}${snowman(at(0.95) - 30, 56)}
      <path d="${hills(w, H, 54, 7, 130, 9)}" fill="rgba(232,240,255,.22)" stroke="rgba(255,255,255,.5)" stroke-width="1"/>`;
  } else if (kind === 'spring') {
    body = `<path d="${hills(w, H, 46, 10, 100, 5)}" fill="rgba(110,190,110,.16)"/>
      ${tulip(at(0.04), 54, 18, '#ff4d5e')}${tulip(at(0.04) + 10, 55, 24, '#ffc93c')}${tulip(at(0.04) + 20, 55, 15, '#ff7bd0')}${tulip(at(0.04) + 30, 56, 20, '#ff4d5e')}
      ${egg(at(0.93), 57, '#bcd7ff', -12)}${egg(at(0.93) - 14, 58, '#ffb3c7', 8)}${egg(at(0.93) - 26, 58, '#fff1a8', -4)}
      <path d="${hills(w, H, 55, 5, 120, 2)}" fill="rgba(90,170,90,.32)"/>`;
  } else if (kind === 'sea') {
    body = `<path class="wave a" d="${waves(w, H, 44, 3, 120, 0)}" fill="rgba(60,150,230,.20)"/>${boat(at(0.88), 46)}
      <path class="wave b" d="${waves(w, H, 51, 3, 90, 1)}" fill="rgba(80,190,255,.28)" stroke="rgba(255,255,255,.35)" stroke-width="1"/>`;
  } else if (kind === 'pumpkins') {
    body = `<path d="${hills(w, H, 50, 8, 110, 7)}" fill="rgba(45,25,70,.55)"/>
      ${pumpkin(at(0.06), 56, 11)}${pumpkin(at(0.06) + 22, 57, 7)}${pumpkin(at(0.93), 56, 9)}`;
  } else if (kind === 'gifts') {
    body = `${gift(at(0.05), 58, 18, 15, '#d62839', '#ffc93c')}${gift(at(0.05) + 18, 58, 13, 20, '#2b5cd6', '#fff3dc')}${gift(at(0.05) + 33, 58, 12, 11, '#2a9d4b', '#ffc93c')}
      ${gift(at(0.94), 58, 16, 18, '#ffc93c', '#d62839')}${gift(at(0.94) - 17, 58, 13, 12, '#c084fc', '#fff3dc')}`;
  } else if (kind === 'party') {
    body = `${gift(at(0.05), 58, 16, 14, '#4ea1ff', '#ffd166')}${gift(at(0.05) + 17, 58, 12, 19, '#ff3c86', '#fff3dc')}${cake(at(0.92), 58)}`;
  } else if (kind === 'city') {
    let x = -4;
    let i = 0;
    while (x < w) {
      const bw = 12 + Math.round(rr(i + 1) * 20);
      const bh = 12 + Math.round(rr(i + 7) * 30);
      body += `<rect x="${x}" y="${H - bh}" width="${bw}" height="${bh}" fill="#141a2c"/>`;
      for (let wy = H - bh + 4; wy < H - 4; wy += 7) {
        for (let wx = x + 3; wx < x + bw - 3; wx += 5) {
          const r = rr(wx * 7 + wy);
          if (r < 0.32) body += `<rect${r < 0.08 ? ' class="tw"' : ''} x="${wx}" y="${wy}" width="2" height="3" fill="#ffd27a" opacity="${f1(0.45 + r * 1.4)}"/>`;
        }
      }
      x += bw + 1;
      i++;
    }
  }
  return svg(`ground ${kind}`, w, H, body);
}

function corner(kind) {
  if (kind === 'sun') {
    const rays = Array.from({ length: 12 }, (_, i) => { const a = i * 30 * Math.PI / 180; return `M${f1(Math.cos(a) * 19)} ${f1(Math.sin(a) * 19)}L${f1(Math.cos(a) * 27)} ${f1(Math.sin(a) * 27)}`; }).join('');
    return `<svg class="corner sun" style="width:70px;height:70px" viewBox="-35 -35 70 70"><defs><radialGradient id="tv-sun"><stop offset=".55" stop-color="#ffc93c" stop-opacity=".35"/><stop offset="1" stop-color="#ffc93c" stop-opacity="0"/></radialGradient></defs><circle r="34" fill="url(#tv-sun)"/><path class="rays" d="${rays}" stroke="#ffc93c" stroke-width="2.4" stroke-linecap="round"/><circle r="14" fill="#ffc93c"/></svg>`;
  }
  if (kind === 'moon') {
    return '<svg class="corner moon" style="width:56px;height:56px" viewBox="0 0 56 56"><defs><radialGradient id="tv-moon"><stop offset=".4" stop-color="#fff1c4" stop-opacity=".18"/><stop offset="1" stop-color="#fff1c4" stop-opacity="0"/></radialGradient></defs><circle cx="28" cy="28" r="28" fill="url(#tv-moon)"/><path d="M34 12a16 16 0 1 0 8 26 13 13 0 1 1-8-26z" fill="#fff1c4" opacity=".9"/></svg>';
  }
  // Spinnenweb linksboven met een spin aan een draadje.
  const R = [16, 30, 44, 58];
  const A = [0, 22, 45, 68, 90].map((d) => d * Math.PI / 180);
  let d = A.map((a) => `M0 0L${f1(Math.cos(a) * 66)} ${f1(Math.sin(a) * 66)}`).join('');
  for (const r of R) for (let i = 0; i < A.length - 1; i++) {
    const p = [Math.cos(A[i]) * r, Math.sin(A[i]) * r];
    const q = [Math.cos(A[i + 1]) * r, Math.sin(A[i + 1]) * r];
    const m = (A[i] + A[i + 1]) / 2;
    d += `M${f1(p[0])} ${f1(p[1])}Q${f1(Math.cos(m) * r * 0.86)} ${f1(Math.sin(m) * r * 0.86)} ${f1(q[0])} ${f1(q[1])}`;
  }
  const legs = [-1, 1].map((s) => `M0 0l${s * 5} -4 ${s * 2} -5M0 1l${s * 6} -1 ${s * 2} -4M0 2l${s * 6} 2 ${s * 1} 4M0 3l${s * 5} 4 ${s * 1} 4`).join('');
  return `<svg class="corner web" style="width:90px;height:110px" viewBox="0 0 90 110"><path d="${d}" stroke="rgba(255,255,255,.24)" stroke-width=".8" fill="none"/>
    <g class="dangle"><path d="M46 22V66" stroke="rgba(255,255,255,.35)" stroke-width=".7"/><g transform="translate(46 70)"><path d="${legs}" stroke="#5a4d78" stroke-width="1.1" fill="none" stroke-linecap="round"/><circle r="4.4" cy="1" fill="#4a3f66"/><circle r="2.8" cy="-4" fill="#5a4d78"/><circle cx="-1" cy="-4.4" r=".7" fill="#fff"/><circle cx="1" cy="-4.4" r=".7" fill="#fff"/></g></g></svg>`;
}

// Het decor staat vóór #placeholder in #stage (achter de tekst) en verdwijnt met de placeholder;
// de tekst in de placeholder mag dus gewoon vervangen worden.
function scene(stage, ph, cfg, falls) {
  if (!stage || !ph || !cfg) return;
  const box = document.createElement('div');
  box.className = 'season-scene';
  box.setAttribute('aria-hidden', 'true');
  const art = document.createElement('div');
  art.className = 'scene-art';
  box.appendChild(art);
  ph.before(box);
  let lastW = 0;
  const draw = () => {
    const w = Math.round(box.clientWidth);
    if (!w || w === lastW) return;
    lastW = w;
    art.innerHTML = (cfg.garland ? garland(w, cfg.garland) : '') + (cfg.ground ? ground(w, cfg.ground) : '') + (cfg.corner || []).map(corner).join('');
  };
  if ('ResizeObserver' in window) new ResizeObserver(() => requestAnimationFrame(draw)).observe(box);
  draw();
  for (const f of falls) drift(box, f.n[1], f);
}

// ---------- Confetti (verjaardag, Koningsdag, carnaval: één keer op de dag zelf) ----------
function confetti(colors, ms = 4500) {
  if (calm()) return;
  const cv = document.createElement('canvas');
  cv.className = 'confetti';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const W = (cv.width = innerWidth * dpr);
  const H = (cv.height = innerHeight * dpr);
  const bits = Array.from({ length: 120 }, () => ({
    x: Math.random() * W, y: -Math.random() * H * 0.7 - 10 * dpr, w: rnd(5, 9) * dpr, h: rnd(8, 13) * dpr,
    vy: rnd(110, 230) * dpr, vx: rnd(-30, 30) * dpr, r: rnd(0, 6), vr: rnd(-6, 6), ph: rnd(0, 6), c: pick(colors),
  }));
  const t0 = performance.now();
  let last = t0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = Math.max(0, Math.min(1, (ms / 1000 - t) / 0.8));
    for (const b of bits) {
      b.y += b.vy * dt;
      b.x += (b.vx + Math.sin(t * 2.5 + b.ph) * 40 * dpr) * dt;
      b.r += b.vr * dt;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.scale(1, Math.cos(t * 7 + b.ph));
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (t * 1000 < ms) requestAnimationFrame(frame);
    else cv.remove();
  };
  requestAnimationFrame(frame);
}

// ---------- Vuurwerk (oudejaarsavond) ----------
function fireworks(canvas, ms = 9000) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, devicePixelRatio || 1);
  const size = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
  size();
  addEventListener('resize', size);
  const colors = ['#ffd27a', '#ff7b3a', '#ff3c86', '#4ea1ff', '#2ec4b6', '#ffffff', '#c084fc'];
  const sparks = [];
  const rockets = [];
  const t0 = performance.now();
  let last = t0;
  let nextRocket = 0;
  const launch = () => rockets.push({
    x: canvas.width * (0.15 + Math.random() * 0.7), y: canvas.height,
    vy: -canvas.height * (0.9 + Math.random() * 0.35), ty: canvas.height * (0.15 + Math.random() * 0.3),
    c: colors[Math.floor(Math.random() * colors.length)],
  });
  const burst = (r) => {
    const n = 46 + Math.floor(Math.random() * 30);
    const speed = canvas.height * (0.22 + Math.random() * 0.12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
      const v = speed * (0.55 + Math.random() * 0.45);
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, c: Math.random() < 0.2 ? '#ffffff' : r.c });
    }
  };
  return new Promise((done) => {
    const frame = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now - t0;
      if (t < ms - 1800 && t >= nextRocket) { launch(); if (Math.random() < 0.35) launch(); nextRocket = t + 320 + Math.random() * 380; }
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        ctx.fillStyle = r.c;
        ctx.fillRect(r.x - dpr, r.y, 2 * dpr, 6 * dpr);
        if (r.y <= r.ty) { burst(r); rockets.splice(i, 1); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.vy += canvas.height * 0.18 * dt; // zwaartekracht
        p.vx *= 0.985; p.vy *= 0.985;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.life -= dt * 0.75;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 1.6 * dpr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (t < ms || sparks.length) requestAnimationFrame(frame);
      else { removeEventListener('resize', size); done(); }
    };
    requestAnimationFrame(frame);
  });
}

// ---------- Aftellen naar het nieuwe jaar ----------
let counting = false;
function countdown(midnight, { L, year }) {
  if (counting) return;
  counting = true;
  const box = document.createElement('div');
  box.className = 'nye';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  box.innerHTML = '<canvas class="nye-fx" aria-hidden="true"></canvas><div class="nye-num"></div><div class="nye-sub"></div>';
  document.body.appendChild(box);
  const num = box.querySelector('.nye-num');
  const sub = box.querySelector('.nye-sub');
  sub.textContent = L(`Nog even en dan is het ${year}`, `Almost ${year}`);
  let shown = null;
  const tick = () => {
    const left = Math.ceil((midnight - Date.now()) / 1000);
    if (left > 0) {
      if (left !== shown) {
        shown = left;
        num.textContent = String(left);
        num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
      }
      setTimeout(tick, 100);
      return;
    }
    // Middernacht
    box.classList.add('newyear');
    num.textContent = String(year);
    num.classList.remove('pop'); void num.offsetWidth; num.classList.add('pop');
    sub.textContent = L('Gelukkig nieuwjaar! 🥂', 'Happy New Year! 🥂');
    try { localStorage.setItem(`zapp.ny${year}`, '1'); } catch { /* genegeerd */ }
    const end = () => { box.classList.add('out'); setTimeout(() => { box.remove(); counting = false; }, 900); };
    if (calm()) setTimeout(end, 6000);
    else fireworks(box.querySelector('.nye-fx'), 9000).then(end);
  };
  tick();
}

export function setupSeason({ L, toast, burst }) {
  const s = season();
  const p = preview();
  const cfg = SEASONS[s];
  // In de rustige weergave geen decor; zet je die uit, dan komt het terug.
  const decor = () => {
    document.querySelector('.season-scene')?.remove();
    if (cfg && !rust()) scene(document.getElementById('stage'), document.getElementById('placeholder'), cfg.scene, cfg.fall);
  };
  decor();
  if (cfg) {
    for (const f of cfg.fall) drift(document.getElementById('splash'), f.n[0], f);
    // Verjaardag: ook het startscherm viert mee.
    if (cfg.tag && feestdag()) { const tag = document.querySelector('.splash-tag'); if (tag) tag.textContent = L(...cfg.tag()); }
  }

  // Oudejaarsavond: om 23:59:50 aftellen (alleen als de app in beeld is).
  let timer = 0;
  const plan = () => {
    clearTimeout(timer);
    if (rust()) return;
    const now = new Date();
    let midnight;
    if (p === 'aftellen') midnight = plan.fake || (plan.fake = Date.now() + 13000);
    else if (now.getMonth() === 11 && now.getDate() === 31) midnight = new Date(now.getFullYear() + 1, 0, 1).getTime();
    else return;
    const year = p === 'aftellen' ? nextYear() : new Date(midnight + 1000).getFullYear();
    const start = midnight - 10000;
    const wait = start - Date.now();
    if (wait > 0) timer = setTimeout(() => { if (!document.hidden) countdown(midnight, { L, year }); else plan(); }, Math.min(wait, 2 ** 31 - 1));
    else if (Date.now() < midnight && !document.hidden) countdown(midnight, { L, year });
  };
  plan();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { plan(); greet(); } });

  // Op de feestdag zelf (en in de eerste week van januari) één keer een groet; wie om middernacht
  // keek, kreeg het vuurwerk al.
  function greet() {
    const now = season();
    const c = SEASONS[now];
    if (rust() || !c?.hi || counting || (!feestdag() && now !== 'nieuw')) return;
    const year = nextYear(); // in januari het jaar dat net begon; in het voorproefje het komende
    const key = now === 'nieuw' ? `zapp.ny${year}` : `zapp.groet.${now}${new Date().getFullYear()}`;
    try { if (localStorage.getItem(key) && !p) return; localStorage.setItem(key, '1'); } catch { /* genegeerd */ }
    setTimeout(() => {
      toast(L(...c.hi(year)));
      burst?.();
      if (c.confetti) confetti(c.confetti);
    }, 2600);
  }
  greet();
  return { refresh() { decor(); plan(); } };
}
