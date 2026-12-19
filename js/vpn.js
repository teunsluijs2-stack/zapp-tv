// VPN: een website kan zelf geen VPN-verbinding maken (de browser geeft daar geen toegang toe).
// Tony TV opent daarom een gratis VPN-app en laat daarna zien vanuit welk land je kijkt.
// Windscribe Free laat je zelf het land kiezen (VS, VK, Nederland, Zwitserland; 10 GB per maand).
// Proton VPN Free is onbeperkt, maar kiest zelf het land. Albanië zit alleen in betaalde VPN's.
// Zenders met "alleen in de VS" spelen dan ook als je via de VS kijkt.
// Je land opvragen gebeurt alleen als je deze functie gebruikt (bij country.is, anders geojs.io).
import { L } from './i18n.js';

const KEY = 'zapp.vpn';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* genegeerd */ } };

// De landen die je wilde. paid: geen gratis VPN biedt dit land aan.
const EXTRA = { de: ['Duitsland', 'Germany'], es: ['Spanje', 'Spain'], be: ['België', 'Belgium'], fr: ['Frankrijk', 'France'], ca: ['Canada', 'Canada'] };
export const PLACES = () => withTarget([
  { cc: 'us', flag: '🇺🇸', name: L('de Verenigde Staten', 'the United States'), short: L('VS', 'US') },
  { cc: 'uk', flag: '🇬🇧', name: L('het Verenigd Koninkrijk', 'the United Kingdom'), short: L('VK', 'UK') },
  { cc: 'nl', flag: '🇳🇱', name: L('Nederland', 'the Netherlands'), short: L('Nederland', 'Netherlands') },
  { cc: 'ch', flag: '🇨🇭', name: L('Zwitserland', 'Switzerland'), short: L('Zwitserland', 'Switzerland') },
  { cc: 'al', flag: '🇦🇱', name: L('Albanië', 'Albania'), short: L('Albanië', 'Albania'), paid: true },
]);
// Komt het gekozen land uit een zender (bijvoorbeeld Duitsland), dan staat het ook in de lijst.
function withTarget(list) {
  const t = read().target;
  if (t && EXTRA[t] && !list.some((p) => p.cc === t)) list.push({ cc: t, flag: flagOf(t), name: L(...EXTRA[t]), short: L(...EXTRA[t]), maybe: true });
  return list;
}
const FLAGS = { us: '🇺🇸', nl: '🇳🇱', uk: '🇬🇧', al: '🇦🇱', ch: '🇨🇭', de: '🇩🇪', be: '🇧🇪', es: '🇪🇸', fr: '🇫🇷', jp: '🇯🇵', ca: '🇨🇦', ro: '🇷🇴', pl: '🇵🇱', no: '🇳🇴', mx: '🇲🇽', sg: '🇸🇬' };
export const flagOf = (cc) => FLAGS[cc] || '🌐';
// Naam van een land in een zin: "alleen in de VS".
export const inCountry = (cc) => ({
  us: L('de VS', 'the US'), uk: L('het VK', 'the UK'), de: L('Duitsland', 'Germany'), es: L('Spanje', 'Spain'),
  be: L('België', 'Belgium'), nl: L('Nederland', 'the Netherlands'), fr: L('Frankrijk', 'France'),
  ch: L('Zwitserland', 'Switzerland'), al: L('Albanië', 'Albania'), ca: 'Canada', jp: 'Japan', ro: L('Roemenië', 'Romania'),
  pl: L('Polen', 'Poland'), no: L('Noorwegen', 'Norway'), hk: 'Hongkong', mx: 'Mexico', sg: 'Singapore',
}[cc] || L('één land', 'one country'));

const ua = navigator.userAgent;
const isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(ua);
// Android: de app openen als hij er is, anders de Play Store. iPhone: de App Store-pagina (met "Open").
const appLink = (pkg, iosId, web) => {
  const play = `https://play.google.com/store/apps/details?id=${pkg}`;
  if (isAndroid) return `intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=${pkg};S.browser_fallback_url=${encodeURIComponent(play)};end`;
  if (isIOS) return `https://apps.apple.com/app/id${iosId}`;
  return web;
};
export const windscribeLink = () => appLink('com.windscribe.vpn', '1129435228', 'https://windscribe.com/download');
export const protonLink = () => appLink('ch.protonvpn.android', '1437005085', 'https://protonvpn.com/download');

let current = read().where || null; // laatst gemeten land (kleine letters, gb = uk)
const listeners = new Set();
export const where = () => current;
// Thuisland: waar je zonder VPN bent. De eerste meting die niet het gekozen VPN-land is
// (en een meting na "Tony VPN uit"); zolang onbekend: Nederland.
export const homeCountry = () => read().homeV || 'nl';
let fresh = 0; // tijdstip van de laatste geslaagde meting in deze sessie
/** Staat er nu een VPN aan (je kijkt vanuit een ander land dan thuis)? */
// Alleen op een verse meting: een oude waarde uit een vorige sessie telt niet.
export const vpnActive = () => enabled() && !!current && Date.now() - fresh < 15 * 60e3 && current !== homeCountry();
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
  const st = read();
  if (cc) fresh = Date.now();
  // Thuisland alleen vastleggen als er nog nooit een VPN is gebruikt; anders blijft het Nederland.
  if (cc && !st.homeV && !st.opened && !st.ran && !st.sc) write({ homeV: cc });
  if (cc && cc !== current) {
    const before = current;
    current = cc;
    write({ where: cc });
    listeners.forEach((f) => f(cc, before));
  }
  return current;
}

// ---------- Eén tik VPN op de iPhone (app Opdrachten) ----------
// Je maakt één keer een opdracht "Tony VPN" met de taak "Stel VPN in" (Verbind, Windscribe of Proton).
// Daarna start het schildje die opdracht met één tik. Optioneel: "Tony VPN uit" om te verbreken.
export const SC_ON = 'Tony VPN';
export const SC_OFF = 'Tony VPN uit';
export const canShortcut = () => isIOS;
export const oneTap = () => isIOS && !!read().sc;
let toastFn = null;
let checkTimer = 0;
// Na de opdracht: even wachten (de verbinding start nog), dan meten. Verbindt Windscribe met een
// ander land dan gekozen, dan het VPN-scherm met de knop om het land in Windscribe te kiezen.
function afterShortcut(ran) {
  clearTimeout(checkTimer);
  checkTimer = setTimeout(async () => {
    await refresh();
    if (ran === SC_ON && current && !onTarget()) { write({ fix: true }); openVpn(); }
  }, 4000);
}
// Als app op het beginscherm kan Opdrachten niet zelf terugspringen (iOS kent geen link naar
// een web-app): dan tik je linksboven op ◀. In Safari springt Opdrachten na afloop terug.
export const standalone = () => !!navigator.standalone || matchMedia('(display-mode: standalone)').matches;
export function runShortcut(name) {
  write({ ran: name, ranAt: Date.now() });
  const n = encodeURIComponent(name);
  if (standalone()) { location.href = `shortcuts://run-shortcut?name=${n}`; return; }
  const back = (v) => encodeURIComponent(`${location.origin}${location.pathname}?vpn=${v}`);
  location.href = `shortcuts://x-callback-url/run-shortcut?name=${n}&x-success=${back('ok')}&x-error=${back('fout')}&x-cancel=${back('stop')}`;
}
const target = () => read().target || 'us';
// Staat de VPN (volgens de gemeten locatie) op het gekozen land?
const onTarget = () => !!current && current === target();

/** VPN aanzetten voor een land: met één tik (iPhone-opdracht) of via het VPN-scherm. */
export function connectFor(cc, toast) {
  write({ target: cc, on: true });
  if (oneTap()) {
    toast?.(standalone() ? L('VPN gaat aan. Tik daarna linksboven op ◀ om terug te gaan.', 'Turning the VPN on. Then tap ◀ at the top left to come back.') : L('VPN gaat aan via Opdrachten…', 'Turning the VPN on via Shortcuts…'));
    runShortcut(SC_ON);
  } else openVpn();
}

/** Het VPN-scherm vullen en openen. */
export function openVpn() {
  write({ on: true });
  const sheet = document.getElementById('vpn-sheet');
  const body = document.getElementById('vpn-body');
  const draw = () => {
    const place = PLACES().find((p) => p.cc === target());
    const now = current ? `${flagOf(current)} ${L('Je kijkt nu vanuit', 'You are watching from')} <strong>${inCountry(current)}</strong>` : L('Even kijken vanuit welk land je kijkt…', 'Checking which country you are watching from…');
    const match = onTarget();
    if (match && read().fix) write({ fix: false });
    const fix = !!read().fix && !!current && !match;
    const pc = `${place?.flag} <strong>${place?.short}</strong>`;
    const sc = oneTap();
    const main = sc
      ? (match
        ? `<button class="pill sheet-btn" data-sc-off>${L('Zet VPN uit', 'Turn VPN off')}</button>`
        : `<button class="pill primary sheet-btn" data-sc-on>${L('Zet VPN aan', 'Turn VPN on')}</button>`)
      : `<a class="pill primary sheet-btn" data-open href="${windscribeLink()}" target="_blank" rel="noopener">${L('Verbind via Windscribe', 'Connect with Windscribe')}</a>`;
    const scBlock = !canShortcut() ? '' : sc
      ? `<details class="vpn-sc"><summary>${L('Eén tik VPN staat aan', 'One-tap VPN is on')}</summary>
          <p>${L(`Het schildje start de opdracht <strong>${SC_ON}</strong>. Windscribe verbindt met het land dat je daar het laatst koos; kies dus één keer ${pc} in Windscribe. Uitzetten met één tik: maak ook een opdracht <strong>${SC_OFF}</strong> met de taak op Verbreek verbinding.`, `The shield runs the shortcut <strong>${SC_ON}</strong>. Windscribe connects to the country you last picked there, so pick ${pc} in Windscribe once. To turn it off with one tap, also make a shortcut <strong>${SC_OFF}</strong> with the action set to Disconnect.`)}</p>
          <a class="pill sheet-btn" data-open href="${windscribeLink()}" target="_blank" rel="noopener">${L('Open Windscribe', 'Open Windscribe')}</a>
          <button class="vpn-link" data-sc-reset>${L('Eén tik VPN uitzetten', 'Turn off one-tap VPN')}</button></details>`
      : `<div class="vpn-sc"><p class="vpn-sc-title">${L('Eén tik VPN met Opdrachten', 'One-tap VPN with Shortcuts')}</p>
          <ol class="install-steps">
            <li><span>${L(`Open Windscribe (knop hierboven), kies ${pc} en verbind één keer. Windscribe onthoudt dat land; de opdracht verbindt daarna altijd daar.`, `Open Windscribe (button above), pick ${pc} and connect once. Windscribe remembers that country; the shortcut then always connects there.`)}</span></li>
            <li><span>${L('Tik op <strong>Maak opdracht</strong>. Tik op <strong>Voeg taak toe</strong>, zoek op <strong>VPN</strong> en kies <strong>Stel VPN in</strong>. Kies bij VPN <strong>Windscribe</strong> en laat <strong>Verbind</strong> staan.', 'Tap <strong>Make shortcut</strong>. Tap <strong>Add Action</strong>, search for <strong>VPN</strong> and pick <strong>Set VPN</strong>. Choose <strong>Windscribe</strong> as the VPN and keep <strong>Connect</strong>.')}</span></li>
            <li><span>${L(`Tik bovenaan op de naam, noem hem precies <strong>${SC_ON}</strong> en tik op Gereed.`, `Tap the name at the top, call it exactly <strong>${SC_ON}</strong> and tap Done.`)}</span></li>
            <li><span>${L(`Kom terug en tik op <strong>Test</strong>. Werkt het, dan zet je de VPN voortaan met één tik op het schildje aan.${standalone() ? ' Opdrachten blijft daarna open: tik linksboven op <strong>◀</strong> om terug te gaan.' : ''}`, `Come back and tap <strong>Test</strong>. If it works, one tap on the shield turns the VPN on from now on.${standalone() ? ' Shortcuts then stays open: tap <strong>◀</strong> at the top left to go back.' : ''}`)}</span></li>
          </ol>
          <div class="vpn-sc-btns"><a class="pill sheet-btn" href="shortcuts://create-shortcut">${L('Maak opdracht', 'Make shortcut')}</a>
          <button class="pill primary sheet-btn" data-sc-test>${L('Test', 'Test')}</button></div></div>`;
    body.innerHTML = `
      ${fix ? `<div class="vpn-fix"><p><strong>${L(`Windscribe verbindt nu via ${flagOf(current)} ${inCountry(current)}`, `Windscribe now connects via ${flagOf(current)} ${inCountry(current)}`)}</strong><br>${L(`Windscribe gebruikt het land dat je daar het laatst koos. Open Windscribe, kies ${pc} en verbind. Daarna gaat één tik op het schildje altijd direct naar ${place?.flag} ${place?.short}.`, `Windscribe uses the country you last picked there. Open Windscribe, pick ${pc} and connect. After that, one tap on the shield always goes straight to ${place?.flag} ${place?.short}.`)}</p>
        <a class="pill primary sheet-btn" data-open href="${windscribeLink()}" target="_blank" rel="noopener">${L('Open Windscribe', 'Open Windscribe')}</a></div>` : ''}
      <p class="vpn-now${match ? ' ok' : ''}">${now}${match ? ` <span class="vpn-ok">${L('Klaar', 'Ready')}</span>` : ''}</p>
      <p class="vpn-q">${L('Via welk land wil je kijken?', 'Which country do you want to watch from?')}</p>
      <div class="vpn-places">${PLACES().map((p) => `<button class="vpn-place${p.cc === target() ? ' active' : ''}" data-cc="${p.cc}"><span>${p.flag}</span>${p.short}${p.paid ? `<small>${L('betaald', 'paid')}</small>` : ''}</button>`).join('')}</div>
      ${main}
      ${sc ? '' : `<ol class="install-steps vpn-steps">
        <li><span>${place?.paid
          ? L(`${pc} zit niet in een gratis VPN. Met Windscribe Pro of Proton VPN Plus (betaald) kies je het in de landenlijst.`, `${pc} is not part of any free VPN. With Windscribe Pro or Proton VPN Plus (paid) you pick it in the country list.`)
          : L(`Kies ${pc} in de landenlijst${place?.maybe ? ' (niet elk gratis plan heeft dit land)' : ''} en zet de VPN aan. Gratis met een account: 10 GB per maand, genoeg voor een paar uur tv.`, `Choose ${pc} in the country list${place?.maybe ? ' (not every free plan has this country)' : ''} and switch the VPN on. Free with an account: 10 GB a month, enough for a few hours of TV.`)}</span></li>
        <li><span>${L('Kom terug naar Tony TV. Bij het schildje rechtsboven zie je de vlag van het land waarvan je nu kijkt.', 'Come back to Tony TV. The flag next to the shield at the top shows the country you are watching from.')}</span></li>
      </ol>`}
      <p class="vpn-alt">${L(`Liever onbeperkt? <a data-open href="${protonLink()}" target="_blank" rel="noopener">Proton VPN</a> is ook gratis, maar kiest zelf het land (onder meer VS, Nederland of Zwitserland).`, `Prefer unlimited? <a data-open href="${protonLink()}" target="_blank" rel="noopener">Proton VPN</a> is free too, but picks the country itself (including the US, the Netherlands or Switzerland).`)}</p>
      <p class="install-note">${L('Op tv kijken met de VPN aan? Tik op het AirPlay- of cast-icoon. Tony TV laat je dan je scherm spiegelen, zodat ook de tv via de VPN kijkt.', 'Watching on TV with the VPN on? Tap the AirPlay or cast icon. Tony TV then lets you mirror your screen, so the TV also watches through the VPN.')}</p>
      <p class="install-note">${L('Niet elke omroep staat kijken via een ander land toe; zenders met "alleen in …" spelen alleen vanuit dat land.', 'Not every broadcaster allows watching from another country; channels marked "only in …" only play from that country.')}</p>
      ${scBlock}`;
    body.querySelectorAll('[data-cc]').forEach((b) => { b.onclick = () => { write({ target: b.dataset.cc }); draw(); }; });
    body.querySelectorAll('[data-open]').forEach((a) => a.addEventListener('click', () => write({ opened: Date.now() })));
    body.querySelector('[data-sc-on]')?.addEventListener('click', () => { sheet.hidden = true; runShortcut(SC_ON); });
    body.querySelector('[data-sc-off]')?.addEventListener('click', () => { sheet.hidden = true; runShortcut(SC_OFF); });
    body.querySelector('[data-sc-test]')?.addEventListener('click', () => { write({ sc: true }); sheet.hidden = true; runShortcut(SC_ON); });
    body.querySelector('[data-sc-reset]')?.addEventListener('click', () => { write({ sc: false }); draw(); });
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
  toastFn = toast;
  // Eén tik: staat de VPN nog niet op het gekozen land, dan de opdracht starten; anders het scherm (met Zet VPN uit).
  btn.onclick = () => {
    if (!oneTap() || onTarget()) { openVpn(); return; }
    write({ on: true });
    toast?.(standalone() ? L('VPN gaat aan. Tik daarna linksboven op ◀ om terug te gaan.', 'Turning the VPN on. Then tap ◀ at the top left to come back.') : L('VPN gaat aan via Opdrachten…', 'Turning the VPN on via Shortcuts…'));
    runShortcut(SC_ON);
  };
  document.getElementById('vpn-close').onclick = () => { sheet.hidden = true; };
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
  onChange((cc, before) => {
    paint();
    onCountry?.(cc);
    if (before) toast?.(L(`Je kijkt nu via ${flagOf(cc)} ${inCountry(cc)}.`, `You are now watching via ${flagOf(cc)} ${inCountry(cc)}.`));
  });
  paint();
  // Na het schakelen in de VPN-app kom je terug in de app: dan opnieuw kijken. Na de opdracht
  // nog een keer na een paar seconden (de verbinding kan nog opstarten), en klopt het land
  // dan nog niet, dan het VPN-scherm met uitleg.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    refresh();
    const { ran, ranAt } = read();
    if (!ranAt || Date.now() - ranAt > 3 * 60e3) return;
    write({ ranAt: 0 });
    afterShortcut(ran);
  });
  // Terug uit Opdrachten in Safari (x-success / x-error): de pagina opent opnieuw met ?vpn=.
  const q = new URLSearchParams(location.search);
  if (q.has('vpn')) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (q.get('vpn') === 'ok') afterShortcut(read().ran);
    else if (q.get('vpn') === 'fout') {
      toast?.(L(`De opdracht kon niet starten${q.get('errorMessage') ? `: ${q.get('errorMessage')}` : ''}. Heet hij precies "${read().ran || SC_ON}"?`, `The shortcut could not run${q.get('errorMessage') ? `: ${q.get('errorMessage')}` : ''}. Is it named exactly "${read().ran || SC_ON}"?`));
      openVpn();
    }
  }
  addEventListener('online', () => refresh());
  setInterval(() => { if (!document.hidden && enabled()) refresh(); }, 3 * 60e3);
  refresh();
}
