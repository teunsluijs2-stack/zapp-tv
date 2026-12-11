// Taal: Nederlands of Engels. Bij de eerste start kiest de kijker zelf;
// daarna is de keuze te wijzigen onder Instellingen.
//
// Teksten in de code: L('Nederlands', 'English').
// Teksten in index.html: het Nederlands staat in de HTML, het Engels in
// data-en (tekst), data-en-label (aria-label), data-en-ph (placeholder)
// en data-en-title (title).

const KEY = 'zapp.lang';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

// Nederlands is leidend: tot de kijker kiest, staat alles in het Nederlands.
let lang = read() || 'nl';
const listeners = new Set();

export const getLang = () => lang;
export const hasChosen = () => !!read();
export const L = (nl, en) => (lang === 'en' ? en : nl);
export const locale = () => (lang === 'en' ? 'en-GB' : 'nl-NL');
export const onLangChange = (cb) => listeners.add(cb);

export function setLang(l) {
  lang = l === 'en' ? 'en' : 'nl';
  try { localStorage.setItem(KEY, lang); } catch { /* genegeerd */ }
  applyStatic();
  listeners.forEach((cb) => cb(lang));
}

// Vervangt alleen de laatste tekstknoop, zodat iconen in knoppen blijven staan.
function setText(el, text) {
  const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  if (nodes.length) nodes[nodes.length - 1].textContent = text;
  else el.textContent = text;
}

const ATTRS = { label: 'aria-label', ph: 'placeholder', title: 'title' };

export function applyStatic(root = document) {
  document.documentElement.lang = lang;
  for (const el of root.querySelectorAll('[data-en]')) {
    if (el.dataset.nl == null) {
      const nodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
      el.dataset.nl = nodes.length ? nodes[nodes.length - 1].textContent : el.textContent;
    }
    setText(el, lang === 'en' ? el.dataset.en : el.dataset.nl);
  }
  for (const [k, attr] of Object.entries(ATTRS)) {
    const en = `en${k[0].toUpperCase()}${k.slice(1)}`;
    const nl = `nl${k[0].toUpperCase()}${k.slice(1)}`;
    for (const el of root.querySelectorAll(`[data-en-${k}]`)) {
      if (el.dataset[nl] == null) el.dataset[nl] = el.getAttribute(attr) || '';
      el.setAttribute(attr, lang === 'en' ? el.dataset[en] : el.dataset[nl]);
    }
  }
}

// Eerste start: "Nederlands of English?" Lost op zodra er gekozen is.
export function askLanguage() {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'lang-pick';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Taal / Language');
    el.innerHTML = `
      <div class="lang-card">
        <span class="brand-mark lang-logo"><span class="scr">T</span></span>
        <h2>Welkom <span>·</span> Welcome</h2>
        <p>Kies je taal <span>·</span> Choose your language</p>
        <div class="lang-buttons">
          <button class="lang-btn" data-lang="nl"><span class="flag">🇳🇱</span><strong>Nederlands</strong><small>Rondleiding in het Nederlands</small></button>
          <button class="lang-btn" data-lang="en"><span class="flag">🇬🇧</span><strong>English</strong><small>Tour in English</small></button>
        </div>
      </div>`;
    document.body.appendChild(el);
    // Voorselectie volgens de taal van de telefoon; de app zelf blijft Nederlands tot er gekozen is.
    const guess = (navigator.language || "").toLowerCase().startsWith("nl") ? "nl" : "en";
    el.querySelector(`[data-lang="${guess}"]`)?.focus({ preventScroll: true });
    el.addEventListener('click', (e) => {
      const b = e.target.closest('[data-lang]');
      if (!b) return;
      setLang(b.dataset.lang);
      el.classList.add('closing');
      setTimeout(() => { el.remove(); resolve(lang); }, 280);
    });
  });
}
