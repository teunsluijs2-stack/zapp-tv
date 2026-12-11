// "Installeer app": zet Tony TV als app op het beginscherm.
// iOS heeft geen installatie-API, dus daar tonen we de stappen via het deelmenu.
// Chrome en Edge (Android, desktop) geven een beforeinstallprompt-event dat we direct kunnen openen.

const SHARE_ICON = '<span class="ico"><svg viewBox="0 0 24 24"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg></span>';
const ADD_ICON = '<span class="ico"><svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg></span>';

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

function iosSteps() {
  const ua = navigator.userAgent;
  const otherBrowser = /CriOS|FxiOS|EdgiOS/.test(ua);
  const shareWhere = otherBrowser ? 'in de adresbalk (rechtsboven of onderin)' : 'in Safari (zie je hem niet? Tik eerst op <strong>•••</strong> onderin)';
  return {
    steps: [
      `Tik op Delen ${SHARE_ICON} ${shareWhere}.`,
      `Scroll omlaag (of tik op <strong>Meer</strong>) en kies <strong>Zet op beginscherm</strong> ${ADD_ICON}.`,
      'Tik rechtsboven op <strong>Voeg toe</strong>. Tony TV staat nu als app op je beginscherm.',
    ],
    note: otherBrowser ? 'Lukt het niet? Open deze pagina in Safari en probeer het daar.' : '',
  };
}

function otherSteps() {
  return {
    steps: [
      'Open het menu van je browser (de drie puntjes of het deelmenu).',
      `Kies <strong>App installeren</strong> of <strong>Toevoegen aan startscherm</strong> ${ADD_ICON}.`,
      'Bevestig. Tony TV opent daarna als losse app.',
    ],
    note: '',
  };
}

export function setupInstall({ toast } = {}) {
  const buttons = [document.getElementById('btn-install'), document.getElementById('btn-install-2')].filter(Boolean);
  const row = document.getElementById('install-row');
  const sheet = document.getElementById('install-sheet');
  let deferred = null;

  const show = (on) => {
    buttons.forEach((b) => { b.hidden = !on; });
    if (row) row.hidden = !on;
  };

  if (isStandalone()) { show(false); return; }
  show(true);

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e;
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    show(false);
    sheet.hidden = true;
    toast?.('Tony TV is geïnstalleerd.');
  });

  const openSheet = () => {
    const { steps, note } = isIOS() ? iosSteps() : otherSteps();
    const ol = document.getElementById('install-steps');
    ol.innerHTML = steps.map((s) => `<li><span>${s}</span></li>`).join('');
    sheet.querySelector('.install-note')?.remove();
    if (note) {
      const p = document.createElement('p');
      p.className = 'install-note';
      p.textContent = note;
      ol.after(p);
    }
    sheet.hidden = false;
  };

  const onClick = async () => {
    if (deferred) {
      const e = deferred;
      deferred = null;
      e.prompt();
      try {
        const { outcome } = await e.userChoice;
        if (outcome === 'accepted') show(false);
      } catch { /* genegeerd */ }
      return;
    }
    openSheet();
  };
  buttons.forEach((b) => { b.onclick = onClick; });

  document.getElementById('install-close').onclick = () => { sheet.hidden = true; };
  sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.hidden = true; });
}
