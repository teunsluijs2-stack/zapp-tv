// Zenderquiz: je ziet een kort stukje live tv; welke zender is dit? Alleen of met vier om de beurt.
// Het beeld is eerst ingezoomd, zodat het logo in de hoek buiten beeld valt.
import { L } from './i18n.js';
import { openVenster, esc } from './venster.js';

const ROUNDS = 5; // per speler
const SECONDS = 15;
const shuffle = (a) => { const l = [...a]; for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
// "BBC Earth" en "BBC Food" lijken op elkaar en zijn eerlijk; "Red Bull TV" en "Red Bull TV DE" niet.
const base = (n) => n.toLowerCase().replace(/\(.*?\)|\b(tv|hd|uk|us|usa|de|fr|es|it|germany|poland|italy|france|spain|east|west|channel)\b|[^a-z0-9]+/g, '');

/** `pool`: [{ c, group }] zenders die hier direct spelen. */
export function openQuiz({ pool, store, onClose, watch }) {
  const Hls = window.Hls;
  const useHls = !!(Hls && Hls.isSupported());
  let hls = null;
  let timers = [];
  let after = null; // de zender waar je na de quiz verder kijkt
  const w = openVenster({ cls: 'quiz', icon: '❓', title: L('Zenderquiz', 'Channel quiz'), sub: L('Een kort stukje live tv. Welke zender is dit?', 'A short piece of live TV. Which channel is it?'),
    onClose: () => { stop(); onClose(after); } });
  w.body.innerHTML = '<div class="quiz-beeld" hidden><video playsinline webkit-playsinline x-webkit-airplay="deny"></video><span class="quiz-wacht"></span></div><div class="quiz-onder"></div>';
  const video = w.body.querySelector('video');
  const pic = w.body.querySelector('.quiz-beeld');
  const wait = w.body.querySelector('.quiz-wacht');
  const under = w.body.querySelector('.quiz-onder');
  let queue = [];
  let players = [];
  let turn = 0;

  const clear = () => { timers.forEach((t) => { clearTimeout(t); clearInterval(t); }); timers = []; };
  function stop() {
    clear();
    video.onplaying = video.onerror = null;
    hls?.destroy();
    hls = null;
    if (video.src) { video.removeAttribute('src'); video.load(); }
  }

  function start() {
    stop();
    pic.hidden = true;
    const best = store.get('quizBest', 0);
    under.innerHTML = `<p>${L(`Vijf rondes per speler. Hoe sneller je het weet, hoe meer punten.`, 'Five rounds per player. The faster you know it, the more points.')}${best ? ` ${L(`Record: ${best}.`, `Best: ${best}.`)}` : ''}</p>
      <p class="quiz-vraag">${L('Met hoeveel spelers?', 'How many players?')}</p>
      <div class="chips">${[1, 2, 3, 4].map((n) => `<button class="pill" data-n="${n}">${n}</button>`).join('')}</div>`;
    under.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => {
      players = Array.from({ length: Number(b.dataset.n) }, () => 0);
      turn = 0;
      queue = shuffle(pool);
      // Meteen na de tik starten: dan mag het geluid aan.
      round();
    }));
  }

  function options(item) {
    const names = new Set([base(item.c.name)]);
    const out = [item.c.name];
    for (const x of [...shuffle(pool.filter((p) => p.group === item.group)), ...shuffle(pool)]) {
      const b = base(x.c.name);
      if (out.length >= 4) break;
      if (b && !names.has(b)) { names.add(b); out.push(x.c.name); }
    }
    return shuffle(out);
  }

  function round() {
    if (turn >= players.length * ROUNDS) { finish(); return; }
    stop();
    const item = queue.pop();
    if (!item) { finish(); return; }
    const who = turn % players.length;
    const nr = Math.floor(turn / players.length) + 1;
    pic.hidden = false;
    pic.classList.remove('open');
    wait.hidden = false;
    wait.textContent = L('Even afstemmen...', 'Tuning in...');
    const names = options(item);
    under.innerHTML = `<div class="quiz-stand"><span>${players.length > 1 ? L(`Speler ${who + 1}`, `Player ${who + 1}`) : ''} ${L(`Ronde ${nr} van ${ROUNDS}`, `Round ${nr} of ${ROUNDS}`)}</span><b>${players[who]} ${L('punten', 'points')}</b></div>
      <div class="quiz-tijd"><i></i></div>
      <div class="quiz-keuze">${names.map((n) => `<button class="pill" disabled>${esc(n)}</button>`).join('')}</div><div class="quiz-uit"></div>`;
    const buttons = [...under.querySelectorAll('.quiz-keuze button')];
    let since = 0;
    let done = false;
    const skip = () => { if (!since && !done) { done = true; round(); } };
    const answer = (n) => {
      if (done) return;
      done = true;
      clear();
      const sec = (Date.now() - since) / 1000;
      const good = n === item.c.name;
      const pts = good ? (sec < 5 ? 3 : sec < 10 ? 2 : 1) : 0;
      players[who] += pts;
      turn++;
      pic.classList.add('open');
      buttons.forEach((b) => { b.disabled = true; b.classList.toggle('goed', b.textContent === item.c.name); b.classList.toggle('fout', !good && b.textContent === n); });
      const last = turn >= players.length * ROUNDS;
      const out = under.querySelector('.quiz-uit');
      out.innerHTML = `<p>${good ? L(`Goed! +${pts}`, `Correct! +${pts}`) : n ? L('Helaas.', 'Not this one.') : L('Tijd om.', 'Time is up.')} ${L('Dit is', 'This is')} <b>${esc(item.c.name)}</b>.</p>
        <button class="pill primary" data-next>${last ? L('Naar de uitslag', 'See the result') : L('Volgende', 'Next')}</button> <button class="pill" data-kijk>${L('Hier verder kijken', 'Keep watching')}</button>`;
      out.querySelector('[data-next]').onclick = round;
      out.querySelector('[data-kijk]').onclick = () => { after = item.c; w.close(); };
      out.querySelector('[data-next]').focus({ preventScroll: true });
    };
    buttons.forEach((b) => (b.onclick = () => answer(b.textContent)));
    video.onplaying = () => {
      if (since) return;
      since = Date.now();
      wait.hidden = true;
      buttons.forEach((b) => (b.disabled = false));
      const bar = under.querySelector('.quiz-tijd i');
      bar.style.transition = `width ${SECONDS}s linear`;
      requestAnimationFrame(() => { bar.style.width = '0%'; });
      timers.push(setTimeout(() => answer(''), SECONDS * 1000));
    };
    video.onerror = skip;
    if (useHls) {
      hls = new Hls({ capLevelToPlayerSize: true, maxBufferLength: 10, maxMaxBufferLength: 15, backBufferLength: 0, enableWorker: true, renderTextTracksNatively: false });
      hls.on(Hls.Events.ERROR, (_, e) => { if (e.fatal) skip(); });
      hls.attachMedia(video);
      hls.loadSource(item.c.urls[0]);
    } else video.src = item.c.urls[0];
    // Mag het geluid niet, dan zonder.
    video.play().catch((e) => { if (e?.name === 'NotAllowedError') { video.muted = true; video.play().catch(() => {}); } });
    timers.push(setTimeout(skip, 9000)); // speelt niet: stil een andere zender nemen
  }

  function finish() {
    stop();
    pic.hidden = true;
    const top = Math.max(...players);
    const max = ROUNDS * 3;
    const record = players.length === 1 && top > store.get('quizBest', 0);
    if (record) store.set('quizBest', top);
    under.innerHTML = `<p class="quiz-eind">${players.length === 1 ? `${top} / ${max}` : '🏆'}</p>
      ${players.length === 1 ? `<p>${record ? L('Nieuw record!', 'New best score!') : top >= 10 ? L('Een echte zapper.', 'A true zapper.') : L('Nog even oefenen met zappen.', 'A little more zapping practice.')}</p>`
        : `<ol class="quiz-lijst">${players.map((p, i) => ({ p, i })).sort((a, b) => b.p - a.p).map((x) => `<li><span>${x.p === top ? '🥇 ' : ''}${L(`Speler ${x.i + 1}`, `Player ${x.i + 1}`)}</span><b>${x.p}</b></li>`).join('')}</ol>`}
      <button class="pill primary sheet-btn" data-weer>${L('Nog een keer', 'Play again')}</button>`;
    under.querySelector('[data-weer]').onclick = start;
  }
  start();
}
