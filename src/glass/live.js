/** Ce que les sections React disent au verre : langue lue, capture choisie, catégorie d'outils, pays visé. */
export const live = { lang: 'en', shots: {}, tool: -1, place: 0 };

/** Change un ou plusieurs réglages et prévient le verre. */
export function tell(change) {
  Object.assign(live, change);
  window.dispatchEvent(new Event('verre'));
}

/** Vrai si le visiteur a demandé moins d'animations dans les réglages de son appareil. */
export const prefersStill = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
