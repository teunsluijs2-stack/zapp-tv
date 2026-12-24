// "Wat vind je leuk?": een korte keuze bij de eerste start (en later via Instellingen).
// Op basis van de gekozen onderwerpen komen er alvast zenders bij Favorieten.
import { L } from './i18n.js';

// Onderwerp -> lijst waaruit de zenders komen.
export const TOPICS = () => [
  { list: 'comedy', icon: '😂', label: 'Comedy' },
  { list: 'nature', icon: '🌿', label: L('Natuur', 'Nature') },
  { list: 'blue', icon: '🌊', label: 'Blue Planet' },
  { list: 'history', icon: '🏛️', label: L('Geschiedenis', 'History') },
  { list: 'space', icon: '🚀', label: L('Wetenschap', 'Science') },
  { list: 'crime', icon: '🔎', label: L('Misdaad', 'Crime') },
  { list: 'cars', icon: '🏎️', label: L('Auto’s', 'Cars') },
  { list: 'food', icon: '🍳', label: L('Eten', 'Food') },
  { list: 'travel', icon: '✈️', label: L('Reizen', 'Travel') },
  { list: 'reality', icon: '🎭', label: 'Reality' },
  { list: 'sport', icon: '🏄', label: 'Sport' },
  { list: 'sp_foot', icon: '⚽', label: L('Voetbal', 'Football') },
  { list: 'sp_hockey', icon: '🏒', label: L('IJshockey', 'Ice hockey') },
  { list: 'sp_sail', icon: '⛵', label: L('Zeilen', 'Sailing') },
  { list: 'bbc', icon: '🇬🇧', label: 'BBC' },
  { list: 'oneshow', icon: '🔁', label: L('Eén show non-stop', 'One show non-stop') },
  { list: 'k_anime', icon: '🍥', label: 'Anime' },
  { list: 'mu_live', icon: '🎤', label: L('Concerten', 'Concerts') },
  { list: 'kids', icon: '🧸', label: 'Kids' },
  { list: 'm_action', icon: '💥', label: L('Actiefilms', 'Action movies') },
  { list: 'm_romance', icon: '💕', label: L('Romantiek', 'Romance') },
  { list: 'mu_pop', icon: '🎤', label: L('Pop & dance', 'Pop & dance') },
  { list: 'mu_retro', icon: '📼', label: L('Retro muziek', 'Retro music') },
  { list: 'news', icon: '📰', label: L('Nieuws', 'News') },
  { list: 'top', icon: '🇳🇱', label: L('Nederlandse tv', 'Dutch TV') },
  { list: 'chill', icon: '🐌', label: 'Slow TV' },
  { list: 'live', icon: '🛰️', label: L('Live uit de ruimte', 'Live from space') },
  { list: 'odd', icon: '🦄', label: L('Curiosa', 'Oddities') },
];

/**
 * Toont de keuze. `lineups` zijn de lijsten van de app; `pickChannels(list, n)`
 * geeft de eerste n afspeelbare zenders. Lost op met de gekozen zenders (of [] bij overslaan).
 */
export function askTaste({ ready, pickChannels }) {
  return new Promise((resolve) => {
    const topics = TOPICS().filter((t) => ready(t.list));
    const el = document.createElement('div');
    el.className = 'lang-pick taste-pick';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'taste-title');
    el.innerHTML = `
      <div class="lang-card taste-card">
        <h2 id="taste-title">${L('Wat vind je leuk?', 'What do you like?')}</h2>
        <p>${L('Kies een paar onderwerpen. We zetten alvast zenders bij je favorieten.', 'Pick a few topics. We will add channels to your favourites.')}</p>
        <div class="taste-grid">${topics.map((t) => `<button class="taste-chip" data-list="${t.list}" aria-pressed="false"><span>${t.icon}</span>${t.label}</button>`).join('')}</div>
        <button class="pill primary taste-done" disabled>${L('Kies minstens één onderwerp', 'Pick at least one topic')}</button>
        <button class="taste-skip">${L('Overslaan', 'Skip')}</button>
      </div>`;
    document.body.appendChild(el);
    const done = el.querySelector('.taste-done');
    const chosen = new Set();
    const update = () => {
      done.disabled = !chosen.size;
      done.textContent = chosen.size
        ? L(`Klaar (${chosen.size} gekozen)`, `Done (${chosen.size} chosen)`)
        : L('Kies minstens één onderwerp', 'Pick at least one topic');
    };
    const close = (result) => { el.classList.add('closing'); setTimeout(() => { el.remove(); resolve(result); }, 280); };
    el.querySelector('.taste-grid').addEventListener('click', (e) => {
      const b = e.target.closest('.taste-chip');
      if (!b) return;
      const on = !chosen.has(b.dataset.list);
      if (on) chosen.add(b.dataset.list); else chosen.delete(b.dataset.list);
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
      update();
    });
    done.onclick = () => {
      // Meer onderwerpen = minder zenders per onderwerp, zodat de lijst overzichtelijk blijft.
      const per = chosen.size <= 3 ? 4 : chosen.size <= 6 ? 3 : 2;
      close([...chosen].flatMap((list) => pickChannels(list, per)));
    };
    el.querySelector('.taste-skip').onclick = () => close([]);
    el.querySelector('.taste-chip')?.focus({ preventScroll: true });
  });
}
