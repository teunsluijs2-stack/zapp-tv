// "Installeer app": Tony TV zo makkelijk mogelijk op het beginscherm zetten.
//
// Per situatie de kortste route:
// - Chrome/Edge (Android, computer): direct het installatievenster van de browser.
// - Safari op iPhone/iPad: drie stappen plus een bewegende pijl naar de knop waarop je tikt.
// - Chrome/Firefox/Edge op iOS (16.4+): direct installeren via Delen in die browser zelf.
// - Ingebouwde browser van Instagram, Facebook, TikTok enz.: daar kan installeren niet, dus openen in Safari/Chrome.
// - Computer zonder installatievenster: een QR-code om met de iPhone-camera te scannen.
// Bij het eerste bezoek verschijnt onderin een balk; ?install in de link opent het scherm meteen.

import { L } from './i18n.js';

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
// Android-browser die niet Chrome is (Samsung Internet, Firefox, Opera, Edge ...): casten naar
// Chromecast/Google TV en installeren werken het best vanuit Chrome.
export const isAndroidOther = () => isAndroid() && /SamsungBrowser|Firefox|OPR\/|EdgA|YaBrowser|DuckDuckGo|MiuiBrowser|HeyTapBrowser|UCBrowser|Vivaldi|Brave/.test(ua);
const isInApp = () => /FBAN|FBAV|FB_IAB|Instagram|LinkedInApp|Snapchat|musical_ly|BytedanceWebview|TikTok|Line\/|Twitter|Pinterest|GSA\/|; wv\)/.test(ua);
const isIOSOtherBrowser = () => /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
// Safari 26 (iOS 26) verstopt Delen onder de knop met drie puntjes.
const safariVersion = () => Number((ua.match(/Version\/(\d+)/) || [])[1] || 0);

export function detect() {
  if (isStandalone()) return 'standalone';
  if (isInApp()) return 'inapp';
  if (isIOS()) return isIOSOtherBrowser() ? 'ios-browser' : 'ios-safari';
  if (isAndroid()) return isAndroidOther() ? 'android-other' : 'android';
  return 'desktop';
}

const appUrl = () => location.origin + location.pathname;

function safariLink() {
  // Niet officieel gedocumenteerd, maar opent op iOS de pagina in Safari.
  return 'x-safari-' + appUrl();
}

export function chromeIntent(query = '') {
  const u = new URL(appUrl());
  const store = encodeURIComponent('https://play.google.com/store/apps/details?id=com.android.chrome');
  return `intent://${u.host}${u.pathname}${query}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${store};end`;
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
  btn.textContent = L('Link gekopieerd', 'Link copied');
  setTimeout(() => { btn.textContent = old; }, 2000);
}

let qrLoading = null;
export function loadQr() {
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
    toast?.(L('Tony TV is geïnstalleerd. Je vindt hem op je beginscherm.', 'Tony TV is installed. You will find it on your home screen.'));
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
        ? L(`Tik rechtsboven op Delen ${SHARE_ICON}.`, `Tap Share ${SHARE_ICON} at the top right.`)
        : v26
          ? L(`Tik onderin op ${DOTS_ICON} en dan op Delen ${SHARE_ICON}.`, `Tap ${DOTS_ICON} at the bottom, then Share ${SHARE_ICON}.`)
          : L(`Tik onderin op Delen ${SHARE_ICON}.`, `Tap Share ${SHARE_ICON} at the bottom.`);
      html = steps([
        first,
        L(`Scroll omlaag (of tik op <strong>Meer</strong>) en kies <strong>Zet op beginscherm</strong> ${ADD_ICON}.`,
          `Scroll down (or tap <strong>More</strong>) and choose <strong>Add to Home Screen</strong> ${ADD_ICON}.`),
        L('Tik op <strong>Voeg toe</strong>. Klaar: Tony TV staat op je beginscherm.', 'Tap <strong>Add</strong>. Done: Tony TV is on your home screen.'),
      ]);
      // Venster bovenin zodat de pijl naar de Safari-knop zichtbaar blijft.
      sheet.classList.add('top');
      pointer.className = 'install-pointer ' + (isIPad() ? 'ipad' : v26 ? 'right' : 'center');
      pointer.querySelector('.label').textContent = isIPad() ? L('Delen', 'Share') : v26 ? L('Tik hier op •••', 'Tap ••• here') : L('Tik hier op Delen', 'Tap Share here');
      pointer.hidden = false;
    } else if (ctx === 'ios-browser') {
      // Sinds iOS 16.4 kan installeren in elke browser, niet alleen in Safari.
      const chrome = /CriOS/.test(ua);
      html = steps([
        chrome
          ? L(`Tik rechts in de adresbalk op Delen ${SHARE_ICON}.`, `Tap Share ${SHARE_ICON} on the right of the address bar.`)
          : L(`Open het menu (${DOTS_ICON} of ☰) en tik op Delen ${SHARE_ICON}.`, `Open the menu (${DOTS_ICON} or ☰) and tap Share ${SHARE_ICON}.`),
        L(`Kies <strong>Zet op beginscherm</strong> ${ADD_ICON}.`, `Choose <strong>Add to Home Screen</strong> ${ADD_ICON}.`),
        L('Tik op <strong>Voeg toe</strong>. Klaar.', 'Tap <strong>Add</strong>. Done.'),
      ]) + `<p class="install-note">${L('Staat Zet op beginscherm er niet tussen? Werk iOS bij, of <a href="' + safariLink() + '">open in Safari</a>.', 'No Add to Home Screen? Update iOS, or <a href="' + safariLink() + '">open in Safari</a>.')}</p>`;
    } else if (ctx === 'inapp') {
      const ios = isIOS();
      const br = ios ? 'Safari' : 'Chrome';
      html = `<p class="install-lead">${L(`Je bekijkt Tony TV in de ingebouwde browser van een andere app. Installeren kan alleen vanuit ${br}.`, `You are viewing Tony TV in another app's built-in browser. Installing only works from ${br}.`)}</p>
        <a class="pill primary sheet-btn" href="${ios ? safariLink() : chromeIntent()}">Open in ${br}</a>
        <p class="install-note">${L(`Werkt dat niet? Tik op ${ios ? DOTS_ICON + ' of het kompas' : MENU_ICON} en kies "Open in browser", of kopieer de link.`, `Does that not work? Tap ${ios ? DOTS_ICON + ' or the compass' : MENU_ICON} and choose "Open in browser", or copy the link.`)}</p>
        <button class="pill sheet-btn" data-copy>${L('Kopieer link', 'Copy link')}</button>`;
    } else if (ctx === 'android-other') {
      // Installeren via Chrome: dan opent de app voortaan in Chrome en kan casten naar Chromecast en Google TV.
      html = `<p class="install-lead">${L('Installeer Tony TV via Chrome. Dan opent de app voortaan in Chrome en kun je direct casten naar je tv (Chromecast en Google TV).', 'Install Tony TV via Chrome. The app then always opens in Chrome and you can cast straight to your TV (Chromecast and Google TV).')}</p>
        <a class="pill primary sheet-btn" href="${chromeIntent('?install')}">${L('Open in Chrome', 'Open in Chrome')}</a>
        <p class="install-note">${L('Geen Chrome? De knop opent de Play Store. Chrome staat op bijna elke Android-telefoon al geïnstalleerd.', 'No Chrome? The button opens the Play Store. Chrome is already installed on almost every Android phone.')}</p>`;
    } else if (ctx === 'android') {
      html = steps([
        L(`Tik rechtsboven op ${MENU_ICON}.`, `Tap ${MENU_ICON} at the top right.`),
        L(`Kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong> ${ADD_ICON}.`, `Choose <strong>Install app</strong> or <strong>Add to Home screen</strong> ${ADD_ICON}.`),
        L('Tik op <strong>Installeren</strong>. Klaar.', 'Tap <strong>Install</strong>. Done.'),
      ]);
    } else {
      html = `<p class="install-lead">${L('Scan deze code met de camera van je iPhone. Tony TV opent dan met de installatiestappen.', 'Scan this code with your iPhone camera. Tony TV then opens with the install steps.')}</p>
        <div class="qr" id="install-qr" aria-label="${L('QR-code naar Tony TV', 'QR code to Tony TV')}"></div>
        <p class="install-url"></p>
        <button class="pill sheet-btn" data-copy>${L('Kopieer link', 'Copy link')}</button>
        ${deferred ? `<button class="pill primary sheet-btn" data-prompt>${L('Installeer op deze computer', 'Install on this computer')}</button>` : ''}`;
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
  // Geblokkeerde opslag (Safari 'Blokkeer alle cookies') gooit hier een fout: dan gewoon 0.
  let dismissedAt = 0;
  try { dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || 0); } catch { /* genegeerd */ }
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
