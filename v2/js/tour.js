// Rondleiding voor nieuwe kijkers: een spotlight die over de echte knoppen in de app beweegt.
// Start vanzelf bij het eerste bezoek (na het opstartscherm) en opnieuw via Instellingen.

import { L } from './i18n.js';

const DONE_KEY = 'zapp.tourDone';
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const ICON = {
  tv: '<svg viewBox="0 0 24 24"><path d="M3 6h18v12H3zM8 21h8"/></svg>',
  globe: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  guide: '<svg viewBox="0 0 24 24"><path d="M4 5h16v15H4zM4 10h16M9 5v15"/></svg>',
  lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  airplay: '<svg viewBox="0 0 24 24"><path d="M5 17H3V5h18v12h-2M7 21h10l-5-6z"/></svg>',
  cast: '<svg viewBox="0 0 24 24"><path d="M3 18a3 3 0 0 1 3 3M3 14a7 7 0 0 1 7 7M3 10a11 11 0 0 1 11 11M3 7V5h18v14h-5"/></svg>',
  news: '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/></svg>',
};

// Scrolt de tabbladen zo dat `el` helemaal in beeld is.
async function showTab(el) {
  const tabs = $('country-tabs');
  if (el) tabs.scrollTo({ left: Math.max(0, el.offsetLeft + el.offsetWidth - tabs.clientWidth + 16), behavior: reduced() ? 'auto' : 'smooth' });
  await wait(350);
}

function channelRow(name) {
  return [...document.querySelectorAll('#channel-list .channel')]
    .find((li) => li.querySelector('.ch-name .n')?.textContent === name);
}

function clickNav(view) {
  document.querySelector(`.nav-btn[data-view="${view}"]`)?.click();
}

const tab = (code) => document.querySelector(`#country-tabs .tab[data-code="${code}"]`);
function clickTab(code) { tab(code)?.click(); }

// Zorgt dat een element zichtbaar is onder de vaste speler en boven de onderbalk.
async function bringIntoView(el, room = 230) {
  if (!el) return;
  const top = $('player-wrap').getBoundingClientRect().bottom + 12;
  const bottom = innerHeight - (document.querySelector('.bottombar')?.offsetHeight || 0) - room;
  const r = el.getBoundingClientRect();
  if (r.top < top || r.top > bottom) {
    window.scrollBy({ top: r.top - top, behavior: reduced() ? 'auto' : 'smooth' });
    await scrollSettled();
  }
}

// Wacht tot het (vloeiende) scrollen echt stilstaat.
async function scrollSettled(max = 1200) {
  const t0 = performance.now();
  let last = scrollY; let still = 0;
  await wait(60);
  while (performance.now() - t0 < max && still < 4) {
    await new Promise((r) => requestAnimationFrame(r));
    if (scrollY === last) still++; else { still = 0; last = scrollY; }
  }
}

export function createTour({ isStandalone, openInstall } = {}) {
  let overlay; let spot; let bubble;
  let index = 0;
  let running = false;
  let demo = null; // bewaart de spelerstatus tijdens het voorbeeld van AirPlay en Chromecast

  // ---------- Voorbeeld van de knoppen in de speler ----------
  function demoOn() {
    if (demo) return;
    const osd = $('osd');
    demo = {
      osdHidden: osd.hidden,
      name: $('osd-name').textContent,
      number: $('osd-number').textContent,
      castDemo: $('btn-cast').hidden,
    };
    $('stage').classList.add('tour-demo');
    if (demo.osdHidden) {
      osd.hidden = false;
      $('osd-number').textContent = '1';
      $('osd-name').textContent = 'NPO 1';
    }
    osd.classList.remove('dim');
    if (demo.castDemo) $('btn-cast-demo').hidden = false;
  }
  function demoOff() {
    if (!demo) return;
    $('stage').classList.remove('tour-demo');
    if (demo.osdHidden) {
      $('osd').hidden = true;
      $('osd-number').textContent = demo.number;
      $('osd-name').textContent = demo.name;
    }
    $('btn-cast-demo').hidden = true;
    demo = null;
  }

  const castButton = () => ($('btn-cast').hidden ? $('btn-cast-demo') : $('btn-cast'));

  // ---------- Stappen (opgebouwd bij elke start, in de gekozen taal) ----------
  let steps = [];
  let counted = 0;
  const makeSteps = () => [
    {
      kind: 'card',
      hero: true,
      title: L('Welkom bij Tony TV!', 'Welcome to Tony TV!'),
      text: L('Gratis tv uit Nederland, Groot-Brittannië en Amerika, plus nieuws en films van over de hele wereld. In één minuut laten we zien hoe alles werkt.',
        'Free TV from the Netherlands, Britain and America, plus news and movies from around the world. In one minute we show you how everything works.'),
      next: L('Laten we beginnen', "Let's start"),
    },
    {
      icon: ICON.tv,
      title: 'Top 30',
      text: L('De 30 bekendste Nederlandse zenders, van NPO 1 tot Ziggo Sport. Tik op een zender om te kijken.',
        'The 30 best-known Dutch channels, from NPO 1 to Ziggo Sport. Tap a channel to watch.'),
      prep: async () => { clickNav('tv'); clickTab('top'); window.scrollTo({ top: 0 }); await wait(150); },
      target: () => tab('top'),
    },
    {
      icon: ICON.globe,
      title: L('Regio, UK en US', 'Regional, UK and US'),
      text: L('Lokale zenders zoals AT5 en NH, en gratis zenders uit Groot-Brittannië en Amerika. Die spelen direct hier in de app.',
        'Local channels such as AT5 and NH, and free channels from Britain and America. They play right here in the app.'),
      prep: () => showTab(tab('us')),
      target: () => [tab('nl'), tab('uk'), tab('us')],
      after: () => $('country-tabs').scrollTo({ left: 0 }),
    },
    {
      icon: ICON.news,
      title: L('Ontdek, Nieuws en Films', 'Discover, News and Movies'),
      text: L('Ontdek zit vol shows, reality, documentaires en muziek om doorheen te zappen. Daarnaast nieuwszenders van over de hele wereld (zoals DW, Al Jazeera en euronews) en een grote collectie gratis filmzenders.',
        'Discover is full of shows, reality, documentaries and music to zap through. Plus news channels from around the world (such as DW, Al Jazeera and euronews) and a large collection of free movie channels.'),
      prep: () => showTab(tab('movies')),
      target: () => [tab('free'), tab('news'), tab('movies')],
      after: () => $('country-tabs').scrollTo({ left: 0 }),
    },
    {
      icon: ICON.clock,
      title: L('Wat is er nu op?', "What's on now?"),
      text: L('Achter elke zender zie je wat er nu op is. Het balkje laat zien hoe ver het programma is, en je ziet wat er daarna komt.',
        'Next to each channel you see what is on now. The bar shows how far along the programme is, and you see what comes next.'),
      prep: async () => { window.scrollTo({ top: 0 }); await scrollSettled(); await bringIntoView(document.querySelector('#channel-list .channel')); },
      target: () => document.querySelector('#channel-list .channel'),
    },
    {
      icon: ICON.guide,
      title: L('De tv-gids', 'The TV guide'),
      text: L('Tik onderin op Gids en dan op een zender voor de programmering. Met ▶ ga je direct naar de stream, en met Vanaf begin kijk je het programma van het begin af.',
        'Tap Guide at the bottom and then a channel for its schedule. ▶ takes you straight to the stream, and Start over plays the programme from the beginning.'),
      prep: async () => {
        clickNav('guide');
        await wait(120);
        document.querySelector('#channel-list .channel')?.click();
        await wait(200);
        await bringIntoView(document.querySelector('#channel-list .channel'), 300);
      },
      target: () => {
        const row = document.querySelector('#channel-list .channel');
        const guide = document.querySelector('#channel-list .guide');
        return [row, guide].filter(Boolean);
      },
      maxH: 230,
      after: () => {
        if (document.querySelector('#channel-list .guide')) document.querySelector('#channel-list .channel')?.click();
        clickNav('tv');
      },
    },
    {
      icon: ICON.lock,
      title: L('Waarom KIJK en NLZiet een link zijn', 'Why KIJK and NLZiet are links'),
      text: L('SBS6, Net5, Veronica en SBS9 beveiligen hun stream. Geen andere app mag die afspelen. Daarom brengt Tony TV je met één tik naar de juiste pagina.',
        'SBS6, Net5, Veronica and SBS9 protect their stream. No other app may play it. That is why Tony TV takes you to the right page with one tap.'),
      extra: `<div class="tour-mock"><span class="pill primary">${L('Terugkijken in KIJK', 'Catch up on KIJK')}</span><span class="pill">${L('Live in NLZiet (proef)', 'Live on NLZiet (trial)')}</span></div>
        <p class="tour-small">${L('KIJK is gratis. NLZiet heeft een gratis proefperiode. NPO werkt net zo, via de gratis NPO Start-app.', 'KIJK is free. NLZiet has a free trial. NPO works the same way, via the free NPO Start app.')}</p>`,
      prep: async () => {
        clickNav('tv'); clickTab('top');
        await wait(150);
        window.scrollTo({ top: 0 });
        await scrollSettled();
        await bringIntoView(channelRow('SBS6'), 330);
      },
      target: () => channelRow('SBS6'),
    },
    {
      icon: ICON.airplay,
      title: L('AirPlay naar je tv', 'AirPlay to your TV'),
      text: L('Kijk je op je iPhone? Tik op dit icoon en kies je Apple TV of AirPlay-tv. Beeld en geluid gaan dan samen naar je tv.',
        'Watching on your iPhone? Tap this icon and choose your Apple TV or AirPlay TV. Picture and sound then go to your TV together.'),
      prep: async () => { window.scrollTo({ top: 0 }); demoOn(); await scrollSettled(); },
      target: () => $('btn-airplay'),
      pad: 4,
    },
    {
      icon: ICON.cast,
      title: L('Casten: AirPlay voor Android', 'Casting: AirPlay for Android'),
      text: L('Tik op dit icoon. Heb je een Chromecast of Google TV, dan kies je die direct. Voor elke andere smart-tv (Samsung, LG, Philips) opent de zender in een gratis cast-app. Op de iPhone gebruik je AirPlay.',
        'Tap this icon. If you have a Chromecast or Google TV, you pick it right away. For any other smart TV (Samsung, LG, Philips) the channel opens in a free cast app. On iPhone you use AirPlay.'),
      prep: async () => { demoOn(); await wait(100); },
      target: () => castButton(),
      pad: 4,
      after: () => demoOff(),
    },
    {
      kind: 'card',
      finale: true,
      title: L('Klaar! Veel kijkplezier.', 'All set! Enjoy watching.'),
      text: L('Tip: met het hartje zet je zenders bij je favorieten. De rondleiding en de taal vind je onder Instellingen.',
        'Tip: the heart adds channels to your favourites. The tour and the language are under Settings.'),
      next: L('Begin met kijken', 'Start watching'),
    },
  ];

  // ---------- Opbouw ----------
  function build() {
    overlay = document.createElement('div');
    overlay.className = 'tour';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = '<div class="tour-spot"></div><div class="tour-bubble" aria-live="polite"></div>';
    document.body.appendChild(overlay);
    spot = overlay.querySelector('.tour-spot');
    bubble = overlay.querySelector('.tour-bubble');
    overlay.addEventListener('click', (e) => {
      const a = e.target.closest('[data-act]');
      if (!a) return;
      const act = a.dataset.act;
      if (act === 'next') go(index + 1);
      else if (act === 'back') go(index - 1);
      else if (act === 'skip') finish();
      else if (act === 'install') { finish(); openInstall?.(); }
    });
    addEventListener('resize', place);
    addEventListener('keydown', onKey);
  }

  function onKey(e) {
    if (!running) return;
    // Enter op een knop doet al wat die knop zegt; niet nog een keer 'volgende'.
    if (e.key === 'ArrowRight' || (e.key === 'Enter' && !e.target.closest?.('button'))) go(index + 1);
    else if (e.key === 'ArrowLeft') go(index - 1);
    else if (e.key === 'Escape') finish();
  }

  function rectOf(target, maxH) {
    const els = (Array.isArray(target) ? target : [target]).filter((el) => el && el.getClientRects().length);
    if (!els.length) return null;
    const rs = els.map((el) => el.getBoundingClientRect());
    const r = {
      left: Math.min(...rs.map((x) => x.left)), top: Math.min(...rs.map((x) => x.top)),
      right: Math.max(...rs.map((x) => x.right)), bottom: Math.max(...rs.map((x) => x.bottom)),
    };
    if (maxH) r.bottom = Math.min(r.bottom, r.top + maxH);
    // Binnen het scherm houden.
    r.left = Math.max(r.left, 4); r.top = Math.max(r.top, 4);
    r.right = Math.min(r.right, innerWidth - 4); r.bottom = Math.min(r.bottom, innerHeight - 4);
    return r;
  }

  function dots() {
    const n = steps.slice(0, index + 1).filter((s) => s.kind !== 'card').length;
    return `<div class="tour-progress"><span>${n} ${L('van', 'of')} ${counted}</span><span class="tour-dots">${
      Array.from({ length: counted }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span></div>`;
  }

  function confetti() {
    const colors = ['#ff9f1c', '#ffbf69', '#4ea1ff', '#e63946', '#2ec4b6', '#ffffff'];
    return `<div class="tour-confetti" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => {
      const x = (Math.random() * 2 - 1) * 160; const y = -60 - Math.random() * 160;
      return `<i style="--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px;--r:${(Math.random() * 720 - 360).toFixed(0)}deg;--d:${(Math.random() * .25).toFixed(2)}s;background:${colors[i % colors.length]}"></i>`;
    }).join('')}</div>`;
  }

  function renderBubble(s) {
    const isCard = s.kind === 'card';
    const logo = '<span class="brand-mark tour-logo"><span class="scr">T</span></span>';
    let actions;
    if (s.finale) {
      actions = `<button class="pill primary" data-act="skip">${s.next}</button>${
        isStandalone?.() ? '' : `<button class="pill" data-act="install">${L('Zet Tony TV op je beginscherm', 'Add Tony TV to your home screen')}</button>`}`;
    } else if (isCard) {
      actions = `<button class="pill primary" data-act="next">${s.next}</button><button class="pill ghost" data-act="skip">${L('Later', 'Later')}</button>`;
    } else {
      actions = `<button class="pill ghost" data-act="back">${L('Terug', 'Back')}</button><button class="pill primary" data-act="next">${
        index === steps.length - 2 ? L('Afronden', 'Finish') : L('Volgende', 'Next')}</button>`;
    }
    bubble.className = 'tour-bubble' + (isCard ? ' card' : '');
    bubble.innerHTML = `
      ${isCard ? '' : `<button class="tour-x" data-act="skip" aria-label="${L('Rondleiding overslaan', 'Skip tour')}">${L('Overslaan', 'Skip')}</button>`}
      ${s.finale ? confetti() : ''}
      ${isCard ? `<div class="tour-hero">${logo}</div>` : `<div class="tour-icon">${s.icon}</div>`}
      <h3>${s.title}</h3>
      <p>${s.text}</p>
      ${s.extra || ''}
      ${isCard ? '' : dots()}
      <div class="tour-actions">${actions}</div>
      <span class="tour-arrow"></span>`;
    // Logo in de kaart reageert op tikken, net als bovenin.
    bubble.querySelector('.tour-logo')?.addEventListener('click', (e) => zap(e.currentTarget));
    if (isCard) setTimeout(() => zap(bubble.querySelector('.tour-logo')), 250);
  }

  function place() {
    if (!running) return;
    const s = steps[index];
    const r = s.kind === 'card' ? null : rectOf(s.target(), s.maxH);
    const pad = s.pad ?? 8;
    if (!r) {
      overlay.classList.add('no-spot');
      spot.style.cssText = `left:${innerWidth / 2}px;top:${innerHeight / 2}px;width:0;height:0;`;
      bubble.style.left = ''; bubble.style.top = ''; bubble.dataset.side = 'center';
      return;
    }
    overlay.classList.remove('no-spot');
    const x = r.left - pad; const y = r.top - pad;
    const w = r.right - r.left + pad * 2; const h = r.bottom - r.top + pad * 2;
    spot.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;`;
    // Ballon onder of boven de spotlight, waar de meeste ruimte is.
    const bw = Math.min(360, innerWidth - 24);
    bubble.style.width = bw + 'px';
    const bh = bubble.offsetHeight;
    const below = innerHeight - (y + h);
    const side = below >= bh + 24 || below >= y ? 'below' : 'above';
    let top = side === 'below' ? y + h + 14 : y - bh - 14;
    top = Math.max(12, Math.min(top, innerHeight - bh - 12));
    let left = x + w / 2 - bw / 2;
    left = Math.max(12, Math.min(left, innerWidth - bw - 12));
    bubble.style.left = left + 'px';
    bubble.style.top = top + 'px';
    bubble.dataset.side = side;
    const ax = Math.max(18, Math.min(x + w / 2 - left, bw - 18));
    bubble.style.setProperty('--ax', ax + 'px');
  }

  async function go(i) {
    if (i < 0 || !running) return;
    if (i >= steps.length) { finish(); return; }
    const prev = steps[index];
    if (prev && i !== index) prev.after?.();
    index = i;
    const s = steps[i];
    bubble.classList.add('out');
    await s.prep?.();
    if (!running || index !== i) return;
    renderBubble(s);
    place();
    // Na het scrollen nog een keer meten.
    requestAnimationFrame(() => { place(); bubble.classList.remove('out'); });
    setTimeout(place, 400);
    bubble.querySelector('.pill.primary')?.focus({ preventScroll: true });
  }

  function finish() {
    if (!running) return;
    steps[index]?.after?.();
    demoOff();
    running = false;
    try { localStorage.setItem(DONE_KEY, String(Date.now())); } catch { /* genegeerd */ }
    overlay.classList.add('closing');
    setTimeout(() => { overlay.remove(); overlay = null; }, 300);
    document.body.classList.remove('touring');
    removeEventListener('resize', place);
    removeEventListener('keydown', onKey);
    clickNav('tv');
    window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' });
    dispatchEvent(new CustomEvent('tony:tour-done'));
  }

  function start() {
    if (running) return;
    running = true;
    index = 0;
    steps = makeSteps();
    counted = steps.filter((s) => s.kind !== 'card').length;
    document.body.classList.add('touring');
    build();
    go(0);
  }

  return { start, isDone: () => !!localStorage.getItem(DONE_KEY), isRunning: () => running };
}

// Logo-animatie: tv uit en weer aan.
export function zap(el) {
  if (!el) return;
  el.classList.remove('zap');
  void el.offsetWidth;
  el.classList.add('zap');
  setTimeout(() => el.classList.remove('zap'), 850);
}
