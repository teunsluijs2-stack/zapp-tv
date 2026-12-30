// Rustige weergave: geen animaties, feestdecor, confetti of sneeuw bij het zappen.
// De klasse `rust` op <html> staat er al vóór de eerste weergave (inlinescript in index.html).
const html = document.documentElement;
export const rust = () => html.classList.contains('rust');
/** Rustige weergave, of het toestel vraagt zelf om minder beweging. */
export const calm = () => rust() || matchMedia('(prefers-reduced-motion: reduce)').matches;
export function setRust(on) {
  html.classList.toggle('rust', on);
  if (html.dataset.season) html.classList.toggle(`season-${html.dataset.season}`, !on);
}
