// Tijdmachine: kies een jaar en kijk wat er toen op tv, in de bioscoop en op de radio was.
import { L } from './i18n.js';
import { openVenster, esc } from './venster.js';

const NOW = new Date().getFullYear();
// [zendernaam, eerste jaar, laatste jaar, soort]. De jaren zijn die van de serie of show zelf.
const ERAS = [
  [/^the lone ranger/i, 1949, 1957, 'tv'], [/^death valley days/i, 1952, 1970, 'tv'], [/^alfred hitchcock/i, 1955, 1965, 'tv'],
  [/^johnny carson/i, 1962, 1992, 'tv'], [/^doctor who classic/i, 1963, 1989, 'tv'], [/^let's make a deal classic/i, 1963, 1986, 'tv'],
  [/carol burnett/i, 1967, 1978, 'tv'], [/family feud classic|classic family feud/i, 1976, 1995, 'tv'], [/^antiques roadshow uk/i, 1979, NOW, 'tv'],
  [/^this old house/i, 1979, NOW, 'tv'], [/bob ross/i, 1983, 1994, 'tv'], [/^21 jump/i, 1987, 1991, 'tv'], [/^unsolved mysteries/i, 1987, 2010, 'tv'],
  [/^(mst3k|mystery science theater)/i, 1988, 1999, 'tv'], [/^afv/i, 1989, NOW, 'tv'], [/^mr bean live/i, 1990, 1995, 'tv'], [/^pingu/i, 1990, 2006, 'tv'],
  [/^teletubbies/i, 1997, 2001, 'tv'], [/^pok[eé]mon/i, 1997, NOW, 'tv'], [/^midsomer/i, 1997, NOW, 'tv'], [/^bob de bouwer/i, 1998, 2011, 'tv'],
  [/^survivor/i, 2000, NOW, 'tv'], [/^mcleod/i, 2001, 2009, 'tv'], [/^fear factor/i, 2001, 2012, 'tv'], [/samurai jack/i, 2001, 2017, 'tv'],
  [/^top gear$|^bbc top gear/i, 2002, 2022, 'tv'], [/^best of dr phil/i, 2002, 2023, 'tv'], [/^most haunted/i, 2002, 2019, 'tv'], [/venture bros/i, 2003, 2018, 'tv'],
  [/^homes under/i, 2003, NOW, 'tv'], [/^ghost hunters/i, 2004, 2016, 'tv'], [/^dog the bounty/i, 2004, 2012, 'tv'], [/robot chicken/i, 2005, NOW, 'tv'],
  [/^america's got talent/i, 2006, NOW, 'tv'], [/graham norton/i, 2007, NOW, 'tv'], [/^ice road/i, 2007, 2017, 'tv'], [/^shaun the sheep/i, 2007, NOW, 'tv'],
  [/^wipeout/i, 2008, 2014, 'tv'], [/^walking dead/i, 2010, NOW, 'tv'], [/^are we there yet/i, 2010, 2013, 'tv'], [/^portlandia/i, 2011, 2018, 'tv'],
  [/^anger management/i, 2012, 2014, 'tv'], [/^duck dynasty/i, 2012, 2017, 'tv'], [/^slugterra/i, 2012, 2016, 'tv'], [/rick and morty/i, 2013, NOW, 'tv'],
  [/^hot ones/i, 2015, NOW, 'tv'], [/^van helsing/i, 2016, 2021, 'tv'],
  [/^universal monsters/i, 1931, 1956, 'film'], [/^artflix movie classics/i, 1930, 1969, 'film'], [/^defa/i, 1946, 1992, 'film'],
  [/western/i, 1940, 1975, 'film'], [/^retrocrush/i, 1970, 1999, 'film'],
  [/jukebox oldies/i, 1955, 1969, 'music'], [/vevo retro rock/i, 1970, 1999, 'music'],
];
const FACTS = [
  [1951, '2 oktober 1951: de eerste Nederlandse tv-uitzending.', '2 October 1951: the first Dutch TV broadcast.'],
  [1956, '24 mei 1956: het eerste Eurovisie Songfestival, in Lugano.', '24 May 1956: the first Eurovision Song Contest, in Lugano.'],
  [1964, '1 oktober 1964: Nederland krijgt een tweede tv-net.', '1 October 1964: the Netherlands gets a second TV channel.'],
  [1967, '21 september 1967: kleurentelevisie begint in Nederland.', '21 September 1967: colour TV starts in the Netherlands.'],
  [1969, '20 juli 1969: de maanlanding, live op tv.', '20 July 1969: the Moon landing, live on TV.'],
  [1980, '1 april 1980: Teletekst begint in Nederland.', '1 April 1980: Teletext starts in the Netherlands.'],
  [1981, '1 augustus 1981: MTV begint in de VS.', '1 August 1981: MTV launches in the US.'],
  [1988, '4 april 1988: Nederland 3 begint.', '4 April 1988: Nederland 3 launches.'],
  [1989, '2 oktober 1989: RTL-Véronique, nu RTL 4, begint.', '2 October 1989: RTL-Véronique, now RTL 4, launches.'],
  [1995, '28 augustus 1995: SBS6 begint.', '28 August 1995: SBS6 launches.'],
  [2005, '23 april 2005: de eerste video op YouTube.', '23 April 2005: the first video on YouTube.'],
  [2006, '11 december 2006: analoge tv via de antenne stopt in Nederland.', '11 December 2006: analogue TV by aerial ends in the Netherlands.'],
];

/** De periode van een zender, of null. Decennia in de naam ("Now 80s", "Vevo '90s & '00s") tellen als muziek. */
export function eraOf(c, code) {
  const e = ERAS.find(([re]) => re.test(c.name));
  // `id`: dezelfde show heet per aanbieder net anders.
  if (e) return { id: e[3] === 'tv' ? String(e[0]) : c.name.toLowerCase(), from: e[1], to: e[2], kind: e[3] };
  if (!code.startsWith('mu')) return null;
  const ds = [...c.name.matchAll(/(\d0)s/g)].map((m) => Number(m[1])).map((n) => (n < 30 ? 2000 : 1900) + n);
  return ds.length ? { id: c.name.toLowerCase(), from: Math.min(...ds), to: Math.max(...ds) + 9, kind: 'music' } : null;
}

export function openTijdmachine({ lineups, ok, play, year }) {
  const found = new Map();
  for (const [code, list] of Object.entries(lineups)) {
    for (const c of list) {
      const e = eraOf(c, code);
      // Dezelfde show staat vaak in meer lijsten: één keer is genoeg.
      if (e && !found.has(e.id) && ok(c)) found.set(e.id, { c, ...e });
    }
  }
  const all = [...found.values()];
  const w = openVenster({ cls: 'tijd', icon: '⏳', title: L('Tijdmachine', 'Time machine'), sub: L('Draai aan het jaar en stap in.', 'Turn the dial and step in.') });
  w.body.innerHTML = `<p class="tijd-jaar" aria-live="polite"></p>
    <input type="range" class="tijd-dial" min="1950" max="${NOW}" step="1" aria-label="${esc(L('Jaar', 'Year'))}">
    <div class="tijd-tens">${[1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((y) => `<button data-y="${y + 5 > NOW ? NOW : y + 5}">'${String(y).slice(2)}</button>`).join('')}</div>
    <p class="tijd-feit"></p>
    <button class="pill primary sheet-btn" data-go></button>
    <div class="tijd-lijst"></div>`;
  const dial = w.body.querySelector('.tijd-dial');
  let hits = [];
  const NAMES = { tv: L('📺 Op tv', '📺 On TV'), film: L('🎬 Films', '🎬 Films'), music: L('🎵 Muziek', '🎵 Music') };
  function show(y) {
    dial.value = y;
    w.body.querySelector('.tijd-jaar').textContent = y;
    const f = FACTS.filter((x) => x[0] <= y).pop();
    w.body.querySelector('.tijd-feit').textContent = f ? L(f[1], f[2]) : L('Een jaar vóór de eerste Nederlandse tv-uitzending.', 'One year before the first Dutch TV broadcast.');
    // Hoe korter de periode, hoe beter die bij het jaar past.
    hits = all.filter((x) => x.from <= y && x.to >= y).sort((a, b) => (a.to - a.from) - (b.to - b.from));
    const go = w.body.querySelector('[data-go]');
    go.textContent = L(`🚀 Breng me naar ${y}`, `🚀 Take me to ${y}`);
    go.disabled = !hits.length;
    w.body.querySelector('.tijd-lijst').innerHTML = hits.length ? Object.keys(NAMES).map((k) => {
      const list = hits.filter((x) => x.kind === k).slice(0, 8);
      return list.length ? `<h3>${NAMES[k]}</h3><div class="chips">${list.map((x) => `<button class="pill small" data-i="${hits.indexOf(x)}">${esc(x.c.name)} <small>${x.from}${x.to >= NOW ? L(' tot nu', ' to now') : `-${x.to}`}</small></button>`).join('')}</div>` : '';
    }).join('') : `<p>${L('Uit dit jaar is nu niets te vinden. Draai een stukje verder.', 'Nothing from this year right now. Turn the dial a little further.')}</p>`;
  }
  const go = (x) => { const y = dial.value; w.close(); play(x.c, y); };
  dial.oninput = () => show(Number(dial.value));
  w.body.querySelector('.tijd-tens').onclick = (e) => { const b = e.target.closest('[data-y]'); if (b) show(Number(b.dataset.y)); };
  w.body.querySelector('.tijd-lijst').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) go(hits[Number(b.dataset.i)]); };
  w.body.querySelector('[data-go]').onclick = () => { const top = hits.slice(0, 8); if (top.length) go(top[Math.floor(Math.random() * top.length)]); };
  show(Math.max(1950, Math.min(NOW, year || 1985)));
}
