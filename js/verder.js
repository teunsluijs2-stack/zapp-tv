// Verder waar je was: onthoudt per YouTube-video waar je stopte en welke je al helemaal zag.
// Alles blijft op dit toestel. Livestreams tellen niet mee.

// Dezelfde zender staat soms in meer lijsten ("mind:yt:x" en "make:yt:x"): alleen het deel na de lijst telt.
const same = (a, b) => a.slice(a.indexOf(':')) === b.slice(b.indexOf(':'));

export function setupVerder(store) {
  // video -> { p: seconden, d: lengte, at: wanneer, k: zender (favKey), t: titel }
  let half = store.get('verder', {});
  let seen = store.get('gezien', []);
  let saved = 0;
  const save = () => {
    const keep = Object.entries(half).sort((a, b) => b[1].at - a[1].at).slice(0, 40);
    half = Object.fromEntries(keep);
    seen = seen.slice(-300);
    store.set('verder', half);
    store.set('gezien', seen);
  };
  return {
    /** Tijdens het kijken: de stand bewaren (hooguit elke 4 seconden). */
    note(k, v, t, pos, dur) {
      if (!v || !(dur >= 90) || Date.now() - saved < 4000) return;
      saved = Date.now();
      const left = dur - pos;
      if (left < Math.max(20, dur * 0.04)) { delete half[v]; if (!seen.includes(v)) seen.push(v); }
      else if (pos > 30) half[v] = { p: Math.floor(pos), d: Math.round(dur), at: Date.now(), k, t };
      else if (half[v]) delete half[v]; // opnieuw begonnen
      else return;
      save();
    },
    /** De video's van een zender: eerst waar je was, dan wat je nog niet zag, dan de rest. */
    order(k, videos) {
      const last = Object.entries(half).filter(([, x]) => same(x.k, k)).sort((a, b) => b[1].at - a[1].at)[0];
      const rest = videos.filter((x) => x.v !== last?.[0]);
      const list = [...rest.filter((x) => !seen.includes(x.v)), ...rest.filter((x) => seen.includes(x.v))];
      return last ? [{ v: last[0], t: last[1].t, s: Math.max(0, last[1].p - 3) }, ...list] : list;
    },
    /** Waar je gebleven was, nieuwste eerst. */
    list: () => Object.entries(half).map(([v, x]) => ({ v, ...x })).sort((a, b) => b.at - a.at),
    /** Deze video als eerste kiezen als de zender opengaat. */
    choose(v) { if (half[v]) { half[v].at = Date.now(); save(); } },
    forget(v) { delete half[v]; save(); },
  };
}
