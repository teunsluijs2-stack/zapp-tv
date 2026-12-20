// Seizoensverrassingen. Rustig: niets dat in de weg zit, alles verdwijnt vanzelf.
//  Kerst (6 t/m 27 december): kerstmuts op het logo, sneeuw op het startscherm en in de lege
//    speler, kerst-emoji uit het logo en een eigen stemming 🎄 Kerst (zie mood.js).
//  Oud en nieuw (28 t/m 31 december): gouden antennes en vuurwerk uit het logo. Op 31 december
//    om 23:59:50 telt Tony af over het beeld, met vuurwerk om middernacht.
//  1 januari: eenmalig "Gelukkig nieuwjaar".
// Voorproefje: voeg ?seizoen=kerst, ?seizoen=oud, ?seizoen=nieuw of ?seizoen=aftellen aan de link toe.
// De klasse season-... op <html> zet het inlinescript in index.html al vóór de eerste weergave.

export function season() {
  const c = document.documentElement.classList;
  return c.contains('season-kerst') ? 'kerst' : c.contains('season-oud') ? 'oud' : c.contains('season-nieuw') ? 'nieuw' : '';
}

const preview = () => new URLSearchParams(location.search).get('seizoen') || '';
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Emoji die uit het logo springen (of null buiten de feestdagen). */
export function seasonIcons() {
  const s = season();
  if (s === 'kerst') return ['❄️', '🎄', '🎁', '⭐', '🦌', '🔔', '☃️', '❄️'];
  if (s === 'oud' || s === 'nieuw') return ['🎆', '🎇', '🥂', '✨', '🎉', '🍾', '⭐'];
  return null;
}

/** Grapjes bij een tik op het logo in deze periode ([nl, en]). */
export function seasonQuips(year = nextYear()) {
  const s = season();
  if (s === 'kerst') return [
    ['Fijne feestdagen van Tony! 🎄', 'Happy holidays from Tony! 🎄'],
    ['Tip: kies bij Stemming 🎄 Kerst voor kerstfilms en kerstmuziek.', 'Tip: pick 🎄 Xmas under Mood for Christmas films and music.'],
    ['Dekentje, warme chocomel, Tony TV. ☕', 'Blanket, hot chocolate, Tony TV. ☕'],
    ['Ho ho ho! Tony heeft zijn muts al op. 🎅', 'Ho ho ho! Tony is already wearing his hat. 🎅'],
  ];
  if (s === 'oud') return [
    [`Nog even en dan is het ${year}! 🥂`, `Almost ${year}! 🥂`],
    ['Om 23:59:50 telt Tony met je af. 🎆', 'At 23:59:50 Tony counts down with you. 🎆'],
    ['Oliebollen erbij? Tony zorgt voor de tv. 📺', 'Grab a doughnut, Tony brings the TV. 📺'],
  ];
  if (s === 'nieuw') return [[`Gelukkig ${year}! 🥂`, `Happy ${year}! 🥂`]];
  return null;
}

// Het jaar waar we naartoe aftellen (op 1 januari: het jaar dat net begonnen is).
function nextYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() : now.getFullYear() + 1;
}

// ---------- Sneeuw ----------
function snow(box, n) {
  if (!box || calm()) return;
  const layer = document.createElement('div');
  layer.className = 'snow';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < n; i++) {
    const f = document.createElement('i');
    f.textContent = '❄';
    f.style.left = `${Math.random() * 100}%`;
    f.style.fontSize = `${8 + Math.random() * 10}px`;
    f.style.animationDuration = `${5 + Math.random() * 6}s`;
    f.style.animationDelay = `${-Math.random() * 8}s`;
    f.style.setProperty('--drift', `${Math.round(Math.random() * 40 - 20)}px`);
    layer.appendChild(f);
  }
  box.appendChild(layer);
}

// ---------- Vuurwerk ----------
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
  if (s === 'kerst') {
    snow(document.getElementById('splash'), 26);
    snow(document.getElementById('placeholder'), 14);
  }

  // Oudejaarsavond: om 23:59:50 aftellen (alleen als de app in beeld is).
  let timer = 0;
  const plan = () => {
    clearTimeout(timer);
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

  // 1 januari: eenmalig een rustige groet (wie om middernacht keek, kreeg het vuurwerk al).
  function greet() {
    if (season() !== 'nieuw' || counting) return;
    const year = nextYear(); // op 1 januari het jaar dat net begon; in het voorproefje het komende
    const key = `zapp.ny${year}`;
    try { if (localStorage.getItem(key) && p !== 'nieuw') return; localStorage.setItem(key, '1'); } catch { /* genegeerd */ }
    setTimeout(() => {
      toast(L(`Gelukkig nieuwjaar! Veel kijkplezier in ${year}. 🥂`, `Happy New Year! Enjoy watching in ${year}. 🥂`));
      burst?.();
    }, 2600);
  }
  greet();
}
