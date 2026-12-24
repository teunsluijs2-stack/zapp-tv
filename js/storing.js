// Storingen: wat andere kijkers melden (via de eigen Cloudflare-server), een kaart met
// alternatieven als een zender niet speelt, en de controle "Werkt niet?".

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

export function setupStoring(x) {
  // x: { state, player, L, toast, tune, favKey, server, needsVpn, vpnWhere, vpnActive, connectFor,
  //      inCountry, flagOf, nowNext, tvHasVpn, casting, logoOf, initials, onChange }
  const { state, L } = x;
  let down = new Set();
  const sent = new Map(); // zender -> tijdstip van de laatste melding (niet vaker dan eens per 10 minuten)

  async function refresh() {
    const s = x.server();
    if (!s) return;
    try {
      const r = await fetch(`${s}/status`, { cache: 'no-store' });
      const d = await r.json();
      const next = new Set(Array.isArray(d.down) ? d.down : []);
      const changed = next.size !== down.size || [...next].some((k) => !down.has(k));
      down = next;
      if (changed) x.onChange();
    } catch { /* geen verbinding: de vorige lijst blijft staan */ }
  }

  const isDown = (c) => !!c && down.has(c.key);

  function report(c, ok) {
    const s = x.server();
    if (!s || !c?.key || (c.external && !c.yt)) return;
    const k = `${c.key}|${ok}`;
    if (Date.now() - (sent.get(k) || 0) < 10 * 60e3) return;
    sent.set(k, Date.now());
    if (ok) { down.delete(c.key); x.onChange(); }
    fetch(`${s}/status`, { method: 'POST', body: JSON.stringify({ id: c.key, ok }), headers: { 'content-type': 'text/plain' } }).catch(() => {});
  }

  // Speelt een zender die als storing bekendstaat toch 10 seconden, dan melden we dat hij het weer doet.
  let okTimer = 0;
  x.player.addEventListener('playing', () => {
    clearTimeout(okTimer);
    const c = state.current;
    if (!isDown(c)) return;
    okTimer = setTimeout(() => { if (state.current === c && !(x.yt?.()?.video || x.player.video).paused) report(c, true); }, 10e3);
  });
  x.player.addEventListener('loading', () => clearTimeout(okTimer));

  refresh();
  setInterval(refresh, 10 * 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });

  // Vergelijkbare zenders die nu kunnen spelen: eerst uit dezelfde lijst, liefst met iets op de gids.
  function alternatives(c, n = 3) {
    const ok = (z) => z && z !== c && z.key !== c.key && (z.yt?.live.length || z.yt?.maker || (z.urls?.length && !z.external)) && !isDown(z) && !x.needsVpn(z) && !!z.radio === !!c.radio;
    const now = Date.now() / 1000;
    const score = (z) => (x.nowNext(state.epg[z.country], z.key, now)?.now ? 1 : 0) + Math.random() * 0.9;
    let pool = (state.lineups[c.country] || []).filter(ok);
    if (pool.length < n) {
      const more = Object.values(state.lineups).flat().filter((z) => ok(z) && !pool.includes(z));
      pool = pool.concat(more.sort(() => Math.random() - 0.5).slice(0, 30));
    }
    const seen = new Set();
    return pool.map((z) => [z, score(z)]).sort((a, b) => b[1] - a[1]).map(([z]) => z)
      .filter((z) => (seen.has(z.key) ? false : seen.add(z.key))).slice(0, n);
  }

  // Logo niet te laden: dan de initialen, net als in de zenderlijst.
  function fixLogos(root) {
    root.querySelectorAll('.alt img').forEach((img) => {
      img.onerror = () => { const s = document.createElement('span'); s.className = 'alt-i'; s.textContent = x.initials(img.closest('.alt').querySelector('b').textContent); img.replaceWith(s); };
    });
  }

  // Knoppen voor precies deze lijst (de klik-handlers gebruiken dezelfde volgorde).
  function altButtons(list) {
    return list.map((z, i) => {
      const logo = x.logoOf(z);
      const now = x.nowNext(state.epg[z.country], z.key)?.now?.title || '';
      return `<button class="alt" data-alt="${i}">${logo ? `<img alt="" src="${esc(encodeURI(logo))}" referrerpolicy="no-referrer">` : `<span class="alt-i">${esc(x.initials(z.name))}</span>`}
        <span class="alt-t"><b>${esc(z.name)}</b>${now ? `<small>${esc(now)}</small>` : ''}</span></button>`;
    });
  }

  /** Kaart in het beeld als een zender niet speelt: waarom, alternatieven, opnieuw en de controle. */
  function failCard(c) {
    const ph = document.getElementById('placeholder');
    const alts = alternatives(c);
    const why = isDown(c)
      ? L('Andere kijkers melden ook een storing bij deze zender.', 'Other viewers also report an outage on this channel.')
      : L('De omroep stuurt nu geen beeld. Misschien is het tijdelijk.', 'The broadcaster is not sending a picture right now. It may be temporary.');
    ph.innerHTML = `<div class="fail-card">
      <div class="fail-ico" aria-hidden="true">📡</div>
      <h3>${esc(L(`${c.name} speelt nu niet`, `${c.name} is not playing right now`))}</h3>
      <p class="fail-why">${esc(why)}</p>
      ${alts.length ? `<p class="fail-try">${esc(L('Kijk zolang naar:', 'Watch this instead:'))}</p><div class="fail-alts">${altButtons(alts).join('')}</div>` : ''}
      <div class="fail-actions"><button class="pill" data-retry>${esc(L('Opnieuw proberen', 'Try again'))}</button>
        <button class="pill" data-help>${esc(L('Werkt niet? Controleer', 'Not working? Check'))}</button></div>
    </div>`;
    ph.hidden = false;
    ph.onclick = null;
    fixLogos(ph);
    ph.querySelectorAll('[data-alt]').forEach((b) => { b.onclick = (e) => { e.stopPropagation(); x.tune(alts[+b.dataset.alt]); }; });
    ph.querySelector('[data-retry]').onclick = (e) => { e.stopPropagation(); x.tune(c); };
    ph.querySelector('[data-help]').onclick = (e) => { e.stopPropagation(); diagnose(c); };
  }

  // ---------- Werkt niet? ----------

  async function probe(url) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    const hls = /\.m3u8(\?|$)/i.test(url);
    try {
      const r = await fetch(url, { cache: 'no-store', signal: ctl.signal });
      if (!r.ok) return r.status === 403 || r.status === 451 ? 'geo' : r.status === 404 || r.status === 410 ? 'gone' : 'down';
      if (!hls) return 'ok';
      const t = (await r.text()).slice(0, 400);
      return t.includes('#EXTM3U') ? 'ok' : 'odd';
    } catch {
      if (ctl.signal.aborted) return 'slow';
      // Geen CORS: bereikbaar, maar de browser mag hem niet lezen. Met no-cors kun je alleen zien of hij antwoordt.
      try { await fetch(url, { mode: 'no-cors', cache: 'no-store' }); return 'nocors'; } catch { return 'down'; }
    } finally {
      clearTimeout(timer);
      ctl.abort();
    }
  }

  function diagnose(c) {
    document.getElementById('help-sheet')?.remove();
    const wrap = document.createElement('div');
    wrap.id = 'help-sheet';
    wrap.className = 'sheet-backdrop';
    wrap.innerHTML = `<div class="sheet help-sheet" role="dialog" aria-modal="true" aria-labelledby="help-title">
      <div class="sheet-head"><span class="help-ico" aria-hidden="true">🔧</span><div><h2 id="help-title">${esc(L('Werkt niet?', 'Not working?'))}</h2>
        <small>${esc(c.name)}</small></div></div>
      <ul class="checks"></ul>
      <div class="help-advice" hidden></div>
      <div class="help-actions"></div>
      <button class="pill sheet-close" data-close>${esc(L('Sluiten', 'Close'))}</button>
    </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    const ul = wrap.querySelector('.checks');
    const row = (label) => {
      const li = document.createElement('li');
      li.className = 'busy';
      li.innerHTML = `<span class="ck" aria-hidden="true"></span><span class="lb"></span>`;
      li.querySelector('.lb').textContent = label;
      ul.appendChild(li);
      return (state, text) => { li.className = state; li.querySelector('.lb').textContent = text; };
    };
    const advice = [];
    const actions = [];

    (async () => {
      // 1. Internet
      const net = row(L('Internet controleren…', 'Checking internet…'));
      let online = navigator.onLine;
      if (online) { try { online = (await fetch('manifest.webmanifest', { cache: 'no-store' })).ok; } catch { online = false; } }
      net(online ? 'ok' : 'bad', online ? L('Internet werkt', 'Internet works') : L('Geen internet', 'No internet'));
      if (!online) advice.push(L('Controleer je wifi of mobiele data en probeer het opnieuw.', 'Check your Wi-Fi or mobile data and try again.'));

      // 2. Land en VPN
      if (c.geo) {
        const good = !x.needsVpn(c);
        row('')(good ? 'ok' : 'bad', good
          ? L(`Je kijkt via ${x.flagOf(c.geo)} ${x.inCountry(c.geo)}`, `You are watching via ${x.flagOf(c.geo)} ${x.inCountry(c.geo)}`)
          : L(`Deze zender speelt alleen in ${x.flagOf(c.geo)} ${x.inCountry(c.geo)}`, `This channel only plays in ${x.flagOf(c.geo)} ${x.inCountry(c.geo)}`));
        if (!good) {
          advice.push(L(`Zet je VPN op ${x.inCountry(c.geo)}.`, `Set your VPN to ${x.inCountry(c.geo)}.`));
          actions.push([L('VPN aanzetten', 'Turn on VPN'), () => { close(); x.connectFor(c.geo); }, true]);
        }
      }

      // 3. Stream bij de omroep
      const urls = (c.urls || []).slice(0, 3);
      const results = [];
      for (const [i, u] of urls.entries()) {
        const set = row(urls.length > 1 ? L(`Stream ${i + 1} van de omroep…`, `Broadcaster stream ${i + 1}…`) : L('Stream van de omroep…', 'Broadcaster stream…'));
        const r = await probe(u);
        results.push(r);
        const n = urls.length > 1 ? ` (${i + 1})` : '';
        const text = {
          ok: L(`De omroep stuurt beeld${n}`, `The broadcaster is sending a picture${n}`),
          nocors: L(`Bereikbaar${n}; speelt alleen via de systeemspeler`, `Reachable${n}; plays only via the system player`),
          odd: L(`Antwoord${n}, maar geen videostream`, `Answers${n}, but no video stream`),
          geo: L(`De omroep weigert je${n} (meestal: verkeerd land)`, `The broadcaster refuses you${n} (usually: wrong country)`),
          gone: L(`Deze stream${n} bestaat niet meer`, `This stream${n} no longer exists`),
          slow: L(`De omroep reageert heel traag${n}`, `The broadcaster responds very slowly${n}`),
          down: L(`De omroep is niet bereikbaar${n}`, `The broadcaster cannot be reached${n}`),
        }[r];
        set(r === 'ok' || r === 'nocors' ? 'ok' : r === 'slow' ? 'warn' : 'bad', text);
      }
      // Livestream op YouTube: wat zegt de speler zelf?
      const y = c.yt && x.yt?.();
      if (c.yt) {
        const set = row(L('Livestream op YouTube…', 'Live stream on YouTube…'));
        for (let i = 0; y && !y.known && i < 10; i++) await new Promise((r) => setTimeout(r, 400));
        if (!y) set('bad', L('YouTube speelt deze zender nu niet', 'YouTube is not playing this channel right now'));
        else if (!y.known) set('bad', L('YouTube is niet bereikbaar', 'YouTube cannot be reached'));
        else if (y.playing) set('ok', L('YouTube stuurt beeld', 'YouTube is sending a picture'));
        else set('warn', L('YouTube is bereikbaar, maar speelt nu niet', 'YouTube can be reached, but is not playing now'));
        if (online && (!y || !y.known)) advice.push(L('Werkt YouTube zelf wel? Een adblocker, een VPN of je netwerk kan YouTube blokkeren.', 'Does YouTube itself work? An ad blocker, a VPN or your network may block YouTube.'));
        else if (online && !y.playing) advice.push(L('Tik in het beeld om te starten. Vraagt YouTube je in te loggen, open de zender dan op YouTube.', 'Tap the picture to start. If YouTube asks you to sign in, open the channel on YouTube.'));
        actions.push([L('Open op YouTube', 'Open on YouTube'), () => window.open(y?.link || c.external[0].url, '_blank', 'noopener'), false]);
      }
      const anyOk = results.some((r) => r === 'ok' || r === 'nocors');
      if (online && results.length && !anyOk) {
        if (results.includes('geo') && !c.geo) advice.push(L('De omroep laat alleen kijkers uit bepaalde landen toe. Een VPN kan helpen.', 'The broadcaster only allows viewers from certain countries. A VPN may help.'));
        else advice.push(L('Deze zender ligt er bij de omroep zelf uit. Kies zolang een andere zender.', 'This channel is down at the broadcaster. Pick another channel for now.'));
      } else if (online && anyOk && !c.geo) {
        advice.push(L('De stream werkt. Tik op Opnieuw proberen; lukt het dan niet, zet in Instellingen de Terugspoel-buffer uit.', 'The stream works. Tap Try again; if that fails, turn off the Rewind buffer in Settings.'));
      }

      // 4. Andere kijkers
      row('')(isDown(c) ? 'warn' : 'ok', isDown(c)
        ? L('Andere kijkers melden ook een storing', 'Other viewers also report an outage')
        : L('Geen storingen gemeld door andere kijkers', 'No outages reported by other viewers'));

      // 5. Tv
      if (x.casting() && x.vpnActive() && c.geo && !x.tvHasVpn()) {
        row('')('warn', L('Je tv kijkt niet via de VPN van je telefoon', 'Your TV does not watch through your phone\'s VPN'));
        advice.push(L('Spiegel je scherm, of zet een VPN op de tv zelf (zie het AirPlay- of cast-icoon).', 'Mirror your screen, or put a VPN on the TV itself (see the AirPlay or cast icon).'));
      }

      const adv = wrap.querySelector('.help-advice');
      if (advice.length) { adv.hidden = false; adv.innerHTML = `<b>${esc(L('Advies', 'Advice'))}</b><p>${advice.map(esc).join('</p><p>')}</p>`; }
      actions.push([L('Opnieuw proberen', 'Try again'), () => { close(); x.tune(c); }, !actions.length]);
      const box = wrap.querySelector('.help-actions');
      for (const [label, fn, primary] of actions) {
        const b = document.createElement('button');
        b.className = `pill sheet-btn${primary ? ' primary' : ''}`;
        b.textContent = label;
        b.onclick = fn;
        box.appendChild(b);
      }
      const alts = alternatives(c);
      if (alts.length) {
        const p = document.createElement('p');
        p.className = 'fail-try';
        p.textContent = L('Of kijk zolang naar:', 'Or watch this instead:');
        box.appendChild(p);
        const grid = document.createElement('div');
        grid.className = 'fail-alts';
        grid.innerHTML = altButtons(alts).join('');
        fixLogos(grid);
        grid.querySelectorAll('[data-alt]').forEach((b) => { b.onclick = () => { close(); x.tune(alts[+b.dataset.alt]); }; });
        box.appendChild(grid);
      }
    })();
  }

  return { refresh, isDown, report, failCard, diagnose, alternatives };
}
