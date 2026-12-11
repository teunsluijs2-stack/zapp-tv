// "Installeer app": Tony TV zo makkelijk mogelijk op het beginscherm zetten.
//
// Per situatie de kortste route:
// - Chrome/Edge (Android, computer): direct het installatievenster van de browser.
// - Safari op iPhone/iPad: drie stappen plus een bewegende pijl naar de knop waarop je tikt.
// - Chrome/Firefox/Edge op iOS: een knop die de pagina in Safari opent (daar gaat het het makkelijkst).
// - Ingebouwde browser van Instagram, Facebook, TikTok enz.: daar kan installeren niet, dus openen in Safari/Chrome.
// - Computer zonder installatievenster: een QR-code om met de iPhone-camera te scannen.
// Bij het eerste bezoek verschijnt onderin een balk; ?install in de link opent het scherm meteen.

const DISMISS_KEY = 'zapp.installDismissed';
const DISMISS_DAYS = 14;

const SHARE_ICON = '<span class="ico"><svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg></span>';
const ADD_ICON = '<span class="ico"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg></span>';
const DOTS_ICON = '<span class="ico dots">•••</span>';
const MENU_ICON = '<span class="ico dots">⋮</span>';

const ua = navigator.userAgent;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIPad = () => /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isIOS = () => /iPhone|iPod/.test(ua) || isIPad();
const isAndroid = () => /Android/.test(ua);
const isInApp = () => /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\/|Twitter|Pinterest|GSA\/|; wv\)/.test(ua);
const isIOSOtherBrowser = () => /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
// Safari 26 (iOS 26) verstopt Delen onder de knop met drie puntjes.
const safariVersion = () => Number((ua.match(/Version\/(\d+)/) || [])[1] || 0);

export function detect() {
  if (isStandalone()) return 'standalone';
  if (isInApp()) return 'inapp';
  if (isIOS()) return isIOSOtherBrowser() ? 'ios-browser' : 'ios-safari';
  if (isAndroid()) return 'android';
  return 'desktop';
}

const appUrl = () => location.origin + location.pathname;

function safariLink() {
  // Niet officieel gedocumenteerd, maar opent op iOS de pagina in Safari.
  return 'x-safari-' + appUrl();
}

function chromeIntent() {
  const u = new URL(appUrl());
  return `intent://${u.host}${u.pathname}#Intent;scheme=https;package=com.android.chrome;end`;
}

async function copyLink(btn) {
  const url = appUrl();
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { /* genegeerd */ }
    ta.remove();
  }
  const old = btn.textContent;
  btn.textContent = 'Link gekopieerd';
  setTimeout(() => { btn.textContent = old; }, 2000);
}

let qrLoading = null;
function loadQr() {
  if (window.qrcode) return Promise.resolve(window.qrcode);
  qrLoading ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'js/vendor/qrcode.js';
    s.onload = () => resolve(window.qrcode);
    s.onerror = reject;
    document.head.appendChild(s);
  });
  return qrLoading;
}

export function setupInstall({ toast, canNudge = () => true } = {}) {
  const ctx = detect();
  const buttons = [document.getElementById('btn-install'), document.getElementById('btn-install-2')].filter(Boolean);
  const row = document.getElementById('install-row');
  const sheet = document.getElementById('install-sheet');
  const body = document.getElementById('install-body');
  const pointer = document.getElementById('install-pointer');
  const banner = document.getElementById('install-banner');
  let deferred = null;

  const show = (on) => {
    buttons.forEach((b) => { b.hidden = !on; });
    if (row) row.hidden = !on;
    if (!on) banner.hidden = true;
  };

  if (ctx === 'standalone') { show(false); return { open: () => {}, isStandalone: () => true }; }
  show(true);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    show(false);
    closeSheet();
    toast?.('Tony TV is geïnstalleerd. Je vindt hem op je beginscherm.');
  });

  function closeSheet() {
    sheet.hidden = true;
    pointer.hidden = true;
  }

  function steps(list) {
    return `<ol class="install-steps">${list.map((s) => `<li><span>${s}</span></li>`).join('')}</ol>`;
  }

  function render() {
    sheet.classList.remove('top');
    pointer.hidden = true;
    let html = '';
    if (ctx === 'ios-safari') {
      const v26 = safariVersion() >= 26;
      const first = isIPad()
        ? `Tik rechtsboven op Delen ${SHARE_ICON}.`
        : v26
          ? `Tik onderin op ${DOTS_ICON} en dan op Delen ${SHARE_ICON}.`
          : `Tik onderin op Delen ${SHARE_ICON}.`;
      html = steps([
        first,
        `Scroll omlaag (of tik op <strong>Meer</strong>) en kies <strong>Zet op beginscherm</strong> ${ADD_ICON}.`,
        'Tik op <strong>Voeg toe</strong>. Klaar: Tony TV staat op je beginscherm.',
      ]);
      // Venster bovenin zodat de pijl naar de Safari-knop zichtbaar blijft.
      sheet.classList.add('top');
      pointer.className = 'install-pointer ' + (isIPad() ? 'ipad' : v26 ? 'right' : 'center');
      pointer.querySelector('.label').textContent = isIPad() ? 'Delen' : v26 ? 'Tik hier op •••' : 'Tik hier op Delen';
      pointer.hidden = false;
    } else if (ctx === 'ios-browser') {
      html = `<p class="install-lead">Installeren gaat het makkelijkst in Safari. Eén tik en je bent er:</p>
        <a class="pill primary sheet-btn" href="${safariLink()}">Open in Safari</a>
        <p class="install-note">Opent Safari niet? Kopieer de link en plak hem in Safari.</p>
        <button class="pill sheet-btn" data-copy>Kopieer link</button>`;
    } else if (ctx === 'inapp') {
      const ios = isIOS();
      html = `<p class="install-lead">Je bekijkt Tony TV in de ingebouwde browser van een andere app. Installeren kan alleen vanuit ${ios ? 'Safari' : 'Chrome'}.</p>
        <a class="pill primary sheet-btn" href="${ios ? safariLink() : chromeIntent()}">Open in ${ios ? 'Safari' : 'Chrome'}</a>
        <p class="install-note">Werkt dat niet? Tik op ${ios ? DOTS_ICON + ' of het kompas' : MENU_ICON} en kies "Open in browser", of kopieer de link.</p>
        <button class="pill sheet-btn" data-copy>Kopieer link</button>`;
    } else if (ctx === 'android') {
      html = steps([
        `Tik rechtsboven op ${MENU_ICON}.`,
        `Kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong> ${ADD_ICON}.`,
        'Tik op <strong>Installeren</strong>. Klaar.',
      ]);
    } else {
      html = `<p class="install-lead">Scan deze code met de camera van je iPhone. Tony TV opent dan met de installatiestappen.</p>
        <div class="qr" id="install-qr" aria-label="QR-code naar Tony TV"></div>
        <p class="install-url"></p>
        <button class="pill sheet-btn" data-copy>Kopieer link</button>
        ${deferred ? '<button class="pill primary sheet-btn" data-prompt>Installeer op deze computer</button>' : ''}`;
    }
    body.innerHTML = html;
    body.querySelectorAll('[data-copy]').forEach((b) => { b.onclick = () => copyLink(b); });
    body.querySelectorAll('[data-prompt]').forEach((b) => { b.onclick = () => runPrompt(); });
    const urlEl = body.querySelector('.install-url');
    if (urlEl) urlEl.textContent = appUrl().replace(/^https?:\/\//, '');
    const qrEl = body.querySelector('#install-qr');
    if (qrEl) {
      loadQr().then((qrcode) => {
        const qr = qrcode(0, 'M');
        qr.addData(appUrl() + '?install');
        qr.make();
        qrEl.innerHTML = qr.createSvgTag({ cellSize: 5, margin: 3, scalable: true });
      }).catch(() => { qrEl.remove(); });
    }
  }

  async function runPrompt() {
    const e = deferred;
    if (!e) return false;
    deferred = null;
    e.prompt();
    try {
      const { outcome } = await e.userChoice;
      if (outcome === 'accepted') show(false);
    } catch { /* genegeerd */ }
    closeSheet();
    return true;
  }

  async function open() {
    banner.hidden = true;
    if (deferred && ctx !== 'desktop') { await runPrompt(); return; }
    render();
    sheet.hidden = false;
  }

  buttons.forEach((b) => { b.onclick = open; });
  document.getElementById('install-close').onclick = closeSheet;
  sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });

  // Balk onderin bij het eerste bezoek (en weer na 14 dagen als je hem wegtikt).
  banner.querySelector('[data-open]').onclick = open;
  banner.querySelector('[data-close]').onclick = () => {
    banner.hidden = true;
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch { /* genegeerd */ }
  };
  const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0);
  const params = new URLSearchParams(location.search);
  if (params.has('install')) {
    params.delete('install');
    const q = params.toString();
    history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash);
    open();
  } else if (Date.now() - dismissedAt > DISMISS_DAYS * 864e5) {
    setTimeout(() => { if (sheet.hidden && canNudge()) banner.hidden = false; }, 4000);
  }
  return { open, isStandalone: () => false };
}
