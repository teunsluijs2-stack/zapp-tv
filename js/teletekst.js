// Teletekst: de gids zoals vroeger, 40 tekens breed, met blokletters, kleurtoetsen en
// paginanummers. 100 is de inhoud, 101 nu op tv, 102 vanavond, 103 favorieten, en per groep
// een eigen reeks (200 Ontdek, 300 Docu ...). 888 zet de ondertiteling aan of uit.
// Tik op een zender om te kijken, op een regel met een nummer om naar die pagina te gaan.

const W = 40;
const ROWS = 18; // inhoudsregels per (sub)pagina
const GROUP_BASE = { xmas: 150, own: 190, discover: 200, docs: 300, movies: 400, kids: 500, sport: 600, music: 700, news: 800, world: 900 };

// Alleen Latijnse letters: anders klopt de breedte van 40 tekens niet.
const clean = (s) => String(s ?? '').normalize('NFC').replace(/[^\u0020-\u024F]/gu, '').replace(/\s+/g, ' ').trim();
const fit = (s, n) => { const t = clean(s); return t.length > n ? t.slice(0, n - 1) + '.' : t.padEnd(n); };
const esc = (s) => s.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

// Blokletters (3 tot 4 pixels breed, 5 hoog) voor de kop van de inhoudspagina.
const FONT = {
  T: ['###', '.#.', '.#.', '.#.', '.#.'], O: ['###', '#.#', '#.#', '#.#', '###'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  Y: ['#.#', '#.#', '.#.', '.#.', '.#.'], E: ['###', '#..', '##.', '#..', '###'], K: ['#.#', '##.', '#..', '##.', '#.#'],
  S: ['###', '#..', '###', '..#', '###'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'], ' ': ['..', '..', '..', '..', '..'],
};
function blockText(word) {
  const rows = ['', '', '', '', ''];
  [...word].forEach((ch, i) => { const g = FONT[ch] || FONT[' ']; for (let r = 0; r < 5; r++) rows[r] += (i ? '.' : '') + g[r]; });
  const pad = Math.max(0, Math.floor((W - rows[0].length) / 2));
  return rows.map((r) => ('.'.repeat(pad) + r).padEnd(W, '.'));
}

export function openTeletekst(x) {
  // x: { L, groups(), lineups(), listName(code), epgFor(list) -> Promise, nowNext, hhmm, favorites(), current(),
  //      onTune(c), toggleCc() -> true | false | null, usable(c), start? }
  const { L } = x;
  document.querySelector('.ttx')?.remove();
  const el = document.createElement('div');
  el.className = 'ttx';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', L('Teletekst', 'Teletext'));
  el.innerHTML = `<div class="ttx-screen" aria-live="polite"></div>
    <div class="ttx-keys">
      <div class="ttx-fast">
        <button class="ttx-k red" data-fast="0"></button><button class="ttx-k green" data-fast="1"></button>
        <button class="ttx-k yellow" data-fast="2"></button><button class="ttx-k cyan" data-fast="3"></button>
      </div>
      <div class="ttx-pad">
        <button class="ttx-k nav" data-sub="-1" aria-label="${L('Vorige subpagina', 'Previous subpage')}">◀</button>
        ${'1234567890'.split('').map((d) => `<button class="ttx-k num" data-d="${d}">${d}</button>`).join('')}
        <button class="ttx-k nav" data-sub="1" aria-label="${L('Volgende subpagina', 'Next subpage')}">▶</button>
        <button class="ttx-k close" data-close aria-label="${L('Teletekst sluiten', 'Close teletext')}">✕</button>
      </div>
    </div>`;
  document.body.appendChild(el);
  document.body.classList.add('ttx-open');
  const screen = el.querySelector('.ttx-screen');

  let page = x.start || 100;
  let sub = 0;
  let subs = 1;
  let typed = '';
  let typedTimer = 0;
  let rotate = 0;
  let clock = 0;
  const epg = {};

  const fastLinks = () => [[101, L('Nu op tv', 'On now')], [102, L('Vanavond', 'Tonight')], [103, L('Favoriet', 'Favourites')], [100, L('Inhoud', 'Index')]];
  el.querySelectorAll('[data-fast]').forEach((b) => { const [p, t] = fastLinks()[b.dataset.fast]; b.textContent = t; b.onclick = () => go(p); });

  // ---------- Gegevens ----------
  const groups = () => x.groups().filter((g) => GROUP_BASE[g.id] != null);
  function listOf(p) {
    for (const g of groups()) {
      const base = GROUP_BASE[g.id];
      if (p > base && p <= base + g.lists.length) return g.lists[p - base - 1];
    }
    return null;
  }
  function need(list) {
    if (epg[list] !== undefined) return epg[list];
    epg[list] = null;
    x.epgFor(list).then((e) => { epg[list] = e || { channels: {} }; draw(); }).catch(() => { epg[list] = { channels: {} }; draw(); });
    return null;
  }
  const nowOf = (c) => {
    const e = need(c.country);
    if (!e) return { loading: true };
    return x.nowNext(e, c.key) || {};
  };

  // ---------- Pagina's: een lijst regels; een regel is { s: [[tekst, klasse]], p?, c? } ----------
  const line = (s, extra = {}) => ({ s: Array.isArray(s) ? s : [[s, '']], ...extra });
  const blank = () => line('');
  const dots = (label, n, cls = 'w') => line([[` ${clean(label).slice(0, 30)} `.padEnd(35, '.'), cls], [` ${n}`, 'y']], { p: n });

  function chanLines(list) {
    const out = [];
    for (const c of list) {
      const nn = nowOf(c);
      const t = nn.loading ? L('laden...', 'loading...') : nn.now ? `${x.hhmm(nn.now.start)} ${nn.now.title}` : nn.next ? `${x.hhmm(nn.next.start)} ${nn.next.title}` : '';
      // Speelt nu niet (storing of alleen met VPN): in blauw, maar wel aan te tikken.
      out.push(line([[String(c.number ?? '').padStart(3) + ' ', 'g'], [fit(c.name, 14) + ' ', x.usable(c) ? 'w' : 'b'], [fit(t, 21), 'c']], { c }));
    }
    return out.length ? out : [line([[L(' Geen zenders.', ' No channels.'), 'w']])];
  }

  function tonight(list) {
    const d = new Date();
    const from = new Date(d).setHours(20, 0, 0, 0) / 1000;
    const until = new Date(d).setHours(23, 59, 0, 0) / 1000;
    const start = Math.max(from, Date.now() / 1000 - 1800);
    const out = [];
    for (const c of list) {
      const e = need(c.country);
      if (!e) { out.push(line([[' ' + fit(c.name, 38), 'c']])); out.push(line([[L('  laden...', '  loading...'), 'w']])); continue; }
      const progs = (e.channels?.[c.key] || []).filter(([s, st]) => st > start && s < until).slice(0, 3);
      if (!progs.length) continue;
      out.push(line([[' ' + fit(`${c.number ?? ''} ${c.name}`, 38), 'c']], { c }));
      for (const [s, , t] of progs) out.push(line([[`  ${x.hhmm(s)} `, 'y'], [fit(t, 32), 'w']], { c }));
    }
    return out.length ? out : [line([[L(' Geen programmagegevens voor vanavond.', ' No programme data for tonight.'), 'w']])];
  }

  function content(p) {
    const cur = x.current();
    const curList = x.lineups()[cur?.country] || [];
    if (p === 100) {
      const out = [line(''), ...groups().map((g) => dots(clean(g.label).toUpperCase(), GROUP_BASE[g.id]))];
      return {
        title: null,
        head: [
          dots(L('NU OP TV', 'ON NOW'), 101), dots(L('VANAVOND', 'TONIGHT'), 102), dots(L('FAVORIETEN', 'FAVOURITES'), 103),
          ...out, line(''), dots(L('ONDERTITELING', 'SUBTITLES'), 888),
        ],
      };
    }
    if (p === 101) return { title: L('NU OP TV', 'ON NOW'), sub: cur ? x.listName(cur.country) : '', body: chanLines(curList.length ? curList : x.favorites()) };
    if (p === 102) return { title: L('VANAVOND', 'TONIGHT'), sub: cur ? x.listName(cur.country) : '', body: tonight(curList.length ? curList : x.favorites()) };
    if (p === 103) {
      const f = x.favorites();
      return { title: L('FAVORIETEN', 'FAVOURITES'), body: f.length ? chanLines(f) : [line([[L(' Nog geen favorieten. Tik op het hartje', ' No favourites yet. Tap the heart'), 'w']]), line([[L(' bij een zender.', ' on a channel.'), 'w']])] };
    }
    if (p === 888) {
      const r = x.toggleCc();
      const msg = r === null ? L('GEEN ONDERTITELING BIJ DEZE ZENDER', 'NO SUBTITLES ON THIS CHANNEL') : r ? L('ONDERTITELING AAN', 'SUBTITLES ON') : L('ONDERTITELING UIT', 'SUBTITLES OFF');
      if (r !== null) setTimeout(close, 1400);
      return { title: L('ONDERTITELING', 'SUBTITLES'), body: [blank(), blank(), line([[fit(' ' + msg, W), r ? 'g' : 'y']])] };
    }
    for (const g of groups()) {
      const base = GROUP_BASE[g.id];
      if (p === base) {
        return { title: clean(g.label).toUpperCase(), body: g.lists.map((code, i) => dots(x.listName(code), base + i + 1)) };
      }
    }
    const list = listOf(p);
    if (list) return { title: x.listName(list).toUpperCase(), body: chanLines(x.lineups()[list] || []) };
    return null;
  }

  // ---------- Tekenen ----------
  function header() {
    const d = new Date();
    const day = d.toLocaleDateString(L('nl-NL', 'en-GB'), { weekday: 'short', day: '2-digit', month: 'short' }).replace(/\./g, '');
    const time = d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const num = typed ? `P${typed.padEnd(3, '-')}` : `P${page}`;
    return [[` ${num}`.padEnd(7), typed ? 'g' : 'w'], [fit('TONY TEKST', 13), 'y'], [fit(day, 11).padStart(11), 'w'], [time.padStart(9), 'y']];
  }
  const span = ([t, cls]) => `<span class="${cls}">${esc(t)}</span>`;
  function rowHtml(r) {
    const text = r.s.map(([t]) => t).join('');
    const pad = text.length < W ? [[' '.repeat(W - text.length), '']] : [];
    const inner = [...r.s, ...pad].map(span).join('');
    if (r.p) return `<button class="tt-row link" data-p="${r.p}">${inner}</button>`;
    if (r.c) return `<button class="tt-row link" data-c="${r.ci}">${inner}</button>`;
    return `<div class="tt-row">${inner}</div>`;
  }
  const chans = [];
  function draw() {
    const pg = content(page);
    chans.length = 0;
    let rows = [];
    if (!pg) {
      rows = [line([[` ${L('PAGINA', 'PAGE')} ${page} ${L('BESTAAT NIET', 'DOES NOT EXIST')}`, 'r']]), blank(), dots(L('NAAR DE INHOUD', 'TO THE INDEX'), 100)];
      subs = 1;
    } else if (pg.head) {
      subs = 1;
      rows = pg.head;
    } else {
      subs = Math.max(1, Math.ceil(pg.body.length / ROWS));
      sub = Math.min(sub, subs - 1);
      rows = pg.body.slice(sub * ROWS, sub * ROWS + ROWS);
    }
    for (const r of rows) if (r.c) { r.ci = chans.length; chans.push(r.c); }
    const banner = pg?.head
      ? `<div class="tt-logo" aria-hidden="true">${blockText('TONY TEKST').map((r) => `<div>${[...r].map((ch) => `<i class="${ch === '#' ? 'on' : ''}"></i>`).join('')}</div>`).join('')}</div>`
      : `<div class="tt-banner">${rowHtml(line([[` ${fit(pg?.title || 'TONY TEKST', 26)}`, 'dh'], [fit(pg?.sub || '', 9).padStart(9), 'dh s'], [subs > 1 ? `${sub + 1}/${subs}`.padStart(4) : '    ', 'dh n']]))}</div>`;
    // Geen witruimte tussen de blokken: anders telt die als extra regel.
    screen.innerHTML = `<div class="tt-head">${rowHtml(line(header()))}</div>${banner}`
      + `<div class="tt-body">${rows.map(rowHtml).join('')}</div>`
      + `<div class="tt-foot">${rowHtml(line(fastLinks().map(([, t], i) => [fit(` ${t}`, 10), ['fr', 'fg', 'fy', 'fc'][i]])))}</div>`;
    clearInterval(rotate);
    if (subs > 1) rotate = setInterval(() => { sub = (sub + 1) % subs; draw(); }, 12e3);
    scale();
  }
  function tick() { const h = screen.querySelector('.tt-head'); if (h) h.innerHTML = rowHtml(line(header())); }

  // 40 tekens breed en 25 regels hoog, zo groot als het scherm toelaat.
  function scale() {
    const keys = el.querySelector('.ttx-keys').getBoundingClientRect().height;
    const cs = getComputedStyle(el);
    const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - keys - 12;
    // Eerst op 10px meten hoe breed en hoog het scherm is; daarna passend vergroten.
    screen.style.fontSize = '10px';
    const r = screen.getBoundingClientRect();
    const fs = Math.max(6, Math.min(10 * w / r.width, 10 * h / r.height, 34));
    screen.style.fontSize = `${fs.toFixed(2)}px`;
  }

  // ---------- Bediening ----------
  function go(p) {
    page = p; sub = 0; typed = ''; clearTimeout(typedTimer);
    draw();
  }
  function digit(d) {
    typed += d;
    clearTimeout(typedTimer);
    if (typed.length === 3) { const p = Number(typed); typed = ''; go(p >= 100 ? p : 100); return; }
    typedTimer = setTimeout(() => { typed = ''; tick(); }, 4000);
    tick();
  }
  function step(d) { if (subs > 1) { sub = (sub + d + subs) % subs; draw(); } else go(Math.max(100, Math.min(899, page + d))); }

  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.p) go(Number(b.dataset.p));
    else if (b.dataset.c != null) { const c = chans[Number(b.dataset.c)]; if (c) { close(); x.onTune(c); } }
    else if (b.dataset.d) digit(b.dataset.d);
    else if (b.dataset.sub) step(Number(b.dataset.sub));
    else if (b.hasAttribute('data-close')) close();
  });
  const onKey = (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    let used = true;
    if (/^[0-9]$/.test(k)) digit(k);
    else if (k === 'Escape' || k === 't' || k === 'T') close();
    else if (k === 'ArrowRight') step(1);
    else if (k === 'ArrowLeft') step(-1);
    else if (k === 'ArrowUp' || k === 'PageUp') go(Math.min(899, page + 1));
    else if (k === 'ArrowDown' || k === 'PageDown') go(Math.max(100, page - 1));
    else if ('rgyb'.includes(k.toLowerCase()) && k.length === 1) go(fastLinks()['rgyb'.indexOf(k.toLowerCase())][0]);
    else used = false;
    if (used) { e.preventDefault(); e.stopPropagation(); }
  };
  window.addEventListener('keydown', onKey, true);
  addEventListener('resize', scale);
  clock = setInterval(tick, 1000);

  function close() {
    clearInterval(rotate); clearInterval(clock); clearTimeout(typedTimer);
    window.removeEventListener('keydown', onKey, true);
    removeEventListener('resize', scale);
    el.remove();
    document.body.classList.remove('ttx-open');
    x.onClose?.();
  }

  draw();
  el.querySelector('.ttx-k.red')?.focus({ preventScroll: true });
  return { close, go };
}
