// "Wat heb ik gemist?": de ondertiteling van de laatste vijf minuten, samengevat door de
// eigen Cloudflare-server (Tony TV-AI). Een rustige kaart over het beeld; weg bij zappen.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function closeRecap() { document.querySelector('.recap')?.remove(); }

export async function showRecap({ stage, player, server, L, lang, channel, prog, desc }) {
  closeRecap();
  const card = document.createElement('div');
  card.className = 'recap';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-label', L('Wat heb ik gemist?', 'What did I miss?'));
  card.innerHTML = `<div class="recap-head"><span aria-hidden="true">✨</span><b>${esc(L('Wat heb ik gemist?', 'What did I miss?'))}</b>
    <button class="icon-btn small recap-x" aria-label="${esc(L('Sluiten', 'Close'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
    <div class="recap-body"><p class="recap-wait">${esc(L('Tony leest even terug…', 'Tony is catching up…'))}</p></div>`;
  stage.appendChild(card);
  card.querySelector('.recap-x').onclick = (e) => { e.stopPropagation(); closeRecap(); };
  card.addEventListener('click', (e) => e.stopPropagation());
  const body = card.querySelector('.recap-body');
  const say = (html) => { if (card.isConnected) body.innerHTML = html; };
  if (!server) { say(`<p>${esc(L('De samenvatting is even niet bereikbaar.', 'The summary is not available right now.'))}</p>`); return; }

  const lines = player.recentCaptions(300);
  try {
    const r = await fetch(`${server}/samenvatting`, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ lines, d: lang, ch: channel.name, prog: prog || '', desc: desc || '', url: player.url || '' }),
    });
    const d = await r.json();
    if (d.quota) { say(`<p>${esc(L('De gratis samenvattingen van vandaag zijn op. Morgen kan het weer.', 'Today\'s free summaries are used up. Try again tomorrow.'))}</p>`); return; }
    if (!d.ok) throw new Error('mislukt');
    if (!d.s?.length) {
      say(`<p>${esc(L('Er is nog te weinig ondertiteling om samen te vatten. Kijk een paar minuten met ondertiteling (CC) en probeer het opnieuw.', 'There are not enough subtitles to summarise yet. Watch a few minutes with subtitles (CC) and try again.'))}</p>`);
      return;
    }
    say(`<ul>${d.s.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      <p class="recap-note">${esc(L('Samengevat door Tony TV-AI uit de ondertiteling; kan fouten bevatten.', 'Summarised by Tony TV AI from the subtitles; may contain mistakes.'))}</p>`);
  } catch {
    say(`<p>${esc(L('Samenvatten lukt nu niet. Probeer het zo nog eens.', 'Summarising failed. Please try again shortly.'))}</p>`);
  }
}
