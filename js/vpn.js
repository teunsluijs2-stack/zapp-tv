// VPN via Proton VPN (gratis, Zwitsers, zonder reclame). Een website kan zelf geen
// VPN-verbinding maken; Tony TV opent daarom de Proton VPN-app en laat daarna zien
// vanuit welk land je kijkt. Zenders met "alleen in de VS" spelen dan ook als je via de VS kijkt.
// Je land opvragen gebeurt alleen als je deze functie gebruikt (bij country.is, anders geojs.io).
import { L } from './i18n.js';

const KEY = 'zapp.vpn';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* genegeerd */ } };

// De landen die je wilde; Proton VPN gratis kiest zelf een land (onder meer VS en Nederland).
export const PLACES = () => [
  { cc: 'us', flag: '🇺🇸', name: L('de Verenigde Staten', 'the United States'), short: L('VS', 'US') },
  { cc: 'nl', flag: '🇳🇱', name: L('Nederland', 'the Netherlands'), short: L('Nederland', 'Netherlands') },
  { cc: 'uk', flag: '🇬🇧', name: L('het Verenigd Koninkrijk', 'the United Kingdom'), short: L('VK', 'UK'), plus: true },
  { cc: 'al', flag: '🇦🇱', name: L('Albanië', 'Albania'), short: L('Albanië', 'Albania'), plus: true },
  { cc: 'ch', flag: '🇨🇭', name: L('Zwitserland', 'Switzerland'), short: L('Zwitserland', 'Switzerland') },
];
const FLAGS = { us: '🇺🇸', nl: '🇳🇱', uk: '🇬🇧', al: '🇦🇱', ch: '🇨🇭', de: '🇩🇪', be: '🇧🇪', es: '🇪🇸', fr: '🇫🇷', jp: '🇯🇵', ca: '🇨🇦', ro: '🇷🇴', pl: '🇵🇱', no: '🇳🇴', mx: '🇲🇽', sg: '🇸🇬' };
export const flagOf = (cc) => FLAGS[cc] || '🌐';
// Naam van een land in een zin: "alleen in de VS".
export const inCountry = (cc) => ({
  us: L('de VS', 'the US'), uk: L('het VK', 'the UK'), de: L('Duitsland', 'Germany'), es: L('Spanje', 'Spain'),
  be: L('België', 'Belgium'), nl: L('Nederland', 'the Netherlands'), fr: L('Frankrijk', 'France'),
}[cc] || L('één land', 'one country'));

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
const PLAY = 'https://play.google.com/store/apps/details?id=ch.protonvpn.android';
export function protonLink() {
  if (isAndroid) return `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=ch.protonvpn.android;S.browser_fallback_url=${encodeURIComponent(PLAY)};end`;
  if (isIOS) return 'https://apps.apple.com/app/id1437005085';
  return 'https://protonvpn.com/download';
}

let current = read().where || null; // laatst gemeten land (kleine letters, gb = uk)
const listeners = new Set();
export const where = () => current;
export const enabled = () => !!read().on;
export const onChange = (cb) => listeners.add(cb);

async function lookup() {
  const tries = [
    ['https://api.country.is/', (j) => j.country],
    ['https://get.geojs.io/v1/ip/country.json', (j) => j.country],
  ];
  for (const [url, pick] of tries) {
    try {
      const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
      if (!r.ok) continue;
      const cc = String(pick(await r.json()) || '').toLowerCase();
      if (/^[a-z]{2}$/.test(cc)) return cc === 'gb' ? 'uk' : cc;
    } catch { /* volgende proberen */ }
  }
  return null;
}

/** Land opnieuw bepalen (alleen als de functie aan staat). Geeft het land terug. */
export async function refresh() {
  if (!enabled()) return null;
  const cc = await lookup();
  if (cc && cc !== current) {
    const before = current;
    current = cc;
    write({ where: cc });
    listeners.forEach((f) => f(cc, before));
  }
  return current;
}

/** Het VPN-scherm vullen en openen. */
export function openVpn() {
  write({ on: true });
  const sheet = document.getElementById('vpn-sheet');
  const body = document.getElementById('vpn-body');
  const draw = () => {
    const target = read().target || 'us';
    const place = PLACES().find((p) => p.cc === target);
    const now = current ? `${flagOf(current)} ${L('Je kijkt nu vanuit', 'You are watching from')} <strong>${inCountry(current)}</strong>` : L('Even kijken vanuit welk land je kijkt…', 'Checking which country you are watching from…');
    const match = current && current === target;
    body.innerHTML = `
      <p class="vpn-now${match ? ' ok' : ''}">${now}${match ? ` <span class="vpn-ok">${L('Klaar', 'Ready')}</span>` : ''}</p>
      <p class="vpn-q">${L('Via welk land wil je kijken?', 'Which country do you want to watch from?')}</p>
      <div class="vpn-places">${PLACES().map((p) => `<button class="vpn-place${p.cc === target ? ' active' : ''}" data-cc="${p.cc}"><span>${p.flag}</span>${p.short}${p.plus ? '<small>Plus</small>' : ''}</button>`).join('')}</div>
      <a class="pill primary sheet-btn" data-open href="${protonLink()}" target="_blank" rel="noopener">${L('Open Proton VPN', 'Open Proton VPN')}</a>
      <ol class="install-steps vpn-steps">
        <li><span>${place?.plus
          ? L(`Kies <strong>${place.short}</strong> in de landenlijst en tik op Verbinden. Dit land zit in Proton VPN Plus (betaald).`, `Choose <strong>${place.short}</strong> in the country list and tap Connect. This country is part of Proton VPN Plus (paid).`)
          : L(`Tik op <strong>Verbinden</strong>. In de gratis versie kiest Proton zelf het land; staat er niet ${place?.flag} ${place?.short}, tik dan op <strong>Wijzig server</strong>.`, `Tap <strong>Connect</strong>. In the free version Proton picks the country; if it is not ${place?.flag} ${place?.short}, tap <strong>Change server</strong>.`)}</span></li>
        <li><span>${L('Kom terug naar Tony TV. Rechtsboven bij het schildje zie je de vlag van het land waarvan je nu kijkt.', 'Come back to Tony TV. The flag next to the shield at the top shows the country you are watching from.')}</span></li>
      </ol>
      <p class="install-note">${L('Proton VPN is gratis, onbeperkt en zonder reclame. Niet elke omroep staat kijken via een ander land toe; zenders met "alleen in …" spelen alleen vanuit dat land.', 'Proton VPN is free, unlimited and ad-free. Not every broadcaster allows watching from another country; channels marked "only in …" only play from that country.')}</p>`;
    body.querySelectorAll('[data-cc]').forEach((b) => { b.onclick = () => { write({ target: b.dataset.cc }); draw(); }; });
    body.querySelector('[data-open]').addEventListener('click', () => write({ opened: Date.now() }));
  };
  draw();
  sheet.hidden = false;
  refresh().then(draw);
  onChange(() => { if (!sheet.hidden) draw(); });
}

export function setupVpn({ toast, onCountry }) {
  const sheet = document.getElementById('vpn-sheet');
  const flag = document.getElementById('vpn-flag');
  const btn = document.getElementById('btn-vpn');
  const paint = () => {
    flag.textContent = enabled() && current ? flagOf(current) : '';
    btn.classList.toggle('on', enabled() && !!current && current !== 'nl');
  };
  btn.onclick = openVpn;
  document.getElementById('vpn-close').onclick = () => { sheet.hidden = true; };
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
  onChange((cc, before) => {
    paint();
    onCountry?.(cc);
    if (before) toast?.(L(`Je kijkt nu via ${flagOf(cc)} ${inCountry(cc)}.`, `You are now watching via ${flagOf(cc)} ${inCountry(cc)}.`));
  });
  paint();
  // Na het schakelen in Proton VPN kom je terug in de app: dan opnieuw kijken.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
  addEventListener('online', () => refresh());
  refresh();
}
