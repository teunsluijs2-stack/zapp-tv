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
  shuffle: '<svg viewBox="0 0 24 24"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  news: '<svg viewBox="0 0 24 24"><path d="M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4"/></svg>',
  mood: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M8.5 14.2a4.2 4.2 0 0 0 7 0M9.2 9.6h.01M14.8 9.6h.01"/></svg>',
  swipe: '<svg viewBox="0 0 24 24"><path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"/></svg>',
  more: '<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/></svg>',
};

// Scrolt de tabbladen zo dat `el` helemaal in beeld is.
async function showTab(el) {
  const tabs = $('country-tabs');
  if (el) tabs.scrollTo({ left: Math.max(0, el.offsetLeft + el.offsetWidth - tabs.clientWidth + 16), behavior: reduced() ? 'auto' : 'smooth' });
  await wait(350);
}

// De eerste zender in de lijst met iets in de gids (anders de eerste zender).
function rowWithGuide() {
  const rows = [...document.querySelectorAll('#channel-list .channel')];
  return rows.find((li) => li.querySelector('.ch-now') && !li.querySelector('.ch-now').hidden) || rows[0] || null;
}

function channelRow(name) {
  return [...document.querySelectorAll('#channel-list .channel')]
    .find((li) => li.querySelector('.ch-name .n')?.textContent === name);
}

function clickNav(view) {
  document.querySelector(`.nav-btn[data-view="${view}"]`)?.click();
}

const tab = (code) => document.querySelector(`#country-tabs [data-code="${code}"]`);
// Lijst kiezen: eerst de hoofdgroep openen als de subcategorie nog niet zichtbaar is.
function clickTab(code) {
  if (!tab(code)) document.querySelector(`#country-tabs .group[data-lists~="${code}"]`)?.click();
  tab(code)?.click();
}

// Wat bovenin vast in beeld staat: de speler (op de telefoon) en tijdens scrollen de categoriebalk.
function coveredTop() {
  const wide = matchMedia('(min-width: 900px)').matches;
  let top = wide ? document.querySelector('.topbar').getBoundingClientRect().bottom : $('player-wrap').getBoundingClientRect().bottom;
  const nav = $('country-tabs');
  if (!nav.hidden && nav.classList.contains('stuck')) top = Math.max(top, nav.getBoundingClientRect().bottom);
  return top;
}

// Zorgt dat een element zichtbaar is onder wat bovenin vast staat en boven de onderbalk.
// Twee keer meten: na het scrollen kan de categoriebalk vast zijn gaan staan en de rij afdekken.
async function bringIntoView(el, room = 230) {
  if (!el) return;
  for (let pass = 0; pass < 2; pass++) {
    const top = coveredTop() + 12;
    const bottom = innerHeight - (document.querySelector('.bottombar')?.offsetHeight || 0) - room;
    const r = el.getBoundingClientRect();
    if (r.top >= top && r.top <= Math.max(top, bottom)) return;
    window.scrollBy({ top: r.top - top, behavior: reduced() || pass ? 'auto' : 'smooth' });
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
      text: L('Zap de wereld rond, gratis: live tv, nieuws, films en radio. In één minuut zie je hoe het werkt.',
        'Zap around the world, for free: live TV, news, movies and radio. In one minute you see how it works.'),
      next: L('Laten we beginnen', "Let's start"),
    },
    {
      icon: ICON.tv,
      title: L('Kies een categorie', 'Pick a category'),
      text: L('Kies een groep (zoals Ontdek, Films, Kids, Sport of Muziek) en daaronder een onderwerp. De balk blijft in beeld als je scrolt; tik op het logo om terug naar boven te gaan.',
        'Pick a group (such as Explore, Movies, Kids, Sport or Music) and a topic below it. The bar stays in view while you scroll; tap the logo to go back to the top.'),
      prep: async () => { clickNav('tv'); clickTab('free'); window.scrollTo({ top: 0 }); await wait(150); },
      target: () => $('country-tabs'),
    },
    {
      icon: ICON.shuffle,
      title: L('Verras me', 'Surprise me'),
      text: L('Geen idee wat je wilt zien? Deze knop kiest een willekeurige zender uit Ontdek, Docu, Films en NL regionaal.',
        'No idea what to watch? This button picks a random channel from Explore, Docs, Movies and NL regional.'),
      prep: async () => { window.scrollTo({ top: 0 }); await scrollSettled(); },
      target: () => $('btn-surprise'),
      pad: 4,
    },
    {
      icon: ICON.clock,
      title: L('Wat is er nu op?', "What's on now?"),
      text: L('Bij elke zender zie je wat er nu op is, hoe ver het programma is en wat daarna komt.',
        'Each channel shows what is on now, how far along it is and what comes next.'),
      prep: async () => { window.scrollTo({ top: 0 }); await scrollSettled(); await bringIntoView(rowWithGuide()); },
      target: () => rowWithGuide(),
    },
    {
      icon: ICON.guide,
      title: L('De tv-gids', 'The TV guide'),
      text: L('In de Gids tik je op een zender voor de programmering van de hele dag. Met ▶ kijk je direct, met Vanaf begin vanaf het begin.',
        'In the Guide, tap a channel for the whole day\'s schedule. ▶ watches right away, Start over plays from the beginning.'),
      prep: async () => {
        clickNav('guide');
        await wait(150);
        rowWithGuide()?.click();
        await wait(200);
        await bringIntoView(document.querySelector('#channel-list .guide')?.previousElementSibling, 300);
      },
      target: () => {
        const guide = document.querySelector('#channel-list .guide');
        return [guide?.previousElementSibling, guide].filter(Boolean);
      },
      maxH: 230,
      after: () => {
        const guide = document.querySelector('#channel-list .guide');
        if (guide) guide.previousElementSibling?.click();
        clickNav('tv');
      },
    },
    {
      icon: ICON.mood,
      title: L('Stemming', 'Mood'),
      text: L('Weet je niet wat je wilt zien, maar wel hoe je je voelt? Kies onderin Stemming en dan bijvoorbeeld Lachen of Rustig. Tony zoekt in de gids wat daar nu bij past.',
        'Not sure what to watch, but you know how you feel? Pick Mood at the bottom, then for example Laugh or Relax. Tony finds what fits right now in the guide.'),
      prep: async () => { clickNav('mood'); window.scrollTo({ top: 0 }); await scrollSettled(); },
      target: () => document.querySelector('.nav-btn[data-view="mood"]'),
      pad: 2,
      after: () => clickNav('tv'),
    },
    {
      icon: ICON.lock,
      title: L('Beveiligde zenders', 'Protected channels'),
      text: L('Sommige zenders beveiligen hun stream. Tony TV brengt je dan met één tik naar de officiële app of site.',
        'Some channels protect their stream. Tony TV then takes you to the official app or site with one tap.'),
      prep: async () => {
        clickNav('tv'); clickTab('top');
        await wait(150);
        window.scrollTo({ top: 0 });
        await scrollSettled();
        await bringIntoView(channelRow('SBS6'), 330);
      },
      target: () => channelRow('SBS6'),
      after: () => clickTab('free'),
    },
    {
      icon: ICON.swipe,
      title: L('Zappen', 'Zapping'),
      text: L('Veeg over het beeld omhoog of omlaag voor de volgende of vorige zender. Tik op het zendernummer linksboven voor een cijferblok.',
        'Swipe up or down on the picture for the next or previous channel. Tap the channel number at the top left for a number pad.'),
      prep: async () => { window.scrollTo({ top: 0 }); demoOn(); await scrollSettled(); },
      target: () => $('stage'),
      pad: 2,
    },
    {
      icon: ICON.airplay,
      title: L('Naar je tv', 'To your TV'),
      text: L('Tik op het AirPlay-icoon (iPhone, iPad, Mac) of het cast-icoon (Android, computer) en kies je tv.',
        'Tap the AirPlay icon (iPhone, iPad, Mac) or the cast icon (Android, computer) and choose your TV.'),
      prep: async () => { demoOn(); await wait(100); },
      target: () => [$('btn-airplay'), castButton()], // wat niet in beeld is, telt niet mee (rectOf)
      pad: 4,
    },
    {
      icon: ICON.more,
      title: L('Meer', 'More'),
      text: L('Onder ⋯ vind je Meerbeeld (tot vier zenders tegelijk), Samen kijken met vrienden op afstand, Wat heb ik gemist? en Werkt niet?.',
        'Under ⋯ you find Multiview (up to four channels at once), Watch together with friends remotely, What did I miss? and Not working?.'),
      prep: async () => { demoOn(); await wait(100); },
      target: () => $('btn-more'),
      pad: 4,
      after: () => demoOff(),
    },
    {
      kind: 'card',
      finale: true,
      title: L('Klaar! Veel kijkplezier.', 'All set! Enjoy watching.'),
      text: L('Met het hartje bewaar je favorieten, met CC zet je ondertiteling aan en met het schildje rechtsboven kijk je via een VPN. Onder Instellingen pas je je smaak, de taal en de rondleiding aan.',
        'The heart saves favourites, CC turns on subtitles and the shield at the top lets you watch via a VPN. Under Settings you can change your taste, the language and the tour.'),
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

  return { start, isDone: () => { try { return !!localStorage.getItem(DONE_KEY); } catch { return true; } }, isRunning: () => running };
}

// Logo-animatie: tv uit en weer aan.
export function zap(el) {
  if (!el) return;
  el.classList.remove('zap');
  void el.offsetWidth;
  el.classList.add('zap');
  setTimeout(() => el.classList.remove('zap'), 850);
}
