// Tony leert je smaak: met een duim omhoog of omlaag tijdens "Tony zapt voor je" kiest hij vaker
// of minder vaak uit die categorie. Eén op de vier keer kiest hij toch vrij, zodat het blijft
// verrassen. Alles blijft op dit toestel.

export function setupSmaak(store) {
  // l: categorie -> -3..3, c: zender -> 1 of -1
  let d = { l: {}, c: {}, ...store.get('smaak', {}) };
  const save = () => store.set('smaak', d);
  const clamp = (n) => Math.max(-3, Math.min(3, n));
  const listW = (l) => Math.exp(0.9 * (d.l[l] || 0));
  const chW = (k) => (d.c[k] === 1 ? 2.5 : 1);
  const any = (items, weight) => {
    const w = items.map(weight);
    let r = Math.random() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < items.length; i++) { r -= w[i]; if (r <= 0) return items[i]; }
    return items[items.length - 1];
  };
  return {
    any, listW, chW,
    get knows() { return Object.values(d.l).some(Boolean) || Object.keys(d.c).length > 0; },
    get data() { return d; },
    vote: (k) => d.c[k] || 0,
    likes: (l) => (d.l[l] || 0) > 0,
    blocked: (k) => d.c[k] === -1,
    /** Duim voor zender k uit lijst l. Nog een keer dezelfde duim haalt hem weer weg. */
    thumb(k, l, n) {
      const was = d.c[k] || 0;
      const now = was === n ? 0 : n;
      if (now) d.c[k] = now; else delete d.c[k];
      d.l[l] = clamp((d.l[l] || 0) - was + now);
      if (!d.l[l]) delete d.l[l];
      save();
      return now;
    },
    clear() { d = { l: {}, c: {} }; save(); },
  };
}
