// Een venster over de app (Wereldreis, Tijdmachine, Zenderquiz, Reisradar).
import { L } from './i18n.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const flag = (cc) => String.fromCodePoint(...[...cc.toUpperCase()].map((ch) => 0x1f1a5 + ch.charCodeAt(0)));

export function openVenster({ cls = '', icon, title, sub = '', onClose }) {
  document.querySelector('.venster')?._close?.();
  const back = document.activeElement;
  const el = document.createElement('div');
  el.className = `sheet-backdrop venster ${cls}`;
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="venster-head"><span class="venster-ico" aria-hidden="true">${icon}</span><div><h2>${esc(title)}</h2><small>${esc(sub)}</small></div>
      <button class="icon-btn venster-x" aria-label="${esc(L('Sluiten', 'Close'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="venster-body"></div></div>`;
  const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } };
  function close() {
    if (!el.isConnected) return;
    document.removeEventListener('keydown', onKey);
    document.body.classList.remove('venster-open');
    el.remove();
    behind.forEach((x) => { x.inert = false; });
    back?.focus?.({ preventScroll: true });
    onClose?.();
  }
  el._close = close;
  el.onclick = (e) => { if (e.target === el) close(); };
  el.querySelector('.venster-x').onclick = close;
  // De app erachter doet even niet mee: ook met Tab of een schermlezer blijf je in het venster.
  const behind = [...document.body.children].filter((x) => !x.inert);
  behind.forEach((x) => { x.inert = true; });
  document.addEventListener('keydown', onKey);
  document.body.classList.add('venster-open');
  document.body.appendChild(el);
  el.querySelector('.venster-x').focus({ preventScroll: true });
  return { el, body: el.querySelector('.venster-body'), close };
}
