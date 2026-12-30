// Wereldreis: elke avond een ander land. Kijk je er drie minuten, dan krijg je een stempel in je
// Tony-paspoort. De reis en de stempels blijven op dit toestel.
import { L, locale } from './i18n.js';
import { openVenster, esc, flag } from './venster.js';

const STAMP_SEC = 180;
const HELLO = { ae: 'Marhaba', ar: 'Hola', at: 'Servus', au: "G'day", ba: 'Zdravo', bd: 'Nomoskar', be: 'Hallo', br: 'Olá', bw: 'Dumela', ca: 'Hello', ch: 'Grüezi', cn: 'Nǐ hǎo', cz: 'Ahoj', de: 'Guten Tag', ec: 'Hola', eg: 'Ahlan', es: 'Hola', fi: 'Hei', fr: 'Bonjour', gb: 'Hello', gl: 'Aluu', gr: 'Yassou', hk: 'Néih hóu', hn: 'Hola', hr: 'Bok', hu: 'Szia', id: 'Halo', il: 'Shalom', in: 'Namaste', iq: 'Marhaba', ir: 'Salam', is: 'Halló', it: 'Ciao', jo: 'Marhaba', jp: 'Konnichiwa', ke: 'Jambo', kr: 'Annyeong', kw: 'Marhaba', lb: 'Marhaba', lu: 'Moien', ma: 'Salam', mx: 'Hola', ng: 'Hello', no: 'Hei', nz: 'Kia ora', pa: 'Hola', ph: 'Kumusta', pl: 'Cześć', pr: 'Hola', ps: 'Marhaba', pt: 'Olá', qa: 'Marhaba', ro: 'Bună', ru: 'Privet', rw: 'Muraho', sa: 'Marhaba', se: 'Hej', sk: 'Ahoj', th: 'Sawasdee', tn: 'Aslema', tr: 'Merhaba', tz: 'Jambo', ug: 'Oli otya', us: 'Hi', za: 'Sawubona', zw: 'Mhoro' };
const nameOf = (cc) => { try { return new Intl.DisplayNames([locale()], { type: 'region' }).of(cc.toUpperCase()); } catch { return cc.toUpperCase(); } };
// Een avond loopt door tot vijf uur 's nachts.
const evening = () => { const d = new Date(Date.now() - 5 * 3600e3); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

/** `places()` geeft { cc: [zender, ...] } met wat nu speelt. */
export function setupReis({ store, places, play, current, playing, toast }) {
  let d = { day: '', cc: '', sec: 0, stamps: {}, ...store.get('reis', {}) };
  const save = () => store.set('reis', d);
  let going = null; // de zender (favKey) waarmee je op reis bent
  function pick(all, not = '') {
    const cc = Object.keys(all).filter((k) => k !== not);
    const fresh = cc.filter((k) => !d.stamps[k]);
    const from = fresh.length ? fresh : cc;
    return from[Math.floor(Math.random() * from.length)] || '';
  }
  function today() {
    const all = places();
    if (d.day !== evening() || !all[d.cc]) { const cc = pick(all, d.cc); if (cc) { d = { ...d, day: evening(), cc, sec: 0 }; save(); } }
    return all;
  }
  setInterval(() => {
    if (!going || document.hidden) return;
    if (current() !== going) { going = null; return; }
    if (!playing() || d.stamps[d.cc]) return;
    d.sec += 5;
    if (d.sec >= STAMP_SEC) {
      d.stamps[d.cc] = new Date().toISOString().slice(0, 10);
      toast(`${flag(d.cc)} ${L(`Stempel erbij: ${nameOf(d.cc)}! Je paspoort staat bij Wereldreis.`, `New stamp: ${nameOf(d.cc)}! Your passport is under World trip.`)}`);
    }
    save();
  }, 5000);

  function open() {
    const all = today();
    const w = openVenster({ cls: 'reis', icon: '🧳', title: L('Wereldreis', 'World trip'), sub: L('Elke avond een ander land.', 'A different country every evening.') });
    const show = () => {
      const { cc } = d;
      if (!cc) { w.body.innerHTML = `<p>${L('De zenderlijst wordt nog geladen. Probeer het zo weer.', 'The channel list is still loading. Try again in a moment.')}</p>`; return; }
      // Eerst een camera ter plaatse, dan de zenders van het land.
      const list = [...all[cc]].sort((a, b) => (b.cam ? 1 : 0) - (a.cam ? 1 : 0)).slice(0, 8);
      const got = Object.entries(d.stamps).sort((a, b) => (a[1] < b[1] ? 1 : -1));
      const total = new Set([...Object.keys(all), ...Object.keys(d.stamps)]).size;
      const left = Math.ceil((STAMP_SEC - d.sec) / 60);
      w.body.innerHTML = `<div class="reis-kaart"><span class="reis-vlag" aria-hidden="true">${flag(cc)}</span>
          <div><small>${L('Vanavond', 'Tonight')}</small><h3>${esc(nameOf(cc))}</h3>${HELLO[cc] ? `<p>${esc(HELLO[cc])}!</p>` : ''}</div></div>
        <p class="reis-doel">${d.stamps[cc] ? L('✅ Je hebt de stempel van dit land. Morgen gaan we verder.', '✅ You have this country\'s stamp. We travel on tomorrow.') : L(`Kijk nog ${left} ${left === 1 ? 'minuut' : 'minuten'} voor je stempel.`, `Watch for ${left} more ${left === 1 ? 'minute' : 'minutes'} to earn your stamp.`)}</p>
        <div class="chips">${list.map((c, i) => `<button class="pill small${i ? '' : ' primary'}" data-i="${i}">${c.cam ? '📹' : '📺'} ${esc(c.name)}</button>`).join('')}</div>
        ${d.stamps[cc] ? '' : `<button class="link-btn" data-other>${L('Liever een ander land', 'I would rather go elsewhere')}</button>`}
        <h3 class="reis-pas">${L('Mijn Tony-paspoort', 'My Tony passport')} <small>${L(`${got.length} van ${total} landen`, `${got.length} of ${total} countries`)}</small></h3>
        <div class="stempels">${got.length ? got.map(([k, day], i) => `<div class="stempel" style="--r:${((i * 37) % 19) - 9}deg;--h:${(k.charCodeAt(0) * 47 + k.charCodeAt(1) * 13) % 360}"><span aria-hidden="true">${flag(k)}</span><b>${esc(nameOf(k))}</b><small>${new Date(`${day}T12:00:00`).toLocaleDateString(locale(), { day: 'numeric', month: 'short', year: 'numeric' })}</small></div>`).join('') : `<p>${L('Nog leeg. Je eerste stempel wacht.', 'Still empty. Your first stamp is waiting.')}</p>`}</div>`;
      w.body.querySelectorAll('[data-i]').forEach((b) => (b.onclick = () => { const c = list[Number(b.dataset.i)]; w.close(); play(c); going = current(); }));
      const o = w.body.querySelector('[data-other]');
      if (o) o.onclick = () => { d = { ...d, cc: pick(all, cc) || cc, sec: 0 }; save(); show(); };
    };
    show();
  }
  return {
    open,
    /** Korte stand voor de kaart in Beleef. */
    get line() { today(); const n = Object.keys(d.stamps).length; return d.cc ? `${L('Vanavond', 'Tonight')}: ${flag(d.cc)} ${nameOf(d.cc)}${n ? ` · ${n} ${n === 1 ? L('stempel', 'stamp') : L('stempels', 'stamps')}` : ''}` : L('Elke avond een ander land', 'A different country every evening'); },
  };
}
